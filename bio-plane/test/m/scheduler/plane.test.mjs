/* scheduler in the running plane (Miniflare, the Durable Object the product runs in): the registry the plane builds
   (R5, R8), a producer's notice arming it (R9), and the suspended run woken on the alarm that expires its request
   (R12, D-583). The alarm is driven through the Durable Object's `onAlarm(now)` on a virtual clock that starts at the
   wall clock, never in the past, so the real alarm the reconcile sets never fires inside the test.
   The plane is capture-requests' scratch plane (`test/m/capture-requests/plane-world.mjs`; T41-49, K2514): run-rules
   R19 as amended gates every run on its mode's test bar on Civicsmith's set, which holds no matter yet (N829), so in the
   plane as deployed R12's run never opens; that copy holds a one-matter set and a passing bar for each part, and differs
   from `src/` in nothing else. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { Miniflare } from "miniflare";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { list as heldProfiles, combine } from "../../../../jurisdictions/index.mjs";
import { planeEntry } from "../capture-requests/plane-world.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { Request as PlaneRequest } from "miniflare" */

/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const field = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isThere(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/** A member read through `?.`: of undefined or null it is undefined. @param {unknown} v @param {string} k @returns {unknown} */
const opt = (v, k) => (v === undefined || v === null ? undefined : field(v, k));
/** A value the test's own steps guarantee present: absent, it throws a `TypeError`.
 *  @template T @param {T | undefined} v @param {string} what @returns {T} */
const must = (v, what) => { if (v === undefined) throw new TypeError(`${what} is undefined`); return v; };
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** A list as the code reads it: a value that is none throws a `TypeError`. @param {unknown} v @param {string} what
 *  @returns {readonly unknown[]} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what} is not an array`); return v; };
/** `k in v` as the language answers it: of a value that is no object it throws a `TypeError`.
 *  @param {string} k @param {unknown} v @returns {boolean} */
const has = (k, v) => {
  if (v === null || (typeof v !== "object" && typeof v !== "function")) throw new TypeError(`Cannot use 'in' operator to search for '${k}' in ${String(v)}`);
  return k in v;
};
/** `Object.keys(v)` as the language answers it: of undefined or null it throws a `TypeError`. @param {unknown} v @returns {string[]} */
const keysOf = (v) => {
  if (v === undefined || v === null) throw new TypeError("Cannot convert undefined or null to object");
  return Object.keys(v);
};
/** An instant the scheduler answered, added to as a number: a value that is none throws a `TypeError`.
 *  @param {unknown} v @param {string} what @returns {number} */
const instant = (v, what) => { if (typeof v !== "number") throw new TypeError(`${what} is not an instant`); return v; };
/** The alarm the object holds, as the plane's own `schedAlarmAt` answers it (store.mjs: `Promise<number | null>`).
 *  @param {unknown} v @returns {number | null} */
const alarmAt = (v) => /** @type {number | null} the plane's own answer (R2) */ (v);

/** @param {string} v */
const sha = (v) => createHash("sha256").update(v).digest("hex");
/* R12's requested address, at a host the governor holds (below) */
const HELD_DOC = "https://www.held.example.org/doc.pdf";
/** @type {Miniflare | undefined} */
let MF;
const PLANE = planeEntry();
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: PLANE.entry,
  script: readFileSync(PLANE.entry, "utf8"), modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: "adm-sch", PROBE_TOKEN: "prb-sch", DAEMON_TOKEN: "dmn-sch",
              VERSION: "1.0.0", INSTANCE_NAME: "sch-plane", GOVERNOR_APPETITE_PER_MIN: "600000",
              CAPTURE_REQUEST_TICK_MS: "3600000", MONITOR_TICK_MS: "3600000",
              ACCOUNT_SEAL_SECRET: "sched-plane-seal-secret" },   /* a member's account reference is kept sealed (credentials R23) */
  serviceBindings: { SELF: async (/** @type {PlaneRequest<{}>} */ request) => must(MF, "MF").dispatchFetch(request) },
  outboundService(/** @type {PlaneRequest<{}>} */ request) {
    /* capture-requests R49 (T35-83, K1993): the page a member captures first, whose one outbound link is the address the
       R12 run asks for, so the request names an address the record already holds (capture R27's links) */
    if (new URL(request.url).host === "index.example.org")
      return new Response(`<!doctype html><html><head><title>Index</title></head><body><a href="${HELD_DOC}">${HELD_DOC}</a></body></html>`,
        { headers: { "content-type": "text/html; charset=utf-8" } });
    return new Response(new Uint8Array(512).map((_, i) => i % 251), { headers: { "content-type": "application/pdf" } });
  },
});
MF = mf;
after(async () => { await mf.dispose(); PLANE.dispose(); });

/** The answer's `result` where it has one, else the answer. @param {unknown} r @returns {unknown} */
const rP = (r) => (r && typeof r === "object" && "result" in r ? r.result : r);
/* admission R20 (C-38.10, K2189): a credential is read only from the Authorization header or the body, never the
   address. The suite names its credential as `token=…` in each call, for readability; `send` lifts it out of the
   address into `Authorization: Bearer …` before the request is sent (as membership's members.test.mjs, K2182). */
/** @param {string} q @param {string} [body] a POST's body; with none the call names no method and sends no body */
const send = (q, body) => {
  const params = new URLSearchParams(q);
  const token = params.get("token");
  params.delete("token");
  /** @type {Array<[string, string]>} the headers, as name-value pairs: the credential, or none */
  const headers = token === null ? [] : [["authorization", `Bearer ${token}`]];
  return body === undefined ? mf.dispatchFetch(`http://x/api/?${params}`, { headers })
    : mf.dispatchFetch(`http://x/api/?${params}`, { method: "POST", body, headers });
};
/** @param {string} q @returns {Promise<unknown>} */
const GET = async (q) => rP(await (await send(q)).json());
/** @param {string} q @param {unknown} body @returns {Promise<unknown>} */
const POST = async (q, body) => rP(await (await send(q, JSON.stringify(body ?? {}))).json());
/* An enrolled member's session (admission R5, C-38.11: the shared member token is retired): added by the
   administrator, enrolled with its invitation, signed in. An ordinary member once the group has its two
   administrators; before then, an administrator (membership's ADMINS_FIRST). */
