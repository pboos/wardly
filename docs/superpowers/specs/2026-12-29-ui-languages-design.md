# UI languages and personal regional settings — design

Status: approved 2026-12-29.

## Intent

Wardly's interface is English only. Ward leaders across Europe should use it in
their own language. Each user picks an interface language (English, German,
French, Italian, Spanish, Portuguese) and a date format; both are saved in
their profile and follow them across devices.

## Goals

- Translate every user-facing UI string (pages, dialogs, buttons, validation
  and error messages, toasts, empty states, metadata titles) into `en`, `de`,
  `fr`, `it`, `es`, `pt`.
- Header language selector showing a flag and the 2-letter code (e.g. `DE`),
  also available on the login and setup pages.
- Persist the language per user; anonymous visitors keep it in a cookie.
- New profile page (account menu → Profile) with name, language, date format.
- Login and reminder emails use the recipient's language and date format.

## Non-goals

- Translating user data (member names, task text, agenda items, tag names).
- Personal time zone. The ward time zone keeps deciding "today", meeting
  history and reminder timing for everyone (user decision).
- Changing the ward content language. It still selects hymn catalogs and the
  leading script and stays `en`/`de` only; it is independent of UI language.
- Locale-prefixed URLs.

## Anti-goals

- Inconsistent Church terminology: use the Church's established terms per
  language (e.g. sacrament meeting → *Abendmahlsversammlung*, *réunion de
  Sainte-Cène*, *riunione sacramentale*, *reunión sacramental*, *reunião
  sacramental*; bishopric → *Bischofschaft*, *épiscopat*, *vescovato*,
  *obispado*, *bispado*).
- Layouts that break with longer German/French strings, especially on mobile.
- Any change to meeting dates, reminders or data when the language changes.

## Approaches

1. **next-intl without locale routing (chosen).** Mature App Router library
   (4.x supports Next 16). Works in server and client components, ICU plurals
   and placeholders, date formatting, typed message keys. Locale resolved per
   request from profile/cookie.
2. Home-grown dictionaries: no dependency, but plurals, interpolation and type
   safety would be reimplemented.
3. Locale-prefixed routes (`/de/...`): standard for public sites; for an
   authenticated app it rewrites every route and link for no benefit. Rejected.

## Decided design

- **Locale resolution** per request: signed-in user's `locale` → `wardly_locale`
  cookie → `Accept-Language` best match → `en`.
- **Data:** `user.locale String?` (null = not chosen) and
  `user.date_format String @default("auto")` via a Prisma migration
  (see [DATABASE.md](../../DATABASE.md)). Existing users get null/`auto`.
- **Selector:** dropdown in the site header (and login/setup pages) with a
  small SVG flag + code: EN (United Kingdom flag), DE (Germany), FR (France),
  IT (Italy), ES (Spain), PT (Portugal). Flags are images because Windows does
  not render flag emoji. Selecting saves to the profile when signed in, always
  sets the cookie, then refreshes.
- **Profile page** `/profile`: name, language, date format. Date formats:
  `auto` (from language), `dd.MM.yyyy`, `dd/MM/yyyy`, `MM/dd/yyyy`,
  `yyyy-MM-dd`. Times are 24-hour except English with `MM/dd/yyyy` (12-hour).
- **Formatting:** one shared helper formats dates/times from (locale,
  date_format); existing ad-hoc `toLocaleDateString`/`Intl` calls migrate to it.
- **Messages:** one JSON file per language under `messages/`, namespaced by
  feature (e.g. `members`, `tasks`, `sundayMeetings`). English is the source of
  truth; a test asserts every language has exactly the English key set and
  matching ICU placeholders.
- `<html lang>` reflects the active locale.

## Builder calls (settled after review)

- **Built-in defaults are UI.** Code-defined task types and state labels
  (`lib/tasks/*defaults.ts`) render translated. A ward's own `task_type` rows
  and renamed labels are user data and display as entered. Calling titles stay
  in the ward content language (`en`/`de`), like hymns and the leading script.
- **"Not chosen" is distinct from English.** `user.locale` is nullable. Null
  falls through to cookie → `Accept-Language` → `en`. Choosing a language while
  signed in saves it. On sign-in, a null profile locale adopts the cookie
  language. Admin-created users start null. Emails to null-locale users use the
  ward content language, then `en`.
- **Scope of the date format:** dates and times displayed in the UI and in
  emails. Ward-language content (leading script, sustaining/release wording)
  keeps the ward language's conventions. Native date inputs keep following the
  browser locale; no custom date pickers (documented limitation).
- **Translations:** produced by the builder using the Church's published
  terminology for each language, with a glossary of recurring Church terms kept
  next to the messages so terms stay consistent. The PR asks for native-speaker
  review per language.

## Left to the builder

- Namespace layout, key naming, and order of migrating areas.
- Flag asset source (inline SVGs or a small flag package).
- Exact Accept-Language matching implementation.
- How server actions return translatable errors (keys vs. translated strings),
  provided session-recovery and retry behavior is unchanged.
