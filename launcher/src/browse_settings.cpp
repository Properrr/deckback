#include "browse_settings.hpp"

#include "config_store.hpp"
#include "json.hpp"

namespace deckback {
namespace {

constexpr std::string_view kNote =
    "What the selected video shows after a moment. Animated is a short silent clip. Live plays the "
    "video itself, with sound, and uses the most battery.";

bool valid_mode(std::string_view mode) {
  return mode == "live" || mode == "animated" || mode == "off";
}

json::Value option(std::string_view value, std::string_view label) {
  return json::Value::object(
      {{"value", json::Value(std::string(value))}, {"label", json::Value(std::string(label))}});
}

}  // namespace

BrowseSettings::BrowseSettings(ConfigStore* store, std::string_view preview_mode)
    : store_(store), preview_mode_(valid_mode(preview_mode) ? preview_mode : "animated") {}

std::string BrowseSettings::osd_model_json() const {
  using json::Value;
  const Value row =
      Value::object({{"key", Value(std::string("previews"))},
                     {"label", Value(std::string("Video previews"))},
                     {"kind", Value(std::string("combo"))},
                     {"ns", Value(std::string("brw"))},
                     {"value", Value(preview_mode_)},
                     {"options", Value::array({option("animated", "Animated"),
                                               option("live", "Live"), option("off", "Off")})}});
  return json::dump(
      Value::object({{"rows", Value::array({row})}, {"note", Value(std::string(kNote))}}), -1);
}

bool BrowseSettings::apply_action(std::string_view action) {
  constexpr std::string_view kPrefix = "brw.previews=";
  if (action.substr(0, kPrefix.size()) != kPrefix) return false;
  const std::string_view val = action.substr(kPrefix.size());
  if (!valid_mode(val) || val == preview_mode_) return false;
  preview_mode_ = val;
  if (store_) store_->set_string("preview_mode", val);
  return true;
}

}  // namespace deckback
