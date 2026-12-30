"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { sanitizeRedirect, verifyRouteTarget } from "@/lib/auth/redirect";
import {
  generateToken,
  generateCode,
  isExpired,
  sha256,
  hashCode,
  verifyHashCode,
} from "@/lib/auth/tokens";
import { sendLoginEmail } from "@/lib/email";
import { createSession } from "@/lib/auth/session";
import { deleteExpiredLogins } from "@/lib/auth/cleanup";
import { LOCAL_LOGIN_CODE, MAX_LOGIN_ATTEMPTS } from "@/lib/auth/constants";
import { localAuthBypassEnabled } from "@/lib/auth/local-development";
import { adoptLocaleCookieOnSignIn } from "@/lib/i18n/sign-in-locale";
import type { Messages } from "@/lib/i18n/messages";
import { emailLocale, isUiLocale, type UiLocale } from "@/lib/i18n/locales";
import {
  getRequestLocalePreference,
  getServerTranslator,
} from "@/lib/i18n/server-translator";

export type LoginState =
  | { status: "idle" }
  | { status: "email_sent"; email: string }
  | { status: "error"; message: string };

// The person requesting the code sits at this browser, so its language beats the ward default.
async function loginEmailLocale(user: {
  locale: string | null;
  ward: { content_locale: string };
}): Promise<UiLocale> {
  if (isUiLocale(user.locale)) return user.locale;
  return (await getRequestLocalePreference()) ?? emailLocale(user, user.ward);
}

async function loginError(key: keyof Messages["login"]): Promise<LoginState> {
  const t = await getServerTranslator("login");
  return { status: "error", message: t(key) };
}

// Step 1: user submits their email.
export async function requestLogin(
  state: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const localLogin = localAuthBypassEnabled();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const redirect = sanitizeRedirect(String(formData.get("redirect") ?? ""));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return loginError("invalidEmail");
  }

  await deleteExpiredLogins(); // lazy cleanup

  const user = await prisma.user.findUnique({
    where: { email },
    include: { ward: { select: { content_locale: true } } },
  });

  if (user) {
    const token = generateToken();
    const code = localLogin ? LOCAL_LOGIN_CODE : generateCode();
    const codeHash = await hashCode(code, user.id);
    // upsert because login PK is user_id (one active login per user)
    await prisma.login.upsert({
      where: { user_id: user.id },
      create: {
        user_id: user.id,
        token_hash: sha256(token),
        code_hash: codeHash,
        redirect_path: redirect,
      },
      update: {
        token_hash: sha256(token),
        code_hash: codeHash,
        attempts: 0,
        created_at: new Date(),
        redirect_path: redirect,
      },
    });
    try {
      if (!localLogin) {
        await sendLoginEmail({
          to: user.email,
          name: user.name,
          token,
          code,
          locale: await loginEmailLocale(user),
        });
      }
    } catch {
      // Log server-side; still tell the user "email sent" to avoid leaking.
    }
  }

  // Identical response whether or not the user exists.
  return { status: "email_sent", email };
}

// Step 2: user enters the code.
export async function verifyCode(
  state: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const localLogin = localAuthBypassEnabled();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const code = String(formData.get("code") ?? "")
    .trim()
    .toUpperCase();
  if (!email || !code) {
    return loginError("codeRequired");
  }

  await deleteExpiredLogins();

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return loginError("invalidCode");

  const login = await prisma.login.findUnique({ where: { user_id: user.id } });
  if (!login) return loginError("invalidCode");

  if (isExpired(login.created_at)) {
    await prisma.login.deleteMany({ where: { user_id: user.id } });
    return loginError("codeExpired");
  }

  if (
    (!localLogin && code === LOCAL_LOGIN_CODE) ||
    !(await verifyHashCode(login.code_hash, code, user.id))
  ) {
    await prisma.login.update({
      where: { user_id: user.id },
      data: { attempts: { increment: 1 } },
    });
    // If this was the MAX_LOGIN_ATTEMPTS-th attempt, wipe all login rows for this user.
    if (login.attempts + 1 >= MAX_LOGIN_ATTEMPTS) {
      await prisma.login.deleteMany({ where: { user_id: user.id } });
      return loginError("tooManyAttempts");
    }
    return loginError("incorrectCode");
  }

  // Success: delete the login row and issue a session.
  const target = verifyRouteTarget(login);
  await prisma.login.delete({ where: { user_id: user.id } });
  await createSession({
    id: user.id,
    email: user.email,
    name: user.name,
    ward_id: user.ward_id,
  });
  await adoptLocaleCookieOnSignIn(user.id);
  redirect(target);
}
