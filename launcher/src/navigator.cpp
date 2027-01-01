#include "navigator.hpp"

#include <format>

#include "errorpage.hpp"
#include "log.hpp"
#include "scripts.hpp"
#include "util.hpp"

namespace deckback {
namespace {

// Retry/recheck interval while starting up: until the engine's DevTools port answers, and right
// after a navigation, so "app loaded" (and its hooks) fire promptly instead of on the next poll.
constexpr int kFastPollMs = 100;

// scheme://host of a URL (the security origin), for Browser.grantPermissions. "" if unparseable.
std::string origin_of(const std::string& url) {
  auto s = url.find("://");
  if (s == std::string::npos) return {};
  auto slash = url.find('/', s + 3);
  return slash == std::string::npos ? url : url.substr(0, slash);
}

}  // namespace

std::string app_needle(std::string_view url) {
  std::string needle(url);
  if (auto s = needle.find("://"); s != std::string::npos) needle.erase(0, s + 3);
  if (auto q = needle.find_first_of("?#"); q != std::string::npos) needle.erase(q);
  while (!needle.empty() && needle.back() == '/') needle.pop_back();
  return needle;
}

Navigator::Navigator(std::string host, int port, std::string user_agent, std::string url,
                     int poll_ms, NavPolicy policy)
    : client_(std::move(host), port),
      user_agent_(std::move(user_agent)),
      url_(std::move(url)),
      poll_ms_(poll_ms < 250 ? 250 : poll_ms),
      policy_(policy) {}

Navigator::~Navigator() { stop(); }

void Navigator::start() {
  worker_.start([this] { loop(); });
}

void Navigator::stop() { worker_.stop(); }

void Navigator::loop() {
  const std::string needle = app_needle(url_);

  // Prime the sticky TV UA before the first navigation so YouTube sees it on the initial load.
  if (!user_agent_.empty()) {
    while (!client_.set_user_agent_override(user_agent_)) {
      if (worker_.wait_or_stop(kFastPollMs)) return;
    }
    info("navigator: TV UA override armed");
  }

  // Startup CDP policy, installed before the first navigation; all sticky in DevToolsClient.
  if (policy_.steer_av1) {
    if (ScriptLibrary::instance().install_sticky(client_, "av1_steering"))
      info("navigator: AV1 codec steering installed (AV1 -> unsupported; VP9/H.264 unaffected)");
  }
  // The launcher's overlays register with it, so it goes in under every policy.
  ScriptLibrary::instance().install_sticky(client_, "keep_alive");
  if (policy_.disable_pointer) {
    // Swallow every pointer/mouse/touch event so a finger cannot navigate. The gamescope hover
    // half of disable_touch is in main.cpp.
    if (ScriptLibrary::instance().install_sticky(client_, "no_pointer"))
      info("navigator: touch disabled — page pointer/mouse/touch events swallowed");
  }
  if (policy_.touch_gestures) {
    // The router consumes real touch events (gamescope mode 4) and queues gestures that
    // gestures.cpp polls and turns into trusted keys.
    if (ScriptLibrary::instance().install_sticky(client_, "touch_gestures"))
      info(
          "navigator: touch gesture router installed (drag/flick, edge-swipe Back, double-tap "
          "seek)");
  }
  if (policy_.hide_cursor) {
    if (ScriptLibrary::instance().install_sticky(client_, "hide_cursor"))
      info("navigator: cursor hidden (hide_cursor.js)");
  }
  if (policy_.trackpad_guard) {
    if (ScriptLibrary::instance().install_sticky(client_, "no_trackpad"))
      info("navigator: trackpad guard installed (no_trackpad.js)");
  }
  if (policy_.tile_previews) {
    if (ScriptLibrary::instance().install_sticky(client_, "tile_preview"))
      info("navigator: tile previews installed (tile_preview.js)");
  }
  if (policy_.overlay_style) {
    if (ScriptLibrary::instance().install_sticky(client_, "overlay_style"))
      info("navigator: overlay style installed (overlay_style.js)");
  }
  if (policy_.mic_autogrant) {
    const std::string origin = origin_of(url_);
    if (!origin.empty() && client_.grant_permissions(origin, "audioCapture"))
      info(std::format("navigator: mic auto-granted for {}", origin));
  }

  bool announced = false;
  bool focus_logged = false;
  int wait_ms = poll_ms_;
  do {
    wait_ms = poll_ms_;
    if (showing_error_) {
      // A user-requested retry resets the backoff.
      if (take_retry_request(client_)) {
        info("navigator: retry requested from the error page");
        fail_attempt_ = 0;
        if (try_navigate()) announced = false;
      } else if (mono_ms() >= next_retry_ms_) {
        if (try_navigate()) announced = false;
      } else if (client_.eval_bool(kIsErrorPageExpr) == false) {
        // The error page is gone (engine restarted or navigated away). `== false`, not `!`: an
        // unreachable engine answers nullopt and must not count as gone.
        info("navigator: error page vanished — re-navigating");
        try_navigate();  // succeeds onto the app, or re-draws the error page
      }
      continue;
    }

    auto here = client_.eval_string("document.location.href");
    if (here) {
      const bool on_app = !needle.empty() && here->find(needle) != std::string::npos;
      if (!on_app) {
        info(std::format("navigator: engine at '{}' — navigating to {}", *here, url_));
        if (try_navigate()) {
          announced = false;
          wait_ms = kFastPollMs;
        }
      } else if (!announced) {
        info("navigator: TV app loaded");
        announced = true;
        fail_attempt_ = 0;
        if (on_app_loaded_) on_app_loaded_();
      }
      // `== false`, not `!`: an unreachable engine answers nullopt.
      if (on_app && client_.eval_bool("document.hasFocus()") == false && client_.focus_page() &&
          !focus_logged) {
        info("navigator: page had no input focus — focused it");
        focus_logged = true;
      }
    }
  } while (!worker_.wait_or_stop(wait_ms));
}

bool Navigator::try_navigate() {
  const DevToolsClient::NavStatus st = client_.navigate_checked(url_);
  if (!st.sent)
    return false;  // engine unreachable: transport, not a page failure. Retry next poll.

  if (st.error_text.empty()) {
    if (showing_error_) info("navigator: recovered — back on the TV app");
    showing_error_ = false;
    fail_attempt_ = 0;
    return true;
  }

  // A failed navigation still sets `document.location.href`, so the error state must be entered
  // here rather than inferred by the loop.
  warn(std::format("navigator: navigation to {} failed: {}", url_, st.error_text));

  const long delay = retry_backoff_ms(fail_attempt_, policy_.retry_min_ms, policy_.retry_max_ms);
  next_retry_ms_ = mono_ms() + delay;
  ++fail_attempt_;

  if (policy_.error_page) {
    ErrorPageInfo info_page;
    if (!policy_.error_title.empty()) info_page.title = policy_.error_title;
    info_page.detail = st.error_text;
    info_page.hint =
        policy_.error_hint.empty() ? classify_net_error(st.error_text) : policy_.error_hint;
    info_page.url = url_;
    if (show_error_page(client_, info_page))
      showing_error_ = true;
    else
      warn("navigator: could not draw the error page — engine unreachable");
  }
  info(std::format("navigator: retrying in {} ms", delay));
  return false;
}

}  // namespace deckback
