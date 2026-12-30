# Tasks

`/tasks` manages ward tasks, their owners, assignees, members, and lifecycle states.
Use the + beside the filters to add a task. All, Mine, and the type selector
filter unfinished tasks. Each row shows the type icon before the member name
or task title. The name button exposes the task type to screen readers and on hover.
Click or tap anywhere on the row
to open the editor. The star, status, assignee, and actions menu each handle
their own clicks. The status and assignee buttons each have a minimum
44 × 44 pixel target in both layouts. Keyboard users can open the editor
from the task name.

**Group by task type**, beside Settings, switches between compact rows and
collapsible groups. The page remembers this choice in the current browser.
Starred tasks appear once in the first group. Other groups appear alphabetically
by type name and retain the active list's sort order within each group.
Groups use one column on phones and two on wide screens.

**Hidden** and **Past tasks** sit below the list with counts. Each opens
independently when it contains tasks. Hidden shows future-hidden unfinished
tasks. Past lists the latest 50 completed records. Edit [due dates and
hiding](dates.md) in the task editor.

Active tasks starred by the current user sort first. Within starred and unstarred
groups, tasks sort by resolved lifecycle completion percentage, highest first,
then by type display name A–Z. Equal ties retain newest-created-first order.
Each active row has a visible star button beside its name. Stars are personal and
do not change other users' lists or the Mine/type filters. Saving a star revalidates
the page and reorders the list; failures show a toast and leave the saved order.
The button exposes its pressed state, a stable task label, and an action hover title. Stars
survive completion and reopening; past tasks have no star control.
Status edits immediately re-sort the local list. Unknown types/states count as
0%; unknown types sort by their stored type key. Past tasks remain ordered by
completion date, newest first.
The type selector fits the space beside All and Mine. Its dropdown stays within the viewport.
Type labels stay on one line, with ellipsis for names that exceed the available
width; filter controls wrap onto another row on narrow screens.

[Sunday reminders](reminders.md) email each user's unfinished assigned or owned
tasks one hour before the ward's configured sacrament time. The email links to
`/tasks` after normal login. Mine shows active, hidden and recent past tasks that you own or are assigned to.
If someone else is assigned to a task you own, its row appears at 50% opacity
in Mine. An owned task with no assignee appears at full opacity.

## Owner and assignee

The owner stays responsible for the task as its workflow assignee changes.
Creation sets the owner to the initial assignee, or no owner for an unassigned task.
The editor sends only fields changed since it opened. The server merges them
with the latest task in one transaction, so editing a description preserves a
status change saved by another leader. If both leaders edit the same field,
the later save wins. The fields in **Details** save together.

Edit task offers separate **Assignee** and **Owner** selectors. Choose **No owner**
to clear ownership. Owner changes save independently, including alongside a status
change. State-driven reassignment, direct reassignment, completion, and reopening
preserve the owner. Deleting a user clears references to that user.
The list's Assignee column shows the current assignee. Sunday reminders
also include unfinished owned tasks, showing delegated work muted with its current
assignee and identifying unassigned owned tasks. Meeting follow-up tasks use the same
initial ownership rule.

## Calling settings

