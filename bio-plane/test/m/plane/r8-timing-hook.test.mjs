/* plane R96 (fix round 8, G106, G120; K4822; control-plane R128, R129): THE DOOR HANDS MODULES THE TIMING HOOK, AND THE OBJECT STATES ITS AGE.
   (1) `gatedOp`, which the control-plane door calls with the context it gives the plane, passes the `stateTiming(name, ms)` it was handed into
   the context of every module handler it reaches, and an entry a handler states reaches the door's list; absent when the door gave none.
   The handlers are replaced by recording stand-ins in a child process (node's module mocks), which state one entry each through the
   context they receive and nothing else; the door itself is real. (2) The real object's answers carry `object-age;dur=<ms>` beside R78's
   `object;dur`, the age growing between two answers of one instance (the clock the object reads, the case's own mock of `Date`, moved between them). */
import "../../../src/store-assembly/register.mjs";   /* R68: the start's registration before any op table is read */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { store } from "./fixture.mjs";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "../../../src");
const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "fixture.mjs");
/** A value a member is read of: undefined throws the `TypeError` reading a member of undefined threw.
 *  @template T @param {T | undefined} v @param {string} member @returns {T} */
const must = (v, member) => { if (v === undefined) throw new TypeError(`Cannot read properties of undefined (reading '${member}')`); return v; };
/** The child's `RESULT` line, matched: none throws the `TypeError` reading a member of null threw.
 *  @param {RegExpExecArray | null} m @returns {RegExpExecArray} */
const matched = (m) => { if (m === null) throw new TypeError("Cannot read properties of null (reading '1')"); return m; };
/** What the door's child printed: each handler reached with the kind of `stateTiming` it received, and the entries the door
 *  received. @typedef {{seen: [string, string][], entries: [string, number][]}} Reached */
/** One bootstrap through the door, as the child printed it: the report's body and the entries the hook received.
 *  @typedef {{body: {readonly [member: string]: unknown}, entries: unknown[]}} Booted */
/** A session the stand-in reader answers. @typedef {{viewer: string, cls?: string}} Reader */
/** @param {string} p */
const file = (p) => "file://" + join(SRC, p);

/* The child: each handler a door reaches is a stand-in that records the type of `stateTiming` in its context and, when it is a function, states
   one entry through it; the door hands `stateTiming` (or none) to `gatedOp`, and the entries it received are printed. */
/** @param {boolean} hand @returns {Reached} */
function viaDoor(hand) {
  /** @type {[string, string][]} each handler: its file and its name */
  const handlers = [["ratification/ops.mjs", "ratificationOp"], ["extraction/ops.mjs", "extractionOp"], ["extraction/ops.mjs", "pageTranscribeOp"],
    ["attestation/index.mjs", "attestOp"], ["monitoring/index.mjs", "monitorOp"], ["capture/ops.mjs", "captureOp"]];
  const mocks = [...new Set(handlers.map(([f]) => f))].map((f) => `
    { const real = { ...(await import(${JSON.stringify(file(f) + "?real")})) };
      const over = {};
      for (const name of ${JSON.stringify(handlers.filter(([g]) => g === f).map(([, n]) => n))}) over[name] = (...a) => {
        const c = a[a.length - 1];
        if (name === "captureOp" && a[0] !== "acquire") return null;
        seen.push([name, typeof (c && c.stateTiming)]);
        if (c && typeof c.stateTiming === "function") c.stateTiming("probe-" + name, 7);
        return new Response("{}");
      };
      mock.module(${JSON.stringify(file(f))}, { namedExports: { ...real, ...over } }); }`).join("\n");
  const script = `
    import { mock } from "node:test";
    await import(${JSON.stringify("file://" + FIXTURE)});
    const seen = [];
    ${mocks}
    const { gatedOp } = await import(${JSON.stringify(file("plane/door.mjs"))});
    const { EXTRACTION_OPS } = await import(${JSON.stringify(file("extraction/ops.mjs") + "?real")});
    const entries = [];
    const stateTiming = ${hand ? "(name, ms) => { entries.push([name, ms]); }" : "undefined"};
    const stamps = { cls: "admin", viaSession: false, storeName: "bio", stub: { fetch: async () => new Response("{}") }, env: { STORE: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) } } };
    for (const op of ["acquire", EXTRACTION_OPS[0], "pagetranscribe", "attest", "monitor", "ratifyprobe"]) {
      const u = new URL("http://w/" + op);
      await gatedOp({ ...stamps, req: new Request(u, { method: "POST", body: "{}" }), url: u, op, ...(stateTiming ? { stateTiming } : {}) });
    }
    console.log("RESULT " + JSON.stringify({ seen, entries }));`;
  const out = execFileSync(process.execPath, ["--experimental-test-module-mocks", "--no-warnings", "--input-type=module", "-e", script],
    { encoding: "utf8", cwd: join(SRC, "..") });
  return /** @type {Reached} this test's own child's line (R2) */ (JSON.parse(String(matched(/^RESULT (.*)$/m.exec(out))[1])));   /* `JSON.parse` writes its argument as text */
}

