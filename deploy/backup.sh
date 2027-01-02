#!/bin/sh
# Nightly Postgres backup. Runs in the `backup` container of docker-compose.prod.yml.
#   backup.sh         dump now, then every night at BACKUP_HOUR_UTC (default 03:00 UTC)
#   backup.sh once    dump once and exit
# Dumps are pg_dump custom format files in /backups: <db>-YYYYMMDD-HHMMSS.dump. Files older than
# BACKUP_KEEP_DAYS (default 14) are deleted. A dump is written as .part and renamed when complete,
# so a crash never leaves a half file that looks good.
set -eu
: "${PGHOST:?}" "${PGUSER:?}" "${PGPASSWORD:?}" "${PGDATABASE:?}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
HOUR="${BACKUP_HOUR_UTC:-03}"

dump() {
  f="/backups/${PGDATABASE}-$(date -u +%Y%m%d-%H%M%S).dump"
  pg_dump --format=custom --file="$f.part"
  mv "$f.part" "$f"
  echo "backup ok: $f ($(wc -c <"$f") bytes)"
  find /backups -name '*.dump' -mtime +"$KEEP_DAYS" -print -delete
  find /backups -name '*.part' -mmin +60 -delete
}

if [ "${1:-}" = "once" ]; then
  dump
  exit 0
fi

# One dump at start, so a new server has a backup at once and a broken setup shows up now.
dump || echo "backup FAILED" >&2
while true; do
  now=$(date -u +%s)
  next=$(date -u -d "today ${HOUR}:00" +%s)
  [ "$next" -le "$now" ] && next=$((next + 86400))
  sleep $((next - now))
  dump || echo "backup FAILED" >&2
done
