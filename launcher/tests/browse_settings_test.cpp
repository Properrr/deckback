// BrowseSettings (browse_settings.cpp): the OSD Browsing model, apply_action, and persistence
// through a temp ConfigStore.
#include "browse_settings.hpp"

#include <cassert>
#include <filesystem>
#include <string>

#include "config.hpp"
#include "config_store.hpp"
#include "harness.hpp"

using namespace deckback;

namespace {

std::string tmp_store() {
  const std::string path =
      (std::filesystem::temp_directory_path() / "deckback_browse_settings.json").string();
  std::filesystem::remove(path);
  return path;
}

bool has(const std::string& s, const std::string& needle) {
  return s.find(needle) != std::string::npos;
}

void test_model_reports_the_current_value() {
  const std::string m = BrowseSettings(nullptr, "live").osd_model_json();
  assert(has(m, "\"ns\":\"brw\"") && has(m, "\"key\":\"previews\""));
  assert(has(m, "\"kind\":\"combo\"") && has(m, "\"value\":\"live\",\"options\""));
  assert(has(m, "\"value\":\"animated\"") && has(m, "\"value\":\"off\""));
  assert(has(m, "\"note\":"));  // the battery cost is stated where the setting is
}

void test_an_unknown_mode_reads_as_the_default() {
  assert(BrowseSettings(nullptr, "sparkly").preview_mode() == "animated");
  assert(BrowseSettings(nullptr, "").preview_mode() == "animated");
  assert(BrowseSettings(nullptr, "off").preview_mode() == "off");
}

void test_apply_reports_only_a_real_change() {
  BrowseSettings s(nullptr, "animated");
  assert(!s.apply_action("brw.previews=animated"));  // already there
  assert(s.apply_action("brw.previews=off"));
  assert(s.preview_mode() == "off");
  assert(s.apply_action("brw.previews=live"));
  assert(s.preview_mode() == "live");
}

void test_apply_ignores_what_is_not_ours() {
  BrowseSettings s(nullptr, "animated");
  assert(!s.apply_action("ctl.trackpads=off"));
  assert(!s.apply_action("brw.previews=sparkly"));
  assert(!s.apply_action("brw.other=off"));
  assert(s.preview_mode() == "animated");
}

void test_an_edit_survives_a_restart() {
  const std::string path = tmp_store();
  {
    ConfigStore store(path);
    BrowseSettings s(&store, "animated");
    assert(s.apply_action("brw.previews=off"));
  }
  ConfigStore reloaded(path);
  reloaded.load();
  Config c;
  assert(c.preview_mode == "animated");  // the default
  reloaded.apply(c);
  assert(c.preview_mode == "off");
  std::filesystem::remove(path);
}

}  // namespace

DECKBACK_TEST_MAIN(browse_settings) {
  test_model_reports_the_current_value();
  test_an_unknown_mode_reads_as_the_default();
  test_apply_reports_only_a_real_change();
  test_apply_ignores_what_is_not_ours();
  test_an_edit_survives_a_restart();
  return 0;
}
