// ControlSettings (control_settings.cpp): the OSD Controls model, apply_action, and persistence
// through a temp ConfigStore.
#include "control_settings.hpp"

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
      (std::filesystem::temp_directory_path() / "deckback_control_settings.json").string();
  std::filesystem::remove(path);
  return path;
}

bool has(const std::string& s, const std::string& needle) {
  return s.find(needle) != std::string::npos;
}

void test_model_reports_the_current_value() {
  const std::string on = ControlSettings(nullptr, false).osd_model_json();
  assert(has(on, "\"ns\":\"ctl\"") && has(on, "\"key\":\"trackpads\""));
  assert(has(on, "\"kind\":\"combo\"") && has(on, "\"value\":\"on\",\"options\""));
  assert(has(ControlSettings(nullptr, true).osd_model_json(), "\"value\":\"off\",\"options\""));
  assert(has(on, "\"note\":"));  // the D-pad limit is stated where the setting is
}

void test_apply_reports_only_a_real_change() {
  ControlSettings s(nullptr, false);
  assert(!s.apply_action("ctl.trackpads=on"));  // already on
  assert(s.apply_action("ctl.trackpads=off"));
  assert(s.trackpads_off());
  assert(!s.apply_action("ctl.trackpads=off"));
  assert(s.apply_action("ctl.trackpads=on"));
  assert(!s.trackpads_off());
}

void test_apply_ignores_what_is_not_ours() {
  ControlSettings s(nullptr, false);
  assert(!s.apply_action("cc.toast=off"));
  assert(!s.apply_action("ctl.trackpads=maybe"));
  assert(!s.apply_action("ctl.trackpads="));
  assert(!s.apply_action(""));
  assert(!s.trackpads_off());
}

void test_edit_survives_a_restart() {
  const std::string path = tmp_store();
  {
    ConfigStore store(path);
    ControlSettings s(&store, true);
    assert(s.apply_action("ctl.trackpads=on"));
  }
  ConfigStore reloaded(path);
  reloaded.load();
  Config c;
  assert(c.disable_trackpads == true);  // the default
  reloaded.apply(c);
  assert(c.disable_trackpads == false);
  std::filesystem::remove(path);
}

}  // namespace

DECKBACK_TEST_MAIN(control_settings) {
  test_model_reports_the_current_value();
  test_apply_reports_only_a_real_change();
  test_apply_ignores_what_is_not_ours();
  test_edit_survives_a_restart();
  return 0;
}
