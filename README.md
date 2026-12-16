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
        cribl_versions: '[{"version":"4.20.4","required":true}]'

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
- `cribl_versions`: JSON version matrix; defaults to `latest` (required),
  `4.17.1` (optional), and `4.16.1` (optional).
- `node_version`: defaults to `lts/*`.
- `yq_version`: defaults to `4.44.5`.

### Release

`cribl-pack-release.yml` builds `.crbl` archives and uploads them to a draft
release.

- `additional_files`: optional space-separated paths; defaults to empty.
- `tag`: draft release tag; defaults to the caller's `github.ref_name`.

Caller job:

```yaml
jobs:
  release:
    uses: jpe-cribl/.github/.github/workflows/cribl-pack-release.yml@v0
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

### Edge runtime gate

`cribl-pack-edge.yml` builds and installs the pack on Cribl Edge 4.20.4, checks
that every packed Source starts disabled, then enables the three named Sources
and verifies that each produces an event. The Source values are IDs from the
pack. The installer comes from Cribl's published version list for `cribl_version`.

Caller job:

```yaml
jobs:
  edge-gate:
    uses: jpe-cribl/.github/.github/workflows/cribl-pack-edge.yml@v0
    with:
      ul_source: apple-unified-logs
      file_source: file-seed
      exec_source: exec-heartbeat
      file_seed_path: /tmp/cribl-edge-gate.log
```
