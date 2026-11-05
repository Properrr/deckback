#pragma once
#include <string>
#include <string_view>

namespace deckback {

class ConfigStore;

// The live settings behind the OSD Controls sub-tab. Edits persist through the ConfigStore
// (user.json). Single-threaded: only the input thread touches it.
class ControlSettings {
 public:
  ControlSettings(ConfigStore* store, bool trackpads_off);

  bool trackpads_off() const { return trackpads_off_; }

  // The OSD model as a compact JSON object {rows:[...],note:"..."}, handed to osd.js verbatim (via
  // ScriptParams::set_raw). Rows have the shape of CaptionRow combos plus an `ns` of "ctl".
  std::string osd_model_json() const;

  // Applies a "ctl.trackpads=on|off" action from the OSD. True when the value changed.
  bool apply_action(std::string_view action);

 private:
  ConfigStore* store_;
  bool trackpads_off_;
};

}  // namespace deckback
