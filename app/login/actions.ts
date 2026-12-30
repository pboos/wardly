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
import { allowLoginRequest } from "@/lib/auth/login-rate-limit";
import {
  isValidEmailAddress,
  normalizeEmailAddress,
} from "@/lib/email-address";

export type LoginState =
  | { status: "idle" }
  | { status: "email_sent"; email: string }
  | { status: "error"; message: string };

// Step 1: user submits their email.
export async function requestLogin(
  state: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const localLogin = localAuthBypassEnabled();
  const email = normalizeEmailAddress(formData.get("email"));
  const redirect = sanitizeRedirect(String(formData.get("redirect") ?? ""));
  if (!isValidEmailAddress(email)) {
    return { status: "error", message: "Please enter a valid email address." };
  }
  // Applied to every address, so the response never reveals whether it exists.
  if (!allowLoginRequest(email)) {
    return {
      status: "error",
      message: "Too many login requests. Please wait a few minutes and try again.",
    };
  }

  await deleteExpiredLogins(); // lazy cleanup

  const user = await prisma.user.findUnique({ where: { email } });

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
      // Send after responding so SMTP latency does not reveal that the user exists.
      after(async () => {
        try {
          await sendLoginEmail({ to: user.email, name: user.name, token, code });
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
    return { status: "error", message: "Please enter the code." };
  }

  await deleteExpiredLogins();

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return { status: "error", message: "Invalid or expired code." };

  const login = await prisma.login.findUnique({ where: { user_id: user.id } });
  if (!login) return { status: "error", message: "Invalid or expired code." };

  if (isExpired(login.created_at)) {
    await prisma.login.deleteMany({ where: { user_id: user.id } });
    return {
      status: "error",
      message: "The code has expired. Please request a new one.",
    };
  }

  // Reserve the attempt atomically so parallel guesses cannot exceed the cap.
  const reserved = await prisma.login.updateMany({
    where: { user_id: user.id, attempts: { lt: MAX_LOGIN_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (reserved.count === 0) {
    await prisma.login.deleteMany({ where: { user_id: user.id } });
    return {
      status: "error",
      message: "Too many attempts. Please request a new code.",
    };
  }

  if (
    (!localLogin && code === LOCAL_LOGIN_CODE) ||
    !(await verifyHashCode(login.code_hash, code, user.id))
  ) {
    const exhausted = await prisma.login.deleteMany({
      where: { user_id: user.id, attempts: { gte: MAX_LOGIN_ATTEMPTS } },
    });
    if (exhausted.count > 0) {
      return {
        status: "error",
        message: "Too many attempts. Please request a new code.",
      };
    }
    return { status: "error", message: "Incorrect code." };
  }

  // Success: consume the login row exactly once, then issue a session.
  const target = verifyRouteTarget(login);
  const consumed = await prisma.login.deleteMany({
    where: { user_id: user.id, code_hash: login.code_hash },
  });
  if (consumed.count !== 1) {
    return { status: "error", message: "Invalid or expired code." };
  }
  await createSession({
    id: user.id,
    email: user.email,
    name: user.name,
    ward_id: user.ward_id,
    session_version: user.session_version,
  });
  redirect(target);
}