Under **Tasks → Settings → Calling**, choose where to sustain Aaronic
Priesthood quorum leaders. This saves immediately for the whole ward or
branch. See [calling workflows](workflows.md#calling) for the default,
the sacrament meeting option and how pending tasks change.

## State assignment settings

Each state offers **Keep current**, **Owner**, then ward users. Keep current
preserves the assignee. Owner resolves the task’s stored owner whenever a task
changes into that state, including reopening into it; a task without an owner
becomes unassigned. A fixed user assigns that user when changing status through
the status picker or task editor. Reopening preserves the current assignee for
fixed-user and Keep current policies; only Owner resolves an assignee on reopen.
These policies do not change ownership or apply during task creation. Selecting
the current state again does not apply Owner, preserving manual delegation.
Editing owner and state together uses the newly selected owner. State policies
retain precedence over a separate
assignee selection when the edit also changes state.

Policies live in the existing state-assignment overlay, including automatic types.
[Assignment resolution](../../../lib/tasks/assignment.ts) is shared by server
transitions and optimistic status updates. Apply the additive
`20261128120000_state_assign_owner` migration; existing policies are preserved.

## Quick entry

- Click + or press **N** on this page to open the dialog focused on task-type
  search. The shortcut ignores typing controls, editable content, modifiers,
  composition, repeated key presses, and other open dialogs/menus/pickers.
- Entry progresses through **Task type → Member → Title → Assignee**, focusing
  each field automatically. [Callings, Aaronic Priesthood and welcomes](workflows.md)
  use a Details step in place of Title. For other tasks, types with `showTaskTitle: false` skip Title and
  require a member. Other types allow skipping Member, but then require a title.
- Type to search and use arrows/Enter or click a result. Each selection advances;
  selecting the final assignee (or “Leave unassigned”) creates the task.
  Title uses Enter or Next. Back revisits earlier fields. With a dropdown open,
  Escape or a click elsewhere inside the dialog dismisses the dropdown and
  keeps the draft. Escape with no dropdown open closes the dialog.
- Choosing a type with no title clears any earlier title. Search matches names;
  member/user IDs identify options, including people with identical names.
- Member choices in creation and editing group matches with default-excluded tags
  last, with muted names and explanatory tag badges. These members remain
  selectable. Exact matches rank first within each group; see [members](../members/README.md#member-selectors).
- Saving blocks repeat submissions and dismissal. Errors retain the draft and
  allow retry; success closes the modal, restores focus to +, and revalidates
  the page through the existing server action. Reopening starts a fresh draft.
- Only enabled types can be selected. If none are enabled, + is disabled and
  an explanation appears. Search lists and the dialog have viewport height
  limits and scroll on small screens.

## Initial statuses

Calling and release tasks start with **Check with organisation** (`todo`).
They can also be created from the [Callings planner](../callings/README.md).

Both temple recommend types, youth interviews, and all priesthood types start with **Interview**. This is the display label for
the internal `todo` state: it remains `not_started`, with 0% progress and the
same color and dashed status icon as before. Priesthood workflows have a single
initial Interview step, followed by a sustaining step for Aaronic Priesthood
or Stake interview for Melchizedek Priesthood. Active progress is spaced evenly
across the remaining steps.
Welcome member starts with a preparation step based on the welcome reason.

These are code defaults. Stored ward lifecycle overrides retain their own labels
and steps. Older databases with priesthood tasks or state assignments using the
removed `interview` key need those mapped to `todo` before using the new default
lifecycle (or a development database reset).

## Automatic ordinance and recommendation workflows

See [Callings, ordinations and welcomes](workflows.md) for the task fields,
sustaining audiences, grouped scripts and Sunday announcements. Aaronic
Priesthood uses one workflow for youth and adults. Melchizedek Priesthood
sustainings remain outside Sunday Ward business.

The automatic task catalog also includes these member-oriented workflows:

| Type key                         | Display name                   | Lifecycle                                                                                                        |
| -------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `temple_endowment_living`        | Temple endowment (living)      | Bishop interview → Submit to stake → Stake interview → Submitted to temple → Done                                |
| `temple_sealing_living`          | Temple sealing (living)        | Bishop interview → Submit to stake → Stake interview → Submitted to temple → Done                                |
| `patriarchal_blessing_recommend` | Patriarchal blessing recommend | Bishop interview → Submit in system → Patriarchal blessing → Done                                                |
| `child_baptism`                  | Child baptism                  | Interview → Baptism & confirmation → In front of ward → Record in LCR → Certificate → Done                       |
| `child_naming_blessing`          | Naming and blessing a child    | Prepare child record form → Blessing → Create membership record → Done                                           |
| `missionary_recommendation`      | Missionary recommendation      | Candidate preparation → Bishop interview → Submit to stake → Stake interview → Confirm submitted by stake → Done |

All require a member. Living sealing also shows a task title so the sealing case
can be identified. The child-baptism **In front of ward** state is available to
the Sunday agenda as a member welcome. The child-blessing **Blessing** state is
available as the existing naming-and-blessing agenda item. Adding either item to
an agenda does not advance its task state.

## Type symbols

[TaskTypeIcon](../../../app/tasks/task-type-icon.tsx) maps stable type keys to
Tabler and custom React SVG components, sharing a 24×24 grid, rounded strokes,
and theme color. Calling/release use a briefcase with a bottom-right +/−;
temple recommends use an ID-card outline containing a stepped temple and central
spire. Limited recommends reserve the same bottom-right corner for an L drawn
as a path. Youth interviews use a close-up round face with a short hair tuft,
two eyes, and a subtle smile.
The custom shapes live in [CallingIcon](../../../app/tasks/calling-icon.tsx),
[TempleRecommendIcon](../../../app/tasks/temple-recommend-icon.tsx), and
[YouthInterviewIcon](../../../app/tasks/youth-interview-icon.tsx).
Task keeps its clipboard, priesthood types use a [key](../../../app/tasks/priesthood-key-icon.tsx) with an A for Aaronic Priesthood or an M for Melchizedek, and check-in keeps two speech bubbles. Living temple ordinances use a
church building; patriarchal blessing recommends use a certificate, child
baptisms use a water drop, child blessings use a baby carriage, and missionary
recommendations use a globe. Custom/unknown keys fall back to a tag. Corner
markers have gaps around them and need no background fill.

Symbols appear before task names, in group headings, task details, the creation picker,
the type filter, and settings. Group headings, pickers, details, and settings also
show the type name. Symbols use semantic theme colors. The mapping is defined
in code, with no icon setting or database change.

## Translation

The page, editor, quick entry, filters, dates and settings use the `tasks`
[message namespace](../../../messages/en.json) in the user's UI language. Built-in
type names and state labels live under `taskDefaults.<type>.name` and
`taskDefaults.<type>.states.<key>`; [labels.ts](../../../lib/tasks/labels.ts)
exposes `taskTypeName` and `taskStateLabel`, which take a root translator.
Detail-dependent labels (quorum sustaining, first conferral, welcome reason,
announcement) carry a `label_key`. Built-in states of ward overrides are
translated too, as are override names still equal to the built-in English name.
Renamed overrides, custom types, custom states and states stored in the database
keep their stored label. Dates use the user's date format.
Hide-until errors throw `TaskDateError` with a key under `tasks.dateFields.errors`;
calling conflicts on completion return keys under `tasks.errors`. Organisation,
quorum option, role and age-group names, calling titles and the quorum sustaining
script stay in the ward content language.

## Data and entry points

- [Page](../../../app/tasks/page.tsx) loads ward tasks, members/users, and resolved
  [types](../../../lib/tasks/loader.ts). Types combine code
  [defaults](../../../lib/tasks/defaults.ts) and database overrides/custom types.
- [TasksView](../../../app/tasks/tasks-view.tsx) composes filters, quick entry,
  layout preference, and task list. [AddTaskButton](../../../app/tasks/add-task-button.tsx)
  owns the page shortcut and dialog lifecycle; [NewTaskDialog](../../../app/tasks/new-task-dialog.tsx)
  handles draft/steps/saving; [TaskChoiceStep](../../../app/tasks/task-choice-step.tsx)
  provides searchable keyboard selection.
- [TasksList](../../../app/tasks/tasks-list.tsx) groups visible and hidden tasks
  using the ward date. [TaskRow](../../../app/tasks/task-row.tsx) provides the
  row controls. The list owns optimistic edits and the [edit modal](../../../app/tasks/edit-task-modal.tsx).
- [Star actions](../../../app/tasks/star-actions.ts) validate the authenticated
  user and task ward, then set a desired personal star state idempotently. The
  page returns only the current viewer's `is_starred` boolean.
- [Actions](../../../app/tasks/actions.ts) validate current-user ward ownership,
  enabled type and initial state, member/assignee membership, and title-or-member
  requirements. [Edits and status changes](../../../lib/tasks/transition.ts) validate
  the resolved workflow and save related changes in one transaction. Creation copies the type's duration and initial lifecycle state.
- [Settings](../../../app/tasks/settings/tasks-settings-view.tsx) exposes existing
  type metadata and per-state assignment configuration.

See [database documentation](../../DATABASE.md) and [design guidelines](../../DESIGN.md).

## Verification

Run `bunx tsc --noEmit`, `bunx eslint app/tasks components/ui/combobox.tsx`, and
`npm test`. Interaction checks should cover type-ahead → Enter across every
step, hidden-title types, skipped optional fields, empty/no-match lists, Back,
Escape/focus restoration, failed-save retry, duplicate submission, IME/repeat
keys, disabled types, and shortcut isolation. Check dialog scrolling and filter
wrapping at narrow viewport sizes. Run the [task dialog check](../../../scripts/check-task-dialog.mjs)
with the Check UI runner against the local demo to test mouse and touch dismissal.

Authenticated client actions use the shared [session recovery flow](../login/README.md#session-recovery).
Components bind guarded `actions.ts` functions through `useAppMutation`;
authentication failures retain drafts for explicit retry after login. See the
[shared action architecture](../login/actions.md).

Task assignees use the shared [user picker](../../../components/user-assignee.tsx),
with searchable ward users and No assignee. The same picker appears on leadership
agenda rows. Selections use user IDs, including when users have identical names.
