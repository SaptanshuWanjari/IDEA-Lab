#!/usr/bin/env bash
set -euo pipefail

# Truncate PostgreSQL, Neo4j, and Redis for a clean-slate test run.
# Preserves schema migration tables (alembic_version, _prisma_migrations).

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

if [[ -f "$ROOT_DIR/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.env"
  set +a
fi

POSTGRES_USER="${POSTGRES_USER:-pravah}"
POSTGRES_DB="${POSTGRES_DB:-pravah}"
NEO4J_USER="${NEO4J_USER:-neo4j}"
NEO4J_PASSWORD="${NEO4J_PASSWORD:-pravah}"

AUTO_CONFIRM=false
for arg in "$@"; do
  case "$arg" in
    -y|--yes)
      AUTO_CONFIRM=true
      ;;
    -h|--help)
      echo "Usage: $(basename "$0") [-y|--yes]"
      echo "Truncates all data in PostgreSQL, Neo4j, and Redis (via docker compose)."
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

if [[ "$AUTO_CONFIRM" != true ]]; then
  read -r -p "This will DELETE all data in PostgreSQL ($POSTGRES_DB), Neo4j, and Redis. Continue? [y/N] " reply
  if [[ ! "$reply" =~ ^[Yy]$ ]]; then
    echo "Aborted."
    exit 0
  fi
fi

cd "$ROOT_DIR"

echo "==> Truncating PostgreSQL ($POSTGRES_DB)..."
docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 <<'SQL'
DO $$
DECLARE
    stmt text;
BEGIN
    SELECT 'TRUNCATE TABLE ' || string_agg(format('%I.%I', schemaname, tablename), ', ') || ' RESTART IDENTITY CASCADE'
    INTO stmt
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename NOT IN ('alembic_version', '_prisma_migrations');

    IF stmt IS NOT NULL THEN
        EXECUTE stmt;
    END IF;
END $$;
SQL

echo "==> Clearing Neo4j..."
docker compose exec -T neo4j cypher-shell -u "$NEO4J_USER" -p "$NEO4J_PASSWORD" \
  "MATCH (n) DETACH DELETE n;"

echo "==> Flushing Redis..."
docker compose exec -T redis redis-cli FLUSHALL

echo "Done. PostgreSQL, Neo4j, and Redis are now empty."