/** @param {string} memberId @returns {Promise<unknown>} */
async function enrolled(memberId) {
  /** @param {string} role */
  const add = (role) => POST("op=memberadd&token=adm-sch",
    { memberId, cover: `cover for ${memberId}`, role, capabilities: ["contribute", "publish", "create_projects"] });
  let a = await add("member");
  if (field(a, "reason") === "ADMINS_FIRST") a = await add("admin");
  const en = await POST("op=enroll", { invite: field(a, "invite"), handle: memberId, password: `${memberId}-passphrase-1` });
  assert.equal(field(en, "ok"), true, JSON.stringify({ a, en }).slice(0, 300));
  return field(await POST("op=login", { handle: memberId, password: `${memberId}-passphrase-1` }), "token");
}
/** The object's answer to a request, read as the member used. @typedef {{json(): Promise<unknown>}} StubAnswer */
/** The record object's stub, read as the members this file calls: the plane's own `onAlarm(now)` and `schedAlarmAt()`
 *  (store.mjs), whose answers are read as unknown, and its door.
 *  @typedef {{onAlarm(now: unknown): Promise<unknown>, schedAlarmAt(): Promise<unknown>, fetch(url: string, init: {method: string, body: string}): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => v !== null && typeof v === "object" && "get" in v && typeof v.get === "function" && "idFromName" in v && typeof v.idFromName === "function";
/** Miniflare's namespace, read as the few members used; anything else throws the `TypeError` calling its `idFromName` threw.
 *  @param {unknown} v @param {string} what @returns {Namespace} */
const namespace = (v, what) => { if (!isNamespace(v)) throw new TypeError(`${what}.idFromName is not a function`); return v; };
const store = async () => { const ns = namespace(await mf.getDurableObjectNamespace("STORE"), "ns"); return ns.get(ns.idFromName("bio")); };