test("R96 (G106, G120): a handler reached through the door receives the `stateTiming` the door was handed, and an entry it states reaches the door's list; control: none handed, every handler runs as before and receives none", () => {
  const names = ["captureOp", "extractionOp", "pageTranscribeOp", "attestOp", "monitorOp", "ratificationOp"];
  const handed = viaDoor(true);
  assert.deepEqual(handed.seen.map(([n]) => n).sort(), [...names].sort(), "each handler was reached once");
  for (const [n, t] of handed.seen) assert.equal(t, "function", `${n} receives stateTiming`);
  assert.deepEqual(handed.entries.map(([n]) => n).sort(), names.map((n) => `probe-${n}`).sort(), "every entry a handler states reaches the door's list");
  assert.ok(handed.entries.every(([, ms]) => ms === 7));
  const none = viaDoor(false);
  assert.deepEqual(none.seen.map(([n]) => n).sort(), [...names].sort(), "the same handlers are reached with no hook");
  for (const [n, t] of none.seen) assert.equal(t, "undefined", `${n} receives none when the door gives none`);
  assert.deepEqual(none.entries, []);
});

test("R96 (G106, G120): every route answer of the object states `object-age;dur=<ms>` beside `object;dur`, the milliseconds since the instance started; it grows between two answers of one instance; a younger instance states less", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_792_988_400_000 });   /* the clock the object reads is the case's own, set at 2026-10-26T04:20:00Z and moved by the case */
  /** @param {(path: string) => Promise<Response>} ask the object's own door, asked a path @param {string} [path] */
  const age = async (ask, path = "/ailimits?cls=member&viewer=member:ann") => {
    const res = await ask(path);
    const h = res.headers.get("server-timing");
    const m = /(?:^|,)\s*object-age;dur=(\d+)/.exec(String(h));   /* `exec` writes its argument as text */
    assert.ok(m, `object-age;dur in ${h}`);
    assert.match(String(h), /(?:^|,)\s*object;dur=\d+/, "R78's entry is still there");
    return Number(m[1]);
  };
  const x = await store();
  const first = await age((p) => x.fetch(p));
  t.mock.timers.tick(60);   /* the clock the object reads moves 60 ms on */
  const second = await age((p) => x.fetch(p));
  assert.ok(second >= first + 50, `the age grew by the wait: ${first} then ${second}`);
  assert.ok(await age((p) => x.fetch(p), "/owedwork?cls=member&viewer=member:ann") >= second, "a second kind of route states it too");
  const young = await store();
  assert.ok(await age((p) => young.fetch(p)) < second, "an instance started later is younger");
});

/* instance-setup R103 (K4825): `op=bootstrap` through the real door and the real object, the session read (`caseReader`, admission's) the only stand-in,
   in a child (node's module mocks). A signed-in member's report carries her `language` and `words_version`; without a session, or with a machine identity,
   neither; the door's `stateTiming` reaches the report, which states entries through it. */
/** @param {Reader[]} readers @returns {Booted[]} */
function bootstrapViaDoor(readers) {
  const script = `
    import "${file("store-assembly/register.mjs")}";
    import { mock } from "node:test";
    const real = { ...(await import(${JSON.stringify(file("control-plane/index.mjs") + "?real")})) };
    let reader = { viewer: "" };
    mock.module(${JSON.stringify(file("control-plane/index.mjs"))}, { namedExports: { ...real, caseReader: async () => reader } });
    const { store } = await import(${JSON.stringify("file://" + FIXTURE)});
    const { publicOp } = await import(${JSON.stringify(file("plane/door.mjs"))});
    const { instanceSetupOf } = await import(${JSON.stringify(file("setup.mjs"))});
    const x = await store();
    instanceSetupOf(x.ctx).memberLanguageSet({ language: "es", by: "member:ada" });
    const stub = { fetch: (r, i) => x.s.fetch(r instanceof Request ? r : new Request(r, i)) };
    const env = { ...x.env, VERSION: "1", STORE: { idFromName: (n) => n, get: () => stub } };
    const out = [];
    for (const r of ${JSON.stringify(readers)}) {
      reader = r;
      const u = new URL("http://w/api/?op=bootstrap");
      const entries = [];
      const res = await publicOp({ req: new Request(u), url: u, env, op: "bootstrap", stub, fp: "fp", presentedAi: { cred: null }, stateTiming: (n) => entries.push(n) });
      out.push({ body: await res.json(), entries });
    }
    console.log("RESULT " + JSON.stringify(out));`;
  const out = execFileSync(process.execPath, ["--experimental-test-module-mocks", "--no-warnings", "--import", join(SRC, "../test/platform-sqlite.mjs"),
    "--input-type=module", "-e", script], { encoding: "utf8", cwd: join(SRC, "..") });
  return /** @type {Booted[]} this test's own child's line (R2) */ (JSON.parse(String(matched(/^RESULT (.*)$/m.exec(out))[1])));
}

test("R96 (K4825; instance-setup R103): a member's bootstrap through the door carries language and words_version; without a session, or for a machine identity, neither; the door's stateTiming reaches the report", () => {
  const [member, none, machine, admin] = bootstrapViaDoor([{ viewer: "member:ada", cls: "member" }, { viewer: "" }, { viewer: "class:member", cls: "member" },
    { viewer: "member:ada", cls: "admin" }]);
  assert.equal(must(member, "body").body.language, "es");
  assert.equal(typeof must(member, "body").body.words_version, "string");
  for (const r of [none, machine]) { assert.equal("language" in must(r, "body").body, false); assert.equal("words_version" in must(r, "body").body, false); }
  assert.equal(must(admin, "body").body.language, "es", "an administrator's session is a member too");
  assert.ok(must(member, "entries").entries.length > 0 && must(none, "entries").entries.length > 0, "the report states its entries through the door's hook");
});
