#!/usr/bin/env bash
set -euo pipefail

# Non-destructive Neon / PostgreSQL backup script
# Usage:
#   DIRECT_URL="postgresql://..." ./scripts/backup-db.sh
# Safe restore to a staging/recovery database:
#   pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$TARGET_RESTORE_URL" backups/bjdd_YYYYMMDD_HHMMSS.dump

CONN_URL="${DIRECT_URL:-${DATABASE_URL:-}}"
if [ -z "$CONN_URL" ]; then
  echo "ERROR: Set DIRECT_URL (preferred for Neon) or DATABASE_URL before running backup." >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$BACKUP_DIR"

TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
DUMP_FILE="$BACKUP_DIR/bjdd_${TIMESTAMP}.dump"
CHECKSUM_FILE="${DUMP_FILE}.sha256"

echo "[1/3] Creating custom-format PostgreSQL dump: $DUMP_FILE"
pg_dump --format=custom --no-owner --no-privileges --file="$DUMP_FILE" "$CONN_URL"

echo "[2/3] Verifying archive table of contents with pg_restore --list"
pg_restore --list "$DUMP_FILE" > /dev/null

echo "[3/3] Generating SHA-256 checksum: $CHECKSUM_FILE"
if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "$DUMP_FILE" > "$CHECKSUM_FILE"
elif command -v shasum >/dev/null 2>&1; then
  shasum -a 256 "$DUMP_FILE" > "$CHECKSUM_FILE"
else
  openssl dgst -sha256 "$DUMP_FILE" > "$CHECKSUM_FILE"
fi

echo "Backup completed and verified:"
ls -lh "$DUMP_FILE" "$CHECKSUM_FILE"
