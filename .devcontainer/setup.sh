#!/usr/bin/env bash
# One-time setup for Codespaces / Dev Containers: dependencies, env file, seeded orders.
set -euo pipefail
npm ci
[ -f .env ] || cp .env.example .env
npm run db:setup
echo "Ready. Start the API with: npm run api   then walk every page with: npm run scroll"
echo "Run the checks with: npm test"
