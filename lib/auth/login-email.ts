import { LOGIN_TTL_MS } from "@/lib/auth/constants";
import { escapeHtml } from "@/lib/escape-html";
import { getEmailTranslator } from "@/lib/i18n/email-translator";
import { htmlLang, type UiLocale } from "@/lib/i18n/locales";

export async function renderLoginEmail(opts: {
  name: string;
  code: string;
  link: string;
  locale: UiLocale;
}) {
  const t = await getEmailTranslator(opts.locale);
  const greeting = t("emails.login.greeting", { name: opts.name });
  const codeIntro = t("emails.login.codeIntro");
  const linkIntro = t("emails.login.linkIntro");
  const expiry = t("emails.login.expiry", { minutes: LOGIN_TTL_MS / 60000 });
  const ignore = t("emails.login.ignore");

  const text = [
    greeting,
    ``,
    `${codeIntro} ${opts.code}`,
    ``,
    linkIntro,
    opts.link,
    ``,
    expiry,
    ``,
    ignore,
  ].join("\n");

  // Translations and names are escaped as a whole, so neither can inject markup.
  const html = `<!doctype html><html lang="${htmlLang(opts.locale)}"><body style="font-family:sans-serif;line-height:1.5">
    <p>${escapeHtml(greeting)}</p>
    <p>${escapeHtml(codeIntro)}</p>
    <p style="font-size:24px;letter-spacing:4px;font-weight:bold">${escapeHtml(opts.code)}</p>
    <p>${escapeHtml(linkIntro)}<br><a href="${escapeHtml(opts.link)}">${escapeHtml(opts.link)}</a></p>
    <p style="color:#666">${escapeHtml(expiry)}</p>
    <p style="color:#666">${escapeHtml(ignore)}</p>
  </body></html>`;

  return { subject: t("emails.login.subject"), text, html };
}
