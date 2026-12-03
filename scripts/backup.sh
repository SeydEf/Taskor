#!/usr/bin/env bash
set -euo pipefail

BACKUP_ROOT="${BACKUP_ROOT:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
POSTGRES_USER="${POSTGRES_USER:-taskor}"
POSTGRES_DB="${POSTGRES_DB:-taskor}"

TS="$(date +%Y%m%d-%H%M%S)"
TARGET="${BACKUP_ROOT}/taskor-${TS}"
mkdir -p "${TARGET}"

echo "Creating coordinated backup in ${TARGET}..."

# 1. PostgreSQL dump
docker compose exec -T db pg_dump \
  -U "${POSTGRES_USER}" \
  -d "${POSTGRES_DB}" \
  --clean --if-exists \
  | gzip -9 > "${TARGET}/db.sql.gz"

# 2. Uploaded attachments archive
docker compose exec -T app tar -czf - -C /app uploads > "${TARGET}/uploads.tar.gz"

# 3. Checksums for coordinated restore verification
(
  cd "${TARGET}"
  sha256sum db.sql.gz uploads.tar.gz > SHA256SUMS
)

# 4. Retention cleanup
find "${BACKUP_ROOT}" -maxdepth 1 -type d -name "taskor-*" -mtime +"${RETENTION_DAYS}" -exec rm -rf {} +

echo "Backup completed: ${TARGET}"