/** R9: the alarm after an act that arms a sweep's wake `delay` ms after now. The scheduler never pushes a set alarm
 *  later, so where an alarm already stood earlier than the sweep's wake it still stands, at that instant; otherwise the
 *  alarm is at the sweep's wake: no earlier than `delay` after `t0` (the instant taken before the act, less `slack` ms)
 *  and no later than `delay` after now.
 *  @param {number} at the alarm after the act @param {number | null} before the alarm before it
 *  @param {number} t0 @param {number} delay @param {number} slack @param {string} what */
const armedAtWake = (at, before, t0, delay, slack, what) => {
  const latest = Date.now() + delay;
  if (before !== null && before < t0 + delay - slack) assert.equal(at, before, `an alarm stood earlier than the sweep's wake, and stands: ${at} (was ${before})`);
  else assert.ok(at >= t0 + delay - slack && at <= latest, what);
};

test("R5, R8: the plane's registry is R5's consumers, the later ones registered by their own modules (tasks, queue, instance-setup) in their R5 places", async () => {
  const obj = await store();
  /** @type {unknown} */
  const r = await obj.onAlarm(Date.now());
  assert.deepEqual(keysOf(r).slice(0, 10),
    ["swept", "drained", "created", "folded", "refused", "waiting", "remaining", "rearmed", "nextAt", "probes"]);
  assert.deepEqual(field(r, "probes"), []);
  assert.equal(typeof field(r, "overduescan"), "object", "the overdue scan is due at every firing");
});

test("R9: a selection created on an idle instance leaves the alarm armed at the sweep's wake (retrieval R52)", async () => {
  const obj = await store();
  await obj.onAlarm(Date.now());
  const before = alarmAt(await obj.schedAlarmAt());
  const t0 = Date.now();
  const sel = await POST("op=select&token=adm-sch", { q: "type:inquiry", kind: "query" });
  assert.equal(typeof field(sel, "handle"), "string", JSON.stringify(sel));
  const at = alarmAt(await obj.schedAlarmAt());
  assert.ok(at !== null && (before === null || at <= before), `armed: ${at} (was ${before})`);
  armedAtWake(at, before, t0, 330_000, 5, "at now + the selection lifetime + 30 s (retrieval R51)");
});

/* An information bundle carrying one captured document whose reading names an ordinance, in the register's shape
   op=acquire writes (C-18.1), so op=resolve has a reference to resolve. */
/** @param {string} id @param {string} captureSha @param {string} ref @param {unknown} token */
async function promoteReading(id, captureSha, ref, token) {
  const C = "2026-09-01T00:00:00Z", loc = `https://fixture.invalid/${id}.bin`, file = `snapshots/${id}.bin`;
  const md = ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Reading ${id}"`,
    "current_state: collected", "prior_state: null", `created: ${C}`, `last_updated: ${C}`, "produced_by:",
    "  mode: assisted", "  capability_tier: session", "group: a-group", "references: []", "state_history: []",
    "annotations_open: 0", "reeval_pending:", "  flag: false", "  since: null", "  source: null", "visuals: []",
    "criticality: supporting", "source_status: unchanged", "source:", "  locator: in hand", "  authority: synthetic",
    `  retrieved: ${C}`, "monitoring:", "  enabled: false", "  frequency: none", "---", "", "## Summary", "", "A reading.",
    "", "## Provenance Notes", "", "## Session Log", "", "## Review Notes", ""].join("\n");
  const doc = { file, locator: loc, retrieved: C, authority_state: "undetermined",
    authority_basis: `a test fixture: no authority was asserted and none is determined; recorded ${C}`,
    origin: { kind: "named_request" },
    capture: { method: "fixture-capture", grade: "B", actor_class: "session",
               sha256: captureSha, encoding: "binary", bytes: 10 },
    reading: { content_type: "meeting_calendar", reader_version: 1, found: true, at: C,
               entities: [{ ref, kind: "ordinance", key: ref.split(":")[1], label: `Ordinance ${ref}` }] } };
  const prov = JSON.stringify({ documents: [doc] });
  return await POST(`op=promote&token=${token}`, { bundleId: id, base: null, snapKey: `${id}-s`, author: "sch", register: [],
    meta: { object_type: "information", group: "a-group", title: `Reading ${id}`, current_state: "collected", created: C, last_updated: C },
    files: [{ path: "bundle.md", text: md, bytes: md.length, sha256: sha(md) },
            { path: "data/provenance.json", text: prov, bytes: prov.length, sha256: sha(prov) },
            { path: file, blobSha: captureSha, sha256: captureSha, bytes: 10 }] });
}

