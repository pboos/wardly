import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  CLAIM_USER_ID,
  CLAIM_SESSION_VERSION,
} from "@/lib/auth/constants";
import { verifyJwt } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

// Logout is a POST so other sites cannot sign users out with a link or image.
function sameOriginRequest(req: NextRequest): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = req.headers.get("origin");
  if (!origin) return true; // Non-browser clients carry no ambient cookies.
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// Clear the session cookie and redirect to /login. We build the response
// explicitly (rather than calling `cookies().delete()` + `redirect()`) so the
// Set-Cookie header is reliably attached to the redirect response — otherwise
// the cookie mutation can be dropped and the header stays visible until a
// full reload.
export async function POST(req: NextRequest) {
  if (!sameOriginRequest(req)) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  // Revoke every token of this user, including copies on other devices.
  const session = await verifyJwt(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (session) {
    await prisma.user.updateMany({
      where: {
        id: session[CLAIM_USER_ID],
        session_version: session[CLAIM_SESSION_VERSION],
      },
      data: { session_version: { increment: 1 } },
    });
  }
  // A relative Location keeps the redirect on the origin the browser used, so
  // CSP `form-action 'self'` allows it even when APP_URL names another host.
  const res = new NextResponse(null, {
    status: 303,
    headers: { Location: "/login" },
  });
  res.cookies.set(SESSION_COOKIE_NAME, "", { path: "/", maxAge: 0 });
  return res;
}
