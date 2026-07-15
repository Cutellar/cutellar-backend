#!/bin/bash
set -e

echo "Cutellar Backend - Local Dev Setup"
echo "=================================="

# Check prerequisites
command -v docker >/dev/null 2>&1 || { echo "docker is required but not installed. Aborting." >&2; exit 1; }
command -v node >/dev/null 2>&1 || { echo "node is required but not installed. Aborting." >&2; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "npm is required but not installed. Aborting." >&2; exit 1; }

# Install dependencies
echo "Installing dependencies..."
npm install

# Generate Prisma client
echo "Generating Prisma client..."
npx prisma generate

# Start database services
echo "Starting PostgreSQL and Redis..."
docker compose up -d

# Wait for services
echo "Waiting for services to be ready..."
sleep 5

# Run migrations
echo "Running database migrations..."
npx prisma migrate dev --name init

echo ""
echo "Setup complete!"
echo ""
echo "Start the dev server with:"
echo "  npm run dev"
echo ""
echo "Open Prisma Studio with:"
echo "  npm run prisma:studio"
