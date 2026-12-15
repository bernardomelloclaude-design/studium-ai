#!/bin/bash
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "📦 Installing backend dependencies..."
cd "$ROOT/backend"
[ -d .venv ] || python3 -m venv .venv
source .venv/bin/activate
pip install -q -r requirements.txt

echo "📦 Installing frontend dependencies..."
cd "$ROOT/frontend"
npm install --include=dev --silent

echo ""
echo "🚀 Starting servers..."
cd "$ROOT/backend" && source .venv/bin/activate && uvicorn main:app --reload --port 8000 &
cd "$ROOT/frontend" && npm run dev &

echo ""
echo "✅ App running at http://localhost:5173"
wait
