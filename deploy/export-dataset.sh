#!/usr/bin/env bash
# Export the PRPIEIS production dataset from the local PostgreSQL database.
#
# Scope (agreed 2026-12-09):
#   - Full reference data: geography, elections, candidates, parties, users,
#     RBAC defaults, data sources.
#   - Verified operational records only: rows with is_demo = false.
#   - Excluded: sessions, cache, jobs, failed_jobs, job_batches, migrations
#     (Laravel owns those), password_reset_tokens, and every synthetic row.
#
# The local database is 1069 MB because 2.39M polling-unit results and 143k
# submissions are seeded demo data. The reference dataset exported here is
# roughly 40 MB of SQL and restores to ~150-200 MB, which fits the Aiven
# Free-1 1 GB volume.
#
# Usage (from the repository root, Git Bash on Windows):
#   PGPASSWORD=... deploy/export-dataset.sh
#
# Optional environment overrides:
#   PGHOST (default 127.0.0.1) PGPORT (5432) PGUSER (postgres)
#   SRCDB  (default transparency) OUTDIR (default .workbuddy-ai/backups/dataset)

set -euo pipefail

PGHOST="${PGHOST:-127.0.0.1}"
PGPORT="${PGPORT:-5432}"
PGUSER="${PGUSER:-postgres}"
SRCDB="${SRCDB:-transparency}"
OUTDIR="${OUTDIR:-.workbuddy-ai/backups/dataset}"

mkdir -p "$OUTDIR"

echo "==> exporting reference tables from ${SRCDB} to ${OUTDIR}"

# Tables that contain no synthetic rows: safe to dump in full.
REFERENCE_TABLES=(
  states
  lgas
  wards
  polling_units
  polling_unit_boxes
  parties
  data_sources
  elections
  election_candidates
  users
  role_permissions
  user_permissions
  permission_scopes
  roles
  settings
  faqs
  media_citations
)

TABLES_ARGS=()
for t in "${REFERENCE_TABLES[@]}"; do
  TABLES_ARGS+=(--table="public.${t}")
done

pg_dump \
  --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$SRCDB" \
  --data-only --no-owner --no-privileges --no-comments \
  "${TABLES_ARGS[@]}" \
  --file="$OUTDIR/01-reference-data.sql"

echo "    -> 01-reference-data.sql"

# Tables that mix verified and synthetic rows. Only is_demo = false is exported.
# COPY text format keeps 176k+ row exports fast and version-portable.
FILTERED_TABLES=(
  polling_unit_results
  result_submissions
  collation_forms
  polls
)

for t in "${FILTERED_TABLES[@]}"; do
  psql --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$SRCDB" \
    --quiet --no-psqlrc \
    --command="\\copy (SELECT * FROM public.${t} WHERE is_demo = false) TO '$OUTDIR/02-${t}.copy'"
  rows=$(wc -l < "$OUTDIR/02-${t}.copy" || echo 0)
  echo "    -> 02-${t}.copy (${rows} rows)"
done

# Evidence metadata rows belonging to the verified submissions.
psql --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$SRCDB" \
  --quiet --no-psqlrc \
  --command="\\copy (SELECT e.* FROM public.evidence_files e JOIN public.result_submissions s ON s.id = e.submission_id WHERE s.is_demo = false) TO '$OUTDIR/02-evidence_files.copy'"

echo "==> done"
echo
echo "Files written:"
ls -lh "$OUTDIR"
echo
echo "Next: deploy/import-dataset.sh against the Aiven service."
echo "Evidence binaries live in platform/storage/app/private/evidence and must be"
echo "copied separately (they are not part of the SQL export)."
