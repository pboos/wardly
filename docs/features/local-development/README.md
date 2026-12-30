# Local demo and email-free login

Use `npm run dev:demo` (or `bun run dev:demo`) for a local playground with
fictional data and the real login/session flow, without SMTP setup. Follow the
[first-time setup](../../../README.md#getting-started) to install dependencies
with npm and use Node.js 24 LTS. No `.env` setup is needed for demo mode.

## Commands and accounts

| Command                           | Behavior                                                                                                    |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `npm run dev:demo`                | Generate Prisma client, apply migrations, seed demo data, start Next development server on `127.0.0.1:3000`. |
| `npm run demo:seed`               | Prepare the same demo database without starting a server.                                                   |
| `npm run demo:reset`              | Recreate only the demo database and seed fresh data; stop the development server first.                     |
| `npm run dev:demo -- --port 3001` | Start on another port, useful for browser automation.                                                       |

Log in with `demo@example.test` (Martin Keller), `anna@example.test` (Anna Meier),
or `lukas@example.test` (Lukas Weber). Submit the email, then enter **123456**.
The login screen explains that no email is sent. Existing users added to this
database can also use the fixed code; unknown email addresses cannot log in.

## Rebuild SQLite after changing Node.js versions

Use the same Node.js version to install dependencies and run Wardly. If startup
reports a `NODE_MODULE_VERSION` mismatch for `better_sqlite3.node`, open a
terminal using the Node.js version you intend to run (24 LTS is recommended),
then rebuild the existing native dependency:

```bash
node --version
npm rebuild better-sqlite3
npm run dev:demo
```

The rebuild does not reset your demo database.

## Isolation and persistence

- The launcher explicitly overrides `DATABASE_URL`, `JWT_SECRET`, and
  `LOCAL_AUTH_BYPASS` for its process and children. It uses
  `.local-demo/demo.db` and a generated, persistent `.local-demo/jwt-secret`.
  The entire directory is gitignored; normal configured databases are untouched.
- Normal `dev`, `build`, `start`, and Docker startup never run the demo seed.
  Demo commands reject a non-development `NODE_ENV`.
- Seeding runs in one transaction. An empty database gets the full fixture.
  An older demo with `demo@example.test`, exactly the original twelve member
  UUIDs and no roster, variants or prior planner edits gets the new demo members
  and current callings once. Restarting preserves edits and dates. Reset removes
  all demo edits and refreshes dates relative to today in `Europe/Zurich`.
- The fixture contains one German-content ward, three users, 62 members,
  ten tasks, and eight Sunday meetings (three past, current/upcoming, four future).
  It includes completed/overdue/unassigned tasks, a linked calling, hymn history,
  participants, speakers, and partially empty future agendas. Names, emails,
  and personal details are fictional. Existing automatic task types are reused.
- Member fixtures include one moved-out member and shared Focus, Unknown, and
  No contact tags, including a member with multiple tags. Unknown and No contact
  have “Exclude by default” enabled; Focus does not.
- Members have stable fictional external and household UUIDs and canonical
  `m`/`f` genders. The Martin/Elena/Noah household includes a head, a spouse
  and a child with different surnames in the same family.
- [Callings](../callings/README.md) starts with a [fictional roster](../../../scripts/demo/callings.ts)
  across all organisations. Try the vacancies, members with multiple callings,
  or custom titles in Activities. Start a variant for next year to see Liam Koch
  enter the deacons quorum and Amelia Frei move to Messengers of Hope.
- The demo ward uses `Europe/Zurich` and an example sacrament start time of
  `09:00`. Sunday task reminders remain disabled because demo mode enables
  `LOCAL_AUTH_BYPASS`; no reminder emails are sent, even with
  `TASK_REMINDERS_ENABLED=true`. See [task reminders](../tasks/reminders.md).
- German content selects the German hymn catalog; the app interface remains English, while the
  [leading script](../sunday-meetings/leading.md) follows the ward language. See [hymns](../hymns/README.md).
- The demo signing key is separate from normal sessions. Switching between modes
  on the same browser hostname may require logging in again. Normal and demo dev
  servers share Next's development output and should not run simultaneously.
- After incompatible edits to the initial migration, reset the demo database.
  See [database setup](../../DATABASE.md) for schema and migration conventions.

## Email-free login with your normal local database

Set `LOCAL_AUTH_BYPASS="true"` in `.env` and run `npm run dev`. This enables the
same fixed code for existing users without seeding data. Complete `/setup` first
if the database is empty. Normal local development still requires a `JWT_SECRET`.
The flag defaults to false in `.env.example`; restart after changing it.

The bypass is server-controlled and requires `NODE_ENV=development`. Enabling it
in a build or production startup throws an error. Verification also rejects a
previously issued fixed code when the flag is disabled. Login requests, hashed
codes, expiration, attempt limits, one-time use, redirects, and signed sessions
remain in place. Only code generation and email delivery change.

## Browser UI checks

Use the Chrome DevTools MCP or Brave DevTools MCP, whichever is available.
If neither is available, use the repository's
[check-ui skill](../../../.agents/skills/check-ui/SKILL.md) for Playwright checks.
Invoke the fallback as `$check-ui` in a task.

1. Reuse a running local demo server, or start one with `npm run dev:demo`.
2. Open `http://127.0.0.1:3000` in a new browser tab through the available MCP.
   Use the server's actual port if it differs.
3. Log in with `demo@example.test` and code **123456**.
4. Verify that the dashboard loads, then open the page under test and exercise
   its controls. Check the browser console and network requests for errors.
5. For layout changes, check desktop and mobile widths and capture screenshots.
   Report what passed and any browser errors or checks you could not complete.
6. When checks finish or fail, stop any server you started for verification and
   confirm that its port is no longer listening. Leave a reused server running.
   Keep your server running only if the user asks you to leave it available.

The check-ui skill includes a reusable runner and scenario template, plus
responsive checks, light/dark colors, failure recovery, Linux/WSL browser setup,
and stale development CSS troubleshooting. Keep temporary dependencies, session
state, and screenshots outside the repository. Clean up temporary demo records
without resetting existing data.

## Implementation and verification

- [Launcher](../../../scripts/demo.mjs) prepares the isolated database before Next starts.
- [Seed](../../../scripts/demo/seed.ts) reuses Sunday calendar rules and agenda templates.
- [Auth guard](../../../lib/auth/local-development.ts), [constants](../../../lib/auth/constants.ts),
  and [login actions](../../../app/login/actions.ts) implement the fixed-code flow.
- [Login page](../../../app/login/page.tsx) passes the development hint to the form.
- `npm test` includes isolated database tests for fixture validity, preserved edits,
  environment rejection, no-email login, session issuance, invalid/expired/reused
  codes, attempt limits, unknown users, and returning to normal email login.
