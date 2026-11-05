#pragma once
#include <string>
#include <string_view>

namespace deckback {

class ConfigStore;

// The live settings behind the OSD Browsing section. Edits persist through the ConfigStore
// (user.json). Single-threaded: only the input thread touches it.
class BrowseSettings {
 public:
  // An unknown `preview_mode` reads as the default, "animated".
  BrowseSettings(ConfigStore* store, std::string_view preview_mode);

  // "live", "animated" or "off": what a selected tile does (tile_preview.js).
  const std::string& preview_mode() const { return preview_mode_; }

  // The OSD model as a compact JSON object {rows:[...],note:"..."}, handed to osd.js verbatim (via
  // ScriptParams::set_raw). Rows have the shape of CaptionRow combos plus an `ns` of "brw".
  std::string osd_model_json() const;

  // Applies a "brw.previews=live|animated|off" action from the OSD. True when the value changed.
  bool apply_action(std::string_view action);

 private:
  ConfigStore* store_;
  std::string preview_mode_;
};

}  // namespace deckback
