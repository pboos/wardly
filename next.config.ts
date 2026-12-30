import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Fail at startup/build if the development login is accidentally enabled.
// Keep config self-contained: the Docker runner does not copy application sources.
if (
  process.env.LOCAL_AUTH_BYPASS === "true" &&
  process.env.NODE_ENV !== "development"
) {
  throw new Error("LOCAL_AUTH_BYPASS is only allowed in development.");
}

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

// Baseline policy that does not restrict scripts/styles (that would need
// per-request nonces); it blocks framing, plugins, <base> and foreign form targets.
const contentSecurityPolicy = [
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  ...(process.env.NODE_ENV === "production"
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000; includeSubDomains",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withNextIntl(nextConfig);
