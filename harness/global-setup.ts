/**
 * Vitest globalSetup — runs once per test session, before all test files.
 *
 * Connects to the Cribl container, builds + installs this pack, exposes the
 * pack id via env var so test files can reuse it. The token is NOT shared
 * across processes; each test file's CriblClient re-authenticates on first
 * use (cheap — one HTTP call).
 */

import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { CriblClient, getPackId, PACK_ROOT } from "./cribl-client.js";

// Only the disposable Actions service has a single bootstrap account.
// Local runs supply CRIBL_USER and CRIBL_PASS and never modify a user store.
export function bootstrapAccount(contents: string) {
  const lines = contents.trim().split(/\r?\n/);
  if (lines.length === 1 && lines[0]) {
    try {
      const account = JSON.parse(lines[0]);
      if (typeof account.username === "string" && account.username.trim()) {
        return account as Record<string, unknown> & { username: string };
      }
    } catch {
      // JSON parse errors can expose the contents of the user store.
    }
  }
  throw new Error("Expected one Cribl bootstrap account");
}

async function configureService(id: string) {
  if (
    process.env.GITHUB_ACTIONS !== "true" ||
    !/^[a-f0-9]{64}$/.test(id) ||
    process.env.CRIBL_HOST !== "localhost" ||
    process.env.CRIBL_PORT !== "9000"
  ) {
    throw new Error("Expected an isolated Actions service");
  }
  const file = "/opt/cribl/local/cribl/auth/users.json";
  const readAccount = () => {
    const result = spawnSync("docker", ["exec", id, "cat", file], {
      encoding: "utf8",
      timeout: 5000,
    });
    if (result.status !== 0)
      throw new Error("Cannot read Cribl service account");
    return bootstrapAccount(result.stdout);
  };
  const account = readAccount();
  const password = randomBytes(30).toString("base64url");
  process.stdout.write(`::add-mask::${password}\n`);
  const previous = account.passwd;
  delete account.passwd;
  account.password = password;
  const result = spawnSync("docker", ["exec", "-i", id, "tee", file], {
    input: `${JSON.stringify(account)}\n`,
    stdio: ["pipe", "ignore", "ignore"],
    timeout: 5000,
  });
  if (result.status !== 0)
    throw new Error("Cannot provision Cribl service account");
  // Wait for Cribl to rehash the replacement before the first login.
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    await sleep(2000);
    const current = readAccount();
    if (current.passwd && current.passwd !== previous && !current.password) {
      process.env.CRIBL_USER = account.username;
      process.env.CRIBL_PASS = password;
      return;
    }
  }
  throw new Error("Cribl did not reload the service account");
}

export async function setup(): Promise<void> {
  const packId = getPackId();
  const container = process.env.CRIBL_TEST_CONTAINER;
  if (container !== undefined) await configureService(container);

  const client = new CriblClient({
    host: process.env.CRIBL_HOST,
    port:
      process.env.CRIBL_PORT !== undefined
        ? Number(process.env.CRIBL_PORT)
        : undefined,
    username: process.env.CRIBL_USER,
    password: process.env.CRIBL_PASS,
  });

  await client.waitUntilReady();
  process.env.CRIBL_PACK_ID = packId;
  const tarball = await CriblClient.createPackTarball(PACK_ROOT);
  await client.installPack(tarball, packId);
}

export async function teardown(): Promise<void> {
  const packId = process.env.CRIBL_PACK_ID;
  if (packId === undefined) return;

  const client = new CriblClient({
    host: process.env.CRIBL_HOST,
    port:
      process.env.CRIBL_PORT !== undefined
        ? Number(process.env.CRIBL_PORT)
        : undefined,
    username: process.env.CRIBL_USER,
    password: process.env.CRIBL_PASS,
  });

  try {
    await client.deletePack(packId);
  } catch {
    // best-effort cleanup
  }
  try {
    await client.deleteAllSamples();
  } catch {
    // best-effort cleanup
  }
}
