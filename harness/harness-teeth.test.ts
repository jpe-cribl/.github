/**
 * Harness teeth — meta-tests that prove the assertion helpers used by
 * pipeline and route tests actually catch the failure modes they claim to catch.
 *
 * Shared meta-tests for the assertion helpers in the common harness.
 *
 * These are unit tests over the assertion helpers — no Cribl required.
 * Route checks use local fixture packs. A future refactor that silently
 * breaks `assertPartialMatch` or `assertRequiredFields` (e.g. drops a guard,
 * narrows a check, swaps a `!==` for `==`) fails CI on every pack that
 * inherits this harness. Without these, "the tests pass" only tells us the
 * fixtures we happened to write didn't fail; it tells us nothing about
 * whether the assertion library can catch a real pipeline regression.
 *
 * Each test phrases a known-bad input and asserts the helper throws with a
 * recognizable diagnostic. If you add a new assertion helper to
 * `test-helpers.ts` or `cribl-client.ts`, add a teeth test here.
 */

import { readFileSync } from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse as yamlParse } from "yaml";
import {
  CriblClient,
  type CriblEvent,
  detectPackTypeFromName,
  matchRoute,
  type Route,
  resolvePackVars,
} from "./cribl-client.js";
import { bootstrapAccount } from "./global-setup.js";
import { parseRouteFilter, parseSimpleFilter } from "./parse-filter.js";
import {
  assertDefaultRoutePipeline,
  assertPartialMatch,
} from "./test-helpers.js";

describe("assertDefaultRoutePipeline (fixture packs)", () => {
  function fixture(name: string) {
    const pipelinesDir = fileURLToPath(
      new URL(`./fixtures/${name}/default/pipelines/`, import.meta.url),
    );
    const { routes } = yamlParse(
      readFileSync(path.join(pipelinesDir, "route.yml"), "utf-8"),
    ) as { routes: Route[] };
    return { route: routes[0] as Route, pipelinesDir };
  }

  it("accepts a default drop_unmatched route with its pipeline present", () => {
    const { route, pipelinesDir } = fixture("drop-unmatched");
    expect(() => assertDefaultRoutePipeline(route, pipelinesDir)).not.toThrow();
  });

  it("rejects a default route referencing a missing pipeline", () => {
    const { route, pipelinesDir } = fixture("missing-default-pipeline");
    expect(() => assertDefaultRoutePipeline(route, pipelinesDir)).toThrow(
      /Route 'default' references pipeline 'drop_unmatched' but .*drop_unmatched\/conf\.yml does not exist/,
    );
  });

  it.each(["passthru", "devnull"])(
    "keeps the built-in %s pipeline exemption",
    (pipeline) => {
      const { route, pipelinesDir } = fixture("missing-default-pipeline");
      expect(() =>
        assertDefaultRoutePipeline({ ...route, pipeline }, pipelinesDir),
      ).not.toThrow();
    },
  );
});

describe("test authentication", () => {
  it("requires explicit credentials", () => {
    expect(() => new CriblClient()).toThrow(/CRIBL_USER/);
    expect(() => new CriblClient({ username: " " })).toThrow(/CRIBL_PASS/);
  });

  it("accepts only a single named bootstrap account", () => {
    const record = JSON.stringify({ username: "fixture", roles: [] });
    expect(bootstrapAccount(record).roles).toEqual([]);
    for (const invalid of ["", "{}", "{", `${record}\n${record}`]) {
      expect(() => bootstrapAccount(invalid)).toThrow(
        /^Expected one Cribl bootstrap account$/,
      );
    }
  });
});

