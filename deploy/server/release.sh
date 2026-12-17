#!/usr/bin/env bash
# Installs a release that arrives on standard input (a .tar.gz with api/, web/ and db/).
# The old version keeps running until the new one is unpacked and the database is ready, and comes
# back by itself when the new one does not start.
set -euo pipefail
umask 022
cd /

NAME=@NAME@
BASE=/var/www/$NAME
set -a; . <(grep -E '^SHOP_(PORT|DB_PORT|DB_PASSWORD)=' "/etc/$NAME.env"); set +a
export PGHOST=127.0.0.1 PGPORT=$SHOP_DB_PORT PGUSER=$NAME PGPASSWORD=$SHOP_DB_PASSWORD PGDATABASE=$NAME
sql() { psql -X -q -v ON_ERROR_STOP=1 -At "$@"; }

exec 9>"/run/$NAME-release.lock"
flock -n 9 || { echo "Another release is being installed. Try again in a minute."; exit 1; }

NEW=$BASE/releases/$(date +%Y%m%d-%H%M%S)
OLD=$(readlink -f "$BASE/current" 2>/dev/null || true)
mkdir "$NEW"
keep=0
trap '[ $keep = 1 ] || rm -rf "$NEW"' EXIT

echo "Unpacking"
tar -xz --no-same-owner --no-same-permissions -C "$NEW"
for f in api/ClothingBrand.API web/index.html db/FRESH_DATABASE_SETUP.sql; do
  [ -f "$NEW/$f" ] || { echo "This release is incomplete: $f is missing."; exit 1; }
done
chmod 755 "$NEW/api/ClothingBrand.API"
mkdir -p "$NEW/api/wwwroot"
rm -rf "$NEW/api/wwwroot/uploads" "$NEW/api/Logs"
ln -s "$BASE/shared/uploads" "$NEW/api/wwwroot/uploads"
ln -s "$BASE/shared/logs" "$NEW/api/Logs"

# Scripts are named YYYY-MM-DD_What.sql and each runs once.
scripts() { find "$NEW/db" -maxdepth 1 -name '20[0-9][0-9]-[0-9][0-9]-[0-9][0-9]_*.sql' -printf '%f\n' | sort; }
record() { printf '%s\n' "INSERT INTO shop_migrations (name) VALUES (:'name') ON CONFLICT DO NOTHING;" | sql -v name="$1"; }
NOTES="CREATE TABLE IF NOT EXISTS shop_migrations (name text PRIMARY KEY, appliedat timestamptz NOT NULL DEFAULT now());"

if [ "$(sql -c "SELECT to_regclass('public.users') IS NULL")" = t ]; then
  echo "First release: creating the database"
  sql -f "$NEW/db/FRESH_DATABASE_SETUP.sql" >/dev/null
  sql -c "$NOTES"
  # The full script already contains everything in the dated ones.
  scripts | while read -r s; do record "$s" </dev/null; done
  if [ -s "$BASE/first/shop-name" ]; then
    printf '%s\n' "UPDATE brandsettings SET brandname = :'shop', brandtagline = '', footertext = '', copyrighttext = to_char(now(), 'YYYY') || ' ' || :'shop' || '. All rights reserved.';" \
      | sql -v shop="$(cat "$BASE/first/shop-name")"
  fi
  # The password in the script is in the source code, so it is replaced at once by the one setup.sh
  # showed. Not printed: GitHub keeps the output of this script.
  "/usr/local/sbin/$NAME-superadmin-password" "$(cat "$BASE/first/password" 2>/dev/null)" >/dev/null
  rm -rf "$BASE/first"
else
  sql -c "SET client_min_messages = warning; $NOTES"
  "/usr/local/sbin/$NAME-backup"
  scripts | while read -r s; do
    [ "$(printf '%s\n' "SELECT count(*) FROM shop_migrations WHERE name = :'name';" | sql -v name="$s")" = 0 ] || continue
    echo "Database: $s"
    sql -f "$NEW/db/$s" </dev/null >/dev/null
    record "$s" </dev/null
  done
fi

healthy() {
  for _ in $(seq 40); do
    sleep 1
    curl -fsS -m 5 "http://127.0.0.1:$SHOP_PORT/api/health" >/dev/null 2>&1 && return 0
  done
  return 1
}

echo "Starting the new version"
keep=1
ln -sfn "$NEW" "$BASE/current"
systemctl enable -q "$NAME"
systemctl restart "$NAME"
if ! healthy; then
  echo "The new version does not answer. Its last messages:"
  journalctl -u "$NAME" -n 30 --no-pager -o cat | sed -E 's/(Password|SecretKey)=[^; ]*/\1=***/Ig'
  if [ -n "$OLD" ] && [ -d "$OLD" ]; then
    ln -sfn "$OLD" "$BASE/current"
    systemctl restart "$NAME"
    healthy && echo "The previous version is running again." || echo "The previous version does not answer either. Please check the server."
  else
    systemctl stop "$NAME"
  fi
  keep=0
  exit 1
fi

# Keep the five newest, for going back by hand.
ls -1d "$BASE"/releases/*/ | sort -r | tail -n +6 | xargs -r rm -rf
echo "Done: $(basename "$NEW") is live."
