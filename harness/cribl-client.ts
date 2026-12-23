/**
 * Cribl management API client for pack testing.
 *
 * TypeScript port of the criblpacks/cribl-palo-alto-networks pattern.
 * Streamlined for Vitest-based fixture testing.
 *
 * References:
 * - https://docs.cribl.io/api-reference/
 * - https://github.com/criblpacks/cribl-palo-alto-networks
 */

import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { readdir } from "node:fs/promises";
import * as path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { create as tarCreate } from "tar";
import { parse as yamlParse } from "yaml";
import { parseRouteFilter } from "./parse-filter.js";

// PACK_DIR points to the caller's checkout, which owns the pack and fixtures.
const packDir = process.env.PACK_DIR;
if (packDir === undefined || packDir.length === 0) {
  throw new Error("PACK_DIR env var must point to the caller's pack root");
}
export const PACK_ROOT = path.resolve(packDir);

export interface CriblClientOptions {
  host?: string | undefined;
  port?: number | undefined;
  username?: string | undefined;
  password?: string | undefined;
  scheme?: "http" | "https" | undefined;
}

export interface CriblEvent {
  [key: string]: unknown;
}

export interface Route {
  id?: string;
  name?: string;
  pipeline: string;
  filter?: string;
  output?: string;
  targetContext?: string;
  final?: boolean;
  disabled?: boolean;
  [key: string]: unknown;
}

export interface RouteFlowResult {
  route: Route;
  pipeline: string;
  events: CriblEvent[];
}

/**
 * Find the first enabled route matching any event, using the local filter
 * matcher. A canonical final default route matches every event.
 */
export function matchRoute(routes: Route[], events: CriblEvent[]): Route {
  const skippedFilters: string[] = [];
  for (const [index, route] of routes.entries()) {
    if (route.disabled === true) continue;
    const parsed = parseRouteFilter(route, index, routes.length);
    if (parsed.kind === "unsupported") {
      skippedFilters.push(parsed.expression);
      continue;
    }
    if (parsed.kind === "catch-all") return route;
    const matches = events.some(
      (event) => event[parsed.field] === parsed.value,
    );
    if (matches) return route;
  }

  throw new Error(
    `No matching route for given events. Filters skipped (unparseable by local matcher): ${JSON.stringify(skippedFilters)}`,
  );
}

/** Replace each `C.vars.<name>` with that variable's value from default/vars.yml. */
export function resolvePackVars(
  text: string,
  vars: Record<string, { value?: unknown }>,
): string {
  return text.replace(/\bC\.vars\.(\w+)/g, (reference, name: string) =>
    String(vars[name]?.value ?? reference),
  );
}

/** Read route.yml with the pack's own variables filled in to each filter. */
export function loadRouteConfig(): { routes?: Route[] } {
  const dir = path.join(PACK_ROOT, "default");
  const varsFile = path.join(dir, "vars.yml");
  const vars = existsSync(varsFile)
    ? ((yamlParse(readFileSync(varsFile, "utf-8")) ?? {}) as Record<
        string,
        { value?: unknown }
      >)
    : {};
  const config = yamlParse(
    readFileSync(path.join(dir, "pipelines", "route.yml"), "utf-8"),
  ) as { routes?: Route[] };
  for (const route of config.routes ?? []) {
    if (typeof route.filter === "string") {
      route.filter = resolvePackVars(route.filter, vars);
    }
  }
  return config;
}

export type PackType = "edge" | "stream";

const REQUIRED_FIELDS: Record<PackType, readonly string[]> = {
  edge: ["sourcetype", "index"],
  stream: ["host", "source", "_time"],
};

// Base Cribl pack contents — only these top-level entries (mix of directories
// and files) ship inside the .crbl, alongside whatever ADDITIONAL_FILES names.
// Whitelisting keeps the tarball stable as repo-level dev tooling (flake.nix,
// biome.jsonc, etc.) accumulates. node-tar's create() recurses into the
// directory entries automatically and emits proper directory headers (Cribl
// rejects tarballs missing them).
//
// Exported so `tarball-parity.test.ts` can assert it stays in sync with the
// `INCLUDE=(...)` line in the shared script from `jpe-cribl/.github`.
export const PACK_ROOT_ENTRIES = new Set([
  "data",
  "default",
  "package.json",
  "README.md",
  "LICENSE",
]);

