#!/usr/bin/env bash
# Starts a throwaway PostgreSQL in .local/ for development and tests, with every migration applied.
set -euo pipefail
cd "$(dirname "$0")/.."
bin=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1 || dirname "$(command -v pg_ctl)")
port=${PGPORT_LOCAL:-54329} dir=${LOCAL_DB_DIR:-$PWD/.local/pg}
as() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
if [ ! -d "$dir" ]; then
  mkdir -p "$dir"; [ "$(id -u)" = 0 ] && chown postgres "$dir"
  as "$bin/initdb" -D "$dir" -U owner --auth=trust >/dev/null
fi
as "$bin/pg_ctl" -D "$dir" status >/dev/null 2>&1 || as "$bin/pg_ctl" -D "$dir" -w -l "$dir/log" -o "-p $port -k /tmp -c listen_addresses=127.0.0.1" start >/dev/null
db=${1:-mahfazty}
psql -h 127.0.0.1 -p "$port" -U owner postgres -tAc "select 1 from pg_database where datname='$db'" | grep -q 1 || psql -q -h 127.0.0.1 -p "$port" -U owner postgres -c "create database $db"
OWNER_DATABASE_URL="postgres://owner@127.0.0.1:$port/$db" node scripts/migrate.mjs
psql -q -h 127.0.0.1 -p "$port" -U owner "$db" -c "alter role mahfazty_app login" -c "alter role mahfazty_jobs login"
