"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useTranslations } from "next-intl";
import { LoginCodeInput } from "./login-code-input";
import { requestLogin, verifyCode, type LoginState } from "./actions";

const REMEMBERED_EMAIL_KEY = "wardly:remembered-email";

function saveRememberedEmail(email: string, remember: boolean) {
  try {
    if (remember) localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
    else localStorage.removeItem(REMEMBERED_EMAIL_KEY);
  } catch {
    // Storage may be unavailable; remembering an email must not block login.
  }
}

export function LoginForm({
  redirect,
  localCode,
}: {
  redirect: string;
  localCode?: string;
}) {
  const t = useTranslations("login");
  const [{ email, rememberEmail }, setEmailPreference] = useState({
    email: "",
    rememberEmail: false,
  });
  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY);
      if (savedEmail !== null) {
        // Restore browser-only preferences after hydration.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setEmailPreference({ email: savedEmail, rememberEmail: true });
      }
    } catch {
      // Keep the form usable when browser storage is blocked.
    }
  }, []);

  const submitting = useRef(false);
  const [state, dispatch, pending] = useActionState<LoginState, FormData>(
    async (prev, fd) => {
      try {
        if (prev.status === "email_sent") return await verifyCode(prev, fd);
        return await requestLogin(prev, fd);
      } finally {
        submitting.current = false;
      }
    },
    { status: "idle" },
  );

  const showCode = state.status === "email_sent";
  const errorMessage = state.status === "error" ? state.message : undefined;

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-2xl">{t("title")}</CardTitle>
        <CardDescription>
          {localCode
            ? t("localDescription", { code: localCode })
            : showCode
              ? t("codeDescription")
              : t("emailDescription")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          action={dispatch}
          className="w-full"
          onResetCapture={(event) => {
            // React resets action forms; keep the controlled browser preference.
            event.preventDefault();
            event.stopPropagation();
          }}
          onSubmit={(event) => {
            if (submitting.current || pending) {
              event.preventDefault();
              return;
            }
            if (!showCode) {
              const submittedEmail = new FormData(event.currentTarget).get("email");
              if (typeof submittedEmail === "string") {
                saveRememberedEmail(submittedEmail, rememberEmail);
              }
            }
            submitting.current = true;
          }}
        >
          <input type="hidden" name="redirect" value={redirect} />
          <FieldGroup>
            {!showCode && (
              <Field data-invalid={!!errorMessage}>
                <FieldLabel htmlFor="email">{t("email")}</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  name="email"
                  value={email}
                  onChange={(event) => {
                    const email = event.target.value;
                    setEmailPreference({ email, rememberEmail });
                    if (rememberEmail) saveRememberedEmail(email, true);
                  }}
                  required
                  autoFocus
                  autoComplete="email"
                  placeholder="you@example.com"
                  aria-invalid={!!errorMessage}
                />
                {errorMessage && <FieldError>{errorMessage}</FieldError>}
              </Field>
            )}

            {!showCode && (
              <Field orientation="horizontal">
                <Checkbox
                  id="remember-email"
                  checked={rememberEmail}
                  onCheckedChange={(checked) => {
                    const rememberEmail = checked === true;
                    setEmailPreference({ email, rememberEmail });
                    saveRememberedEmail(email, rememberEmail);
                  }}
                />
                <FieldLabel htmlFor="remember-email">{t("rememberEmail")}</FieldLabel>
              </Field>
            )}

            {showCode && (
              <>
                <p className="text-sm text-muted-foreground">
                  {localCode
                    ? t("localCodeHint", { code: localCode, email: state.email })
                    : t("codeSentHint", { email: state.email })}
                </p>
                <input type="hidden" name="email" value={state.email} />
                <Field data-invalid={!!errorMessage}>
                  <FieldLabel htmlFor="code">{t("code")}</FieldLabel>
                  <LoginCodeInput pending={pending} />
                  {errorMessage && <FieldError>{errorMessage}</FieldError>}
                </Field>
              </>
            )}

            <Button type="submit" className="w-full" disabled={pending}>
              {showCode ? t("verify") : t("submit")}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
