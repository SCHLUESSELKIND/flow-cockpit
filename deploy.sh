#!/usr/bin/env bash
set -euo pipefail

# ═══════════════════════════════════════
# ADHScockpit — Deploy Script
# ═══════════════════════════════════════
# Deploys built frontend + API servers to production
# Server: 178.104.103.37 (Hetzner CX33)
# Domain: adhsupport.de

SERVER="178.104.103.37"
REMOTE_WEB="/var/www/flow-cockpit"
REMOTE_ADMIN="/opt/flowcockpit-admin"

echo "══════════════════════════════════"
echo "  ADHScockpit Deploy"
echo "══════════════════════════════════"

# ── 1. Build ──
echo ""
echo "▶ Building frontend..."
npx vite build
echo "✓ Build complete"

# ── 2. Deploy frontend ──
echo ""
echo "▶ Deploying frontend to ${SERVER}..."
rsync -avz --delete \
  --exclude='.env*' \
  --exclude='node_modules' \
  dist/ "root@${SERVER}:${REMOTE_WEB}/app/"
echo "✓ Frontend deployed"

# ── 3. Deploy API proxy ──
echo ""
echo "▶ Deploying API server..."
scp api/server.js "root@${SERVER}:${REMOTE_WEB}/api/server.js"
echo "✓ API server deployed"

# ── 4. Deploy Admin server ──
echo ""
echo "▶ Deploying Admin server..."
scp admin/server.js "root@${SERVER}:${REMOTE_ADMIN}/server.js"
echo "✓ Admin server deployed"

# ── 5. Restart services ──
echo ""
echo "▶ Restarting services..."
ssh "root@${SERVER}" "systemctl restart flow-cockpit-api && systemctl restart flowcockpit-admin"
echo "✓ Services restarted"

# ── 6. Health check ──
echo ""
echo "▶ Checking health..."
sleep 2
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "https://adhsupport.de/api/claude/health")
if [ "$HTTP_CODE" = "200" ]; then
  echo "✓ Health check passed (HTTP ${HTTP_CODE})"
else
  echo "✗ Health check FAILED (HTTP ${HTTP_CODE})"
  exit 1
fi

echo ""
echo "══════════════════════════════════"
echo "  ✓ Deploy complete"
echo "══════════════════════════════════"