export class CriblClient {
  readonly host: string;
  readonly port: number;
  readonly username: string;
  readonly password: string;
  readonly scheme: string;
  private cachedToken: string | null = null;

  constructor(options: CriblClientOptions = {}) {
    this.host = options.host ?? "localhost";
    this.port = options.port ?? 9000;
    if (!options.username?.trim() || !options.password?.trim()) {
      throw new Error("Set CRIBL_USER and CRIBL_PASS for the test instance");
    }
    this.username = options.username;
    this.password = options.password;
    this.scheme = options.scheme ?? "http";
  }

  get baseUrl(): string {
    return `${this.scheme}://${this.host}:${this.port}/api/v1`;
  }

  private async login(): Promise<string> {
    const response = await fetch(`${this.baseUrl}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username: this.username,
        password: this.password,
      }),
    });
    if (!response.ok) {
      throw new Error(`Cribl login failed: HTTP ${response.status}`);
    }
    const body = (await response.json()) as { token: string };
    return body.token;
  }

  async token(): Promise<string> {
    if (this.cachedToken === null) {
      this.cachedToken = await this.login();
    }
    return this.cachedToken;
  }

  /**
   * Send an authenticated HTTP request to the Cribl management API.
   *
   * The `pack` option scopes the URL to `/p/<pack>/<endpoint>` (matches
   * Cribl's pack-namespaced preview routes).
   */
  async call(
    method: string,
    endpoint: string,
    options: {
      pack?: string | undefined;
      payload?: unknown;
      body?: string | Uint8Array | undefined;
      params?: Record<string, string | number> | undefined;
      authenticated?: boolean | undefined;
      contentType?: string | undefined;
    } = {},
  ): Promise<unknown> {
    const prefix = options.pack !== undefined ? `/p/${options.pack}` : "";
    const search =
      options.params !== undefined
        ? `?${new URLSearchParams(
            Object.fromEntries(
              Object.entries(options.params).map(([k, v]) => [k, String(v)]),
            ),
          ).toString()}`
        : "";
    const url = `${this.baseUrl}${prefix}${endpoint}${search}`;

    const headers: Record<string, string> = {};
    if (options.authenticated !== false) {
      headers.authorization = `Bearer ${await this.token()}`;
    }

    let body: string | Uint8Array | undefined;
    if (options.payload !== undefined) {
      headers["content-type"] = options.contentType ?? "application/json";
      body = JSON.stringify(options.payload);
    } else if (options.body !== undefined) {
      headers["content-type"] =
        options.contentType ?? "application/octet-stream";
      body = options.body;
    }

    const init: RequestInit = { method: method.toUpperCase(), headers };
    if (body !== undefined) init.body = body;
    const response = await fetch(url, init);
    const text = await response.text();

    if (!response.ok) {
      throw new Error(
        `Cribl API ${method.toUpperCase()} ${endpoint} failed: HTTP ${response.status} ${response.statusText} — ${text || "<empty body>"}`,
      );
    }

    // Try JSON first; fall back to NDJSON; fall back to raw text.
    if (text.length === 0) return null;
    try {
      return JSON.parse(text);
    } catch {
      // NDJSON (newline-delimited)
      const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
      try {
        return lines.map((line) => JSON.parse(line));
      } catch {
        return text;
      }
    }
  }

  // ---- Lifecycle -------------------------------------------------------

  async waitUntilReady(timeoutSeconds = 120): Promise<void> {
    const deadline = Date.now() + timeoutSeconds * 1000;
    let lastError: unknown;
    while (Date.now() < deadline) {
      try {
        const response = await fetch(`${this.baseUrl}/health`);
        if (response.status === 200) return;
      } catch (err) {
        lastError = err;
      }
      await sleep(2000);
    }
    throw new Error(
      `Cribl at ${this.baseUrl} did not become ready in ${timeoutSeconds}s (last error: ${String(lastError)})`,
    );
  }

  // ---- Pack management -------------------------------------------------

  /**
   * Build an in-memory .crbl tarball from packRoot, excluding test/dev directories.
   */
  static async createPackTarball(packRoot: string): Promise<Buffer> {
    const entries = await collectTarballEntries(packRoot);
    const stream = tarCreate(
      {
        gzip: true,
        cwd: packRoot,
        portable: true,
        // Normalize ownership so the tarball is deterministic.
        mtime: new Date(0),
        // Route and pipeline tests need no Sources; Edge-only Sources do not install on Stream.
        filter: (entryPath) => entryPath !== "default/inputs.yml",
      },
      entries,
    );
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  /**
   * Upload a .crbl tarball, install it, and (optionally) wait for it to register.
   *
   * Cribl's pack install is asynchronous — the POST returns before the pack
   * is fully registered. If `expectedId` is provided, poll /packs until it
   * appears (or throw on timeout). Without `expectedId`, returns immediately
   * after the install POST.
   */
  async installPack(
    tarball: Buffer,
    expectedId?: string,
    timeoutSeconds = 30,
  ): Promise<void> {
    const filename = `${randomUUID()}.crbl`;
    const upload = await this.call("put", "/packs", {
      params: { filename, size: tarball.length },
      body: new Uint8Array(tarball),
    });
    if (upload !== null && upload !== undefined) {
      await this.call("post", "/packs", { payload: upload });
    }

    if (expectedId === undefined) return;

    const deadline = Date.now() + timeoutSeconds * 1000;
    let installed: (string | undefined)[] = [];
    while (Date.now() < deadline) {
      installed = (await this.listPacks()).map((p) => p.id);
      if (installed.includes(expectedId)) return;
      await sleep(500);
    }
    throw new Error(
      `Pack '${expectedId}' did not appear in /packs after ${timeoutSeconds}s. Currently installed: ${JSON.stringify(installed)}`,
    );
  }

  async deletePack(packId: string): Promise<void> {
    const info = await this.call("get", `/packs/${packId}`);
    if (info !== null && info !== undefined) {
      await this.call("delete", `/packs/${packId}`, { payload: info });
    }
  }

  async listPacks(): Promise<{ id?: string }[]> {
    const response = await this.call("get", "/packs");
    if (
      response !== null &&
      typeof response === "object" &&
      "items" in response
    ) {
      const items = (response as { items: unknown }).items;
      if (Array.isArray(items)) return items as { id?: string }[];
    }
    return [];
  }

  // ---- Sample lifecycle -----------------------------------------------

  async saveSample(name: string, events: CriblEvent[]): Promise<string> {
    const response = (await this.call("post", "/system/samples", {
      payload: { sampleName: name, context: { events } },
    })) as { items: { id: string }[] };
    if (response.items[0] === undefined) {
      throw new Error(`saveSample('${name}') returned no items`);
    }
    return response.items[0].id;
  }

  async deleteSample(sampleId: string): Promise<void> {
    const info = await this.call("get", `/system/samples/${sampleId}`);
    if (
      info !== null &&
      typeof info === "object" &&
      "items" in info &&
      Array.isArray((info as { items: unknown }).items) &&
      (info as { items: unknown[] }).items.length > 0
    ) {
      await this.call("delete", `/system/samples/${sampleId}`, {
        payload: (info as { items: unknown[] }).items[0],
      });
    }
  }

  async deleteAllSamples(): Promise<void> {
    const response = await this.call("get", "/system/samples");
    if (
      response === null ||
      typeof response !== "object" ||
      !("items" in response)
    )
      return;
    const items = (response as { items: unknown[] }).items;
    if (!Array.isArray(items)) return;
    for (const sample of items) {
      if (
        sample !== null &&
        typeof sample === "object" &&
        "isTemplate" in sample
      )
        continue;
      const id = (sample as { id?: string }).id;
      if (id !== undefined) {
        await this.call("delete", `/system/samples/${id}`, { payload: sample });
      }
    }
  }

  // ---- Pipeline execution ---------------------------------------------

  async runPipeline(
    pipeline: string,
    sampleId: string,
    options: {
      pack?: string | undefined;
      timeoutMs?: number;
      memoryMb?: number;
    } = {},
  ): Promise<CriblEvent[]> {
    const response = await this.call("post", "/preview", {
      pack: options.pack,
      payload: {
        mode: "pipe",
        pipelineId: pipeline,
        level: 3,
        sampleId,
        dropped: true,
        cpuProfile: false,
        timeout: options.timeoutMs ?? 10_000,
        memory: options.memoryMb ?? 2048,
      },
    });
    if (
      response !== null &&
      typeof response === "object" &&
      "items" in response
    ) {
      const items = (response as { items: unknown }).items;
      if (Array.isArray(items)) return items as CriblEvent[];
    }
    if (Array.isArray(response)) return response as CriblEvent[];
    return [];
  }

  // ---- Route flow + assertions ----------------------------------------

  /**
   * Match events against route.yml filters, then execute the matched pipeline.
   *
   * Cribl's `/preview` API has no `mode: "route"` — this is the local
   * fallback. Loads `PACK_ROOT/default/pipelines/route.yml`, evaluates each
   * non-disabled route's filter via `parseRouteFilter` (canonical
   * `<field>=='<value>'` matcher, plus a final `default` catch-all), and on
   * the first match calls `runPipeline` for that route's pipeline.
   *
   * Throws if no route matches (lists any filters skipped because the local
   * matcher doesn't support them, so the caller can decide whether to skip
   * the test vs treat it as a real failure).
   */
  async runRouteFlow(
    sampleId: string,
    events: CriblEvent[],
    options: { pack?: string | undefined } = {},
  ): Promise<RouteFlowResult> {
    const config = loadRouteConfig();

    const route = matchRoute(config.routes ?? [], events);
    const output = await this.runPipeline(route.pipeline, sampleId, options);
    return { route, pipeline: route.pipeline, events: output };
  }

  /**
   * Assert every event has the canonical output fields for its pack type.
   *
   * Edge packs require `sourcetype` + `index` (Splunk-canonical routing fields).
   * Stream packs require `host` + `source` + `_time`.
   *
   * When `packType` is undefined, infer from `package.json` name prefix.
   */
  static assertRequiredFields(events: CriblEvent[], packType?: PackType): void {
    const resolvedType = packType ?? detectPackType();
    const required = REQUIRED_FIELDS[resolvedType];

    const violations: string[] = [];
    for (const [i, event] of events.entries()) {
      const missing = required.filter((field) => !(field in event));
      if (missing.length > 0) {
        violations.push(`event ${i}: missing ${JSON.stringify(missing)}`);
      }
    }

    if (violations.length > 0) {
      throw new Error(
        `${resolvedType} pack required fields ${JSON.stringify(required)} missing from ${violations.length}/${events.length} event(s):\n  ${violations.join("\n  ")}`,
      );
    }
  }

  // ---- Live capture (primitives reserved for future integration tests) -

  async startCapture(
    filterExpr: string,
    maxEvents = 100,
    timeoutMs = 30_000,
  ): Promise<string> {
    const response = await this.call("post", "/lib/captures", {
      payload: { filter: filterExpr, maxEvents, timeout: timeoutMs, level: 0 },
    });
    if (
      response === null ||
      typeof response !== "object" ||
      !("captureId" in response)
    ) {
      throw new Error(
        `Unexpected capture response: ${JSON.stringify(response)}`,
      );
    }
    return (response as { captureId: string }).captureId;
  }

  async readCapture(
    captureId: string,
    options: { pollIntervalMs?: number; timeoutSeconds?: number } = {},
  ): Promise<CriblEvent[]> {
    const pollIntervalMs = options.pollIntervalMs ?? 1000;
    const timeoutSeconds = options.timeoutSeconds ?? 60;
    const deadline = Date.now() + timeoutSeconds * 1000;
    while (Date.now() < deadline) {
      const response = await this.call(
        "get",
        `/lib/captures/${captureId}/events`,
      );
      if (
        response !== null &&
        typeof response === "object" &&
        "status" in response &&
        (response as { status: string }).status === "complete"
      ) {
        const items = (response as { items?: unknown }).items;
        return Array.isArray(items) ? (items as CriblEvent[]) : [];
      }
      await sleep(pollIntervalMs);
    }
    throw new Error(
      `Capture ${captureId} did not complete in ${timeoutSeconds}s`,
    );
  }
}

/**
 * Infer pack type from the pack root's package.json name field, falling back
 * to the PACK_TYPE env var when the name carries no type token.
 */
export function detectPackType(): PackType {
  const pkg = JSON.parse(
    readFileSync(path.join(PACK_ROOT, "package.json"), "utf-8"),
  ) as {
    name?: string;
  };
  const name = pkg.name ?? "";
  return detectPackTypeFromName(name, process.env.PACK_TYPE);
}

/**
 * Infer pack type from a lowercase, hyphenated pack ID with an org prefix of
 * one or two segments: `<org>-edge-<name>` or `<org>-stream-<name>` (e.g. `cc`
 * or `acme-labs`). The first `edge` or `stream` after the prefix decides.
 *
 * A name without a type token falls back to `packTypeEnv` (PACK_TYPE). An
 * unrecognised value is an error, not a guess.
 */
export function detectPackTypeFromName(
  name: string,
  packTypeEnv?: string,
): PackType {
  const match = name.match(
    /^[a-z0-9]+(?:-[a-z0-9]+)??-(edge|stream)-[a-z0-9]+(?:-[a-z0-9]+)*$/,
  );
  if (match?.[1] === "edge") return "edge";
  if (match?.[1] === "stream") return "stream";

  if (packTypeEnv !== undefined && packTypeEnv.length > 0) {
    if (packTypeEnv === "edge" || packTypeEnv === "stream") return packTypeEnv;
    throw new Error(
      `Invalid PACK_TYPE '${packTypeEnv}'; expected 'edge' or 'stream'.`,
    );
  }

  throw new Error(
    `Cannot detect pack_type from package.json name '${name}' and PACK_TYPE. Expected the name to be '<org>-edge-<name>' or '<org>-stream-<name>', where <org> is one or two segments (e.g. 'cc' or 'acme-labs'), or set PACK_TYPE to 'edge' or 'stream'.`,
  );
}

/**
 * Read the pack id (package.json name) — used by tests + setup.
 */
export function getPackId(): string {
  const pkg = JSON.parse(
    readFileSync(path.join(PACK_ROOT, "package.json"), "utf-8"),
  ) as {
    name?: string;
  };
  if (pkg.name === undefined || pkg.name.length === 0) {
    throw new Error('package.json missing required "name" field');
  }
  return pkg.name;
}

// ---- Internal helpers --------------------------------------------------

async function collectTarballEntries(packRoot: string): Promise<string[]> {
  const dirents = await readdir(packRoot, { withFileTypes: true });
  const entries = new Set(
    dirents
      .filter((d) => PACK_ROOT_ENTRIES.has(d.name))
      .map((d) => d.name)
      .concat(additionalFiles(packRoot)),
  );
  // Sort for determinism — readdir() ordering varies across filesystems.
  return [...entries].sort();
}

/**
 * Additional top-level entries named by ADDITIONAL_FILES, split at white
 * space and limited to the names that exist under packRoot — the same
 * whitelist `scripts/build-crbl.sh` applies. A name may carry a folder
 * (`default/pack.yml`); it then ships as one nested entry.
 */
function additionalFiles(packRoot: string): string[] {
  return (process.env.ADDITIONAL_FILES ?? "")
    .split(/\s+/)
    .filter((name) => name.length > 0 && existsSync(path.join(packRoot, name)));
}
