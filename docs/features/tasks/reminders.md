# Sunday task reminders

Every Sunday, each user with unfinished assigned or owned tasks receives one email with
all those tasks, including future-dated tasks and tasks of disabled types.
A task assigned to and owned by the recipient appears once. Completed tasks,
unassigned tasks without an owner, and users with no unfinished assigned or owned
tasks are excluded.
Conference Sundays send normally; no saved Sunday meeting is required.

## Setup and links

- [Setup](../../../app/setup/page.tsx) requires the sacrament start time (`HH:mm`)
  and an IANA time zone. The searchable picker contains the server runtime's
  supported zones plus UTC and the browser-detected zone, preselected on hydration.
  This is the user's device zone, not the server zone. Both fields are validated
  by the [setup action](../../../app/setup/actions.ts).
- The existing ward `time_zone` also controls Sunday schedule dates. Wards
  created outside setup with no `sacrament_start_time` receive no reminders.
  Signed-in ward users can change these settings under
  [Admin → Ward settings](../ward-settings/README.md). Changes are read on
  subsequent scheduler passes.
- Emails include type/state labels, title, member name, description,
  and due date. Priority is currently omitted. HTML values are escaped; a plain-text version is also sent.
- Each email uses the recipient's language: the profile language, else the ward
  content language when it is a UI language, else English
  ([`emailLocale`](../../../lib/i18n/locales.ts)). The scheduler has no request,
  so the service and renderer build a translator with `createTranslator`
  ([email translator](../../../lib/i18n/email-translator.ts)). Built-in task
  types/states are translated via `taskTypeName`/`taskStateLabel`; ward-renamed
  and custom labels stay as stored. Sunday and due dates use the recipient's
  date format; the meeting time uses their clock style (12-hour only for `en`
  with `auto`/`MM/dd/yyyy`). Wording lives in the `emails.taskDigest` messages;
  HTML escapes each translated string together with its interpolated values.
- “View tasks” opens `/tasks`, using `APP_URL` as the public origin.
  Normal authentication applies and preserves that destination through login.
  Mine filters active and displayed past tasks; past tasks still come from the
  latest 50 ward-wide completed records, so older personal history can be absent.

## Email layout and ordering

HTML reminders use a responsive single-column layout with one card per nonempty
family, in this fixed order:

| Group                        | Types                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------- |
| Temple                       | Full/limited recommends, living endowment and living sealing                     |
| Priesthood                   | Aaronic Priesthood and Melchizedek Priesthood        |
| Callings                     | Callings and releases                                                            |
| Interviews & recommendations | Youth interviews, check-ins, patriarchal blessing and missionary recommendations |
| Children & ordinances        | Child baptism, naming and blessing                                               |
| Other tasks                  | General, custom and unknown types                                                |

Group headings are translated (`emails.taskDigest.groups.<key>`).
Grouping uses stable type keys, so renamed ward defaults retain their family.
Within each family, tasks sort by resolved lifecycle progress descending, then
by type display name A–Z; equal ties retain newest-created-first order. Unknown
states have 0% progress. Completion filtering still uses `completed_at`, so an
unfinished task at a 100% state can appear first. Empty families are omitted.

Tasks show the current assignee name only when assigned to someone other than the
recipient, or **Unassigned** when no assignee exists. Owned tasks assigned to
someone else appear at 50% opacity. Muted headings, badges and status markers
also identify delegated rows in clients that ignore opacity. Self-assigned and
unassigned owned tasks appear at full opacity. Recipient/assignee comparisons use
user IDs, including when names match.

Welcome reminders use the manual name until a member is linked. Once linked,
they show only the member's current name.

Compact rows emphasize member/title, with equally sized type and status badges
together beneath the heading. Status includes a colored marker, label and
percentage; there is no progress bar. Descriptions and due dates appear only
when present. Colors and labels come from resolved ward definitions;
unsupported/non-hex colors use a neutral fallback. The email uses inline styles,
sRGB surface colors and presentation tables rather than shadcn/Tailwind or SVG,
for email-client compatibility. Type labels have Unicode icons based on stable
type keys, with a tag fallback for custom or unknown types. These symbols work
without remote images; their appearance depends on the email client's fonts.
Plain text uses the same icons, groups and ordering. Descriptions contain only
the task's saved text; the renderer adds no generic next-step reminder.
Browser previews do not establish rendering in Gmail, Outlook or Apple Mail.

## Scheduling and operation

[instrumentation.ts](../../../instrumentation.ts) starts a Node-only scheduler
once per process. It checks immediately and 60 seconds after each completed pass.
Production enables it by default; `TASK_REMINDERS_ENABLED=false` disables it,
and `true` opts development in. Build runs and `LOCAL_AUTH_BYPASS=true` never send.
Use an always-running Node server; serverless/suspended instances are unsupported.
No external cron or additional Docker service is needed.

Configure `APP_URL`, `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, and the existing SMTP
port/TLS/from settings in the runtime environment. Docker deployments must pass
these variables into the application container. `.env.example` lists the settings.
The scheduler logs aggregate sent/failed counts and failures without email bodies
or SMTP credentials. Delivery records retain generic errors and attempt counts.

The send window is `[meeting instant − 1 hour, meeting instant)`, allowing catch-up
after a restart until meeting start. There is no later catch-up for missed weeks.
Polling and SMTP delivery introduce latency; this is not an exact-second guarantee.
Time-zone rules handle DST and fractional offsets. Repeated wall times use their
first occurrence; nonexistent wall times skip that Sunday. A meeting shortly
after midnight can have its reminder on Saturday evening.

## Delivery coordination

[Delivery claims](../../../lib/tasks/reminder-delivery.ts) use the unique
`(ward_id, user_id, sunday_date)` key and atomic conditional updates. A worker
claims a five-minute lease, renewed every minute while working. Only its claim
token can finalize or reschedule the delivery. Expired leases can be reclaimed.
Failures retry after 1, 2, 4, 8, then 15 minutes, capped by the meeting start.
Retries reload the current unfinished owned and assigned tasks. SMTP acceptance marks `sent`;
normal polls, concurrent workers, and restarts then skip that week's delivery.
Changing time/zone does not resend an already-sent user/date.

SMTP acceptance and database completion cannot be atomic: a crash between them
can produce a duplicate. A process suspended longer than its lease can also lose
ownership while an SMTP send is in flight. Inbox delivery is not tracked. Delivery
records currently remain until their user/ward is deleted; no automatic retention
cleanup is implemented. All workers must share the same database for coordination.

## Implementation and verification

- [Schedule](../../../lib/tasks/reminder-schedule.ts): pure zone/time validation,
  wall-time resolution and send window.
- [Service](../../../lib/tasks/reminder-service.ts): recipient selection, fresh
  task loading, claims, SMTP handoff, retries and finalization.
- [Scheduler](../../../lib/tasks/reminder-scheduler.ts): process lifecycle and logs.
- [Email](../../../lib/tasks/reminder-email.ts), [grouping](../../../lib/tasks/reminder-groups.ts), [SMTP](../../../lib/email.ts).

`npm test` covers time windows, DST changes, midnight/fractional offsets, escaped
email content, setup validation, weekly deduplication, conference Sundays,
concurrent claims, retries, and stale claim ownership against temporary SQLite.
Also run TypeScript, ESLint on changed files, and the production build.
See [database schema](../../DATABASE_SCHEMA.md) for storage.
