#!/bin/sh
set -e

# Ensure the directory for the SQLite database file exists.
# DATABASE_URL is expected to look like: file:/data/wardly.db
DB_PATH=$(echo "$DATABASE_URL" | sed 's/^file://')
DB_DIR=$(dirname "$DB_PATH")
mkdir -p "$DB_DIR"

# Start as root only to hand the database (including volumes created by older
# root-run images) to the unprivileged node user, then re-exec as that user.
if [ "$(id -u)" = "0" ]; then
  if [ "$DB_DIR" != "/" ]; then
    chown node:node "$DB_DIR"
  fi
  for f in "$DB_PATH" "$DB_PATH-journal" "$DB_PATH-wal" "$DB_PATH-shm"; do
    if [ -e "$f" ]; then
      chown node:node "$f"
    fi
  done
  export HOME=/home/node
  exec setpriv --reuid=node --regid=node --init-groups "$0" "$@"
fi

echo "→ Applying database migrations..."
./node_modules/.bin/prisma migrate deploy

echo "→ Starting Next.js production server..."
exec ./node_modules/.bin/next start -H "${HOSTNAME:-0.0.0.0}" -p "${PORT:-3000}"
