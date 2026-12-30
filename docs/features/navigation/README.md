# Site navigation

The signed-in header links to Members, Callings, Tasks, Meetings, and Admin.
Meetings contains Sunday, Bishopric, and Ward council. Admin contains Users,
Ward settings, and Sync.

- At `md` and above, Members, Callings, and Tasks are direct links. Meetings and Admin
  each open a dropdown.
- Below `md`, the labeled Menu button opens one flat dropdown. Members, Callings, and Tasks
  come first, followed by labeled Meetings and Admin groups. Rows have a minimum
  height of 44 pixels. The menu fits the viewport and scrolls vertically when needed.
- Active links and desktop section buttons have a visible background. Matching
  requires the exact path or a slash-delimited descendant. Links use
  `aria-current="page"` for exact paths and `aria-current="location"` for descendants.
- Sunday opens the [schedule](../sunday-meetings/schedule.md) at `/meetings/sunday`.
  The schedule's Open upcoming meeting action opens the next local meeting.
- The account button has an accessible name that includes the user's name,
  including when only the avatar is visible. Its menu contains Profile
  (`/profile`: name, [language and date format](../languages/README.md)) and Log out,
  which submits a same-origin POST form to `/logout`.
- The [language selector](../../../components/language-selector.tsx) sits left of
  the account button. It shows the current flag and code (`DE`), has a translated
  name ("Language: Deutsch"), and lists flag, code and endonym with the current
  language checked. Choosing a language calls `setLanguage` (cookie, plus the
  profile when signed in) and refreshes; the trigger is disabled while saving and
  failures show an error toast. The login and setup pages show it top-right.
  Flags are inline SVGs in [FlagIcon](../../../components/flag-icon.tsx).

## Implementation and verification

[SiteHeader](../../../components/site-header.tsx) owns the brand and account menu.
The readonly link/group registry and path matcher live in
[site-navigation.ts](../../../components/site-navigation.ts). It stores message
keys (`labelKey: "nav.members"`), not text; the renderers translate them.
[DesktopNavigation](../../../components/desktop-navigation.tsx) and
[MobileNavigation](../../../components/mobile-navigation.tsx) render that registry
with the shared Radix dropdown components.

Browser checks cover narrow and desktop widths, keyboard opening and dismissal,
link navigation, active states on dated Sunday pages, and vertical scrolling in
short viewports. Header navigation must not cause horizontal page scrolling.

## Home screen icons

[The manifest](../../../app/manifest.webmanifest) supplies regular 192px and 512px
Android icons and a separate 512px maskable icon. [The Apple icon](../../../app/apple-icon.png)
is 180px. Next.js adds the manifest and Apple touch icon links automatically.
The manifest is public through an exact-path exclusion in [the proxy](../../../proxy.ts).
PNG icons use its existing public image exclusion. Opening the installed app still
requires login. Offline use is not supported.

Regenerate the PNGs from [the logo](../../../public/logo.svg) with
`node scripts/export-app-icons.mjs` after installing project dependencies.
[The exporter](../../../scripts/export-app-icons.mjs) uses the existing Sharp installation,
puts the logo on white, and shifts it upward slightly to center its visual weight.
Regular icons use 84% of the canvas width. The maskable icon uses 64% to keep
the artwork inside the central safe circle. The favicon stays separate.
