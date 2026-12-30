# UI Languages and Regional Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wardly's UI in en/de/fr/it/es/pt with a flag+code language selector, and per-user language and date format saved in the profile.

**Architecture:** next-intl without locale routing. `i18n/request.ts` resolves the locale per request (profile → cookie → Accept-Language → `en`) and loads `messages/<locale>.json`. Server components use `getTranslations`, client components `useTranslations` under a `NextIntlClientProvider` in the root layout. Dates go through one formatter driven by (locale, date format, ward time zone).

**Tech Stack:** Next.js 16, next-intl 4.x, Prisma 7 + SQLite, node:test (`npm test`), shadcn UI.

**Spec:** [docs/superpowers/specs/2026-12-29-ui-languages-design.md](../specs/2026-12-29-ui-languages-design.md)

## Global Constraints

- UI locales exactly: `en`, `de`, `fr`, `it`, `es`, `pt`. Flags: EN=GB, DE=DE, FR=FR, IT=IT, ES=ES, PT=PT, rendered as inline SVG (no flag emoji).
- Locale order: `user.locale` → cookie `wardly_locale` → `Accept-Language` → `en`.
- `user.locale String?` (null = not chosen); `user.date_format String @default("auto")`.
- Date formats: `auto`, `dd.MM.yyyy`, `dd/MM/yyyy`, `MM/dd/yyyy`, `yyyy-MM-dd`. 24-hour time, except locale `en` with `MM/dd/yyyy` or `auto` (US style) → 12-hour.
- No personal time zone: all date math and display use `ward.time_zone`.
- Ward `content_locale` (en/de) alone still drives hymns, the leading script and calling titles.
- User data (names, task text, agenda items, tags, ward-customized task types/states) is never translated.
- Built-in task types/states (`source: "default"`) render translated.
- Cookie names and lifetimes live in a constants module, never inline (`lib/i18n/constants.ts`).
- Each React component in its own `.tsx`; files stay under ~300–500 lines.
- Church terms follow `messages/GLOSSARY.md`.
- Responsive: check 320px, 390px and desktop for every migrated area in `de` (longest strings).
- Dependencies via npm (`npm install`); `package-lock.json` stays uncommitted. Update `bun.lock` only if Bun is available, otherwise mention it in the PR.

## Review Focus

1. A tampered or stale `wardly_locale` cookie (`xx`, `../de`, empty) → silently falls back; never throws. Test in Task 2.
2. `Accept-Language: pt-BR,pt;q=0.9,en;q=0.8` → `pt`; `zh-CN` → `en`; malformed header → `en`. Test in Task 2.
3. Calendar dates stored as `YYYY-MM-DD` must not shift a day when the server runs in `Pacific/Auckland` or `America/Los_Angeles`. Test in Task 3.
4. A missing key in a non-English file at runtime → English text, no crash. Parity test plus `getMessageFallback` test in Task 1.
5. Long German/French labels in the header and dialogs at 320px → no horizontal page overflow. Browser checks in Tasks 5, 7–12 and 14.

---

### Task 1: next-intl foundation, locale registry, message parity

**Files:**
- Create: `lib/i18n/locales.ts`, `lib/i18n/constants.ts`, `lib/i18n/messages.ts`, `i18n/request.ts`, `messages/{en,de,fr,it,es,pt}.json`, `messages/GLOSSARY.md`, `lib/i18n/messages.test.mjs`
- Modify: `package.json` (dependency + add `lib/i18n/*.test.mjs` to `test`), `next.config.ts` (wrap with `createNextIntlPlugin("./i18n/request.ts")`), `app/layout.tsx` (`<html lang={locale}>`, `NextIntlClientProvider`)

