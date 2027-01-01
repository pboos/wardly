# Callings

All signed-in users in a ward can open **Callings** at `/callings` and edit its shared
plans. On desktop the page and toolbar stay in place. Scroll horizontally or
vertically inside the [chart](../../../app/callings/organisation-chart.tsx), or
use the arrows and **Jump to organisation**. The member list scrolls separately.
The plan tabs stay in one row at a fixed height. If they exceed the available
width, scroll sideways or use the arrow keys to move between plans.
The Bishopric sits above the organisation cards. Each card shows the presidency
first, then its classes, quorums or other subgroups under separate headings.
The card headers and the Tasks picker share the same organisation colours.

**Current** shows the latest confirmed import plus calls and releases recorded
through Tasks. The badge at the right shows time
since sustaining. A multiplier counts a person's assignments in the selected view.
Backgrounds and labels distinguish proposals from current assignments.

## Replace the current roster

1. In [LCR Organizations](https://lcr.churchofjesuschrist.org/mlt/orgs?lang=eng),
   choose **Print**, select your unit and check **Callings**. **Members** is
   optional. Save all pages as one English or German PDF with selectable text.
2. Choose **Import PDF**. Check the printed unit against the destination ward.
   Wardly checks headings, pages and row counts but cannot verify the unit against
   an LCR identifier or detect every omitted section.
3. Check the matches. Only a unique full name in the current ward directory matches
   automatically, ignoring case and whitespace. Match each unresolved row by hand
   or skip it individually. Check the position mapping, especially custom titles.
4. Review additions, removals and effects on variants, then confirm. Skipped rows
   are omitted from the replacement, so an old assignment can disappear. At least
   one person must match. A stale preview requires a fresh comparison.

The browser [reads the PDF](../../../lib/callings/pdf.ts) and
[matches rows](../../../lib/callings/import.ts). Only mapped positions, ward member
IDs and sustained dates go to the server. Empty positions remain vacant. Imports
never create members. The [catalogue](../../../lib/callings/catalog.ts) maps report
labels to [Tasks roles](../../../lib/tasks/calling-details.ts). Starred custom
titles keep the organisation and subgroup from the report. Previously imported
positions stay as saved until a confirmed reimport. A change of group appears
as a removal and addition in the comparison. Repeated bishopric
listings are omitted. Only the priests quorum president mirrors the bishop. That
row has no separate assignment, count or task.

## Plan a change

- Start a named variant for this year or next year, optionally copying another
  variant's changes, memos and prayer flags. Task links stay with the original.
- Select **Changes only** beside **Hide vacancies** to see each proposed call
  or release once, grouped by organisation. Search still works. The chart labels
  conflicts and fulfilled proposals that remain in the variant for review.
- To delete a variant, select its tab, choose the trash icon and confirm **Delete variant**.
  This permanently removes that plan and its notes for the whole ward and returns
  you to **Current**. Current callings, other variants and linked tasks stay intact.
- Select a position to filter candidates. **Without a calling**, **Already serving**
  and **Hidden** collapse independently. People with default exclusion tags appear
  only in **Hidden**, which starts collapsed. Search and eligibility apply to all
  three groups.
- The list shows each member's age on the right with a `y` suffix or **Age unknown** when
  their birth date is missing. It omits moved-out members and children turning
  under 12 in the displayed year. **Current** uses the ward's calendar year.
  Next-year variants include youth turning 12 next year.
- Use **+** on an organisation to preselect it, or use **Add calling** to choose
  any organisation. Keep **Organisation level** or select an available class,
  quorum or subgroup. Pick a listed role or enter a **Custom title** at either
  level, then choose a member. Use **Other Callings** for ward-wide roles that
  have no other organisation.
- The planning year determines the age each person turns that year. For January
  planning choose next year, even in November or December. Youth presidencies use
  the 12–13, 14–15 and 16–18 groups. Advisers use adult rules. See
  [Aaronic Priesthood](https://www.churchofjesuschrist.org/study/manual/general-handbook/10-aaronic-priesthood?lang=eng)
  and [Young Women](https://www.churchofjesuschrist.org/study/manual/general-handbook/11-young-women?lang=eng).
  These filters use directory birth dates and gender. Age 18 overlaps with adult
  roles. Leaders must verify ordination and individual transitions.
- A replacement records a release and a call separately. Reset either change to
  remove it from the plan. Identical vacancies are interchangeable. A release
  always targets one member. The [projection](../../../lib/callings/projection.ts)
  applies pending changes over the latest roster. Fulfilled changes and conflicts
  stay visible for review. An unexpected replacement never inherits a release.
- In a variant, drag to plan instead of clicking. Drop a member from the list on a
  calling to propose them; an existing holder gets a release. Drag a calling onto
  another to move that person, or hold Ctrl or Alt while dropping to keep the
  original calling. Drag a calling onto the member list to reset its change or
  propose releasing the holder. Callings with a pending change and mirrored rows
  are not drop targets, and ineligible targets stay unhighlighted. A move sends one
  atomic `batch` command, so a failed step rolls back the whole drop. Member
  dragging needs the desktop layout; on touch, hold a calling briefly before
  dragging. Clicking stays available as the keyboard path. See the
  [drop rules](../../../app/callings/drag-drop.ts) and
  [drag provider](../../../app/callings/drag-plan-provider.tsx).
- Add a memo, mark a change for prayer, or assign a [task](../tasks/workflows.md#calling)
  to a ward user. Follow the link to manage it in Tasks. Resetting a change leaves
  the task intact and disconnects it from the roster.

## Complete a calling or release

Marking a linked task **Done** [updates Current](../../../lib/callings/calling-task.ts)
for every variant and removes just that change from its original variant.
A release vacates the named member's seat. A call fills a matching vacancy or
adds a seat. Complete the release first for a position with only one holder.
If the task no longer matches the plan or the roster conflicts, the task stays
open for review. When an import already reflects the change, completing the task
keeps the imported assignment and date.

Tasks created directly in Tasks also update Current when the ward member and
[position](../../../lib/callings/standalone.ts) are unambiguous. A release must
match one of that member's current assignments. Standalone tasks leave proposals
in place for review. If Wardly cannot identify the position, it completes the
task and shows a notice without changing Current. Reopen it to add details.

For a new assignment, the sustaining date comes from a linked sustaining agenda
item dated today or earlier. Otherwise it stays blank until import. Reopening a
task does not undo or repeat a recorded change. Tasks disconnected by resetting
a proposal or deleting a variant leave Current unchanged.

## Translation

The board, organisation chart, member picker, import, and review dialogs use the
`callings` [message namespace](../../../messages/en.json) in the user's UI
language. Workflow statuses (call, release, conflict, fulfilled), counts (ICU
plurals), age ranges, and tenure use translated messages; sustaining and birth
dates use the user's date format. Plan validation throws `PlanError` with a
message key, which the [action](../../../app/callings/actions.ts) translates via
`callings.errors`. The [PDF parser](../../../lib/callings/pdf.ts) throws
`CallingReportError` with a key and page number, which the import dialog
translates via `callings.import.errors`. Calling titles, organisation and group
names, and member names are ward content and are never translated. Task states
shown on a change come from Tasks and use the same [built-in label translation](../tasks/README.md#translation).

## Implementation and verification

The [page](../../../app/callings/page.tsx) loads ward data for the
[board](../../../app/callings/organisation-board.tsx). The
[service](../../../lib/callings/service.ts) checks ward membership, eligibility and
the shared revision inside each write transaction. See the [schema](../../DATABASE_SCHEMA.md#calling-plans)
and [database setup](../../DATABASE.md). Run `npm test` for parser, eligibility,
reconciliation, task and ward isolation checks. Use [demo mode](../local-development/README.md)
with fictional members to exercise imports and changes safely.