describe("assertPartialMatch (teeth)", () => {
  it("passes when actual matches expected exactly", () => {
    expect(() =>
      assertPartialMatch([{ a: 1, b: "x" }], [{ a: 1, b: "x" }], "ctx"),
    ).not.toThrow();
  });

  it("passes when actual has extra keys beyond expected (partial-match contract)", () => {
    expect(() =>
      assertPartialMatch(
        [{ a: 1, b: "x", extra: true }],
        [{ a: 1, b: "x" }],
        "ctx",
      ),
    ).not.toThrow();
  });

  it("throws when an expected key is missing from actual", () => {
    expect(() =>
      assertPartialMatch([{ a: 1 }], [{ a: 1, b: "x" }], "fixture-a"),
    ).toThrow(/expected key 'b' missing/);
  });

  it("throws when an expected value differs from actual", () => {
    expect(() =>
      assertPartialMatch([{ a: 1 }], [{ a: 2 }], "fixture-b"),
    ).toThrow(/key 'a'/);
  });

  it("throws on event-count mismatch (actual longer)", () => {
    expect(() =>
      assertPartialMatch([{ a: 1 }, { a: 2 }], [{ a: 1 }], "fixture-c"),
    ).toThrow(/produced 2 events, expected 1/);
  });

  it("throws on event-count mismatch (actual shorter)", () => {
    expect(() =>
      assertPartialMatch([{ a: 1 }], [{ a: 1 }, { a: 2 }], "fixture-d"),
    ).toThrow(/produced 1 events, expected 2/);
  });
});

describe("CriblClient.assertRequiredFields (teeth)", () => {
  it("passes when edge required fields are present", () => {
    const events: CriblEvent[] = [{ sourcetype: "s", index: "main" }];
    expect(() =>
      CriblClient.assertRequiredFields(events, "edge"),
    ).not.toThrow();
  });

  it("throws when edge sourcetype is missing", () => {
    const events: CriblEvent[] = [{ index: "main" }];
    expect(() => CriblClient.assertRequiredFields(events, "edge")).toThrow(
      /sourcetype/,
    );
  });

  it("throws when edge index is missing", () => {
    const events: CriblEvent[] = [{ sourcetype: "s" }];
    expect(() => CriblClient.assertRequiredFields(events, "edge")).toThrow(
      /index/,
    );
  });

  it("passes when stream required fields are present", () => {
    const events: CriblEvent[] = [{ host: "h", source: "src", _time: 0 }];
    expect(() =>
      CriblClient.assertRequiredFields(events, "stream"),
    ).not.toThrow();
  });

  it("throws when stream host is missing", () => {
    const events: CriblEvent[] = [{ source: "src", _time: 0 }];
    expect(() => CriblClient.assertRequiredFields(events, "stream")).toThrow(
      /host/,
    );
  });

  it("throws when stream _time is missing", () => {
    const events: CriblEvent[] = [{ host: "h", source: "src" }];
    expect(() => CriblClient.assertRequiredFields(events, "stream")).toThrow(
      /_time/,
    );
  });

  it("reports the count of violating events", () => {
    const events: CriblEvent[] = [
      { sourcetype: "s", index: "main" },
      { sourcetype: "s" },
      {},
    ];
    expect(() => CriblClient.assertRequiredFields(events, "edge")).toThrow(
      /2\/3 event\(s\)/,
    );
  });
});

describe("resolvePackVars (teeth)", () => {
  it("fills in a known variable and keeps an unknown one", () => {
    const vars = { dt: { value: "'mac'" } };
    expect(resolvePackVars("datatype==C.vars.dt", vars)).toBe(
      "datatype=='mac'",
    );
    expect(resolvePackVars("datatype==C.vars.other", vars)).toBe(
      "datatype==C.vars.other",
    );
  });
});

describe("parseSimpleFilter (teeth)", () => {
  it("classifies canonical equality as simple", () => {
    const parsed = parseSimpleFilter("datatype=='cribl-demo'");
    expect(parsed.kind).toBe("simple");
    if (parsed.kind === "simple") {
      expect(parsed.field).toBe("datatype");
      expect(parsed.value).toBe("cribl-demo");
    }
  });

  it("classifies double-quoted equality as simple", () => {
    const parsed = parseSimpleFilter('sourcetype=="json"');
    expect(parsed.kind).toBe("simple");
  });

  it("classifies boolean expressions as unsupported (not silently simple)", () => {
    const parsed = parseSimpleFilter("a=='x' && b=='y'");
    expect(parsed.kind).toBe("unsupported");
    if (parsed.kind === "unsupported") {
      expect(parsed.expression).toBe("a=='x' && b=='y'");
    }
  });

  it("classifies function calls as unsupported", () => {
    const parsed = parseSimpleFilter("includes(_raw, 'error')");
    expect(parsed.kind).toBe("unsupported");
  });

  it("classifies null/undefined input as unsupported with empty expression", () => {
    expect(parseSimpleFilter(null).kind).toBe("unsupported");
    expect(parseSimpleFilter(undefined).kind).toBe("unsupported");
  });
});

