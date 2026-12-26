# Callings, ordinations and welcomes

Choose the task type and member, complete **Details**, then select an assignee.
The [edit dialog](../../../app/tasks/edit-task-modal.tsx) uses the same fields.
[Task details](../../../lib/tasks/details.ts) determine the available statuses
and which steps appear under [Ward business](../sunday-meetings/agenda.md).
[Task actions](../../../lib/tasks/transition.ts) validate the details, member
and resulting status together before saving.

## Calling

Calling and release tasks start with **Check with organisation** by default.
The [planner](../callings/README.md) fills in the member, organisation, position
and note for either type. Choose a responsible user in the ward. That person
becomes the initial owner and assignee. A linked release keeps the position
details and follows the release workflow. Open a linked task directly with
`/tasks?task=<id>`, including older tasks outside the normal history window.

Marking a [call or release Done](../callings/README.md#complete-a-calling-or-release)
updates Current. A linked task also clears its proposal. For single-holder
roles, complete the release first. A conflict keeps the task open.

For a standalone release, choose a member and their organisation and role.
**Use title only** also works when the title identifies one current assignment
for that member. Include the class or quorum when needed. If a standalone
task lacks a clear match, Wardly completes it and shows a notice. You can
reopen it and add details. Reopening an applied task leaves the roster intact.

Choose a member and an organisation. The colour beside each organisation
matches the [planner chart](../callings/README.md). Tasks created from a plan
keep the organisation even for custom titles. A class or subgroup can appear
in the task title. Quorum, role and **Calling title** are
optional. Type a title directly or choose a role to suggest a [title](../../../lib/tasks/calling-title.ts)
in the ward content language. Changing or clearing a selection keeps a custom
title. **Other Callings** goes straight to the title field. If there is no
title or role, the sustaining script flags the missing title.

For **Young Women**, youth roles can specify the age group. Selecting an adult
presidency role clears the age group.

For **Aaronic Priesthood Quorums**, leave **No specific quorum** for an
adviser or specialist serving all quorums. Choose a quorum to see its youth
leadership roles. The form shows the [sustaining audience](../../../lib/tasks/calling-details.ts).
Wardly uses the selections, never the title text, to determine the audience.
With **No preset role**, the ward votes except for Elders Quorum callings,
which go to the elders quorum. Select the relevant role for an elders quorum
presidency member or a youth leader.

| Calling | Vote | Later sacrament meeting announcement |
| --- | --- | --- |
| Deacons and teachers quorum presidencies, priests quorum assistants, Aaronic quorum secretaries | Their quorum by default | Only after a quorum vote |
| Aaronic quorum advisers and specialists | Ward | No |
| Young Women class presidencies and secretaries | Age group | Yes |
| Elders quorum presidency | Ward | No |
| Other elders quorum roles | Elders quorum | No |
| Remaining listed roles and legacy callings without details | Ward | No |

**Tasks → Settings → Calling** applies to all three Aaronic Priesthood quorums
in the ward or branch. **In the respective quorum** follows the default in
[General Handbook 10.4.1](https://www.churchofjesuschrist.org/study/manual/general-handbook/10-aaronic-priesthood?lang=eng).
**In sacrament meeting** offers one vote under Ward business and skips the
quorum script and later announcement. This local option leaves other roles
and ordinations unchanged.

The [setting](../../../app/tasks/settings/calling-settings.tsx) saves immediately.
The [server](../../../lib/tasks/aaronic-sustaining.ts) applies it to new callings
and unscheduled tasks through **Sustain**. Scheduled tasks and those past
**Sustain** keep the workflow they had when the setting changed.

Stored ward steps keep their own status keys and assignments. If a ward already
uses `announce`, Wardly gives the automatic youth announcement a separate key.

The same rules apply in branches. At **Sustain**, [quorum scripts](../../../app/tasks/quorum-scripts.tsx)
combine active, visible callings for each quorum using the same words and single
vote as the Sunday script. Reading the script leaves statuses unchanged.
After **Set apart** and **Record in LCR**, youth leaders sustained in a quorum or age group have
**Announce in sacrament meeting**. Remove an incompatible scheduled item before
changing a calling's audience.

## Aaronic Priesthood

Youth and adults share **Interview → Sustain in sacrament meeting → Ordain →
Record in LCR → Done**. Use **Ordination year** for the planned ordinance.
The current and next year shortcuts support January plans made in December.
Changing the task due date has no effect on the planned year.

With a birth date on file, Wardly suggests the highest office based on the age
the member turns that year. The minimum ages are 12 for deacon, 14 for teacher
and 16 for priest. Without a birth date, select an office manually. Deacon
includes first conferral. For teacher or priest, choose whether to confer the
priesthood. This changes the proposal and the **Confer & Ordain** step.

Wardly checks the latest birth year when a task enters a sustaining step and
when a leader adds it to a meeting. A corrected birth date can make the saved
office ineligible. The agenda keeps an existing entry with a warning, and the
conducting script replaces the proposal with a reminder to check the task.
Correct the office or planned year in Tasks to restore the proposal.

The [migration](../../../prisma/migrations/20261223120000_task_details/migration.sql)
preserves task IDs. Former adult tasks use priest with first conferral. The year
comes from the scheduled Sunday, due date or creation date, in that order.
Existing title-only adult tasks remain editable until a member is linked.
Custom steps mapped to a ward vote keep that mapping.
Older youth tasks need details before they can appear as new ward votes.
Review pending legacy announcements individually. Where settings conflict,
the unified task type takes precedence. The retired adult key retains the
conflicting values in the database. A custom type using the new welcome key
gets a separate key so its existing tasks keep their original workflow.

## Welcome member

Create the task in Tasks. Enter a name manually if the member record is pending.

| Reason | First step |
| --- | --- |
| Moved into the ward | Obtain membership record |
| Recent convert | Verify baptism and confirmation |

Both continue to **Welcome in sacrament meeting → Done**. Add the ready task
to Ward business and move it to another Sunday as needed. A leader viewing
the old Sunday must reload after a move. **Mark welcomed**
or completing the linked task saves the name and reason on the agenda.
Reopening the task leaves that meeting's welcome intact and unavailable for
rescheduling. Deleting a completed welcome task keeps the saved agenda entry.
Child baptism recognition remains a separate task workflow.
