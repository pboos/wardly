# Backup and restore

Every signed-in ward user can manage backups at **Admin → Backup**
(`/admin/backup`), consistent with [ward settings](../ward-settings/README.md);
there is no separate admin role.

## What is backed up

A backup is a consistent snapshot of the whole SQLite database (SQLite online
backup API), so it contains every ward setting, user, member, calling, meeting,
task and backup setting. Setup allows one ward per instance. Server secrets from
`.env` (JWT keys, SMTP credentials, `BACKUP_ENCRYPTION_KEY`) are **not** included;
keep them separately.

Files are named `wardly-YYYYMMDD-HHMMSSZ.db.gz` (UTC), gzip-compressed. With
`BACKUP_ENCRYPTION_KEY` (min. 16 characters) set they end in `.enc` and are
encrypted with AES-256-GCM using a scrypt-derived key. Encrypted backups can only
be restored on a server with the same key. The page shows the encryption status;
a key that is too short makes backups fail until fixed.

## Destinations

Each backup is copied to every enabled destination, then each destination keeps
the newest *N* backups (retention, 1–365, default 14). Retention only deletes
files matching the backup naming pattern.

- **Server folder:** a path relative to `BACKUP_DIR` (default `backups/` next to
  the database; Docker: `/data/backups`). Empty means `BACKUP_DIR` itself.
  Absolute paths and `..` are rejected so users cannot write elsewhere on the
  server. Mount an **NFS or SMB share**, or a folder synced by the Dropbox /
  OneDrive / Google Drive desktop client, below `BACKUP_DIR` on the host. In
  Docker the mount must be writable by uid 1000 (`node`). Note that the default
  folder lives on the same disk as the database and is not off-site.
- **rclone remote:** `remote:path`, e.g. `dropbox:Wardly`. Remotes come from the
  operator's rclone config (`RCLONE_CONFIG`; Docker default
  `/data/rclone/rclone.conf`); the form lists configured remotes and only accepts
  those. On-the-fly backends (`:local:`) and option-like values are rejected, and
  rclone runs without a shell. This covers Dropbox, OneDrive, Google Drive, SMB,
  SFTP, WebDAV (e.g. Nextcloud) and S3.

### Configuring an rclone remote (Docker)

Cloud remotes need an OAuth token. On a computer with a browser run
`rclone authorize "dropbox"` (or `onedrive`, `drive`) and copy the printed token.
Then, on the server:

```bash
docker exec -it wardly rclone config   # n) new remote, paste the token when asked
docker exec wardly rclone listremotes  # verify
```

The config is stored on the `/data` volume and survives image updates. SMB can be
configured the same way (`type = smb`), without mounting the share.

## Schedule

Frequencies: off (manual only), hourly, daily at a time, weekly on a weekday and
time, or **on changes**. Times use the ward time zone. A background scheduler
([lib/backup/scheduler.ts](../../../lib/backup/scheduler.ts), started from
[instrumentation.ts](../../../instrumentation.ts)) checks every minute. It runs
in production by default; `BACKUP_SCHEDULER_ENABLED=false` disables it and `true`
enables it in development. `LOCAL_AUTH_BYPASS=true` (demo) disables it.

- Each due slot runs once. When a destination fails, the scheduler retries after
  15 minutes, uploading only to the destinations that failed for that slot, so a
  broken destination never pushes older backups out of healthy ones. A slot missed
  while the server was down runs at the next start.
- On changes: when the database file changed and at least 15 minutes passed since
  the last backup stored on any destination. Identical content (same SHA-256) is
  not uploaded again.

Run history (last 20 runs, per-destination errors) is stored in
`backup-state.json` next to the database, not in it.

## Download and restore

**Download backup** streams a fresh backup to the browser
([route](../../../app/api/backup/download/route.ts)). **Backups** on a destination
lists its files for restore; **Restore from file** uploads a backup (up to 512 MB;
[route](../../../app/api/backup/restore/route.ts), excluded from the proxy so large
bodies are not truncated, with its own session check, same-origin check and
octet-stream requirement; one upload at a time). Both restore paths require typing the ward name.

A restore ([lib/backup/restore.ts](../../../lib/backup/restore.ts)) runs one at a
time with backups and:

1. Decrypts/decompresses into a temporary file and runs `integrity_check`.
2. Requires Prisma migration history and exactly one ward.
3. Rejects backups with migrations unknown to this version; applies missing
   migrations (`prisma migrate deploy`) to older backups.
4. Requires the schema (tables, indexes, triggers, views) to match the live
   database exactly.
5. Saves a safety copy of the current data to `backups-pre-restore/` next to the
   database (newest 5 kept), then copies the backup over the live database.

Afterwards the browser reloads; users who no longer exist in the restored data
must log in again.

## Implementation

- Core: [lib/backup/](../../../lib/backup/) — archive format, transports, service,
  restore, schedule and scheduler; tests in `lib/backup/*.test.mjs`.
- UI and actions: [app/admin/backup/](../../../app/admin/backup/).
- Schema: `backup_setting`, `backup_target`; see
  [database schema](../../DATABASE_SCHEMA.md#backups).

## Limitations

- Backups run inside the app process; with several app instances, each would run
  its own scheduler.
- rclone transfers have a 10-minute timeout per operation.
- Restoring replaces the data of all users at once; there is no partial restore.
