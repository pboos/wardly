# Sunday meeting schedule

Scope: the multi-date planner at `/meetings/sunday`. Read the [overview](README.md)
for the shared model and [agenda](agenda.md) for ordering and meeting-type transitions.

## Dates and creation

- The default page contains up to 3 saved meetings before and 12 on/after the
  ward-local current/upcoming Sunday. Rows always display in ascending date order.
- Query parameters are Sunday date strings: `anchor` centers that same 3/12
  window on a date; `before` and `after` return up to 16 saved meetings strictly
  before/after their cursor. Precedence is `before`, then `after`, then `anchor`.
- Invalid cursors are ignored. An empty cursor result with existing history
  falls back to the default page. Paging counts saved meetings, not calendar weeks.
- With no meetings, “Add current Sunday” creates the current/upcoming Sunday.
  Boundary actions appear only on the global first/last page and create exactly
  one Sunday before the earliest or after the latest saved meeting. They do not
  fill gaps between dates. Each mutation calculates the boundary on the server.
- “Open upcoming meeting” uses `/meetings/sunday/upcoming` to select the next
  local meeting and redirect to `/meetings/sunday/YYYY-MM-DD`. Individual date
  links open that path directly. The dated editor opens [leading mode](leading.md).
  The header Meetings menu returns to the schedule.

## Editing and display

- Desktop and mobile share a full-width grid. Bold column headings sit on a muted background
  and stay visible during vertical scrolling. Date stays visible during horizontal scrolling.
  The current/upcoming Sunday has a subtle yellow background and bold text.
  On other dates, types other than sacrament and fast/testimony receive a neutral fill.
- Arrow keys select adjacent cells. Home and End select the first and last cell
  in the row. Enter opens the selected editor or follows a date link.
- Click a person, hymn or meeting type cell to open its picker. Typing from the
  selected cell opens the picker with that text in its search field. Escape
  dismisses the picker and returns focus to the cell.
- Click Information to select it and type to replace its contents. Double-click
  or press Enter to edit the existing text. On a touchscreen, one tap focuses
  the text editor or picker input. Enter or leaving the text field saves,
  Shift+Enter inserts a line break, and Escape discards the edit.
- Cells expose type, leader, organists, music conductors, four hymn slots,
  information, opening/closing prayers, and speakers. Conference rows omit
  local editing. Children's presentations omit speaker editing.
- Hymn/prayer cells resolve a stored `slot` key. Speaker cells show only `talk`
  rows in `program`, in saved order. A talk moved to another section remains
  on the agenda but is absent from schedule speaker cells.
- Hymn buttons open the shared details/schedule modal. Number completion shows
  localized titles; the highlighted choice shows the last recorded date strictly
  before ward-local today across all ward meetings. Enter or tapping selects;
  Escape/Cancel dismisses, errors retain the draft, and saving blocks duplicates.
  Hymn-only fields allow unknown numbers from 1 to 9999 with “title unavailable”.
- For interlude, any nonempty input also offers “Enter to add a musical number”
  as the last suggestion, saving the trimmed text without a person. Hymn matches
  come first; with no catalog match, Enter saves a musical number (including
  unknown numeric input). Empty input saves nothing. Reopening a musical number
  prefills its text. Details and performer names can also be edited on the details
  screen. Opening, sacrament, and closing slots are hymn-only.
  A separate Clear action retains a standard entry’s ID and position.
- People use the shared picker described below. Schedule chips lay out horizontally
  and wrap when needed, with no permanent text input or enclosing input border.
- Removing a speaker clears the person; a topic-only talk stays. Adding a person
  to an existing talk keeps its topic; filling an unused speaker cell appends a talk.
  The grid reserves at least three speaker columns and expands for existing talks.
  Sacrament and ward conference rows offer at least three speaker editors.
  Fast/testimony rows show only saved program talks, with no vacant speaker
  editors.
  Add the first talk through the dated agenda’s Program + → Talk → Add item,
  then choose its speaker. Manually saved talks survive meeting-type changes.
- Ward settings store a validated content locale
  and time zone. Initial setup and [ward settings](../ward-settings/README.md) expose the time zone and sacrament start time;
  [task reminders](../tasks/reminders.md) use these every Sunday independently of
  saved meetings and conference types. Schedule dates display in the user's UI language; [leading mode](leading.md) uses the ward
  content language for its dates and spoken script.

## People picker

