import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

const MIN_CRON_SECRET_LENGTH = 16;

/** Fails closed when CRON_SECRET is unset or too short to be a real secret. */
export function cronRequestAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || secret.length < MIN_CRON_SECRET_LENGTH) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(
    digest(req.headers.get("authorization") ?? ""),
    digest(`Bearer ${secret}`),
  );
}
