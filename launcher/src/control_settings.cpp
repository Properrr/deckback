#include "control_settings.hpp"

#include "config_store.hpp"
#include "json.hpp"

namespace deckback {
namespace {

constexpr std::string_view kNote =
    "Off stops the trackpads moving the selection. This needs Deckback's Steam controller layout: "
    "if a trackpad still moves it, close Steam and run the install command again.";

json::Value option(std::string_view value, std::string_view label) {
  return json::Value::object(
      {{"value", json::Value(std::string(value))}, {"label", json::Value(std::string(label))}});
}

}  // namespace

ControlSettings::ControlSettings(ConfigStore* store, bool trackpads_off)
    : store_(store), trackpads_off_(trackpads_off) {}

std::string ControlSettings::osd_model_json() const {
  using json::Value;
  const Value row =
      Value::object({{"key", Value(std::string("trackpads"))},
                     {"label", Value(std::string("Trackpads"))},
                     {"kind", Value(std::string("combo"))},
                     {"ns", Value(std::string("ctl"))},
                     {"value", Value(std::string(trackpads_off_ ? "off" : "on"))},
                     {"options", Value::array({option("on", "On"), option("off", "Off")})}});
  return json::dump(
      Value::object({{"rows", Value::array({row})}, {"note", Value(std::string(kNote))}}), -1);
}

bool ControlSettings::apply_action(std::string_view action) {
  constexpr std::string_view kPrefix = "ctl.trackpads=";
  if (action.substr(0, kPrefix.size()) != kPrefix) return false;
  const std::string_view val = action.substr(kPrefix.size());
  if (val != "on" && val != "off") return false;
  const bool off = val == "off";
  if (off == trackpads_off_) return false;
  trackpads_off_ = off;
  if (store_) store_->set_bool("disable_trackpads", off);
  return true;
}

}  // namespace deckback
