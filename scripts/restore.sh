#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <backup-dir> [--yes]"
  exit 1
fi

SOURCE_DIR="$1"
AUTO_YES="${2:-}"
POSTGRES_USER="${POSTGRES_USER:-taskor}"
POSTGRES_DB="${POSTGRES_DB:-taskor}"

if [ ! -f "${SOURCE_DIR}/db.sql.gz" ] || [ ! -f "${SOURCE_DIR}/uploads.tar.gz" ] || [ ! -f "${SOURCE_DIR}/SHA256SUMS" ]; then
  echo "Error: Backup directory is incomplete (${SOURCE_DIR})."
  exit 1
fi

echo "Verifying backup checksums..."
(cd "${SOURCE_DIR}" && sha256sum -c SHA256SUMS)

if [ "${AUTO_YES}" != "--yes" ]; then
  printf "This will overwrite the active database and uploads. Continue? [y/N] "
  read -r REPLY
  if [ "${REPLY}" != "y" ] && [ "${REPLY}" != "Y" ]; then
    echo "Restore cancelled."
    exit 0
  fi
fi

echo "Restoring PostgreSQL database..."
gunzip -c "${SOURCE_DIR}/db.sql.gz" | docker compose exec -T db psql -v ON_ERROR_STOP=1 -U "${POSTGRES_USER}" -d "${POSTGRES_DB}"

echo "Restoring uploaded attachments..."
docker compose exec -T app sh -c "rm -rf /app/uploads/* && tar -xzf - -C /app" < "${SOURCE_DIR}/uploads.tar.gz"

echo "Coordinated restore completed from ${SOURCE_DIR}."
