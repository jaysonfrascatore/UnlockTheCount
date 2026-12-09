#!/usr/bin/env bash
# Undo the most recent daily news check: reverts its commit (a new commit, so nothing is lost),
# rebuilds the standalone file and pushes. Only run this after Jayson answers "are you sure?" with a yes.
#   bash tools/undo_last_update.sh            undo the latest "Daily news check" commit
#   bash tools/undo_last_update.sh <commit>   undo a specific commit
set -euo pipefail
cd "$(dirname "$0")/.."
git pull -q
c="${1:-$(git log --format=%H --grep='^Daily news check' -1)}"
[ -n "$c" ] || { echo "No daily news check commit found."; exit 1; }
echo "Undoing: $(git log --format='%h %s' -1 "$c")"
git revert --no-edit "$c"
git push -q origin main
python3 tools/build_standalone.py | tail -1   # the standalone file is local only; send it after
echo "Undone and pushed: $(git log --format='%h %s' -1)"
