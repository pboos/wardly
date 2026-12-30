"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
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
import { allowLoginRequest } from "@/lib/auth/login-rate-limit";
import {
  isValidEmailAddress,
  normalizeEmailAddress,
} from "@/lib/email-address";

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
  const email = normalizeEmailAddress(formData.get("email"));
  const redirect = sanitizeRedirect(String(formData.get("redirect") ?? ""));
  if (!isValidEmailAddress(email)) {
    return loginError("invalidEmail");
  }
  // Applied to every address, so the response never reveals whether it exists.
  if (!allowLoginRequest(email)) {
    return loginError("tooManyRequests");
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
    if (!localLogin) {
      const locale = await loginEmailLocale(user);
      // Send after responding so SMTP latency does not reveal that the user exists.
      after(async () => {
        try {
          await sendLoginEmail({ to: user.email, name: user.name, token, code, locale });
        } catch {
          // Still tell the user "email sent" to avoid leaking.
        }
      });
    }
  } else {
    // Match the hashing cost of the known-user path to keep timing uniform.
    await hashCode(generateCode(), generateToken());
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
  const email = normalizeEmailAddress(formData.get("email"));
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

  // Reserve the attempt atomically so parallel guesses cannot exceed the cap.
  const reserved = await prisma.login.updateMany({
    where: { user_id: user.id, attempts: { lt: MAX_LOGIN_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (reserved.count === 0) {
    await prisma.login.deleteMany({ where: { user_id: user.id } });
    return loginError("tooManyAttempts");
  }

  if (
    (!localLogin && code === LOCAL_LOGIN_CODE) ||
    !(await verifyHashCode(login.code_hash, code, user.id))
  ) {
    const exhausted = await prisma.login.deleteMany({
      where: { user_id: user.id, attempts: { gte: MAX_LOGIN_ATTEMPTS } },
    });
    if (exhausted.count > 0) {
      return loginError("tooManyAttempts");
    }
    return loginError("incorrectCode");
  }

  // Success: consume the login row exactly once, then issue a session.
  const target = verifyRouteTarget(login);
  const consumed = await prisma.login.deleteMany({
    where: { user_id: user.id, code_hash: login.code_hash },
  });
  if (consumed.count !== 1) {
    return loginError("invalidCode");
  }
  await createSession({
    id: user.id,
    email: user.email,
    name: user.name,
    ward_id: user.ward_id,
    session_version: user.session_version,
  });
  await adoptLocaleCookieOnSignIn(user.id);
  redirect(target);
}
