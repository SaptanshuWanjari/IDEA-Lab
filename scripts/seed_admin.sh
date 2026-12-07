#!/usr/bin/env bash
set -euo pipefail

# Seed an admin user in PostgreSQL via the running `api` container.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

ADMIN_EMAIL="${ADMIN_EMAIL:-admin@pravah.in}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-admin123}"
ADMIN_ROLE="${ADMIN_ROLE:-compliance_officer}"
UPDATE_EXISTING=false

while [[ $# -gt 0 ]]; do
  case "$1" in
    --email)
      ADMIN_EMAIL="$2"
      shift 2
      ;;
    --password)
      ADMIN_PASSWORD="$2"
      shift 2
      ;;
    --role)
      ADMIN_ROLE="$2"
      shift 2
      ;;
    --update)
      UPDATE_EXISTING=true
      shift
      ;;
    -h|--help)
      cat <<EOF
Usage: $(basename "$0") [OPTIONS]

Seed an admin user into PostgreSQL (runs inside the docker compose api container).

Options:
  --email EMAIL       Admin email (default: admin@pravah.in)
  --password PASS     Admin password (default: admin123)
  --role ROLE         User role (default: compliance_officer)
  --update            Update password/role/is_active if user already exists
  -h, --help          Show this help
EOF
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

cd "$ROOT_DIR"

docker compose exec -T \
  -e ADMIN_EMAIL="$ADMIN_EMAIL" \
  -e ADMIN_PASSWORD="$ADMIN_PASSWORD" \
  -e ADMIN_ROLE="$ADMIN_ROLE" \
  -e UPDATE_EXISTING="$UPDATE_EXISTING" \
  api uv run python - <<'PY'
import asyncio
import os
from sqlalchemy import select

from app.dependencies import SessionLocal
from app.models.department import Department
from app.models.user import User
from app.services.auth_service import pwd_context

DEFAULT_DEPARTMENTS = ["Compliance", "Risk", "IT", "Operations", "Audit"]


async def main() -> None:
    email = os.environ["ADMIN_EMAIL"]
    password = os.environ["ADMIN_PASSWORD"]
    role = os.environ["ADMIN_ROLE"]
    update_existing = os.environ["UPDATE_EXISTING"] == "true"

    async with SessionLocal() as session:
        for dept_name in DEFAULT_DEPARTMENTS:
            res = await session.execute(select(Department).where(Department.name == dept_name))
            if res.scalar_one_or_none() is None:
                session.add(Department(name=dept_name))

        result = await session.execute(select(User).where(User.email == email))
        user = result.scalar_one_or_none()

        if user is not None:
            if not update_existing:
                print(f"Admin already exists: {email} (role={user.role}, active={user.is_active}). Use --update to reset.")
                return
            user.hashed_password = pwd_context.hash(password)
            user.role = role
            user.is_active = True
            await session.commit()
            print(f"Updated admin: {email} (role={role})")
            return

        user = User(
            email=email,
            hashed_password=pwd_context.hash(password),
            role=role,
            is_active=True,
        )
        session.add(user)
        await session.commit()
        print(f"Created admin: {email} (role={role})")


asyncio.run(main())
PY
