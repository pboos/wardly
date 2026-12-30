# Raspberry Pi / ARM board deployment

Run Wardly on a 64-bit ARM single-board computer (Raspberry Pi 4/5, Rock Pi 4,
Orange Pi 5, …) and publish it over HTTPS with a Cloudflare Tunnel, so no
router port forwarding or certificate management is needed. Files:
[`deploy/raspberry-pi/`](../../../deploy/raspberry-pi/).

## Requirements

- A 64-bit OS (`uname -m` prints `aarch64`): Raspberry Pi OS 64-bit, Armbian,
  Debian or Ubuntu arm64. 32-bit ARM (`armv7l`) is not supported.
- 2 GB RAM or more is recommended for running the app. Building the image on
  the board needs about 4 GB plus swap.
- Storage on an SSD/eMMC is preferred over an SD card for the SQLite database.
- Docker Engine with the Compose plugin
  (`curl -fsSL https://get.docker.com | sh`).
- A domain managed by Cloudflare.

## Image

The [publish workflow](./README.md) pushes a multi-arch manifest, so
`docker compose pull` fetches the arm64 image automatically. To run an image you
built yourself, set `WARDLY_IMAGE` in `.env` to that tag, e.g. after
`docker buildx build --platform linux/arm64 -t wardly:arm64 --load .` and
`docker save`/`docker load`, or `docker build -t wardly:arm64 .` on the board.

## Setup

1. In Cloudflare Zero Trust, open **Networks → Tunnels → Create a tunnel →
   Cloudflared**, copy the tunnel token, and add a public hostname (for example
   `wardly.example.org`) with service **HTTP** and URL **`wardly:3000`** (the
   Compose service name).
2. On the board:

   ```bash
   sudo mkdir -p /opt/wardly && cd /opt/wardly
   # copy compose.yml and .env.example from deploy/raspberry-pi/ here
   cp .env.example .env && chmod 600 .env
   # fill in APP_URL, TUNNEL_TOKEN, JWT_SECRET, SETUP_TOKEN, CRON_SECRET, SMTP_*
   docker compose up -d
   docker compose logs -f cloudflared   # wait for "Registered tunnel connection"
   ```

3. Open `https://<hostname>/setup` and enter `SETUP_TOKEN` to create the ward.

`APP_URL` must equal the public hostname: login emails link to it, and the
production session cookie is `Secure`, so the app only works over the HTTPS
tunnel. Do not put Cloudflare Access in front of the whole app; it would block
the links in login and task emails.

## Operations

Add to the host's crontab (`crontab -e`), replacing the secret:

```cron
# Remove expired login codes
0 3 * * * curl -fsS -H "Authorization: Bearer <CRON_SECRET>" http://127.0.0.1:3000/api/cron/cleanup-logins >/dev/null
# Daily SQLite backup, kept for 7 days
30 3 * * * docker compose -f /opt/wardly/compose.yml exec -T -u node wardly node -e "new (require('better-sqlite3'))('/data/wardly.db').backup('/data/backup-'+new Date().getDay()+'.db')"
```

The backup uses SQLite's online backup API, so it is consistent while the app
is running. Copy `/opt/wardly/data/backup-*.db` off the board regularly.

Update with `docker compose pull && docker compose up -d`; the entrypoint
applies new migrations on start. The app port is bound to `127.0.0.1` only;
all public traffic goes through the tunnel.
