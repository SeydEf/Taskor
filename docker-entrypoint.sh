#!/bin/sh
set -e

echo "Applying Prisma database migrations..."
node ./node_modules/prisma/build/index.js migrate deploy

echo "Ensuring initial admin user and Kanban statuses..."
node ./prisma/seed.mjs

echo "Starting Taskor server..."
exec node server.js
