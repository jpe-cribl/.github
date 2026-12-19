#!/usr/bin/env bash
set -euo pipefail

export GIT_CONFIG_GLOBAL=/dev/null
export GIT_CONFIG_NOSYSTEM=1
export GIT_EDITOR=true

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
script_path="$repo_root/scripts/move-release-tags.sh"
tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT

origin="$tmp_dir/origin.git"
work="$tmp_dir/work"
mkdir -p "$tmp_dir/bin"
git init --bare --quiet "$origin"

cat > "$tmp_dir/bin/gh" <<'GH_STUB'
#!/usr/bin/env bash
set -euo pipefail

if [[ "${1:-}" != release || "${2:-}" != list ]]; then
  printf 'unexpected gh invocation: %s\n' "$*" >&2
  exit 97
fi

cat "$GH_RELEASES_FILE"
GH_STUB
chmod +x "$tmp_dir/bin/gh"

empty_tree="$(printf '' | git --git-dir="$origin" mktree)"
new_commit() {
  local message="$1"
  printf '%s\n' "$message" |
    GIT_AUTHOR_NAME='Tag Test' \
      GIT_AUTHOR_EMAIL='tag-test@example.invalid' \
      GIT_AUTHOR_DATE='2020-01-01T00:00:00+00:00' \
      GIT_COMMITTER_NAME='Tag Test' \
      GIT_COMMITTER_EMAIL='tag-test@example.invalid' \
      GIT_COMMITTER_DATE='2020-01-01T00:00:00+00:00' \
      git --git-dir="$origin" commit-tree "$empty_tree"
}

tag_commit() {
  local tag="$1"
  local commit="$2"
  git --git-dir="$origin" update-ref "refs/tags/$tag" "$commit"
}

assert_tag() {
  local tag="$1"
  local expected="$2"
  local actual
  actual="$(git --git-dir="$origin" rev-parse "refs/tags/$tag^{commit}")"
  if [[ "$actual" != "$expected" ]]; then
    printf 'FAIL: %s expected %s but got %s\n' "$tag" "$expected" "$actual" >&2
    exit 1
  fi
}

v05_commit="$(new_commit 'release v0.5.0')"
v06_commit="$(new_commit 'release v0.6.0')"
v07_rc_commit="$(new_commit 'prerelease v0.7.0-RC1')"
v10_commit="$(new_commit 'release v1.0.0')"

tag_commit v0.5.0 "$v05_commit"
tag_commit v0.6.0 "$v06_commit"
tag_commit v0.7.0-RC1 "$v07_rc_commit"
tag_commit v1.0.0 "$v10_commit"
tag_commit v0 "$v05_commit"
tag_commit v1 "$v10_commit"
tag_commit latest "$v05_commit"

cat > "$tmp_dir/releases.txt" <<'RELEASES'
v0.5.0
v0.6.0
v0.7.0-RC1
v1.0.0
RELEASES

git init --quiet "$work"
git -C "$work" remote add origin "$origin"
cd "$work"

PATH="$tmp_dir/bin:$PATH" \
  GH_RELEASES_FILE="$tmp_dir/releases.txt" \
  TAG_NAME=v0.6.0 \
  bash "$script_path"

assert_tag latest "$v10_commit"
assert_tag v0 "$v06_commit"
assert_tag v1 "$v10_commit"
printf 'PASS: v0.6.0 updates v0 while latest and v1 stay on v1.0.0\n'

tags_before="$(git --git-dir="$origin" for-each-ref --format='%(refname) %(objectname)' refs/tags | sort)"
PATH="$tmp_dir/bin:$PATH" \
  GH_RELEASES_FILE="$tmp_dir/releases.txt" \
  TAG_NAME=v0.7.0-RC1 \
  bash "$script_path"
tags_after="$(git --git-dir="$origin" for-each-ref --format='%(refname) %(objectname)' refs/tags | sort)"
if [[ "$tags_before" != "$tags_after" ]]; then
  printf 'FAIL: prerelease TAG_NAME changed release tags\n' >&2
  exit 1
fi
printf 'PASS: prerelease TAG_NAME moves no tags\n'