/* An information bundle filing one capture op=acquire made, its register the document the acquisition answered. */
/** @param {string} id @param {unknown} doc @param {unknown} token */
async function fileCapture(id, doc, token) {
  const C = "2026-09-01T00:00:00Z", cap = field(doc, "capture", "sha256");
  const md = ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Capture ${id}"`,
    "current_state: collected", "prior_state: null", `created: ${C}`, `last_updated: ${C}`, "produced_by:",
    "  mode: assisted", "  capability_tier: session", "group: a-group", "references: []", "state_history: []",
    "annotations_open: 0", "reeval_pending:", "  flag: false", "  since: null", "  source: null", "visuals: []",
    "criticality: supporting", "source_status: unchanged", "source:", `  locator: ${field(doc, "locator")}`, "  authority: synthetic",
    `  retrieved: ${C}`, "monitoring:", "  enabled: false", "  frequency: none", "---", "", "## Summary", "", "A capture.",
    "", "## Provenance Notes", "", "## Session Log", "", "## Review Notes", ""].join("\n");
  const prov = JSON.stringify({ documents: [doc] });
  return await POST(`op=promote&token=${token}`, { bundleId: id, base: null, snapKey: `${id}-s`,
    register: [{ sha256: cap, path: field(doc, "file"), encoding: field(doc, "capture", "encoding"), bytes: field(doc, "capture", "bytes") }],
    meta: { object_type: "information", group: "a-group", title: `Capture ${id}`, current_state: "collected", created: C, last_updated: C },
    files: [{ path: "bundle.md", text: md, bytes: md.length, sha256: sha(md) },
            { path: "data/provenance.json", text: prov, bytes: prov.length, sha256: sha(prov) },
            { path: field(doc, "file"), blobSha: cap, sha256: cap, bytes: field(doc, "capture", "bytes") }] });
}

test("R9: a resolution that marks an entity leaves the alarm armed at the connection sweep's wake (entities R13, connections R18)", async () => {
  const obj = await store();
  const MIA = await enrolled("mia");
  const ent = await POST(`op=entitycreate&token=${MIA}`, { kind: "ordinance", label: "A Rent Ordinance",
    note: "The rent ordinance the fixture readings name, registered so a resolution can mark it.", aliases: ["ordinance:24680"] });
  assert.equal(field(ent, "ok"), true, JSON.stringify(ent));
  const capA = sha("sched-resolve-A"), capB = sha("sched-resolve-B");
  /** @type {[string, string][]} */
  const readings = [["INFO-2026-0001-sch", capA], ["INFO-2026-0002-sch", capB]];
  for (const [id, c] of readings) {
    const pr = await promoteReading(id, c, "ordinance:24680", MIA);
    assert.equal(field(pr, "ok"), true, JSON.stringify(pr).slice(0, 300));
  }
  await obj.onAlarm(Date.now());
  const before = alarmAt(await obj.schedAlarmAt());
  const t0 = Date.now();
  for (const c of [capA, capB]) {
    const r = await POST(`op=resolve&token=${MIA}`, { captureSha: c });
    assert.equal(opt(opt(field(r, "resolved"), "0"), "entity_id"), field(ent, "entity_id"), JSON.stringify(r).slice(0, 300));
  }
  const at = alarmAt(await obj.schedAlarmAt());
  assert.ok(at !== null && (before === null || at <= before), `armed: ${at} (was ${before})`);
  armedAtWake(at, before, t0, 60_000, 5, "at now + the sweep's delay (connections R18's 60 s)");
  /** @type {unknown} */
  const fired = await obj.onAlarm(at);
  assert.deepEqual([opt(field(fired, "connderive"), "entities"), opt(field(fired, "connderive"), "remaining")], [1, 0], "the sweep derives the marked entity");
});

