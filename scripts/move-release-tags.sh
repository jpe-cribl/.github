#!/usr/bin/env bash
set -euo pipefail

if [[ "$TAG_NAME" =~ ^v[0-9]+\.[0-9]+\.[0-9]+-.+$ ]]; then
  exit 0
fi

if [[ "$TAG_NAME" =~ ^v([0-9]+)\.[0-9]+\.[0-9]+$ ]]; then
  RELEASE_MAJOR="${BASH_REMATCH[1]}"
else
  printf 'invalid stable release tag: %s\n' "$TAG_NAME" >&2
  exit 1
fi

RELEASE_TAGS=$(gh release list --exclude-drafts --exclude-pre-releases --limit 1000 --json tagName --jq '.[].tagName')
LATEST_RELEASE=$(printf '%s\n' "$RELEASE_TAGS" | sort -V | tail -n 1)
test -n "$LATEST_RELEASE"
git fetch origin "refs/tags/$LATEST_RELEASE:refs/tags/$LATEST_RELEASE"

MAJOR_TAG="v$RELEASE_MAJOR"
[[ "$MAJOR_TAG" =~ ^v[0-9]+$ ]]
git tag -f latest "$LATEST_RELEASE" && git push -f origin refs/tags/latest

MAJOR_RELEASES=()
while IFS= read -r release; do
  if [[ "$release" =~ ^v${RELEASE_MAJOR}\.[0-9]+\.[0-9]+$ ]]; then
    MAJOR_RELEASES+=("$release")
  fi
done <<< "$RELEASE_TAGS"

test "${#MAJOR_RELEASES[@]}" -gt 0
LATEST_MAJOR_RELEASE="$(printf '%s\n' "${MAJOR_RELEASES[@]}" | sort -V | tail -n 1)"
git fetch origin "refs/tags/$LATEST_MAJOR_RELEASE:refs/tags/$LATEST_MAJOR_RELEASE"
git tag -f "$MAJOR_TAG" "$LATEST_MAJOR_RELEASE" && git push -f origin "refs/tags/$MAJOR_TAG"