**Interfaces:**
- Produces: `UI_LOCALES = ["en","de","fr","it","es","pt"] as const`; `type UiLocale`; `isUiLocale(v: unknown): v is UiLocale`; `UI_LANGUAGES: { locale: UiLocale; label: string; flag: "GB"|"DE"|"FR"|"IT"|"ES"|"PT" }[]` (labels are endonyms: English, Deutsch, Français, Italiano, Español, Português).
- Produces: `LOCALE_COOKIE_NAME = "wardly_locale"`, `LOCALE_COOKIE_MAX_AGE_SECONDS = 31536000`.
- Produces: `loadMessages(locale: UiLocale): Promise<Messages>` and `englishFallback(key: string, namespace?: string): string` in `lib/i18n/messages.ts`.
- Produces: `i18n/request.ts` default export via `getRequestConfig` returning `{ locale, messages, timeZone, getMessageFallback, onError }`. `timeZone` = session user's ward `time_zone`, else `"UTC"`. `getMessageFallback` uses `englishFallback`; `onError` logs `MISSING_MESSAGE` and does not throw.

- [ ] **Step 1: Write failing tests** in `lib/i18n/messages.test.mjs`:
  - For every locale, the flattened key set equals `en`'s.
  - For every key, the ICU argument names equal `en`'s.
  - No value is an empty string.
  - `englishFallback("save", "common")` returns `en.common.save`; an unknown key returns the dotted key.
- [ ] **Step 2: Run** `npm test` → FAIL (modules missing).
- [ ] **Step 3: Implement.**
  - Run `npm install next-intl@^4.17`.
  - Add the registry, constants, `messages.ts`, `i18n/request.ts` (resolution: cookie → `en` for now; Task 2 replaces it), the plugin wiring and the layout provider.
  - Seed every message file with a `common` namespace (`save`, `cancel`, `delete`, `edit`, `close`, `loading`, `retry`, `saved`, `error`) and `metadata` (`title`, `description`). Move `metadata` in `app/layout.tsx` to `generateMetadata`.
  - Write `GLOSSARY.md`: one table. Rows are the Church terms used in the UI: ward, branch, bishopric, branch presidency, ward council, sacrament meeting, calling, sustaining, release, set apart, ordination, temple recommend, quorum, Relief Society, Young Women, Primary, Sunday School, elders quorum, stake, member, hymn, speaker, prayer. Columns are the six locales, using the Church's published terms.
- [ ] **Step 4: Run** `npm test` → new tests PASS; `npx tsc --noEmit` exits 0; `npm run build` exits 0.
- [ ] **Step 5: Commit** `feat(i18n): add next-intl foundation and message parity test`.

### Task 2: User preference columns and locale resolution

**Files:**
- Create: the migration via `npm run db:migrate -- --name user_locale`, `lib/i18n/resolve-locale.ts`, `lib/i18n/resolve-locale.test.mjs`
- Modify: `prisma/schema.prisma` (`user.locale String?`, `user.date_format String @default("auto")`), `lib/auth/dal.ts` (`getSessionUser` also selects `locale`, `date_format`), `i18n/request.ts`, `lib/i18n/locales.ts`, `docs/DATABASE_SCHEMA.md`

**Interfaces:**
- Produces: `matchAcceptLanguage(header: string | null): UiLocale | undefined` and `resolveLocale(input: { userLocale: string | null | undefined; cookieLocale: string | undefined; acceptLanguage: string | null }): UiLocale`.
- Produces in `lib/i18n/locales.ts`: `DATE_FORMATS = ["auto","dd.MM.yyyy","dd/MM/yyyy","MM/dd/yyyy","yyyy-MM-dd"] as const`, `type DateFormat`, `isDateFormat(v: unknown): v is DateFormat`.

- [ ] **Step 1: Write failing tests:**
  - Profile beats cookie: `{userLocale:"fr", cookieLocale:"de"}` → `fr`.
  - A null profile uses the cookie.
  - Invalid cookies `"xx"`, `"../de"` and `""` fall through to the header.
  - `"pt-BR,pt;q=0.9,en;q=0.8"` → `pt`.
  - `"en;q=0.1, it;q=0.9"` → `it`.
  - `"zh-CN"` → `en`.
  - `"%%%"` → `en`.
  - A stored invalid `userLocale:"klingon"` is ignored.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement** the resolver: parse q-values, compare the primary subtag, and swallow parse errors. Add the schema change and migration, the DAL select, and use the resolver in `i18n/request.ts` with `cookies()` and `headers()`.
