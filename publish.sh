#!/usr/bin/env bash
# Build the map from data/ and src/, commit and push. Vercel deploys main.
# Usage: ./publish.sh ["commit message"]
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

node build.mjs
git add index.html mindmap.svg README.md data src
if git diff --cached --quiet; then
  echo "Nothing changed — already up to date."
  exit 0
fi
MSG="${1:-Update post map $(date +%Y-%m-%d\ %H:%M)}"
git commit -q -m "$MSG"
git push -q -u origin HEAD
echo "Pushed: $MSG ($(git branch --show-current))"