The same `SundayPeoplePicker` serves the schedule and details. Its `layout` prop
selects horizontal chips (schedule) or vertical rows (details). Every name has an
× removal button. A + sits beside the last name; empty fields show “+ Add <role>”.
Single-person fields hide + when filled; clicking the name opens the same picker
to replace the assignment. The parent supplies add/remove callbacks
so standard-slot clearing and extra-item deletion retain their existing rules.

Clicking + opens a compact modal with a dimmed background and an autofocus search
input. Partial names show member suggestions; arrow keys change the selection.
Enter adds the selected member. With no match, Enter adds the trimmed free-text
name and the option says “Enter to add a non-member”. A free-text alternative is
also available for partial matches. Default-excluded members appear after regular
matches in a labeled group with muted names and their exclusion tags, and remain
selectable. Exact names rank first within each group, including when excluded.
Each group shows up to eight matches; the free-text alternative follows both.
The Add button supports touch input. Success closes the modal; Escape, Cancel,
or clicking outside dismisses the draft. Save errors keep the draft for retry;
pending state blocks duplicate submissions. IME composition Enter does not save.

## Assignment history

History is derived from all saved member-linked talk/prayer items in the ward,
independent of the selected meeting or schedule page. Free-text people have no
member history. Member read models carry `is_moved_out` rather than the former
status string; history still includes all ward members. “Last” is the latest date before ward-local today; “next” is the
earliest date on/after today. The details view and person picker can use this data.
The dated agenda editor exposes **Assignment history** beside Leading mode.
Its modal shows separate prayer and talk lists, each sorted by its latest saved
assignment across all dates, including future bookings. With several future
assignments, the furthest date controls the rank. Dates on or after ward-local
today carry an Upcoming badge. Tied dates sort by displayed name, then member ID.

The lists include only current members without any Exclude by default tag.
A searchable member dropdown filters both lists to the selected member. Its
choices include only eligible current members, including those with no history.
Select All members to restore both lists. The shared toggle starts off, hiding
members with no recorded assignment independently in each list. Turning it on
places them first with “Never recorded”. “Never recorded” means no saved member-linked item
for that category, not a claim about participation outside Wardly. Free-text
names cannot contribute to a member's history. Opening and closing the modal
does not navigate or save editor drafts. The underlying picker history still
contains moved-out and default-excluded members and retains its last/next rules.

## Implementation map

| Responsibility | Entry point |
| --- | --- |
| Paging queries, batched item loading, history | [loaders.ts](../../../lib/sunday-meetings/loaders.ts) |
| Page limits, cursor validation, boundary/display flags | [schedule.ts](../../../lib/sunday-meetings/schedule.ts) |
| Calendar arithmetic and creation defaults | [calendar.ts](../../../lib/sunday-meetings/calendar.ts), [meeting-service.ts](../../../lib/sunday-meetings/meeting-service.ts) |
| Schedule layout and keyboard navigation | [sunday-schedule-view.tsx](../../../app/meetings/sunday/sunday-schedule-view.tsx), [table row](../../../app/meetings/sunday/sunday-schedule-table-row.tsx), [grid](../../../app/meetings/sunday/sunday-schedule-grid.tsx), [cell interaction](../../../app/meetings/sunday/sunday-schedule-cell.tsx) |
| Shared editors and slot lookup | [people picker](../../../app/meetings/sunday/sunday-people-picker.tsx), [picker modal](../../../app/meetings/sunday/sunday-person-picker-dialog.tsx), [hymn editor](../../../app/meetings/sunday/sunday-hymn-picker.tsx), [slots.ts](../../../lib/sunday-meetings/slots.ts) |
| Detail history modal | [modal](../../../app/meetings/sunday/sunday-assignment-history-dialog.tsx), [category list](../../../app/meetings/sunday/sunday-assignment-history-list.tsx) |
| History calculation | [history.ts](../../../lib/sunday-meetings/history.ts) |

## Verification

`npm test` includes `schedule.test.mjs`, `history.test.mjs`, and `slots.test.mjs`.
For UI changes check empty schedules, both paging boundaries, ward-local dates,
Enter/Escape hymn selection, title completion, last-sung dates, musical-number creation, modal autofocus/dismissal, member/free-text Enter selection,
chip removal, pending/error states, sticky headings and dates, inline text save/cancel,
type-to-open, touch input focus, and focus restoration after Escape.
Run the [grid interaction check](../../../scripts/check-sunday-schedule.mjs) against
the local demo with the [check-ui runner](../../../.agents/skills/check-ui/SKILL.md).
It exercises type-to-replace, inline editing, rapid picker switching, and touch focus.
`sunday-person-choices.test.mjs` checks member matching and non-member choices.
