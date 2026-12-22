# .github

Organization profile

## What a child pack repo contains

- **Pack content:** the pack's `data/`, `default/`, `package.json`, `README.md`,
  and optional `LICENSE`.
- **Thin caller workflows:** retain repository triggers and permissions, call
  the shared workflow, and keep the `pack-tests` required-check gate.

  ```yaml
  name: Test

  on:
    pull_request:
    push:
      branches: [main]

  concurrency:
    group: >-
      ${{ github.workflow }}-${{ github.event.pull_request.number ||
      github.ref }}
    cancel-in-progress: ${{ github.event_name == 'pull_request' }}

  permissions:
    contents: read

  jobs:
    test:
      uses: jpe-cribl/.github/.github/workflows/cribl-pack-test.yml@v0
      with:
        pack_type: edge

    pack-tests:
      name: Pack tests
      needs: test
      if: always()
      timeout-minutes: 2
      runs-on: ubuntu-latest
      steps:
        - name: Require the pack test jobs to pass
          env:
            RESULT: ${{ needs.test.result }}
          run: test "$RESULT" = success
  ```

- **`tests/fixtures/**`:** pack-specific pipeline input and expected-output JSON
  files.

## Shared pack CI

### Test

`cribl-pack-test.yml` validates pack structure and runs the Cribl pipeline
test matrix. The validate job checks out shared `scripts/`; the test job checks
out `harness/` and `scripts/` to `.gh-shared` in the caller workspace. Set
`PACK_DIR` to the caller root so the shared harness loads that pack and its
`tests/fixtures/**`.

The shared workflow ignores legacy caller harness files and
`tests/package.json`; it reads only `tests/fixtures/**` from the caller's
`tests/` directory. Remove the template-generated harness sources and
configuration after adopting the shared workflow. Keep fixtures in the caller
repository.

- `pack_type`: required; `edge` or `stream`.
- `cribl_versions`: optional JSON array of `{version, required}` objects that
  replaces the list from `cribl-versions.yml`.
- `node_version`: defaults to `lts/*`.
- `yq_version`: optional; the workflow sets the default.

### Cribl versions

`cribl-versions.yml` lists the versions to test, as a matrix. The pack test
calls it, and any other test workflow can call it for the same list. The list
holds the newest patch of each of the five newest Cribl minors, plus the oldest
release that the pack's `minLogStreamVersion` allows. Cribl's version manifest
supplies it on every run. Each entry has three fields:

- `version`: the Cribl version.
- `required`: true at or above `minLogStreamVersion`. A failure on any other
  version does not block the pull request. Set `minLogStreamVersion` to the
  oldest version that passes.
- `macos_edge_pkg`: the URL of that version's macOS installer.

### Release

`cribl-pack-tag.yml` acts only when a push to `main` adds `package.json` or
raises its version; it fails on a lower version. It creates and pushes the
`v<version>` tag when missing. It runs `cribl-pack-release.yml` in the same
workflow run after creating and pushing a new tag, or when an existing tag has
no GitHub Release or only a draft. It skips tags with published releases. The
shared release creates or reuses the GitHub Release, builds and attaches the
`.crbl` archive, and publishes it. The `latest` tag then moves to the release
that GitHub marks as latest. A prerelease never moves it.

Child packs call the tag workflow from one thin caller:

```yaml
name: Release

on:
  push:
    branches: [main]
    paths: [package.json]

permissions: {}

jobs:
  release:
    uses: jpe-cribl/.github/.github/workflows/cribl-pack-tag.yml@v0
    permissions:
      contents: write
```

`cribl-pack-release.yml` can also be called directly by existing tag release
workflows. It completes the full draft, build, publish, and tag update sequence.

- `additional_files`: optional space-separated paths; defaults to empty.
- `tag`: release tag; defaults to the caller's `github.ref_name`.

Caller job:

```yaml
jobs:
  release:
    uses: jpe-cribl/.github/.github/workflows/cribl-pack-release.yml@v0
    permissions:
      contents: write
```

### Checksums and signed releases

Turn on release immutability in the pack repository's settings. GitHub then
locks each new release and its tag, shows the SHA-256 of every file, and signs
the release. No workflow is needed. Check a release and a downloaded file:

```sh
gh release verify <tag> --repo <owner>/<repo>
gh release verify-asset <tag> <file>.crbl --repo <owner>/<repo>
```

### End-to-end

`cribl-pack-e2e.yml` checks out the caller pack and runs `e2e/run.ts` with
Node.js 24. It has no inputs. The caller keeps these triggers:

```yaml
on:
  workflow_dispatch:
  pull_request:
    paths:
      - 'e2e/**'
      - '.github/workflows/e2e.yml'

permissions:
  contents: read

jobs:
  e2e:
    uses: jpe-cribl/.github/.github/workflows/cribl-pack-e2e.yml@v0
```
