import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { verifyJwt } from "@/lib/auth/session";
import {
  SESSION_COOKIE_NAME,
  CLAIM_USER_ID,
  CLAIM_SESSION_VERSION,
} from "@/lib/auth/constants";
import { prisma } from "@/lib/prisma";

// Note: JWT refresh is handled in `proxy.ts` (which can set response cookies),
// not here. The DAL only verifies the token — it never writes cookies, since
// `cookies().set()` is not allowed during Server Component rendering.
export const verifySession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifyJwt(token);
  if (!payload) redirect("/login");
  return { isAuth: true, payload };
});

export const getSessionUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifyJwt(token);
  if (!payload) return null;
  // A changed session_version means the user logged out; older tokens are revoked.
  return prisma.user.findFirst({
    where: {
      id: payload[CLAIM_USER_ID],
      session_version: payload[CLAIM_SESSION_VERSION],
    },
    select: {
      id: true,
      email: true,
      name: true,
      ward_id: true,
      locale: true,
      date_format: true,
    },
  });
});

export const getCurrentUser = cache(async () => {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
});
