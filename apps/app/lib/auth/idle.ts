const LIMIT_MS = 30 * 60_000;
const WARN_BEFORE_MS = 2 * 60_000;

/** The localStorage key every console tab shares. Removing it locks the other open tabs. */
export const LAST_ACTIVITY_KEY = "last_activity";

export function idleState(lastActivity: number, now: number): "active" | "warning" | "idle" {
  const idleFor = now - lastActivity;
  if (idleFor >= LIMIT_MS) return "idle";
  return idleFor >= LIMIT_MS - WARN_BEFORE_MS ? "warning" : "active";
}
