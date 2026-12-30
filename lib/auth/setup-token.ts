import { createHash, timingSafeEqual } from "node:crypto";

const MIN_SETUP_TOKEN_LENGTH = 16;

function configuredToken(): string | null {
  const token = process.env.SETUP_TOKEN?.trim();
  return token ? token : null;
}

/** Production setup must be protected; elsewhere a configured token is still enforced. */
export function setupTokenStatus(): "required" | "optional" | "missing" {
  const token = configuredToken();
  if (token) {
    return token.length >= MIN_SETUP_TOKEN_LENGTH ? "required" : "missing";
  }
  return process.env.NODE_ENV === "production" ? "missing" : "optional";
}

export function setupTokenMatches(value: unknown): boolean {
  const status = setupTokenStatus();
  if (status !== "required") return status === "optional";
  const digest = (input: string) => createHash("sha256").update(input).digest();
  return timingSafeEqual(digest(String(value ?? "")), digest(configuredToken()!));
}