- [ ] **Step 4: Run** `npm test` → PASS. Then run `npm run dev:demo`: it must report that existing demo data was preserved, and the migration must apply without data loss.
- [ ] **Step 5: Commit** `feat(i18n): store user locale and date format`.

### Task 3: Date/time formatter

**Files:**
- Create: `lib/i18n/format-date.ts`, `lib/i18n/format-date.test.mjs`, `components/date-format-provider.tsx`, `components/use-format-date.ts`
- Modify: `app/layout.tsx` (wrap children in `DateFormatProvider` with the user's `date_format`, or `auto` when signed out, and the ward time zone)

**Interfaces:**
- Produces:
  - `formatCalendarDate(isoDate: string, opts: { locale: UiLocale; dateFormat: DateFormat; style?: "short" | "long" }): string`. It treats `YYYY-MM-DD` as a calendar day, so the date never shifts with a time zone.
  - `formatInstant(date: Date, opts: { locale: UiLocale; dateFormat: DateFormat; timeZone: string; withTime?: boolean }): string`.
  - `uses12HourClock(locale: UiLocale, dateFormat: DateFormat): boolean`.
- Produces: `useFormatDate(): { calendar(iso: string, style?: "short" | "long"): string; instant(date: Date, withTime?: boolean): string }`. It reads the locale through `useLocale()`, and the date format and time zone from `DateFormatProvider`.

- [ ] **Step 1: Write failing tests:**
  - `formatCalendarDate("2026-12-27",{locale:"de",dateFormat:"auto"})` → `"27.12.2026"`.
  - `fr` with `auto` → `"27/12/2026"`.
  - `en` with `auto` → `"12/27/2026"`.
  - `yyyy-MM-dd` → `"2026-12-27"` for every locale.
  - `de` with `style:"long"` → `"Sonntag, 27. Dezember 2026"`.
  - Run in a child process with `TZ=Pacific/Auckland` and with `TZ=America/Los_Angeles`: the result is the same day.
  - `formatInstant(new Date("2026-12-27T09:05:00Z"),{locale:"de",dateFormat:"auto",timeZone:"Europe/Zurich",withTime:true})` → `"27.12.2026, 10:05"`.
  - `en` with `MM/dd/yyyy` ends in `"10:05 AM"`.
  - `en` with `dd/MM/yyyy` → `"27/12/2026, 10:05"`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** For explicit patterns, reassemble `Intl.DateTimeFormat#formatToParts` output. `auto` uses the locale's numeric date.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(i18n): add locale-aware date formatter`.

### Task 4: Preference actions and sign-in adoption

**Files:**
- Create: `app/profile/actions.ts`, `app/profile/profile.test.mjs`
- Modify: `app/login/verify/route.ts` and `app/login/actions.ts` (wherever a session is created after a successful verification: if `user.locale` is null and the cookie holds a valid locale, save it), and add `app/profile/*.test.mjs` to the `package.json` test script

**Interfaces:**
- Produces: `setLanguage(locale: string): Promise<ActionResult<void>>`.
  - Always sets the cookie, using the constants from Task 1.
  - When signed in, also saves `user.locale`.
  - An invalid locale returns an error result and writes nothing.
  - Not wrapped in `authenticatedAction`, because it must work when signed out.
- Produces: `updateProfile(input: { name: string; locale: string; dateFormat: string }): Promise<ActionResult<void>>`, via `authenticatedAction`.
  - Trims the name, which must be non-blank and at most 100 characters.
  - Validates locale and date format.
  - Updates only the session user's row, sets the cookie, and revalidates the layout.

- [ ] **Step 1: Write failing tests** against a temporary SQLite database (follow the setup in `app/admin/ward/actions.test.mjs`):
  - `setLanguage("de")` when signed in saves `de`.
  - When signed out, it writes nothing to the database.
  - `setLanguage("xx")` is rejected.
  - `updateProfile` rejects a blank name and an unknown date format.
  - It updates only the user's own row; a second user is untouched.
  - Sign-in with cookie `it` and a null profile → the profile becomes `it`.
  - Sign-in with profile `fr` and cookie `it` → stays `fr`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(i18n): save language and profile preferences`.

### Task 5: Language selector with flags

**Files:**
- Create: `components/flag-icon.tsx` (inline SVGs for GB, DE, FR, IT, ES, PT; `aria-hidden`), `components/language-selector.tsx`
- Modify: `components/site-header.tsx` (selector to the left of the account menu), `app/login/page.tsx` and `app/setup/page.tsx` (selector top-right), `messages/*.json` (`languageSelector` namespace)

**Interfaces:**
- Consumes: `UI_LANGUAGES`, `setLanguage`.
- Produces: `<LanguageSelector />`.
  - The trigger shows the flag and the uppercase code (`DE`), with a translated `aria-label` ("Language: Deutsch").
  - The menu lists flag, code and endonym, with the current item checked.
  - On select it calls `setLanguage`, then `router.refresh()`.
  - While pending, the trigger is disabled. On failure it shows the shared error toast.

- [ ] **Step 1: Implement** the components. Header touch targets stay at least `min-h-11`.
- [ ] **Step 2: Browser check** with the check-ui skill and `npm run dev:demo`:
  - Switch to each language on `/login` and after sign-in.
  - After sign-in, the choice survives a reload and a fresh browser context (it is stored in the profile).
  - `<html lang>` updates.
  - No horizontal overflow at 320px in `de` and `fr`.
- [ ] **Step 3: Commit** `feat(i18n): add language selector with flags`.

### Task 6: Profile page

**Files:**
- Create: `app/profile/page.tsx`, `app/profile/profile-form.tsx`
- Modify: `components/site-header.tsx` (a "Profile" item in the account menu, above "Log out"), `messages/*.json` (`profile` namespace)

**Interfaces:**
- Consumes: `updateProfile`, `UI_LANGUAGES`, `DATE_FORMATS`, `formatCalendarDate`.
- Produces: the `/profile` route. The form uses `useAppMutation` like `app/admin/ward/ward-settings-form.tsx`: the draft is kept on failure and a toast shows on success.

- [ ] **Step 1: Implement** the page and form. Each date format option is labelled with today's date in that format (for example `27.12.2026`); `auto` is labelled "Automatic (from language)" plus its example. A note says the ward time zone applies.
- [ ] **Step 2: Browser check:** change name, language and date format, reload, and confirm the values persist. Check the layout at 390px.
- [ ] **Step 3: Commit** `feat(i18n): add profile page`.

### Tasks 7–12: Migrate UI strings by area

Each task follows the same steps; only the files and namespace differ.

| Task | Area | Namespace(s) | Paths |
|---|---|---|---|
| 7 | Login, setup, navigation, session recovery, error pages | `login`, `setup`, `nav`, `session`, `errors` | `app/login/**`, `app/setup/**`, `components/site-header.tsx`, `components/site-navigation.ts`, `components/desktop-navigation.tsx`, `components/mobile-navigation.tsx`, `components/session-recovery-dialog.tsx`, `app/**/error.tsx`, `app/**/not-found.tsx` |
| 8 | Admin | `admin` | `app/admin/**`, `components/ward-time-zone-field.tsx` |
| 9 | Members | `members` | `app/members/**` |
| 10 | Callings | `callings` | `app/callings/**` (calling titles stay in the ward language) |
| 11 | Tasks, including built-in types and states | `tasks`, `taskDefaults` | `app/tasks/**`, plus display of `lib/tasks/*defaults.ts` |
| 12 | Leadership and Sunday meetings | `leadershipMeetings`, `sundayMeetings` | `app/meetings/**` (the leading script stays in the ward language) |

**Interfaces:**
- Consumes: `getTranslations`/`useTranslations`, `useFormatDate`, `formatCalendarDate`, `formatInstant`.
- Server action error messages: actions call `getTranslations()` and return translated strings in the existing `ActionResult` shape, so `useAppMutation` and session recovery stay unchanged.
- Task 11 produces, in `lib/tasks/labels.ts`:
  - `taskTypeName(type: TaskType, t: Translator): string`
  - `taskStateLabel(type: TaskType, state: string, t: Translator): string`

  They translate through `taskDefaults.<type>.name` and `taskDefaults.<type>.states.<state>` only when `type.source === "default"`. Otherwise they return the stored text.

- [ ] **Step 1:** Replace every user-visible literal (text, placeholders, `aria-label`, `title`, toasts, validation errors, `metadata`) with keys in the area namespace. Use ICU plurals for counts, for example `{count, plural, one {# member} other {# members}}`.
- [ ] **Step 2:** Replace display-only `toLocale*`/`Intl.DateTimeFormat` calls in the area with the Task 3 formatter. Leave date math, such as the ward-day calculation, untouched.
- [ ] **Step 3:** Add de/fr/it/es/pt translations using `messages/GLOSSARY.md`.
- [ ] **Step 4 (Task 11 only):** Add tests in `lib/tasks/labels.test.mjs`:
  - The default `temple_recommend` in `de` returns its German name.
  - A ward-override row (whose `source` is not `"default"`) returns the stored name unchanged.
- [ ] **Step 5: Run** `npm test`, `npx tsc --noEmit` and `npx eslint <area paths>`. `npm test` covers the parity test and the existing area tests. Update existing assertions only where they check user-visible English text.
- [ ] **Step 6: Browser check** the area in `de` at 320px, 390px and desktop, and spot-check it in `pt` and `fr`. Expect no visible English leftovers and no overflow.
- [ ] **Step 7: Commit** `feat(i18n): translate <area>`.

### Task 13: Localized emails

**Files:**
- Modify: `lib/email.ts` (login email), `lib/tasks/reminder-email.ts`, `lib/tasks/reminder-service.ts`, `app/login/actions.ts` (pass the recipient's locale), `messages/*.json` (`emails` namespace)
- Test: `lib/tasks/reminder-email.test.mjs`, `app/login/login.test.mjs`

**Interfaces:**
- Produces: `emailLocale(user: { locale: string | null }, ward: { content_locale: string }): UiLocale`, in `lib/i18n/locales.ts`. Order: the user's locale, then the ward content locale, then `en`.
- Uses `createTranslator({ locale, messages })` from next-intl, because cron runs without a request context. Dates use `formatCalendarDate`/`formatInstant` with the recipient's `date_format` and the ward time zone.

- [ ] **Step 1: Write failing tests:**
  - A reminder email for a `de` user with `dd.MM.yyyy` has a German subject and contains `27.12.2026`.
  - A null-locale user in a `de` ward gets German.
  - A null-locale user in an `en` ward gets English.
  - HTML escaping still applies to names.
  - A login email requested from a `fr` cookie with an unknown address is in French.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(i18n): send emails in the recipient's language`.

### Task 14: Documentation and final verification

**Files:**
- Create: `docs/features/languages/README.md`. It covers the selector, the resolution order, the profile, date formats, how to add a language, the glossary, and these limitations:
  - Native date inputs follow the browser locale.
  - User data is not translated.
  - The content language is separate from the UI language.
- Modify: `docs/features/README.md` (index row), `docs/features/ward-settings/README.md` (content language versus UI language), `docs/features/navigation/README.md` (selector and Profile item), `docs/features/login/README.md` (cookie adoption at sign-in)

- [ ] **Step 1: Write** the docs.
- [ ] **Step 2: Run** `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run build`. Only the pre-existing Windows path failure in `npm test` is allowed, and lint must report no new findings.
- [ ] **Step 3: Browser check** the full flow at 320, 390 and 1280 px:
  1. Open `/login` signed out and choose `it`.
  2. Sign in; the profile shows Italiano.
  3. Change to `es` and `yyyy-MM-dd`.
  4. Tasks and the Sunday schedule show Spanish UI and ISO dates.
  5. The ward settings content language is unchanged.
- [ ] **Step 4: Commit** `docs(i18n): document languages and regional settings`.
