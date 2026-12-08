#!/usr/bin/env bash
# Full Slotwise production redeploy on the droplet.
# Usage (on the server):  bash /var/www/slotwise/deploy/redeploy.sh
# Or from a machine with SSH:  ssh -i ~/.ssh/montwebsite root@164.90.220.70 'bash /var/www/slotwise/deploy/redeploy.sh'
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/slotwise}"
PM2_NAME="${PM2_NAME:-slotwise}"

cd "$APP_DIR"

echo "==> git"
git fetch origin
git reset --hard origin/main
git rev-parse --short HEAD

echo "==> prisma"
npx prisma generate
npx prisma db push

echo "==> clean build on the server (never rsync a local Mac .next — it bakes localhost into NEXT_PUBLIC_*)"
# Fail loudly if production URL is wrong
APP_URL="$(grep -E '^NEXT_PUBLIC_APP_URL=' .env | cut -d= -f2- | tr -d '"' | tr -d "'")"
if echo "$APP_URL" | grep -qi localhost; then
  echo "FATAL: NEXT_PUBLIC_APP_URL must not be localhost on production (.env has: $APP_URL)" >&2
  exit 1
fi
rm -rf .next
NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=1536}" npm run build
if grep -R "http://localhost:3000/install" .next/server >/dev/null 2>&1; then
  echo "FATAL: build still contains localhost install redirects" >&2
  exit 1
fi

test -f .next/BUILD_ID
test -d .next/server/app/wix

echo "==> pm2 restart"
pm2 restart "$PM2_NAME" --update-env
pm2 save

echo "==> done BUILD_ID=$(cat .next/BUILD_ID)"
echo "Smoke: curl -sI https://slotwise.hindaralabs.com/wix | head -1"
