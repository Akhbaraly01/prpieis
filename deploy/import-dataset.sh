#!/usr/bin/env bash
# Import the PRPIEIS production dataset into the Aiven PostgreSQL service.
#
# Safety rules baked in:
#   * Refuses to run if the target already contains application tables, unless
#     ALLOW_NONEMPTY=1 is set explicitly.
#   * Never drops, truncates or re-creates a database.
#   * Schema comes from `php artisan migrate` (the application's own history),
#     not from a schema dump of the local PostgreSQL 18 server. That keeps the
#     Aiven PostgreSQL major version irrelevant and avoids a downgrade.
#
# Usage:
#   export DB_URL='postgres://avnadmin:...@host:port/defaultdb?sslmode=require'
#   deploy/import-dataset.sh
#
# The connection string is read from the environment and never echoed.

set -euo pipefail

: "${DB_URL:?Set DB_URL to the Aiven service URI (keep it out of shell history if you prefer)}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DATASET="${DATASET:-$ROOT/.workbuddy-ai/backups/dataset}"
ALLOW_NONEMPTY="${ALLOW_NONEMPTY:-0}"

if [ ! -f "$DATASET/01-reference-data.sql" ]; then
  echo "Dataset not found at $DATASET — run deploy/export-dataset.sh first." >&2
  exit 1
fi

# psql accepts the URI directly; derive nothing from it and print nothing.
PSQL=(psql "$DB_URL" --no-psqlrc --quiet --set=ON_ERROR_STOP=1)

echo "==> checking target database state"
existing=$("${PSQL[@]}" -t -A -c \
  "select count(*) from information_schema.tables where table_schema='public' and table_type='BASE TABLE';")

if [ "$existing" != "0" ] && [ "$ALLOW_NONEMPTY" != "1" ]; then
  echo "Target already has ${existing} public tables. Refusing to import." >&2
  echo "Set ALLOW_NONEMPTY=1 only after confirming the data is disposable." >&2
  exit 2
fi

echo "==> running application migrations against the target"
(
  cd "$ROOT/platform"
  DB_CONNECTION=pgsql DB_URL="$DB_URL" DB_SSLMODE=require \
    php artisan migrate --force --no-interaction
)

echo "==> loading reference data"
"${PSQL[@]}" -f "$DATASET/01-reference-data.sql"

echo "==> loading verified operational rows"
# Explicit order: child tables must follow their parents or the foreign keys
# reject the load. Alphabetical globbing would put evidence_files first.
for table in result_submissions polling_unit_results collation_forms polls evidence_files; do
  f="$DATASET/02-${table}.copy"
  [ -e "$f" ] || continue
  rows=$(wc -l < "$f" | tr -d ' ')
  echo "    ${table}: ${rows} rows"
  if [ "$rows" = "0" ]; then
    continue
  fi
  "${PSQL[@]}" -c "\\copy public.${table} FROM '$f'"
done

echo "==> repairing sequences"
"${PSQL[@]}" <<'SQL'
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.relname AS table_name, a.attname AS column_name
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND a.attname = 'id'
      AND pg_get_serial_sequence(format('public.%I', c.relname), a.attname) IS NOT NULL
  LOOP
    EXECUTE format(
      'SELECT setval(pg_get_serial_sequence(%L, %L), COALESCE((SELECT max(id) FROM public.%I), 1))',
      'public.' || r.table_name, r.column_name, r.table_name
    );
  END LOOP;
END
$$;
SQL

echo "==> verifying"
"${PSQL[@]}" -c "
select 'states' as table_name, count(*) from states
union all select 'lgas', count(*) from lgas
union all select 'wards', count(*) from wards
union all select 'polling_units', count(*) from polling_units
union all select 'elections', count(*) from elections
union all select 'election_candidates', count(*) from election_candidates
union all select 'parties', count(*) from parties
union all select 'users', count(*) from users
union all select 'polling_unit_results', count(*) from polling_unit_results
union all select 'result_submissions', count(*) from result_submissions
order by table_name;"

echo "==> import complete"
