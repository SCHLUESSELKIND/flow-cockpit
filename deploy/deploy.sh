#!/usr/bin/env bash
set -euo pipefail

# ─── ADHScockpit Deploy Script ───
# Builds locally, syncs to server, restarts services

SERVER="root@178.104.103.37"
REMOTE_DIR="/var/www/flow-cockpit"
LOCAL_DIR="$(cd "$(dirname "$0")/.." && pwd)"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log()  { echo -e "${GREEN}[DEPLOY]${NC} $1"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
fail() { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }

# ─── Pre-flight checks ───
command -v rsync >/dev/null 2>&1 || fail "rsync is not installed"
command -v ssh   >/dev/null 2>&1 || fail "ssh is not installed"
command -v npm   >/dev/null 2>&1 || fail "npm is not installed"

# ─── Step 1: Build frontend ───
log "Building Vite frontend..."
cd "$LOCAL_DIR"
npm run build || fail "Vite build failed"
log "Build complete. Output in dist/"

# ─── Step 2: Sync files to server ───
log "Syncing files to $SERVER:$REMOTE_DIR ..."

# Sync Vite build output
rsync -avz --delete \
  "$LOCAL_DIR/dist/" \
  "$SERVER:$REMOTE_DIR/dist/"

# Sync landing page
if [ -d "$LOCAL_DIR/landing" ]; then
  rsync -avz --delete \
    "$LOCAL_DIR/landing/" \
    "$SERVER:$REMOTE_DIR/landing/"
else
  warn "No landing/ directory found, skipping"
fi

# Sync API server
rsync -avz --delete \
  --exclude "node_modules" \
  "$LOCAL_DIR/api/" \
  "$SERVER:$REMOTE_DIR/api/"

# Sync Admin server
rsync -avz --delete \
  --exclude "node_modules" \
  --exclude ".env" \
  --exclude "config.json" \
  --exclude "audit.log" \
  "$LOCAL_DIR/admin/" \
  "$SERVER:$REMOTE_DIR/admin/"

log "File sync complete."

# ─── Step 3: Remote setup ───
log "Running remote setup..."

ssh "$SERVER" bash -s <<'REMOTE_SCRIPT'
set -euo pipefail

REMOTE_DIR="/var/www/flow-cockpit"
cd "$REMOTE_DIR"

echo "[REMOTE] Installing API dependencies..."
cd "$REMOTE_DIR/api"
npm install --omit=dev

echo "[REMOTE] Installing Admin dependencies..."
cd "$REMOTE_DIR/admin"
npm install --omit=dev

echo "[REMOTE] Setting file ownership..."
chown -R www-data:www-data "$REMOTE_DIR"

echo "[REMOTE] Restarting services..."
systemctl restart flow-cockpit-api || echo "[WARN] flow-cockpit-api restart failed"
systemctl restart flowcockpit-admin || echo "[WARN] flowcockpit-admin restart failed"

sleep 2

echo ""
echo "[REMOTE] ─── Service Status ───"
systemctl is-active flow-cockpit-api  && echo "  flow-cockpit-api:  RUNNING" || echo "  flow-cockpit-api:  FAILED"
systemctl is-active flowcockpit-admin && echo "  flowcockpit-admin: RUNNING" || echo "  flowcockpit-admin: FAILED"

echo ""
echo "[REMOTE] ─── Endpoint Tests ───"
curl -sf http://localhost:5075/api/claude/health && echo "" && echo "  API health:   OK" || echo "  API health:   FAILED"

echo ""
echo "[REMOTE] Deploy complete."
REMOTE_SCRIPT

log "─── Deployment finished ───"
log "Site: https://adhsupport.de"
log "App:  https://adhsupport.de/app/"
log "API:  https://adhsupport.de/api/claude/health"
