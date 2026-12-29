import assert from "node:assert/strict";
import test from "node:test";
import { cronRequestAuthorized } from "./cron.ts";

const request = (authorization) =>
  new Request("http://localhost/api/cron/cleanup-logins", {
    headers: authorization ? { authorization } : {},
  });

test("cron requests fail closed without a configured secret", () => {
  try {
    delete process.env.CRON_SECRET;
    assert.equal(cronRequestAuthorized(request("Bearer undefined")), false);
    assert.equal(cronRequestAuthorized(request()), false);
    process.env.CRON_SECRET = "short";
    assert.equal(cronRequestAuthorized(request("Bearer short")), false);
    process.env.CRON_SECRET = "a-long-enough-cron-secret";
    assert.equal(cronRequestAuthorized(request("Bearer wrong")), false);
    assert.equal(
      cronRequestAuthorized(request("Bearer a-long-enough-cron-secret")),
      true,
    );
  } finally {
    delete process.env.CRON_SECRET;
  }
});
