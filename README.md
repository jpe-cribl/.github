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
- `cribl_versions`: optional JSON array of `{version, required}` objects. Leave
  it empty to test the newest patch of each of the five newest Cribl minors,
  plus the oldest release that the pack's `minLogStreamVersion` allows. Cribl's
  version manifest supplies the list on every run. A failure blocks the pull
  request only on a version at or above `minLogStreamVersion`. Set
  `minLogStreamVersion` to the oldest version that passes.
- `node_version`: defaults to `lts/*`.
- `yq_version`: optional; the workflow sets the default.

### Release

`cribl-pack-tag.yml` acts only when a push to `main` raises the package version;
it fails on a lower version. It creates and pushes the `v<version>` tag when
missing. It runs `cribl-pack-release.yml` in the same
workflow run after creating and pushing a new tag, or when an existing tag has
no GitHub Release or only a draft. It skips tags with published releases. The
shared release creates or reuses the GitHub Release, builds and attaches the
`.crbl` archive, and publishes it. It moves `latest` to the newest stable
release across all majors. It derives the floating `v<major>` tag from the
release tag being published, then moves that tag to the newest stable release
for that major. Prerelease tags move neither tag.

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
workflows. It completes the full draft, build, publish, and tag update sequence:
`latest` points to the newest stable release across all majors, and the floating
`v<major>` tag derived from the released tag points to the newest stable release
for that major.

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

### Checksums and provenance

`cribl-pack-attest.yml` is opt-in. It downloads a release's `.crbl` archives,
attaches a `SHA256SUMS` file, and records a build provenance attestation for
each archive. Add it after the release job; it needs three permissions:

```yaml
  attest:
    needs: release
    uses: jpe-cribl/.github/.github/workflows/cribl-pack-attest.yml@v0
    permissions:
      contents: write
      id-token: write
      attestations: write
```

- `tag`: release tag; defaults to `v<package.json version>`.

Verify an archive with `gh attestation verify <file>.crbl --repo <owner>/<repo>`.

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
