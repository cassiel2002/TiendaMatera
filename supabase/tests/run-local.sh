#!/usr/bin/env bash
# Corre las migraciones y los tests en una base NUEVA de un Postgres local.
# Uso: PGHOST=/tmp/pg PGPORT=5433 PGUSER=postgres ./supabase/tests/run-local.sh
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
DB="rdm_test_$$"
psql -q -d postgres -c "create database $DB" >/dev/null
trap 'psql -q -d postgres -c "drop database if exists $DB" >/dev/null' EXIT
P="psql -q -v ON_ERROR_STOP=1 -d $DB"
$P -f "$DIR/_supabase_stubs.sql"
for f in "$DIR"/../migrations/*.sql; do $P -f "$f"; done
$P -f "$DIR/security_and_orders.sql" 2>&1 | grep -E "ok:|ERROR|PASARON|CONTEXT" || true
