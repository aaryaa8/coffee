#!/usr/bin/env bash
# Fetches the shared coffee log from the Worker and commits it to the `backups` branch.
# Needs: API (the Worker's address) and a checkout with push access to origin.
set -euo pipefail

state=$(mktemp)
curl -fsS --retry 3 "$API/sip/state" -o "$state"
jq -e '.entries | type == "array"' "$state" > /dev/null

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

if git ls-remote --exit-code --heads origin backups > /dev/null; then
  git fetch -q origin backups
  git checkout -q -B backups origin/backups
else
  git checkout -q --orphan backups
  git rm -rfq .
fi

day=$(date -u +%Y-%m-%d)
mkdir -p log
jq . "$state" > "log/$day.json"
cp "log/$day.json" latest.json
git add log latest.json

if git diff --cached --quiet; then
  echo "No change since the last backup."
  exit 0
fi
git commit -q -m "Back up the coffee log, $day"
git push -q origin backups
echo "Saved log/$day.json ($(jq '.entries | length' "$state") coffees)."