describe("parseRouteFilter (teeth)", () => {
  it("rejects true filters on routes not named default", () => {
    expect(parseRouteFilter({ id: "logs", filter: "true" }, 0, 1).kind).toBe(
      "unsupported",
    );
  });

  it("rejects a default true filter before the last route", () => {
    expect(parseRouteFilter({ id: "default", filter: "true" }, 0, 2).kind).toBe(
      "unsupported",
    );
  });

  it("accepts true only on the last default route", () => {
    expect(parseRouteFilter({ id: "default", filter: "true" }, 1, 2).kind).toBe(
      "catch-all",
    );
  });
});

describe("matchRoute (teeth)", () => {
  it("selects a final default route for unmatched events only when present", () => {
    const routes = [
      { id: "logs", pipeline: "logs", filter: "datatype=='a'" },
      { id: "default", pipeline: "passthru", filter: "true" },
    ];
    const event: CriblEvent = { datatype: "zzz" };

    expect(matchRoute(routes, [event]).id).toBe("default");
    expect(() => matchRoute(routes.slice(0, 1), [event])).toThrow(
      /No matching route/,
    );
  });
});

describe("detectPackTypeFromName (teeth)", () => {
  it("detects an org-prefixed Edge pack ID", () => {
    expect(detectPackTypeFromName("acme-edge-foo-io")).toBe("edge");
  });

  it("detects Edge when the name contains a later stream segment", () => {
    expect(detectPackTypeFromName("cc-edge-stream-io")).toBe("edge");
  });

  it("detects Stream when the name contains a later edge segment", () => {
    expect(detectPackTypeFromName("visicore-stream-edge-io")).toBe("stream");
  });

  it("accepts a two-segment org prefix", () => {
    expect(detectPackTypeFromName("acme-labs-edge-stream-io")).toBe("edge");
  });

  it("rejects a three-segment org prefix", () => {
    expect(() => detectPackTypeFromName("a-b-c-edge-foo")).toThrow(
      /Cannot detect pack_type/,
    );
  });

  it("rejects a name without an Edge or Stream segment", () => {
    expect(() => detectPackTypeFromName("foo-io")).toThrow(
      /Cannot detect pack_type/,
    );
  });

  it("lets the name decide over a conflicting PACK_TYPE", () => {
    expect(detectPackTypeFromName("acme-edge-foo-io", "stream")).toBe("edge");
    expect(detectPackTypeFromName("cc-stream-foo-io", "edge")).toBe("stream");
  });

  it("falls back to PACK_TYPE when the name carries no type token", () => {
    expect(detectPackTypeFromName("foo-io", "edge")).toBe("edge");
    expect(detectPackTypeFromName("foo-io", "stream")).toBe("stream");
  });

  it("rejects an invalid PACK_TYPE instead of guessing", () => {
    for (const invalid of ["Edge", "edge-stream", "edge stream", " "]) {
      expect(() => detectPackTypeFromName("foo-io", invalid)).toThrow(
        new RegExp(`Invalid PACK_TYPE '${invalid}'`),
      );
    }
  });

  it("names the pack ID and PACK_TYPE when neither decides", () => {
    expect(() => detectPackTypeFromName("foo-io")).toThrow(
      /package\.json name 'foo-io' and PACK_TYPE/,
    );
    expect(() => detectPackTypeFromName("foo-io")).toThrow(
      /Expected the name to be '<org>-edge-<name>'/,
    );
    expect(() => detectPackTypeFromName("foo-io")).toThrow(
      /set PACK_TYPE to 'edge' or 'stream'/,
    );
  });
});
