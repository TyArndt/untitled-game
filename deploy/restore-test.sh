#!/bin/sh
# Restore test. Restores the newest dump (or the file given as $1) into a scratch database and
# checks the tables are there, then drops it. It never touches the live database.
#   docker compose -f docker-compose.prod.yml exec backup restore-test.sh
set -eu
: "${PGHOST:?}" "${PGUSER:?}" "${PGPASSWORD:?}" "${PGDATABASE:?}"
SCRATCH="restore_test_$$"
FILE="${1:-$(ls -1t /backups/*.dump 2>/dev/null | head -n 1)}"
[ -n "$FILE" ] && [ -f "$FILE" ] || { echo "no backup file found" >&2; exit 1; }
echo "restoring $FILE into scratch database $SCRATCH"

cleanup() { psql -d postgres -qc "DROP DATABASE IF EXISTS \"$SCRATCH\"" >/dev/null 2>&1 || true; }
trap cleanup EXIT

psql -d postgres -qc "CREATE DATABASE \"$SCRATCH\""
pg_restore --dbname="$SCRATCH" --no-owner --exit-on-error "$FILE"

for t in accounts sessions characters idempotency_keys schema_migrations; do
  n=$(psql -d "$SCRATCH" -Atc "SELECT count(*) FROM $t")
  echo "  $t: $n rows"
done
live=$(psql -d "$PGDATABASE" -Atc "SELECT count(*) FROM accounts")
copy=$(psql -d "$SCRATCH" -Atc "SELECT count(*) FROM accounts")
echo "accounts in live database: $live, in restored copy: $copy (the copy is as old as the backup)"
echo "restore test OK"
