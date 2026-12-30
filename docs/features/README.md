# Feature documentation

Start with a feature's overview, then read only the topic relevant to your task.
These documents describe implemented behavior for people and AI agents; source
links identify where to verify details or make changes.

| Feature                 | Overview                                | Read when working on…                                                                                              |
| ----------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Site navigation         | [Overview](navigation/README.md)       | Header links, meeting entry points, mobile menu, and active states                                                   |
| Ward settings           | [Overview](ward-settings/README.md)     | Admin ward name, content language, meeting start time, and time zone                                               |
| Backup and restore      | [Overview](backup/README.md)            | Manual and scheduled backups, folder/NFS/SMB and rclone cloud destinations, encryption, restore safety checks |
| Languages               | [Overview](languages/README.md)         | UI language selector, locale resolution, profile, date formats, email language, adding a language                  |
| Login                   | [Overview](login/README.md)             | Email/code login, session recovery · [Action architecture](login/actions.md)                                                        |
| Member sync             | [Overview](member-sync/README.md)       | LCR page export, sync validation, and troubleshooting                                                              |
| Members                 | [Overview](members/README.md)           | Directory filters, household grouping, member tags, and moved-out membership                                       |
| Callings                | [Overview](callings/README.md)          | LCR report import, member matching, planning variants, candidate filters, and linked tasks                          |
| Tasks                   | [Overview](tasks/README.md)             | [Callings, ordinations and welcomes](tasks/workflows.md) · Quick entry, types, settings, [dates and hiding](tasks/dates.md) · [Sunday email reminders](tasks/reminders.md)                       |
| Leadership meetings | [Overview](leadership-meetings/README.md) | Bishopric/branch presidency and council agendas, recurrence, history, local timers, and follow-up tasks |
| Sunday meetings         | [Overview](sunday-meetings/README.md)   | [Schedule, dates, assignments](sunday-meetings/schedule.md) · [Agenda, ordering, tasks](sunday-meetings/agenda.md) · [Leading mode](sunday-meetings/leading.md) |
| Hymns and ward language | [Overview](hymns/README.md)             | Catalog loading, setup language, refreshing hymns, adding languages                                                |
| Local development       | [Overview](local-development/README.md) | Demo database, fictional fixtures, email-free login, reset and automation                                          |
| Deployment              | [Overview](deployment/README.md), [Raspberry Pi / ARM + Cloudflare Tunnel](deployment/raspberry-pi.md) | GitHub Container Registry publishing, image tags, running Docker images, and ARM board deployment |

## Structure and maintenance

- Each feature gets `<feature-name>/README.md`: purpose, entry points, shared
  concepts, lifecycle, and links to topic documents.
- Small features need only their overview. Split substantial topics by behavior
  or task, rather than by source file or technical layer.
- Topic files cover scope, behavior/rules, a short implementation map, and
  relevant verification. Aim for 50–100 lines; keep overviews shorter.
- Explain invariants, side effects, and limitations that affect changes. Link
  to key source files instead of inventorying every component.
- Update affected documents in the same change as feature behavior, rules,
  data flow, or implementation entry points. Add new features to this index.
- Describe current behavior. Keep proposals and historical plans in
  [docs/plans](../plans/). If documentation and code disagree, verify the
  implementation and correct the documentation as part of the work.
- Link to [database setup](../DATABASE.md), [schema](../DATABASE_SCHEMA.md),
  and [design guidelines](../DESIGN.md) instead of duplicating their rules.
