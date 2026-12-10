#!/usr/bin/env bash
set -euo pipefail

# Rewrites repository history to redact leaked secrets.
#
# This script only prepares a rewritten mirror clone. It never pushes.
#
# Usage:
#   1. Create a LOCAL replacements file (never commit it), one line per secret:
#        literal:postgresql://user:password@host/db
#        literal:<old-auth-secret>
#   2. Run:
#        SECRET_REPLACEMENTS_FILE=/abs/path/replacements.txt ./scripts/rewrite-history.sh
#   3. Review the prepared mirror, then force-push explicitly:
#        cd "$REWRITTEN_DIR"
#        git push --force --all
#        git push --force --tags
#
# Rotate every secret first. History rewriting is cleanup, not remediation.

: "${SECRET_REPLACEMENTS_FILE:?Set SECRET_REPLACEMENTS_FILE to a local file of literal: replacements}"

if [[ ! -f "$SECRET_REPLACEMENTS_FILE" ]]; then
	echo "Replacements file not found: $SECRET_REPLACEMENTS_FILE" >&2
	exit 1
fi

if ! command -v git-filter-repo >/dev/null 2>&1; then
	echo "git-filter-repo is required. Install it with: pipx install git-filter-repo" >&2
	exit 1
fi

REMOTE_URL="$(git remote get-url origin)"
REWRITTEN_DIR="${REWRITTEN_DIR:-$(mktemp -d /tmp/qirshly-rewrite.XXXXXX)}"

git clone --mirror "$REMOTE_URL" "$REWRITTEN_DIR"
git -C "$REWRITTEN_DIR" filter-repo --replace-text "$SECRET_REPLACEMENTS_FILE"

printf 'Rewritten mirror prepared at: %s\n' "$REWRITTEN_DIR"
printf 'Review it, then run:\n'
printf '  cd %q && git push --force --all && git push --force --tags\n' "$REWRITTEN_DIR"