test("R5, R9: a promotion that leaves an action holding a past-dated pending clock entry arms the deadline re-check, and the real alarm marks it overdue (monitoring R34, R50)", async () => {
  const obj = await store();
  const DAY = 86_400_000;
  /* two days ago, UTC: before the local day in any profile's zone, so R50's wake has passed, the arm sets the real alarm and workerd fires it; the plane's own clock judges the mark (actions
     R33), so the date must truly have passed */
  const date = new Date(Math.floor(Date.now() / DAY) * DAY - 2 * DAY).toISOString().slice(0, 10);
  const ACT = "ACTN-2026-0900-sched";
  const C = "2026-09-01T00:00:00Z";
  const md = ["---", `id: ${ACT}`, "object_type: action", `title: ${ACT}`, "current_state: planned", `created: "${C}"`,
    `last_updated: "${C}"`, "action_kind: records_request", "risk_tier: 1", "counterparty:", "  state: named",
    "  role: Town Clerk", "  body: Town of Port Ellery", "clock:", "  - text: reply", "    description: reply window",
    `    date: ${date}`, "    basis: statute", "    status: pending", "---", "", "An action.", ""].join("\n");
  /* a risk tier is set only by a member's authored act (actions R40), so the action is promoted by an enrolled member */
  const add = await POST("op=memberadd&token=adm-sch",
    { memberId: "sam", cover: "cover for sam", role: "admin", capabilities: ["contribute", "publish"] });
  assert.equal(field(await POST("op=enroll", { invite: field(add, "invite"), handle: "sam", password: "sam-passphrase-1" }), "ok"), true);
  const SAM = field(await POST("op=login", { handle: "sam", password: "sam-passphrase-1" }), "token");
  /* the day is the group's local day (actions R12, R33; monitoring R50): the instance holds a profile with a zone */
  const zoned = heldProfiles().find((p) => !p.test && combine([p.id]).view?.time_zone?.value);
  const prof = await POST(`op=profilesset&token=${SAM}`, { profiles: [must(zoned, "zoned").id] });
  assert.equal(field(prof, "ok"), true, JSON.stringify(prof).slice(0, 300));
  /** @type {unknown} */
  const first = await obj.onAlarm(Date.now());
  assert.equal(has("deadlinerecheck", first), false, "nothing pending: it does not tick");
  const pr = await POST(`op=promote&token=${SAM}`, { bundleId: ACT, base: null, snapKey: "20260920T000000Z_0900", author: "sch",
    register: [], files: [{ path: "bundle.md", text: md, bytes: md.length, sha256: sha(md) }],
    meta: { object_type: "action", group: "a-group", title: ACT, current_state: "planned", created: C, last_updated: C } });
  assert.equal(field(pr, "ok"), true, JSON.stringify(pr).slice(0, 300));
  /* the real alarm fires and ticks the consumer: the entry leaves `pending`, so a later firing finds nothing due */
  /** @type {unknown} */
  let r = null;
  for (let i = 0; i < 100; i++) {
    r = await GET(`op=image&token=${SAM}&id=${ACT}`);
    const st = JSON.stringify(r);
    if (/overdue/.test(st)) break;
    await new Promise((/** @type {(v?: undefined) => void} */ ok) => setTimeout(ok, 50));
  }
  assert.match(JSON.stringify(r), /status: overdue/, JSON.stringify(r).slice(0, 400));
  /** @type {unknown} */
  const after = await obj.onAlarm(Date.now());
  assert.equal(has("deadlinerecheck", after), false, "marked, it holds no wake (R15), so it is not due again");
});

