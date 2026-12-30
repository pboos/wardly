This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Install [Node.js 24 LTS](https://nodejs.org/), which includes npm. From the
repository root, install dependencies, including the tools needed for local
development:

```bash
npm install --include=dev
```

### Local demo (no email setup)

```bash
npm run dev:demo
```

No `.env` file is needed. The launcher generates the Prisma client, applies
migrations, and seeds an isolated demo database before starting the server.

Open [http://127.0.0.1:3000](http://127.0.0.1:3000), log in with
`demo@example.test`, then enter code **123456**. The demo uses German content
and the `Europe/Zurich` timezone. Your edits
persist across restarts. Stop the server and run `npm run demo:reset` to start over.
Normal server startup never adds demo data.

For other demo users, automation, and email-free login with your own local data,
see [local development](docs/features/local-development/README.md).
If startup reports a `NODE_MODULE_VERSION` mismatch after changing Node.js
versions, see [Rebuild SQLite after changing Node.js versions](docs/features/local-development/README.md#rebuild-sqlite-after-changing-nodejs-versions).

### Environment variables
- Copy `.env.example` to `.env` and fill in the values. `.env.example` is committed to git; all other `.env*` files are gitignored and must **never** be committed.
- `.env` holds secrets such as `DATABASE_URL`, JWT signing keys, email-sending credentials, and any other runtime configuration.

### Run the development server:

Generate prisma code:
```bash
npm run db:generate
```

Create db & run migrations
```bash
npm run db:migrate
```

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Deploy to server

GitHub Actions builds and publishes `ghcr.io/pboos/wardly:latest` for
`linux/amd64` and `linux/arm64` (e.g. Raspberry Pi or Rock Pi with a 64-bit OS)
whenever `main` is pushed. Images build only on `main`, including manual workflow runs; pull
requests, other branches, and Git tags do not build images. No additional GitHub
secret is needed.

See [Docker publishing and deployment](docs/features/deployment/README.md) for
package visibility, private-registry login, and running the image on your server.
For a Raspberry Pi or similar ARM board behind a Cloudflare Tunnel, use the
ready-made [`deploy/raspberry-pi/`](deploy/raspberry-pi/) Compose setup and its
[guide](docs/features/deployment/raspberry-pi.md).

To build and transfer an image manually:

```bash
docker build -t wardly:latest .
# For an ARM64 server built on an x86 machine:
# docker buildx build --platform linux/arm64 -t wardly:latest --load .
docker save wardly:latest | gzip > wardly.tar.gz
scp wardly.tar.gz user@your-server:/tmp/
ssh user@your-server 'gunzip -c /tmp/wardly.tar.gz | docker load'
```

## Backups

Admin → Backup creates and restores full backups of the ward database, manually
or on a schedule (hourly, daily, weekly, or after changes), to folders below
`BACKUP_DIR` (e.g. mounted NFS/SMB shares or synced Dropbox/OneDrive folders) and
to cloud storage through rclone. See [Backup and restore](docs/features/backup/README.md).
