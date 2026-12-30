import "server-only";
import {
  LOGIN_REQUEST_LIMIT,
  LOGIN_REQUEST_WINDOW_MS,
} from "@/lib/auth/constants";

// In-process limiter: Wardly runs as a single server process with SQLite.
// Keyed by email rather than client IP because forwarded IP headers are
// client-controlled unless a trusted proxy rewrites them.
const requests = new Map<string, number[]>();
const MAX_TRACKED_KEYS = 10_000;

function prune(now: number) {
  for (const [key, times] of requests) {
    const recent = times.filter((t) => now - t < LOGIN_REQUEST_WINDOW_MS);
    if (recent.length) requests.set(key, recent);
    else requests.delete(key);
  }
}

/** Records a login-code request and returns false when the email is over its limit. */
export function allowLoginRequest(email: string, now = Date.now()): boolean {
  if (requests.size >= MAX_TRACKED_KEYS) prune(now);
  const recent = (requests.get(email) ?? []).filter(
    (t) => now - t < LOGIN_REQUEST_WINDOW_MS,
  );
  if (recent.length >= LOGIN_REQUEST_LIMIT) {
    requests.set(email, recent);
    return false;
  }
  recent.push(now);
  requests.set(email, recent);
  return true;
}