test("R12: a run waiting on a request that reaches expired is woken on the alarm that expires it, exactly once", async () => {
  const obj = await store();
  const add = await POST("op=memberadd&token=adm-sch",
    { memberId: "ruth", cover: "cover for ruth", role: "admin", capabilities: ["contribute", "publish"] });
  const en = await POST("op=enroll", { invite: field(add, "invite"), handle: "ruth", password: "ruth-passphrase-1" });
  assert.equal(field(en, "ok"), true, JSON.stringify(en));
  const RUTH = field(await POST("op=login", { handle: "ruth", password: "ruth-passphrase-1" }), "token");
  const INQ = "INQ-2026-4200-sched-expiry", C = "2026-09-01T00:00:00Z";
  const md = ["---", `id: ${INQ}`, "object_type: inquiry", "schema: inquiry@1", `title: "What does ${INQ} rest on?"`,
    "current_state: open", "prior_state: null", `created: "${C}"`, `last_updated: "${C}"`,
    "produced_by:", "  mode: agent", "  capability_tier: high", "group: a-group", "references: []", "state_history: []",
    "annotations_open: 0", "reeval_pending:", "  flag: false", "  since: null", "  source: null", "visuals: []",
    "surfaced_by: agent", 'disposition_reason: ""', "---", "", "## Question", "", `What does ${INQ} rest on?`, "",
    word("conformance.rests"), "", "## Conclusion", "", word("conformance.falsify"), "", "## Session Log", "",
    `### Session ${C} | Formation | agent`, "Trigger: surfacing", "Changes: created.", "", "## Review Notes", ""].join("\n");
  const pr = await POST(`op=promote&token=${RUTH}`, { bundleId: INQ, base: null, snapKey: `${INQ}-s`, register: [],
    files: [{ path: "bundle.md", text: md, bytes: md.length, sha256: sha(md) }],
    meta: { object_type: "inquiry", group: "a-group", current_state: "open", created: C, last_updated: C } });
  assert.equal(field(pr, "ok"), true, JSON.stringify(pr).slice(0, 300));

  /* N585 (K1614; ai-runs R52): a run carries the account of the member whose act opened it, so ruth connects her own
     account first, through the op the plane routes (credentials R22), the member named, never by writing the store */
  /* instance-setup R54, ai-accounts R23: the disclosure of what connecting means is shown and recorded first, at the
     version the plane answers, by her own session */
  const version = field(await POST(`op=disclosureof&token=${RUTH}`, { member: "member:ruth" }), "version");
  const shown = await POST(`op=disclosureshown&token=${RUTH}`, { member: "member:ruth", version });
  assert.deepEqual([field(shown, "ok"), field(shown, "shown")], [true, true], JSON.stringify(shown));
  /* credentials R66, R71 (2): connecting Claude asks for the password again, inside a 5-minute window */
  const re = await POST(`op=reauth&token=${RUTH}`, { password: "ruth-passphrase-1" });
  assert.equal(field(re, "ok"), true, JSON.stringify(re));
  const acct = await POST(`op=accountreferenceset&token=${RUTH}`, { member: "ruth", kind: "apikey", secret: "sk-sched-plane" });
  assert.equal(field(acct, "ok"), true, JSON.stringify(acct));
  /* capture-requests R49 (K1993): ruth captures the index page first, so the address the run asks for is one a held
     capture links to; only the page itself is fetched, never the address it links to. She files it in a bundle, as a
     member does, so its task event drains (tasks R1) and leaves no wake of its own in the alarms followed below. */
  const idx = await POST(`op=acquire&token=${RUTH}`, { locator: "https://index.example.org/list.html", subresources: true });
  assert.equal(field(idx, "ok"), true, JSON.stringify(idx).slice(0, 400));
  const filed = await fileCapture("INFO-2026-4201-sched-index", field(idx, "document"), RUTH);
  assert.equal(field(filed, "ok"), true, JSON.stringify(filed).slice(0, 300));
  const T0 = Date.now();
  const RUN = "RUN-2026-0928-sched-expiry";
  const opened = await POST(`op=airunopen&token=${RUTH}`, { run: RUN, contextType: "inquiry", contextId: INQ,
    label: "a run waiting on a request that will expire", mode: "check", principalClaude: "project",
    principalClaudeRef: "a-group/claude", skillVersion: "investigative-session@1", biasManifest: null,
    bounds: [{ bound: "fetches", allowed: 5, unit: "requests" }], at: new Date(T0).toISOString(), leaseMs: 3 * 86400000 });
  assert.equal(field(opened, "started"), true, JSON.stringify(opened));
  /* The one request is at a host the governor holds for longer than the request lives: held on every tick, so
     nothing completes it until its own expiry releases it (capture-requests R14, R20). */
  await (await obj.fetch("http://x/governorreport", { method: "POST",
    body: JSON.stringify({ host: "www.held.example.org", status: 429, retry_after_ms: 3 * 86400000 }) })).json();
  const rq = await POST(`op=capturerequest&token=${RUTH}`,
    { target: INQ, run: RUN, purpose: "investigate", address: HELD_DOC });
  assert.equal(field(rq, "ok"), true, JSON.stringify(rq));

  /** @type {unknown} */
  const r1 = await obj.onAlarm(T0 + 1000);
  assert.deepEqual([opt(opt(field(r1, "capturerequests"), "held"), "length"), opt(field(r1, "airunwake"), "woken") ?? 0], [1, 0], "held, and nothing to wake yet");

  /* Followed as workerd would, alarm by alarm: the wake's hold keeps the run alive while the daemon owes it an
     answer, until the drain releases the request at its own 24 h expiry. */
  /** @type {unknown} */
  let at = field(r1, "nextAt");
  /** @type {unknown} */
  let expiring = null;
  let n = 0;
  for (; n < 1000 && at !== null && !expiring; n++) {
    /** @type {unknown} */
    const r = await obj.onAlarm(at);
    if (field(opt(field(r, "capturerequests"), "expired") || [], "length")) expiring = r;
    else { assert.equal(opt(field(r, "airunwake"), "woken") ?? 0, 0, "nothing is woken before the expiry"); at = field(r, "nextAt"); }
  }
  assert.ok(expiring, `the request expired within ${n} alarms`);
  assert.ok(Number(at) >= T0 + 86400000, "at its own 24 h");
  assert.deepEqual(list(field(expiring, "capturerequests", "expired"), "expired").map((e) => field(e, "request")), [field(rq, "request")], "released as expired");
  assert.equal(opt(opt(field(expiring, "airunreap"), "reaped"), "length") ?? 0, 0, "the run was held alive until then");
  assert.equal(opt(field(expiring, "airunwake"), "woken"), 1, "woken on the alarm that expired it");
  assert.equal(opt(opt(opt(field(expiring, "airunwake"), "wakes"), "0"), "run"), RUN);
  assert.equal(opt(opt(opt(field(expiring, "airunwake"), "wakes"), "0"), "completions"), 1, "the expiry told to it as a completion");
  /** @type {unknown} */
  const again = await obj.onAlarm(instant(at, "at") + 1000);
  assert.equal(opt(field(again, "airunwake"), "woken") ?? 0, 0, "exactly once");
  const reqs = await GET(`op=capturerequests&token=adm-sch&run=${RUN}`);
  const row = list(field(reqs, "requests") || [], "requests").find((q) => field(q, "request") === field(rq, "request"));
  assert.equal(field(row, "state"), "expired");
  assert.equal(typeof field(row, "run_woken_at"), "string");
});

