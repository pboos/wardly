# Task dates and hiding

The task editor supports an optional **Due date** and **Hide until** date.
Both dates use the ward's configured time zone for their day boundary.

## Due dates

The list shows a concise due date on each dated row and omits the year for dates in the current ward year. Unfinished tasks with
a due date before today show **Overdue** in the destructive theme color.
A task due today is not overdue. Completed tasks retain their due date without
an overdue warning. Due dates do not change the existing task sort order.

The editor uses a date input and a **Clear** button. Saving validates real
calendar dates and stores `YYYY-MM-DD`, or null when cleared.

## Hidden tasks

**Hide until** accepts `YYYY-MM-DD` or a positive whole number followed by
`d`, `w`, or `m`. Examples include `5d`, `2w`, and `1m`. Relative values resolve
from today in the ward's time zone when the editor saves. Weeks contain seven
calendar days. Months clamp to the last day of the destination month, so one
month after January 31 is February 28, or February 29 in a leap year.
The editor previews the resolved date and rejects invalid input.

Before the hide-until day, an unfinished task appears in the collapsed
**Hidden** section, accessible beside **Past tasks** at the bottom of the list. Hidden rows show their
visibility date and keep the same edit, status, assignee, and personal star
controls. **Clear** removes the hiding date. A date today or in the past keeps
the task visible. Completed tasks always remain in past tasks.

All, Mine, and type filters apply equally to active and hidden groups. Each group
keeps the existing personal-star, progress, and type-name sort order. The ward
clock refreshes at minute boundaries and when the tab resumes or regains focus,
so overdue labels and visibility update without reloading the page.

Hiding affects only `/tasks`. It does not exclude tasks from Sunday reminders,
meeting suggestions, or other task queries. Due and hide-until dates are
independent and survive completion and reopening.

## Implementation and verification

- [Page](../../../app/tasks/page.tsx) loads all unfinished tasks and the ward time
  zone. [TasksView](../../../app/tasks/tasks-view.tsx) maintains the ward date
  through [useWardToday](../../../app/tasks/use-ward-today.ts).
- [TasksList](../../../app/tasks/tasks-list.tsx) separates active and hidden rows
  after filtering and sorting, including optimistic modal edits.
- [EditTaskModal](../../../app/tasks/edit-task-modal.tsx) and
  [TaskDateFields](../../../app/tasks/task-date-fields.tsx) validate drafts.
  [Date actions](../../../app/tasks/date-actions.ts) validate canonical dates,
  authenticate the current user, and scope writes to their ward. Omitted fields
  are preserved; null clears a field.
- [Date helpers](../../../lib/tasks/dates.ts) reuse the existing calendar helpers.
  Focused date and action tests run through `bun run test`.
- The additive `20261205120000_task_hide_until_date` migration preserves existing
  records. See the [database schema](../../DATABASE_SCHEMA.md).
