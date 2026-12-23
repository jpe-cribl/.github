/**
 * Tarball parity — the test-path tarball builder and the release-path tarball
 * builder must include the same top-level entries.
 *
 * Shared parity check over the caller pack and shared release script.
 *
 * The .crbl whitelist is maintained in two places:
 *   - `harness/cribl-client.ts::PACK_ROOT_ENTRIES` (used in the CI test job)
 *   - the shared `scripts/build-crbl.sh` from `jpe-cribl/.github` (release workflow)
 *
 * If they drift, CI passes against one whitelist and ships a tarball with a
 * different whitelist — exactly the failure mode "fixed in commit 452f029
 * (top-level whitelist for createPackTarball)" was meant to prevent. This
 * test pins them together: it builds the tarball both ways from the live
 * pack root and asserts the set of entries matches.
 *
 * No Cribl required. Runs as a plain unit test.
 */

import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CriblClient, PACK_ROOT, PACK_ROOT_ENTRIES } from "./cribl-client.js";

const BUILD_SCRIPT = path.join(
  PACK_ROOT,
  ".gh-shared",
  "scripts",
  "build-crbl.sh",
);
const REPO_NAME = "tarball-parity-test";
const HARNESS_OMISSION = "default/inputs.yml";
const TAG_NAME = "v0.0.0-parity";
const RELEASE_TARBALL = `/tmp/${REPO_NAME}-${TAG_NAME}.crbl`;
const RELEASE_TARBALL_LATEST = `/tmp/${REPO_NAME}.crbl`;

let tmpDir: string;
let testTarballPath: string;

beforeAll(async () => {
  if (!existsSync(BUILD_SCRIPT)) {
    throw new Error(
      "Shared scripts are missing at .gh-shared/scripts/build-crbl.sh",
    );
  }

  tmpDir = mkdtempSync(path.join(tmpdir(), "tarball-parity-"));

  // Build the release-path tarball.
  execFileSync(BUILD_SCRIPT, {
    cwd: PACK_ROOT,
    env: { ...process.env, REPO_NAME, TAG_NAME },
    stdio: "pipe",
  });

  // Build the test-path tarball (in-memory) and write it next to the release
  // tarball so we can extract both the same way.
  const buffer = await CriblClient.createPackTarball(PACK_ROOT);
  testTarballPath = path.join(tmpDir, "test-path.crbl");
  writeFileSync(testTarballPath, buffer);
});

afterAll(() => {
  for (const p of [tmpDir, RELEASE_TARBALL, RELEASE_TARBALL_LATEST]) {
    if (existsSync(p)) rmSync(p, { recursive: true, force: true });
  }
});

function listTarballEntries(tarball: string): string[] {
  const out = execFileSync("tar", ["-tzf", tarball], { encoding: "utf8" });
  return out
    .split("\n")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .sort();
}

function parseIncludeFromShellScript(): string[] {
  const script = readFileSync(BUILD_SCRIPT, "utf8");
  const match = script.match(/^INCLUDE=\(([^)]+)\)/m);
  if (match === null || match[1] === undefined) {
    throw new Error(
      `Could not parse INCLUDE=(...) from ${BUILD_SCRIPT} — has the script format changed?`,
    );
  }
  return match[1]
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .sort();
}

describe("tarball builder parity", () => {
  it("release-path and test-path tarballs differ only by default/inputs.yml", () => {
    const releaseEntries = listTarballEntries(RELEASE_TARBALL);
    const testEntries = listTarballEntries(testTarballPath);
    expect(testEntries).not.toContain(HARNESS_OMISSION);
    expect(testEntries).toEqual(
      releaseEntries.filter((entry) => entry !== HARNESS_OMISSION),
    );
  });

  it("ADDITIONAL_FILES adds an existing entry and skips a missing one in both builds", async () => {
    const dir = mkdtempSync(path.join(PACK_ROOT, "additional-"));
    const existing = `${path.basename(dir)}/existing.txt`;
    const missing = `${path.basename(dir)}/missing.txt`;
    const additionalTarball = path.join(tmpDir, "additional.crbl");
    writeFileSync(path.join(PACK_ROOT, existing), "additional pack file\n");
    process.env.ADDITIONAL_FILES = `${existing} ${missing}`;
    try {
      execFileSync(BUILD_SCRIPT, {
        cwd: PACK_ROOT,
        env: { ...process.env, REPO_NAME, TAG_NAME },
        stdio: "pipe",
      });
      writeFileSync(
        additionalTarball,
        await CriblClient.createPackTarball(PACK_ROOT),
      );
    } finally {
      delete process.env.ADDITIONAL_FILES;
      rmSync(dir, { recursive: true, force: true });
    }

    const testEntries = listTarballEntries(additionalTarball);
    expect(testEntries).toContain(existing);
    expect(testEntries).not.toContain(missing);
    expect(testEntries).toEqual(
      listTarballEntries(RELEASE_TARBALL).filter(
        (entry) => entry !== HARNESS_OMISSION,
      ),
    );
  });

  it("shell INCLUDE=(...) is a subset of PACK_ROOT_ENTRIES", () => {
    // The shell whitelist conditionally adds LICENSE inside an `if` block, so
    // we compare the static INCLUDE list against PACK_ROOT_ENTRIES rather than
    // requiring exact equality. Every name in the shell list must appear in
    // the TS set — drift in either direction fails.
    const shellIncludes = parseIncludeFromShellScript();
    const tsWhitelist = Array.from(PACK_ROOT_ENTRIES).sort();
    for (const name of shellIncludes) {
      expect(
        tsWhitelist,
        `shell INCLUDE=(...) contains '${name}' but PACK_ROOT_ENTRIES does not — drift detected`,
      ).toContain(name);
    }
  });

  it("PACK_ROOT_ENTRIES covers every conditional entry in build-crbl.sh", () => {
    // Catches the inverse drift: build-crbl.sh's conditional `LICENSE` (or any
    // future conditional addition) must be allow-listed in PACK_ROOT_ENTRIES.
    const script = readFileSync(BUILD_SCRIPT, "utf8");
    const conditionalAdds = Array.from(
      script.matchAll(/INCLUDE\+=\(([^)]+)\)/g),
      (m) => (m[1] ?? "").trim(),
    );
    for (const raw of conditionalAdds) {
      // Skip the ADDITIONAL_FILES loop iteration — it expands a shell variable,
      // not a baked-in conditional path.
      if (/\$\{extra\}/.test(raw)) continue;
      for (const name of raw.split(/\s+/).filter((s) => s.length > 0)) {
        expect(
          Array.from(PACK_ROOT_ENTRIES),
          `build-crbl.sh conditionally adds '${name}' but PACK_ROOT_ENTRIES does not list it — drift detected`,
        ).toContain(name);
      }
    }
  });
});
