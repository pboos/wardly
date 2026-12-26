# Database Setup

This project uses **Prisma ORM** with **SQLite**.

- ORM: [Prisma](https://www.prisma.io/docs/) v7+ (ESM-first `prisma-client` generator + driver adapter).
- Database: SQLite (file-based, `prisma/dev.db` in development).
- Config: `prisma.config.ts` at the project root (replaces the `url` in the `datasource` block).
- Schema: [`docs/DATABASE_SCHEMA.md`](./DATABASE_SCHEMA.md) — the canonical table/field/index reference.
- Client: `lib/prisma.ts` — a singleton `PrismaClient` (uses `@prisma/adapter-better-sqlite3`).

---

## Conventions

- **Table names are singular** (`ward`, `user`, `member`, ...). This applies across code, API routes, and database references.
- Entity primary keys are UUIDs stored as `TEXT` (Prisma `@default(uuid())`);
  join tables can use composite foreign-key primary keys.
- Prisma `DateTime` columns use SQLite `DATETIME` declarations in migrations, with
  `CURRENT_TIMESTAMP` defaults. The Prisma driver handles timestamp serialization.
- Every table has `created_at` and `updated_at` columns.
- Foreign keys use `onDelete: Cascade` (or `Set Null` where noted in the schema) — see [`docs/DATABASE_SCHEMA.md`](./DATABASE_SCHEMA.md).

---

## Environment

The database URL is read from `.env` via `dotenv`. Copy `.env.example` to `.env` and adjust as needed:

```bash
cp .env.example .env
```

`.env.example` is committed to git; all other `.env*` files are gitignored. See [AGENTS.md](../AGENTS.md) for the full environment-variable policy.

---

## Files

| File | Purpose |
|------|---------|
| `prisma/schema.prisma` | The Prisma schema (models, relations, indexes). |
| `prisma.config.ts` | Prisma CLI config — schema path, migrations path, datasource URL. |
| `prisma/migrations/` | Versioned migration files (committed to git). |
| `prisma/dev.db` | The SQLite database file (gitignored, dev only). |
| `generated/prisma/` | The generated Prisma Client (gitignored). |
| `lib/prisma.ts` | The `PrismaClient` singleton used by the app. |

---

## npm scripts

| Script | Command | Description |
|--------|---------|-------------|
| `db:migrate` | `prisma migrate dev` | Create + apply a new migration from schema changes. |
| `db:generate` | `prisma generate` | Regenerate the Prisma Client (e.g. after pulling). |
| `db:studio` | `prisma studio` | Open Prisma Studio to inspect/edit data visually. |
| `db:reset` | `prisma migrate reset` | Drop and re-apply all migrations (destroys data). |
| `demo:seed` | `node --experimental-strip-types scripts/demo.mjs seed` | Prepare `.local-demo/demo.db` and seed fictional data only if empty. |
| `demo:reset` | `node --experimental-strip-types scripts/demo.mjs reset` | Recreate only the isolated demo database and restore fixtures. |

`dev:demo` prepares this isolated database before starting the development server.
It overrides the configured database URL; normal startup does not seed data.
See [local development](features/local-development/README.md) for accounts,
commands, persistence, and the development-only login option.

---

## How to add a new table / change the schema

1. **Edit the schema doc first.** Add or update the table definition in [`docs/DATABASE_SCHEMA.md`](./DATABASE_SCHEMA.md) (the SQL there is the source of truth for table/field/index naming and intent).
2. **Edit `prisma/schema.prisma`.** Add or modify the corresponding `model`. Follow the existing conventions:
   - Singular, lowercase model name matching the table name.
   - `id String @id @default(uuid())` primary key.
   - `created_at` / `updated_at` as `DateTime @default(now())`.
   - Replicate all indexes/unique constraints from the schema doc with `@@index` / `@@unique`.
   - Preserve `onDelete` behavior from the schema doc.
3. **Create a migration.** Run:

   ```bash
   bun run db:migrate
   ```

   Prisma will prompt for a migration name, generate `prisma/migrations/<timestamp>_<name>/migration.sql`, apply it to `prisma/dev.db`, and regenerate the client.
4. **Verify.** Review the generated `migration.sql` to confirm it matches the schema doc, then run:

   ```bash
   bunx prisma migrate status
   ```

The initial migration contains the current ward, user, login, member, task,
task configuration, and Sunday meeting tables. `ward.content_locale` defaults
to `en`; setup persists the selected supported language. See
[hymn catalogs and ward language](features/hymns/README.md) for locale behavior.
The same initial migration includes nullable `ward.sacrament_start_time` and
`task_digest_delivery` for [Sunday task reminders](features/tasks/reminders.md).
Setup requires a start time; a null time disables scheduling for other ward
creation paths. This feature updated the initial migration and requires a local
database reset when upgrading an existing development database.

---

## How to update the schema after pulling

After pulling changes that include new migrations or schema edits:

```bash
bunx prisma migrate dev
```

This applies any pending migrations and regenerates the client. If the generated client was gitignored and is missing, regenerate it explicitly:

```bash
bun run db:generate
```

---

## Migrations

- Migrations live in `prisma/migrations/` and **are committed to git**.
- The SQLite database file (`prisma/dev.db`) is **gitignored** and regenerated locally.
- Never use `prisma db push` for production-bound changes — always go through `prisma migrate dev` so changes are versioned and reviewable.
- To reset the local database (e.g. after a bad migration), run `bun run db:reset`. This drops all data and re-applies all migrations.
- When working on a new feature in a worktree do not create multiple migrations. Only create a single migration and update it. Then recreate the database when testing/running.

---

## Using the Prisma Client

Import the singleton from `lib/prisma.ts`:

```ts
import { prisma } from "@/lib/prisma";

const wards = await prisma.ward.findMany();
```

The singleton pattern avoids exhausting connections during Next.js hot reloading in development.

The initial migration also includes member external UUID, household UUID, and
household role, with unique member UUIDs per ward, plus a CHECK restricting
member gender to `m` or `f`. Reset local databases after
this schema change; see [member sync](features/member-sync/README.md).

The initial migration replaces member status with `is_moved_out` and includes
ward-owned `member_tag` and `member_tag_assignment` tables. Reset existing local
and demo databases after this change; see [members](features/members/README.md).

The initial migration includes `member_tag.is_default_excluded` (default false).
Reset existing local and demo databases after this change. See
[members](features/members/README.md) for default filters and selector ordering.

Leadership meeting agendas use the additive `20261016120000_leadership_meetings`
migration. Apply pending migrations and regenerate the client; existing data does
not need to be reset. See [leadership meetings](features/leadership-meetings/README.md).

The existing `20261017120000_agenda_assignees` development migration also adds
agenda instructions, suggestion command receipts, and stable agenda topics with
shared notes. Its template rebuild backfills topic identity through connected
appearance links and adds a required indexed foreign key. Regenerate the Prisma
client and explicitly recreate development databases that already applied this
migration. `demo:reset` recreates only the isolated demo database. See
[leadership meetings](features/leadership-meetings/README.md).

Task ownership uses the additive `20261031120000_task_owner` migration. Apply
pending migrations and regenerate the Prisma client. Existing tasks retain their
data and links, with their current assignee copied to the new nullable owner
reference. No reset is required. See [tasks](features/tasks/README.md).

State assignment's **Owner** policy uses the additive
`20261128120000_state_assign_owner` migration. Apply pending migrations and
regenerate the client. Existing fixed-user and keep-current assignments retain
their behavior; no reset is required. See [tasks](features/tasks/README.md).

The `20261128130000_sustain` migration renames saved Sunday sustaining items
and their state mappings to `sustain`. It also updates the calling workflow's
former `in_front_of_ward` state and explicit `calling_sustain` lifecycle keys
on task definitions, tasks, and assignment settings. Custom
lifecycles keep distinct states if the keys conflict. An existing assignment
for `sustain` takes precedence. Apply the migration to upgrade existing databases.

Personal task stars use the additive `20261204120000_personal_task_stars`
migration. Apply pending migrations and regenerate the client. Existing tasks
start unstarred; no reset is required. See [tasks](features/tasks/README.md).

Task hiding uses the additive `20261205120000_task_hide_until_date` migration.
Apply pending migrations and regenerate the client. Existing tasks remain visible;
no reset is required. See [task dates and hiding](features/tasks/dates.md).

The additive `20261224120000_calling_plans` migration creates the ward roster,
variants and member-specific changes. Apply pending migrations and regenerate
the Prisma client. Existing wards start with an empty roster. No reset is
required. See [Callings](features/callings/README.md).
