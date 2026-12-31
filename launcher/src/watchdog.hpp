#pragma once
#include <string>
#include <vector>

namespace deckback {

struct Config;

// Runs the engine binary and restarts it on crash, at most max_restarts_per_minute times a minute.
class Watchdog {
 public:
  // `kill_grace_ms` is how long an engine asked to stop may take before it is killed.
  Watchdog(std::string cobalt_bin, std::vector<std::string> args, const Config& cfg,
           int kill_grace_ms = 5000);

  // Runs the supervise loop. Returns the child's final exit code (0 on clean shutdown).
  int run();

  // Async-signal-safe request to stop supervising and terminate the child.
  static void request_shutdown();

 private:
  // Reap `pid`, killing it if it outlives a shutdown request by the grace period.
  int wait_for_exit(int pid);

  std::string cobalt_bin_;
  std::vector<std::string> args_;
  bool restart_on_crash_;
  int max_restarts_per_minute_;
  int kill_grace_ms_;
};

}  // namespace deckback