test("R9: in the plane, a promotion that ratifies a sweep on an idle instance leaves the alarm armed at the sweep's wake (link-sweep R4, promotion R45); the same sweep unratified arms nothing for it", async () => {
  const obj = await store();
  const C = "2026-09-01T00:00:00Z";
  /* an ordinary member once the group has its two administrators (the earlier tests' admins); alone, an administrator */
  /** @param {string} role */
  const memberAdd = (role) => POST("op=memberadd&token=adm-sch",
    { memberId: "swen", cover: "cover for swen", role, capabilities: ["contribute", "publish", "create_projects"] });
  let add = await memberAdd("member");
  if (field(add, "reason") === "ADMINS_FIRST") add = await memberAdd("admin");
  const en = await POST("op=enroll", { invite: field(add, "invite"), handle: "swen", password: "swen-passphrase-1" });
  assert.equal(field(en, "ok"), true, JSON.stringify({ add, en }).slice(0, 300));
  const SWEN = field(await POST("op=login", { handle: "swen", password: "swen-passphrase-1" }), "token");
  const pmd = ["---", "object_type: project", 'title: "Sweep project"', "current_state: forming", `created: "${C}"`,
    `last_updated: "${C}"`, 'objective: "Establish what the council publishes."', "references: []", "required_strength:",
    "  capture: B", "  connection: C", "---", "", "## Summary", "", "A project.", "", "## Session Log", ""].join("\n");
  const proj = await POST("op=promote&token=adm-sch", { base: null, snapKey: "sched-sweep-proj",
    files: [{ path: "bundle.md", text: pmd, bytes: pmd.length, sha256: sha(pmd) }], register: [],
    meta: { object_type: "project", group: "a-group", current_state: "forming", created: C, last_updated: C } });
  assert.equal(field(proj, "ok"), true, JSON.stringify(proj).slice(0, 300));
  /** @type {unknown} */
  const own = await (await obj.fetch("http://x/projectclaimowner", { method: "POST",
    body: JSON.stringify({ projectId: field(proj, "bundleId"), memberId: "swen" }) })).json();
  assert.equal(field(field(own, "result") ?? own, "ok"), true, JSON.stringify(own));
  const LIST = "INFO-2026-0952-sched-sweep";
  const md = ["---", `id: ${LIST}`, "object_type: information", "schema: information@2", `title: "Council listing"`,
    "current_state: collected", "prior_state: null", `created: ${C}`, `last_updated: ${C}`, "produced_by:", "  mode: assisted",
    "  capability_tier: session", "references: []", "state_history: []", "annotations_open: 0",
    "reeval_pending:", "  flag: false", "  since: null", "  source: null", "visuals: []", "criticality: supporting",
    "source_status: unchanged", "source:", "  locator: https://records.example.org/council/list", "  authority: Town Clerk",
    `  retrieved: ${C}`, "monitoring:", "  enabled: false", "  last_checked: null", `project: ${field(proj, "bundleId")}`, "---", "",
    "## Summary", "", "A listing.", "", "## Provenance Notes", "", "## Session Log", "", "### Session 1", "", "Captured.", "",
    "## Review Notes", ""].join("\n");
  /** @param {boolean} ratified */
  const sweep = (ratified) => ({ id: "minutes", title: "Council minutes", ratified, sources: ["https://records.example.org/council"],
    seeds: ["https://records.example.org/council/index.html"], match: { terms: ["minutes"] }, cadence: "weekly",
    budget: { per_run: 10, backlog: 20 } });
  /** @type {unknown} */
  let base = null;
  let n = 0;
  /** @param {boolean} ratified */
  const write = async (ratified) => {
    const g = JSON.stringify({ sweeps: [sweep(ratified)] });
    const r = await POST(`op=promote&token=${SWEN}`, { bundleId: LIST, base, snapKey: `sched-sweep-${++n}`, register: [],
      files: [{ path: "bundle.md", text: md, bytes: md.length, sha256: sha(md) },
              { path: "data/gathering.json", text: g, bytes: g.length, sha256: sha(g) }],
      meta: { object_type: "information", group: "a-group", current_state: "collected", created: C, last_updated: C } });
    assert.equal(field(r, "ok"), true, JSON.stringify(r).slice(0, 300));
    base = field(r, "bundleSha");
  };
  /* idle, as far as the sweep goes: whatever earlier tests left wants no wake sooner than a minute from now */
  await obj.onAlarm(Date.now());
  const before = alarmAt(await obj.schedAlarmAt());
  assert.ok(before === null || before > Date.now() + 60_000, `nothing due within a minute: ${before}`);
  await write(false);
  assert.equal(await obj.schedAlarmAt(), before, "an unratified sweep's promotion arms nothing for it");
  const t0 = Date.now();
  await write(true);
  const at = alarmAt(await obj.schedAlarmAt());
  assert.ok(at !== null, `armed at the sweep's wake, now + 1 s while due: ${at} (t0 ${t0})`);
  armedAtWake(at, before, t0, 1000, 0, `armed at the sweep's wake, now + 1 s while due: ${at} (t0 ${t0})`);
});
