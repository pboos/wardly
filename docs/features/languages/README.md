# Languages and regional settings

The UI and emails are available in English (`en`), Deutsch (`de`), Français (`fr`),
Italiano (`it`), Español (`es`) and Português (`pt`). Each user picks a UI language and a
date format; the ward [content language](../ward-settings/README.md) is a separate
setting. Wardly uses next-intl without locale routing: URLs never contain a locale.

## Selector and profile

- The [language selector](../../../components/language-selector.tsx) shows a flag
  and a 2-letter code (`DE`). It sits in the header and top-right on login and setup;
  see [navigation](../navigation/README.md). Choosing a language sets the
  `wardly_locale` cookie and, when signed in, the profile language.
- `/profile` (account menu → Profile) edits name, language and date format.
  Saving also rewrites the cookie.
- Flags are inline SVGs ([FlagIcon](../../../components/flag-icon.tsx)), no emoji.
  Portuguese is Brazilian (pt-BR, the Church's standard) but shows the Portugal flag;
  `<html lang>` and email `lang` use `pt-BR` ([htmlLang](../../../lib/i18n/locales.ts)).
  German uses Swiss Standard German spelling (`ss` instead of `ß`, «guillemets») with the
  official Church terms of the German General Handbook, shows the Germany flag and uses `de-CH`
  for `<html lang>` and email `lang`.

## Locale resolution

[i18n/request.ts](../../../i18n/request.ts) resolves each request through
[resolveLocale](../../../lib/i18n/resolve-locale.ts):

1. The user's `locale` column (null = not chosen).
2. The `wardly_locale` cookie (an unknown or tampered value is ignored).
3. `Accept-Language`, by quality, primary subtag only (`pt-BR` → `pt`).
4. `en`.

At sign-in, a valid cookie is saved to a profile that has no language yet
([login](../login/README.md)). The time zone is always the ward's `time_zone` (`UTC`
when signed out); users have no time-zone setting. Cookie name and lifetime live in
[lib/auth/constants.ts](../../../lib/auth/constants.ts), with the other cookie names.

## Date formats

[DATE_FORMATS](../../../lib/i18n/locales.ts): `auto`, `dd.MM.yyyy`, `dd/MM/yyyy`,
`MM/dd/yyyy`, `yyyy-MM-dd`. `auto` follows the locale. Time is 24-hour, except `en` with
`auto` or `MM/dd/yyyy` (12-hour). [format-date.ts](../../../lib/i18n/format-date.ts)
formats stored `YYYY-MM-DD` days without time-zone shifts, instants in the ward
time zone, and stored `HH:mm` times in the user's clock style.

## Built-in text versus ward data

Built-in defaults are UI text and are translated: task types and states, suggested
leadership agenda items, the calling catalogue ([labels.ts](../../../lib/callings/labels.ts)), and labels. Ward-entered data (names, task text, agenda
items, tags, custom types) is shown as entered.

- A built-in state stored or renamed by the ward is not translated.
- An override task type whose name still equals the English default is translated
  ([labels.ts](../../../lib/tasks/labels.ts)).
- Suggested agenda items, once added, are stored in the adding user's UI language.
- The Sunday [leading script](../sunday-meetings/leading.md) and printed hymn content
  follow the ward `content_locale` (en/de), not the UI locale. A musical number without
  text is stored as null and labelled in the viewer's UI language.

## Emails

- Login: profile language, then cookie, then `Accept-Language`, then ward
  `content_locale`, then `en`. Unknown addresses get no email.
- [Reminders](../tasks/reminders.md): `emailLocale(user, ward)` (profile language, then
  ward content language, then `en`), in the recipient's date format and the ward
  time zone.

## Server text

- Actions and route handlers translate with
  [getServerTranslator](../../../lib/i18n/server-translator.ts)(namespace, locale?): the
  explicit locale, else the request's locale, else `en` outside a request (tests).
- Expected action errors throw [ActionError](../../../lib/actions/action-error.ts) with
  translated text. [authenticatedAction](../../../lib/auth/action.ts) returns them as
  `{ ok: false, error }`, so production does not redact them;
  [executeAction](../../../lib/actions/execute-action.ts) rethrows them on the client for
  the caller's toast. Other errors still throw and stay redacted. Setup returns its error
  as form state.

## Messages and glossary

- `messages/{locale}.json`, namespaced; English is the source. [loadMessages](../../../lib/i18n/messages.ts)
  merges English under each locale, so a missing key renders English, never the key.
- [GLOSSARY.md](../../../messages/GLOSSARY.md) lists the Church terms per language.
  German uses informal "du". French puts U+202F (narrow no-break space) before `: ; ! ?`.
- [messages.test.mjs](../../../lib/i18n/messages.test.mjs) (in `npm test`) enforces
  key parity, identical ICU arguments, no empty values and plural forms for counts.

## Adding a language

1. Add the code to `UI_LOCALES` and `UI_LANGUAGES` (endonym, flag) in
   [locales.ts](../../../lib/i18n/locales.ts); add a flag case to FlagIcon if needed.
2. Add `messages/<code>.json` with every key and a loader in
   [messages.ts](../../../lib/i18n/messages.ts).
3. Add a glossary column and run `npm test`. Check the longest strings at 320px.

The ward content language (hymns, leading script) is separate; see
[hymns](../hymns/README.md).

## Limitations

- No native-speaker review yet.
- Native date and time inputs follow the browser locale; the leadership meeting time
  picker shows raw `HH:mm`.
- User data is not translated.
- The content language is separate from the UI language and supports only en/de.
- Unexpected server errors (tampered input, failed loaders) are English and redacted in
  production builds.
- Some pre-existing calling titles are hard-coded in English.
