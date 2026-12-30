# Docker image publishing and deployment

The [Docker workflow](../../../.github/workflows/docker.yml) builds the existing
[Dockerfile](../../../Dockerfile) and publishes a multi-architecture image
(`linux/amd64` and `linux/arm64`) to `ghcr.io/<owner>/<repository>` (currently
`ghcr.io/pboos/wardly`). Its OCI source label links the package to the GitHub
repository. `docker pull` selects the matching architecture automatically, so
the same tags run on x86 servers and 64-bit ARM boards (for example Raspberry Pi
4/5 or Rock Pi 4 with a 64-bit OS). 32-bit ARM is not supported.

## Publishing

- Pushes to `main` publish `latest`, `main`, and `sha-<short-commit>` tags.
- Pull requests, other branches, and Git tags do not build or publish images.
- **Actions → Docker image → Run workflow** publishes only when `main` is
  selected; runs for other branches or tags skip the build job.
- Each architecture builds natively on its own runner (`ubuntu-latest` and
  `ubuntu-24.04-arm`, no QEMU emulation) and is pushed by digest. A merge job
  then publishes the tags as one multi-arch manifest, so tags only move once
  both architectures succeed.
- Build layers use the GitHub Actions cache, scoped per architecture. Actions
  are pinned to commit SHAs. Free arm64 runners require a public repository;
  private repositories need a larger arm64 runner or must drop that matrix entry.

Authentication uses the automatic `GITHUB_TOKEN` with `packages: write`; no
custom registry secret is required. Repository/organization settings must allow
GitHub Actions and these actions. After the first successful publish, the image
appears under the repository's **Packages** section. New packages are private by
default; change visibility in package settings if anonymous pulls are desired.
An existing package may need this repository granted access in its package
settings under **Manage Actions access**.

## Running the published image

For a private package, log in on the server with a classic personal access token
that has `read:packages` and access to the package (authorize organization SSO
if required). Public images can be pulled without login.

```bash
# Private packages only; Docker prompts for the token as the password.
docker login ghcr.io -u YOUR_GITHUB_USERNAME
docker pull ghcr.io/pboos/wardly:latest
docker run -d --name wardly --restart unless-stopped \
  -p 3000:3000 --env-file .env \
  -e DATABASE_URL=file:/data/wardly.db \
  -v wardly-data:/data ghcr.io/pboos/wardly:latest
```

Prepare the server's `.env` from [`.env.example`](../../../.env.example), including
the JWT secret and email configuration. Secrets and local SQLite databases are
excluded from the build context by [`.dockerignore`](../../../.dockerignore).
Keep `LOCAL_AUTH_BYPASS` disabled in production. The `/data` volume persists the
SQLite database; back it up before upgrading. The
[entrypoint](../../../entrypoint.sh) applies committed migrations before starting
Next.js. See [database setup](../../DATABASE.md) for database rules.

Building on the ARM board itself needs about 4 GB of RAM (plus swap); prefer
the published image or cross-build elsewhere with
`docker buildx build --platform linux/arm64 -t wardly:arm64 --load .`.
In production the session cookie is `Secure`, so serve the app over HTTPS
(reverse proxy or tunnel) and set `APP_URL` to that origin. For ARM boards with
a Cloudflare Tunnel, see [Raspberry Pi / ARM deployment](./raspberry-pi.md).

Pulling a newer image does not replace a running container: recreate it with the
same environment and volume. Use a commit tag for a fixed deployment.
The existing [Compose file](../../../docker-compose.yml) builds locally; it does
not pull from GHCR.

## Security settings

- **First-run setup:** production `/setup` stays locked until `SETUP_TOKEN` is
  set to a secret of at least 16 characters; the setup form then asks for it.
  Remove the variable after creating the ward if desired. In development the
  token is only required when set.
- **Cron:** `/api/cron/*` requires `Authorization: Bearer <CRON_SECRET>` and
  rejects every request while `CRON_SECRET` is unset or shorter than 16
  characters.
- **Runtime user:** the [entrypoint](../../../entrypoint.sh) starts as root only
  to hand the SQLite directory and database files to the `node` user (including
  volumes created by older images), then runs migrations and Next.js as `node`.
- **Headers:** [next.config.ts](../../../next.config.ts) sends a baseline
  Content-Security-Policy (`frame-ancestors 'none'`, `object-src 'none'`,
  `base-uri`/`form-action 'self'`), `X-Frame-Options: DENY`, `nosniff`, a
  referrer policy, a permissions policy, and HSTS in production. Scripts and
  styles are not restricted by CSP (that would need per-request nonces).
- The Dockerfile pins the Bun version used for lockfile installs.
- **Backups:** the image includes rclone and reads remotes from
  `/data/rclone/rclone.conf`. Folder destinations must be mounted below
  `BACKUP_DIR` and writable by uid 1000; see [backup and restore](../backup/README.md).
