#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
npm --prefix frontend run lint
npm --prefix backend run lint
frontend/node_modules/.bin/prettier --check .
npm --prefix frontend run build:development
npm --prefix frontend run build:staging
npm --prefix frontend run build:production
npm --prefix backend run build
npm --prefix backend test
npm --prefix backend run test:e2e
node scripts/check-walking-route.mjs
node scripts/check-companion-routes.mjs
node scripts/check-mvp-session.mjs
node scripts/check-navigation.mjs
node --test frontend/src/app/features/account/data/support-helpers.test.mjs
docker compose --profile app config --quiet
