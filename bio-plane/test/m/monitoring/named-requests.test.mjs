/* monitoring R75, R76, R77 (T51; K4189; UC-034, UC-035): a member's door to a bundle's named requests (`namedRequestSet`,
   `op=namedrequestset`), their read (`namedRequests`, `op=namedrequests`), and the one writer of `data/gathering.json`
   (`sweepHost().write`), driven at their interface over the real record, membership, promotion and capture (fixture.mjs),
   a request gathered by the cadence tick (R28) over capture's real `acquire` with the network scripted. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, sha, serve, sweepShare, TERM_ROW, DAEMON, V, NOW_MS, infoMd } from "./fixture.mjs";
import { projectActNotParticipant } from "../promotion/fixtures.mjs";
import { monitoringOps, NAMED_REQUEST_CHECKS, GATHERING_CHECKS, MONITORING_CHECKS } from "../../../src/monitoring/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { mintExhausted } from "../../../src/record-core/index.mjs";
/** @import { World, WorldOpts, PromoteFile } from "./fixture.mjs" */
/** @import { NamedRequestArgs, NamedRequestSetAnswer, GatheringWrite, Members, List } from "../../../src/monitoring/named-requests.mjs" */
/** @import { NamedRequestChecks } from "../../../src/monitoring/checks.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { SweepShare } from "./fixture.mjs" */

const DAY = 86400000;
const ALICE = V("alice"), CAROL = V("carol"), ZED = V("zed");
const PUB = "https://publisher.example.org/minutes.txt", MIRROR = "https://mirror.example.org/minutes.txt";
const ADDRESS = "https://records.example.org/named";
const GB = "INFO-2026-0700-named";
const GATH = "data/gathering.json";
/** alice's request for the council minutes, over the members the test states. @param {World} w @param {NamedRequestArgs} [o] */
const ask = (w, o = {}) => w.m.namedRequestSet({ bundle: GB, target: { text: "the council minutes" }, locators: [PUB],
  authority: "Town Clerk", criticality: "crucial", author: ALICE, viewer: ALICE, ...o });
/** The gathering file's text, as held inline (a blob has none), or null when the bundle has no file.
 *  @param {World} w @param {string} [id] @returns {string | undefined | null} */
const heldText = (w, id = GB) => { const f = w.record.readFile(id, GATH); return f ? (typeof f === "string" ? f : "text" in f ? f.text : undefined) : null; };
/** The gathering file, parsed, or null when the bundle has none. @param {World} w @param {string} [id] @returns {unknown} */
const held = (w, id = GB) => {
  const t = heldText(w, id);
  if (t === null) return null;
  assert.ok(t !== undefined, "the gathering file is held inline");
  return JSON.parse(t);
};
/** Whether `v` is an object, its members read one by one. @param {unknown} v @returns {v is Members} */
const isMembers = (v) => typeof v === "object" && v !== null;
/** Whether `v` is a list, its items read one by one. @param {unknown} v @returns {v is List} */
const isList = (v) => Array.isArray(v);
/** The gathering file, asserted held and an object. @param {World} w @param {string} [id] @returns {Members} */
const file = (w, id = GB) => { const g = held(w, id); assert.ok(isMembers(g), "the gathering file is an object"); return g; };
/** A list, asserted one of objects. @param {unknown} v @returns {ReadonlyArray<Members>} */
const objectsOf = (v) => { assert.ok(isList(v) && v.every(isMembers), "a list of objects"); return v; };
/** The answer, asserted a request planted or revised. @param {NamedRequestSetAnswer} r */
const accepted = (r) => { assert.ok(r.ok && "request" in r, JSON.stringify(r)); return r; };
/** The reason an answer states; one that states none has none. @param {object} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** The bundle's digest as the record holds it. @param {World} w @param {string} id */
const headSha = (w, id) => { const h = w.record.head(id); assert.ok(h, `${id} is held`); return h.bundleSha; };
/** The document's bundle.md, asserted held. @param {World} w @param {string} id @returns {string} */
const textOf = (w, id) => { const t = w.text(id); assert.ok(t !== null, `${id} is held`); return t; };
/** The document's front matter, asserted held. @param {World} w @param {string} id @returns {FrontMap} */
const fmOf = (w, id) => { const fm = w.fm(id); assert.ok(fm, `${id} has front matter`); return fm; };
/** The bundle's last promotion, asserted listed. @param {World} w @param {string} id */
const lastOf = (w, id) => { const m = w.manifest(id).at(-1); assert.ok(m, `${id} has a promotion`); return m; };
/** The number a minted id counts. @param {string} id */
const counterOf = (id) => { const m = /GATH-2026-(\d+)-/.exec(id); assert.ok(m, id); return Number(m[1]); };
/* what a refusal must leave untouched: the bundle's manifest, its document and its gathering file */
/** @param {World} w @param {string} [id] */
const untouched = (w, id = GB) => JSON.stringify([w.manifest(id).length, w.text(id), heldText(w, id)]);
/** @param {WorldOpts} [o] @param {PromoteFile[]} [files] */
const gatheringWorld = (o = {}, files = []) => {
  const w = world(o);
  const r = w.promote(GB, infoMd(GB, ADDRESS, { enabled: false }), { files });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  return w;
};
/** A promotion's gathering file of `g` (a text as written, anything else as JSON). @param {unknown} g @returns {PromoteFile} */
const gj = (g) => { const t = typeof g === "string" ? g : JSON.stringify(g); return { path: GATH, text: t, bytes: Buffer.byteLength(t), sha256: sha(t) }; };
/* the scripted network as the global fetch capture's acquire reads */
/** @template T @param {World} w @param {() => Promise<T>} fn @returns {Promise<T>} */
async function online(w, fn) {
  const was = globalThis.fetch;
  /* the stand-in network takes the init capture sends, a narrower kind than the host's fetch states (R16) */
  globalThis.fetch = /** @type {typeof fetch} */ (/** @type {unknown} */ (w.net.fetch));
  try { return await fn(); } finally { globalThis.fetch = was; }
}
/** The door's routes for `op`, the stamps in the query. @param {World} w @param {string} op
 *  @param {{[stamp: string]: string}} stamps @param {unknown} [body] */
const door = (w, op, stamps, body = {}) => monitoringOps(w.m, new URL(`http://do/${op}?${new URLSearchParams(stamps)}`), body);

test("R75 a planted request is one promotion authored by the member, written as the bundle's gathering file, fetching nothing; the next cadence tick gathers it (R28); control: a retired one is not due", async () => {
  const w = gatheringWorld();
  w.net.routes[PUB] = serve("the minutes, as published");
  const n = w.manifest(GB).length;
  const before = textOf(w, GB);
  const r = accepted(await ask(w, { cadence: "weekly" }));
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.match(r.request, /^GATH-2026-\d{4,}-the-council-minutes$/);
  assert.deepEqual([r.bundle, r.status, r.revision], [GB, "open", headSha(w, GB)]);
  /* one promotion, authored by the member, never mechanical; the file written canonically, nothing else of it moved */
  const m = w.manifest(GB);
  assert.equal(m.length, n + 1);
  const last = m.at(-1);
  assert.ok(last, "the act's promotion is listed");
  assert.deepEqual([last.author, last.writer], [ALICE, null]);
  assert.deepEqual(held(w), { requests: [{ id: r.request, target: { text: "the council minutes" }, locators: [PUB],
    authority: "Town Clerk", criticality: "crucial", cadence: "weekly", status: "open", planted: new Date(NOW_MS).toISOString().replace(/\.\d+Z$/, "Z") }] });
  assert.equal(heldText(w), `${JSON.stringify(held(w), null, 2)}\n`);
  /* the document gains one Session Log entry and a new last_updated; every other front-matter line stands */
  const fb = parseFrontmatter(before).data, fa = fmOf(w, GB);
  assert.ok(fb, "the document before had front matter");
  assert.notEqual(fa.last_updated, fb.last_updated);
  assert.deepEqual({ ...fa, last_updated: fb.last_updated }, fb);
  const added = textOf(w, GB).split("\n").filter((l) => !before.split("\n").includes(l));
  assert.ok(added.some((l) => /^### Session /.test(l)) && added.some((l) => /Named request planted by alice: the council minutes/.test(l)), added.join("|"));
  /* it fetches nothing and ticks nothing */
  assert.equal(w.net.seen.length, 0);
  assert.equal(w.looks().length, 0);
  /* planted: due at the next cadence tick, and gathered by it */
  assert.deepEqual(w.m.gathering(NOW_MS).due.map((x) => x.id), [r.request]);
  assert.equal(w.m.cadenceDue(NOW_MS), NOW_MS);
  const t = await online(w, () => w.m.cadenceTick(NOW_MS));
  assert.ok("gathered" in t, JSON.stringify(t));
  assert.deepEqual([t.gathered.due, t.gathered.captured.map((x) => x.request), t.gathered.failed], [1, [r.request], []]);
  assert.deepEqual(w.net.seen.filter((u) => u === PUB), [PUB]);
  /* control: retired by the member's revision, it is not due a week on, and nothing is fetched for it */
  const ret = accepted(await ask(w, { request: r.request, cadence: "weekly", status: "retired" }));
  assert.deepEqual([ret.ok, ret.request, ret.status], [true, r.request, "retired"]);
  assert.deepEqual(w.m.gathering(NOW_MS + 8 * DAY).due, []);
  assert.equal(w.m.cadenceDue(NOW_MS + 8 * DAY), null);
  const seen = w.net.seen.length;
  const t2 = await online(w, () => w.m.cadenceTick(NOW_MS + 8 * DAY));
  assert.ok("gathered" in t2, JSON.stringify(t2));
  assert.deepEqual([t2.gathered.due, w.net.seen.length], [0, seen]);
  /* a request planted retired is never due either */
  const planted = accepted(await ask(w, { target: { text: "the agenda" }, status: "retired" }));
  assert.deepEqual([planted.ok, planted.status], [true, "retired"]);
  assert.deepEqual(w.m.gathering(NOW_MS + 8 * DAY).due, []);
});

test("R75 a revision keeps what the act does not state (its status and its planted instant); another request, the daemon block and the sweeps are carried unchanged; two requests survive each other's revision byte for byte", async () => {
  const other = { id: "GATH-2026-0001-old", target: { text: "an old one" }, locators: [MIRROR], authority: "Clerk", criticality: "supporting",
                  status: "open", planted: "2026-09-01T00:00:00Z" };
  const w = gatheringWorld({}, [gj({ daemon: { enabled: true, tick_budget: 3 }, requests: [other], sweeps: [{ id: "s1", title: "kept" }] })]);
  const a = accepted(await ask(w, { target: { text: "A" } }));
  const b = accepted(await ask(w, { target: { text: "B" }, cadence: "daily" }));
  assert.equal(a.ok && b.ok, true);
  assert.notEqual(a.request, b.request);
  /** The request `id` of the file, asserted there. @param {string} id @param {Members} [g] */
  const entry = (id, g = file(w)) => {
    const e = objectsOf(g.requests).find((x) => x.id === id);
    assert.ok(e, `${id} is in the file`);
    return e;
  };
  const snap = () => JSON.stringify(objectsOf(file(w).requests).map((x) => [x.id, JSON.stringify(x, null, 2)]));
  let g = file(w);
  assert.deepEqual([g.daemon, g.sweeps], [{ enabled: true, tick_budget: 3 }, [{ id: "s1", title: "kept" }]]);
  assert.deepEqual(objectsOf(g.requests).map((x) => x.id), [other.id, a.request, b.request], "appended in order");
  assert.deepEqual(entry(other.id, g), other, "a request nobody touched stands");
  /* revise A: B and the old one are byte for byte as they were (their block of the file) */
  const bBefore = JSON.stringify(entry(b.request), null, 2), oBefore = JSON.stringify(other, null, 2), textBefore = heldText(w);
  const planted = entry(a.request).planted;
  w.clock.ms += 3600000;
  const ra = await ask(w, { request: a.request, target: { text: "A, revised" }, locators: [PUB, MIRROR] });
  assert.equal(ra.ok, true, JSON.stringify(ra));
  g = file(w);
  assert.deepEqual([entry(a.request).target, entry(a.request).locators, entry(a.request).status, entry(a.request).planted],
    [{ text: "A, revised" }, [PUB, MIRROR], "open", planted], "status and planted are kept");
  assert.equal(JSON.stringify(entry(b.request), null, 2), bBefore);
  assert.equal(JSON.stringify(entry(other.id), null, 2), oBefore);
  const textAfter = heldText(w);
  assert.ok(typeof textAfter === "string", "the gathering file is held inline");
  assert.ok(textAfter.includes(bBefore.split("\n").map((l) => `    ${l}`).join("\n").trimStart()), "B's block is in the file verbatim");
  assert.deepEqual([g.daemon, g.sweeps], [{ enabled: true, tick_budget: 3 }, [{ id: "s1", title: "kept" }]]);
  /* then revise B: A's revision stands byte for byte */
  const aText = JSON.stringify(entry(a.request), null, 2);
  const rb = accepted(await ask(w, { request: b.request, target: { text: "B" }, cadence: "weekly", status: "retired" }));
  assert.deepEqual([rb.ok, rb.status], [true, "retired"]);
  assert.equal(JSON.stringify(entry(a.request), null, 2), aText);
  assert.equal(entry(b.request).status, "retired");
  /* a retired request revised without a status stays retired */
  const rr = accepted(await ask(w, { request: b.request, target: { text: "B, again" }, cadence: "weekly" }));
  assert.deepEqual([rr.ok, rr.status, entry(b.request, file(w)).status], [true, "retired", "retired"]);
  assert.notEqual(snap(), textBefore);
});

test("R75 a revision that changes nothing answers {ok: true, existed: true} and writes nothing; control: a changed field is written", async () => {
  const w = gatheringWorld();
  const r = accepted(await ask(w, { cadence: "weekly", target: { text: "same", description: "every meeting" } }));
  assert.equal(r.ok, true, JSON.stringify(r));
  const before = untouched(w);
  w.clock.ms += 5000;
  const same = await ask(w, { request: r.request, cadence: "weekly", target: { text: "same", description: "every meeting" } });
  assert.deepEqual(same, { ok: true, existed: true, bundle: GB, request: r.request, status: "open" });
  assert.equal(untouched(w), before);
  const changed = accepted(await ask(w, { request: r.request, cadence: "daily", target: { text: "same", description: "every meeting" } }));
  assert.deepEqual([changed.ok, changed.existed, changed.request], [true, undefined, r.request]);
  const [first] = objectsOf(file(w).requests);
  assert.ok(first, "the file holds the request");
  assert.equal(first.cadence, "daily");
});

test("R75 a machine credential is refused MACHINE_CANNOT_SET_REQUEST (C-18.22) before every other condition, writing nothing; control: a member's lands", async () => {
  const w = gatheringWorld();
  const before = untouched(w);
  const row = NAMED_REQUEST_CHECKS.MACHINE_CANNOT_SET_REQUEST;
  for (const author of ["", "   ", null, DAEMON, "class:admin", "token:member", "claude", "daemon"]) {
    /* the rest of the request is wrong too: the author is asked first */
    const r = await w.m.namedRequestSet({ bundle: null, locators: "http://x", author, viewer: ALICE });
    assert.ok(!r.ok && "code" in r && "detail" in r && typeof r.detail === "string", JSON.stringify(r));
    assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation],
      [false, "MACHINE_CANNOT_SET_REQUEST", "MACHINE_CANNOT_SET_REQUEST", "C-18.22", row.translation], String(author));
    assert.match(r.detail, /Nothing was written\.$/);
  }
  assert.equal(untouched(w), before);
  assert.equal((await ask(w)).ok, true, "control: a member");
});

test("R75 refusals, in order, each writing nothing: required bundle, ABSENT for absent and unseen identically, NAMED_REQUEST_REFUSED (C-18.23) naming each field, NO_SUCH_REQUEST, then promotion's relayed; controls land", async () => {
  const w = world();
  w.inProject("PROJ-2026-0701-p", { owner: "carol" });
  w.promote(GB, infoMd(GB, ADDRESS, { enabled: false, lines: ["project: PROJ-2026-0701-p"] }));
  const before = untouched(w);
  /* 2: no bundle, R1's required-argument refusal (the rest wrong too) */
  for (const bundle of [null, "", 7]) {
    const r = await ask(w, { bundle, locators: "x", author: CAROL, viewer: CAROL });
    assert.ok(!r.ok && "argument" in r && "op" in r, JSON.stringify(r));
    assert.deepEqual([r.ok, r.reason, r.argument, r.op], [false, "REQUIRED_ARGUMENT_MISSING", "bundle", "namedrequestset"]);
  }
  /* 3: absent and unseen alike, before the request is read */
  const absent = await ask(w, { bundle: "INFO-2026-0799-none", locators: "x", author: CAROL, viewer: CAROL });
  const unseen = await ask(w, { locators: "x", author: ZED, viewer: ZED });
  assert.deepEqual(absent, { ok: false, reason: "ABSENT", bundleId: "INFO-2026-0799-none" });
  assert.deepEqual(unseen, { ok: false, reason: "ABSENT", bundleId: GB });
  /* 4: the grammar C-18.5 judges the request by, each finding naming its field */
  const row = NAMED_REQUEST_CHECKS.NAMED_REQUEST_REFUSED;
  /** @type {[NamedRequestArgs, string][]} each malformed request, and the field its refusal names */
  const arms = [
    [{ target: undefined }, "target"], [{ target: "the minutes" }, "target"], [{ target: { text: "" } }, "text"],
    [{ target: { text: "a\nb" } }, "text"], [{ target: { text: "x".repeat(201) } }, "text"],
    [{ target: { text: "t", description: "d".repeat(2001) } }, "description"],
    [{ locators: undefined }, "locators"], [{ locators: [] }, "locators"], [{ locators: "https://publisher.example.org/m" }, "locators"],
    [{ locators: ["http://publisher.example.org/m"] }, "locators"], [{ locators: ["https://127.0.0.1/m"] }, "locators"],
    [{ authority: undefined }, "authority"], [{ authority: "  " }, "authority"],
    [{ criticality: undefined }, "criticality"], [{ criticality: "urgent" }, "criticality"],
    [{ cadence: "fortnightly" }, "cadence"], [{ cadence: null }, "cadence"],
    [{ status: "captured" }, "status"], [{ status: "done" }, "status"], [{ status: null }, "status"],
    [{ request: "GATH-bad" }, "id"],
  ];
  for (const [o, field] of arms) {
    const r = await ask(w, { ...o, author: CAROL, viewer: CAROL });
    assert.ok(!r.ok && "code" in r && "findings" in r && "detail" in r && typeof r.detail === "string", JSON.stringify(r));
    assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation],
      [false, "NAMED_REQUEST_REFUSED", "NAMED_REQUEST_REFUSED", "C-18.23", row.translation], JSON.stringify(o));
    const findings = objectsOf(r.findings);
    assert.ok(findings.length >= 1 && findings.every((x) => x.check === "C-18.5" || x.check), JSON.stringify(o));
    assert.match(r.detail, new RegExp(`(^|[^\\w])${field}($|[^\\w])`), `${JSON.stringify(o)}: ${r.detail}`);
    assert.match(r.detail, /Nothing was written\.$/);
  }
  /* several faults are all named */
  const many = await ask(w, { locators: [], authority: "", criticality: "x", author: CAROL, viewer: CAROL });
  assert.ok(!many.ok && "findings" in many && "detail" in many && typeof many.detail === "string", JSON.stringify(many));
  assert.equal(objectsOf(many.findings).length, 3);
  for (const f of ["locators", "authority", "criticality"]) assert.match(many.detail, new RegExp(`\\b${f}\\b`));
  /* 5: NO_SUCH_REQUEST comes after the shape: a malformed revision of an absent request is the shape's refusal */
  assert.equal(reasonOf(await ask(w, { request: "GATH-2026-9999-none", criticality: "urgent", author: CAROL, viewer: CAROL })), "NAMED_REQUEST_REFUSED");
  const none = await ask(w, { request: "GATH-2026-9999-none", author: CAROL, viewer: CAROL });
  assert.ok(!none.ok && "bundleId" in none && "request" in none, JSON.stringify(none));
  assert.deepEqual([none.ok, none.reason, none.bundleId, none.request], [false, "NO_SUCH_REQUEST", GB, "GATH-2026-9999-none"]);
  assert.equal(untouched(w), before, "every refusal above wrote nothing");
  assert.equal(w.net.seen.length, 0);
  /* 6: promotion's refusals relayed as it gives them, nothing written; asked last */
  const real = w.promotion.promote;
  const refusal = projectActNotParticipant();
  /** @type {unknown[]} each package promotion was handed */
  const seen = [];
  w.promotion.promote = (pkg) => { seen.push(pkg); return refusal; };
  try {
    assert.equal(reasonOf(await ask(w, { locators: [], author: CAROL, viewer: CAROL })), "NAMED_REQUEST_REFUSED");
    assert.equal(seen.length, 0, "promotion not asked before the shape is judged");
    const r = await ask(w, { author: CAROL, viewer: CAROL });
    assert.deepEqual(r, refusal);
    assert.equal(seen.length, 1);
  } finally { w.promotion.promote = real; }
  assert.equal(untouched(w), before);
  /* the member's revision: authored and stamped by the member, never mechanical */
  const sent = seen[0];
  assert.ok(isMembers(sent), "promotion was handed a package");
  assert.deepEqual([sent.author, sent.actorIdentity, sent.actorViewer, sent.actorMemberId, sent.writer],
    [CAROL, CAROL, CAROL, "carol", undefined]);
  /* controls: the same acts, promotion admitting them, land */
  assert.equal((await ask(w, { author: CAROL, viewer: CAROL })).ok, true);
  assert.equal((await ask(w, { status: "retired", author: CAROL, viewer: CAROL })).ok, true);
});

test("R75 a file promotion refuses (R27: a request already in it that C-18.5 finds wrong) is relayed GATHERING_REFUSED with its findings, writing nothing; a mint that is refused spends no id", async () => {
  const bad = { id: "GATH-2026-0001-bad", target: { text: "bad" }, locators: [PUB], authority: "Clerk", criticality: "urgent", status: "open" };
  const w = gatheringWorld();
  const first = accepted(await ask(w));
  assert.equal(first.ok, true);
  const next = () => counterOf(first.request) + 1;
  /* a mint refused by the write leaves the counter where it was */
  const real = w.promotion.promote;
  w.promotion.promote = () => ({ ok: false, reason: "SNAP_KEY_TAKEN" });
  try { assert.equal(reasonOf(await ask(w)), "SNAP_KEY_TAKEN"); } finally { w.promotion.promote = real; }
  const second = accepted(await ask(w));
  assert.equal(counterOf(second.request), next(), "no id was spent by the refused mint");
  /* a legacy request C-18.5 now finds wrong (it entered by replay) draws R27's refusal on the next write, as given */
  const rid = "INFO-2026-0702-legacy", md = infoMd(rid, ADDRESS, { enabled: false });
  const rep = w.promotion.promote({ bundleId: rid, base: null, snapKey: "20260920T000000Z_rp0007", author: ALICE, replay: true,
    meta: { object_type: "information", group: "test-group", title: `Monitored ${rid}`, current_state: "collected", created: "2026-09-20T00:00:00Z", last_updated: "2026-09-20T00:00:00Z" },
    files: [{ path: "bundle.md", text: md, bytes: Buffer.byteLength(md), sha256: sha(md) }, gj({ requests: [bad] })] });
  assert.equal(rep.ok, true, JSON.stringify(rep).slice(0, 200));
  const b = untouched(w, rid);
  const r = await ask(w, { bundle: rid });
  assert.ok(!r.ok && "code" in r && "findings" in r, JSON.stringify(r));
  assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation], [false, "GATHERING_REFUSED", "GATHERING_REFUSED", "C-18.10", GATHERING_CHECKS.GATHERING_REFUSED.translation]);
  assert.deepEqual(r.findings, [{ check: "C-18.5", detail: "gathering.json requests[0].criticality must be one of: crucial, supporting" }]);
  assert.equal(untouched(w, rid), b);
});

test("R75 op=namedrequestset: the author and viewer are the control plane's stamps from the query, never the body's; the machine class is refused whatever the body says", async () => {
  const w = gatheringWorld();
  const body = { bundle: GB, target: { text: "by the door" }, locators: [PUB], authority: "Clerk", criticality: "supporting", author: ALICE, viewer: ALICE };
  const before = untouched(w);
  const forged = await door(w, "namedrequestset", { author: DAEMON, viewer: DAEMON }, body).namedrequestset();
  assert.equal(reasonOf(forged), "MACHINE_CANNOT_SET_REQUEST");
  assert.equal(untouched(w), before);
  const ok = accepted(await door(w, "namedrequestset", { author: ALICE, viewer: ALICE }, { ...body, author: DAEMON, request: undefined }).namedrequestset());
  assert.deepEqual([ok.ok, ok.status], [true, "open"]);
  assert.equal(lastOf(w, GB).author, ALICE);
  /* a body carries nothing into the file but the request's own fields */
  const sneaky = await door(w, "namedrequestset", { author: ALICE, viewer: ALICE },
    { ...body, target: { text: "t", injected: "x" }, extra: "y", daemon: { enabled: false } }).namedrequestset();
  assert.equal(sneaky.ok, true);
  const g = file(w);
  assert.equal(g.daemon, undefined);
  const last = objectsOf(g.requests).at(-1);
  assert.ok(last, "the file holds the request");
  assert.deepEqual(last.target, { text: "t" });
  assert.equal("extra" in last, false);
});

test("R76 a planted request lists due; after a gather it lists its attempt and next; control: an unseen bundle's request is absent and uncounted", async () => {
  const w = world();
  w.inProject("PROJ-2026-0710-p", { owner: "carol" });
  const seenB = "INFO-2026-0710-seen", hiddenB = "INFO-2026-0711-hidden";
  w.promote(seenB, infoMd(seenB, ADDRESS, { enabled: false }));
  w.promote(hiddenB, infoMd(hiddenB, ADDRESS, { enabled: false, lines: ["project: PROJ-2026-0710-p"] }));
  w.net.routes[PUB] = serve("minutes");
  const a = accepted(await ask(w, { bundle: seenB, cadence: "weekly" }));
  const hidden = accepted(await ask(w, { bundle: hiddenB, target: { text: "private" }, author: CAROL, viewer: CAROL }));
  assert.equal(a.ok && hidden.ok, true);
  const planted = new Date(NOW_MS).toISOString().replace(/\.\d+Z$/, "Z");
  const read = () => w.m.namedRequests({ viewer: ALICE });
  /** The first request a read answers, asserted there. */
  const firstRead = () => { const [item] = read().items; assert.ok(item, "a request is read"); return item; };
  let r = read();
  assert.equal(r.ok, true);
  assert.deepEqual(r.items.map((x) => x.request), [a.request], "the unseen bundle's request is neither answered ...");
  assert.deepEqual(r.counts, { due: 1 }, "... nor counted");
  assert.deepEqual(r.items[0], { bundle: seenB, request: a.request, target: { text: "the council minutes" }, locators: [PUB],
    authority: "Town Clerk", criticality: "crucial", cadence: "weekly", status: "open", planted, last_attempt: null, daemon: null,
    due: true, next: null, state: "due" });
  assert.deepEqual(r.paused, { paused: false });
  /* control: its own project's member sees both */
  assert.deepEqual(w.m.namedRequests({ viewer: CAROL }).items.map((x) => x.request).sort(), [a.request, hidden.request].sort());
  assert.deepEqual(w.m.namedRequests({ viewer: ZED }).items.map((x) => x.request), [a.request], "a stranger sees the open bundle's only");
  /* after a gather: its attempt, and next by R14's weekly interval */
  const t = await online(w, () => w.m.cadenceTick(NOW_MS));
  assert.ok("gathered" in t, JSON.stringify(t));
  assert.deepEqual(t.gathered.captured.map((x) => x.request).sort(), [a.request, hidden.request].sort(), "the daemon gathers both");
  r = read();
  const [gathered] = r.items;
  assert.ok(gathered, "the request is read");
  assert.deepEqual([gathered.due, gathered.next, gathered.state], [false, new Date(NOW_MS + 7 * DAY).toISOString().replace(/\.\d+Z$/, "Z"), "scheduled"]);
  assert.deepEqual(gathered.last_attempt, { at: planted, outcome: "captured", locator: PUB });
  /* due again a week on */
  w.clock.ms = NOW_MS + 7 * DAY;
  assert.deepEqual([firstRead().due, firstRead().next], [true, null]);
});

test("R76 the request's clock by R28's rule: no cadence runs once and is done; none is unscheduled with its reason; a retired one is closed; the bundle's daemon block and a pause are stated", async () => {
  const w = gatheringWorld();
  w.net.routes[PUB] = serve("minutes");
  const once = accepted(await ask(w, { target: { text: "once" } }));
  const none = accepted(await ask(w, { target: { text: "never" }, cadence: "none" }));
  const ret = accepted(await ask(w, { target: { text: "retired" }, status: "retired" }));
  /** The request `id` as alice reads it, asserted there. @param {string} id */
  const by = (id) => { const item = w.m.namedRequests({ viewer: ALICE }).items.find((x) => x.request === id); assert.ok(item, `${id} is read`); return item; };
  assert.deepEqual([by(once.request).state, by(once.request).due, by(none.request).state, by(none.request).due, by(ret.request).state, by(ret.request).due],
    ["due", true, "unscheduled", false, "closed", false]);
  const noneRead = by(none.request), retRead = by(ret.request);
  assert.ok("unscheduled" in noneRead && "unscheduled" in retRead, "each says why it is not scheduled");
  assert.match(noneRead.unscheduled, /cadence is none/);
  assert.match(retRead.unscheduled, /retired/);
  await online(w, () => w.m.cadenceTick(NOW_MS));
  assert.deepEqual([by(once.request).state, by(once.request).due, by(once.request).next], ["done", false, null], "run once, and it has run");
  const attempt = by(once.request).last_attempt;
  assert.ok(attempt, "the gather is recorded");
  assert.equal(attempt.outcome, "captured");
  assert.equal(by(none.request).last_attempt, null, "a request the daemon does not run has no attempt");
  /* the pause is stated */
  assert.equal(w.m.pause({ paused: true, by: "class:admin" }).ok, true);
  const paused = w.m.namedRequests({ viewer: ALICE });
  assert.ok(paused.ok, JSON.stringify(paused));
  const held1 = paused.paused;
  assert.deepEqual([held1.paused, "by" in held1 ? held1.by : undefined], [true, "class:admin"]);
  assert.equal(w.m.pause({ paused: false, by: "class:admin" }).ok, true);
  const resumed = w.m.namedRequests({ viewer: ALICE });
  assert.ok(resumed.ok, JSON.stringify(resumed));
  assert.equal(resumed.paused.paused, false, "control: resumed");
  /* the bundle's daemon block: enabled false is stated on each of its requests, and the block rides on them */
  const off = await w.m.sweepHost().write({ bundle: GB, author: ALICE, viewer: ALICE, log: "daemon block set for the test.",
    mutate: (g) => { g.daemon = { enabled: false, tick_budget: 2 }; return g; } });
  assert.equal(off.ok, true, JSON.stringify(off));
  const off1 = by(once.request);
  assert.deepEqual([off1.state, off1.daemon], ["disabled", { enabled: false, tick_budget: 2 }]);
  assert.ok("disabled" in off1, "it says why it is disabled");
  assert.match(off1.disabled, /enabled: false/);
  assert.equal(by(once.request).due, false);
  assert.deepEqual(by(none.request).daemon, { enabled: false, tick_budget: 2 });
});

test("R76 never throws and writes nothing: a read that cannot be made answers ok: false in words; a gathering file the viewer sees that is not JSON is skipped", async () => {
  const w = gatheringWorld();
  const a = accepted(await ask(w));
  const before = untouched(w);
  assert.equal(w.m.namedRequests({ viewer: ALICE }).ok, true);
  assert.equal(untouched(w), before, "a read writes nothing");
  /* a bundle whose gathering file is unparsable (it entered by replay) is skipped, not fatal */
  const rid = "INFO-2026-0720-junk", md = infoMd(rid, ADDRESS, { enabled: false });
  const rep = w.promotion.promote({ bundleId: rid, base: null, snapKey: "20260920T000000Z_rp0008", author: ALICE, replay: true,
    meta: { object_type: "information", group: "test-group", title: `Monitored ${rid}`, current_state: "collected", created: "2026-09-20T00:00:00Z", last_updated: "2026-09-20T00:00:00Z" },
    files: [{ path: "bundle.md", text: md, bytes: Buffer.byteLength(md), sha256: sha(md) }, gj("{not json")] });
  assert.equal(rep.ok, true, JSON.stringify(rep).slice(0, 200));
  assert.deepEqual(w.m.namedRequests({ viewer: ALICE }).items.map((x) => x.request), [a.request]);
  /* a store that cannot be read: the read answers in words and does not throw */
  const sql = w.m.sql;
  w.m.sql = { exec() { throw new Error("storage went away"); } };
  try {
    const r = w.m.namedRequests({ viewer: ALICE });
    assert.deepEqual([r.ok, r.items, r.truncated], [false, [], false]);
    assert.ok(!r.ok, JSON.stringify(r));
    assert.match(r.detail, /could not be read: storage went away/);
  } finally { w.m.sql = sql; }
  assert.equal(w.m.namedRequests({ viewer: ALICE }).ok, true, "control");
});

test("R76 op=namedrequests reads through the viewer stamp, never the body's", async () => {
  const w = gatheringWorld();
  const a = accepted(await ask(w));
  const r = await door(w, "namedrequests", { viewer: ALICE }, { viewer: ZED }).namedrequests();
  assert.deepEqual([r.ok, r.items.map((x) => x.request)], [true, [a.request]]);
});

test("R77 sweepHost().write({bundle, mutate, author, viewer, log}): a request write and a sweep write, in either order, leave the other's array byte for byte as it was; the Session Log carries log", async () => {
  const share = sweepShare();
  for (const requestFirst of [true, false]) {
    const w = gatheringWorld();
    assert.deepEqual(w.m.registerSweep("link-sweep", share), { ok: true, module: "link-sweep" });
    const host = w.m.sweepHost();
    assert.equal(typeof host.write, "function");
    /** A sweep's write. @param {string} id @param {string} title */
    const sweep = (id, title) => host.write({ bundle: GB, author: ALICE, viewer: ALICE, log: `Sweep ${id} set for the test.`,
      mutate: (g) => { g.sweeps = [...(isList(g.sweeps) ? g.sweeps : []), { id, title }]; return g; } });
    const steps = requestFirst ? [() => ask(w, { target: { text: "first" } }), () => sweep("s1", "one")]
                               : [() => sweep("s1", "one"), () => ask(w, { target: { text: "first" } })];
    for (const step of steps) { const r = await step(); assert.equal(r.ok, true, JSON.stringify(r)); }
    /** @returns {[string, string]} */
    const arrays = () => { const g = file(w); return [JSON.stringify(g.requests, null, 2), JSON.stringify(g.sweeps, null, 2)]; };
    const [reqBefore, swBefore] = arrays();
    /* now each writes again: the other's array is byte for byte as it was */
    const r2 = await ask(w, { target: { text: "second" } });
    assert.equal(r2.ok, true);
    assert.equal(arrays()[1], swBefore, "a request write leaves the sweeps as they were");
    const reqMid = arrays()[0];
    assert.ok(reqMid.startsWith(reqBefore.slice(0, -2)), "and the first request as it was");
    const s2 = await sweep("s2", "two");
    assert.equal(s2.ok, true, JSON.stringify(s2));
    assert.equal(arrays()[0], reqMid, "a sweep write leaves the requests as they were");
    assert.deepEqual(objectsOf(file(w).sweeps).map((x) => x.id), ["s1", "s2"]);
    assert.equal(heldText(w), `${JSON.stringify(held(w), null, 2)}\n`, "canonical");
    /* one promotion each, authored by the member; the Session Log carries the sentence; the fence ran at the write */
    assert.equal(w.manifest(GB).slice(1).every((m) => m.author === ALICE && m.writer === null), true);
    assert.match(textOf(w, GB), /Sweep s2 set for the test\./);
    assert.ok(share.calls.some((c) => c[0] === "fence" && c[1] === GB), "the sweep fence ran in the promotion");
  }
});

test("R77 the write relays the sweep fence's and promotion's refusals unchanged, writing nothing; a refusal from mutate is relayed and takes its minted id back; a mutate that changes nothing writes nothing", async () => {
  const w = gatheringWorld();
  w.m.registerSweep("link-sweep", sweepShare());
  const host = w.m.sweepHost();
  /** The write with `mutate`, over the members the test states. @param {((g: Members) => unknown) | null} mutate @param {GatheringWrite} [o] */
  const call = (mutate, o = {}) => host.write({ bundle: GB, author: ALICE, viewer: ALICE, log: "Changed for the test.", mutate, ...o });
  const before = untouched(w);
  /* the registered fence: a refusal of the sweep's, as it gives it */
  const fenced = await call((g) => { g.sweeps = [{ id: "f1", title: "fenced" }]; return g; });
  assert.ok(!fenced.ok && "code" in fenced && "detail" in fenced, JSON.stringify(fenced));
  assert.deepEqual([fenced.ok, fenced.reason, fenced.code, fenced.detail], [false, "SWEEP_NOT_A_MEMBER", "SWEEP_NOT_A_MEMBER", "fenced by the stand-in"]);
  /* the registered grammar's refused term, with its row as it gives it (R66) */
  const term = await call((g) => { g.sweeps = [{ id: "t1", terms: ["/(?=x)/"] }]; return g; });
  assert.ok(!term.ok && "check" in term && "translation" in term, JSON.stringify(term));
  assert.deepEqual([term.ok, term.reason, term.check, term.translation], [false, "SWEEP_TERM_REFUSED", TERM_ROW.check, TERM_ROW.translation]);
  /* R27: a request C-18.5 finds wrong */
  const gr = await call((g) => { g.requests = [{ id: "GATH-bad" }]; return g; });
  assert.ok(!gr.ok && "code" in gr && "check" in gr, JSON.stringify(gr));
  assert.deepEqual([gr.ok, gr.reason, gr.code, gr.check], [false, "GATHERING_REFUSED", "GATHERING_REFUSED", "C-18.10"]);
  /* a refusal of mutate's own is relayed as it gives it */
  // fixtures-contract: link-sweep sweep-mutate
  const mine = { ok: false, reason: "NO_SUCH_SWEEP", detail: "no such sweep" };
  assert.deepEqual(await call(() => mine), mine);
  assert.equal(untouched(w), before);
  /* an id mutate minted comes back with a refusal */
  /** @type {unknown[]} each id a mutate minted */
  const minted = [];
  /** An id minted as a mutate mints one; record-core's `MintExhausted` alone carries `ok`. */
  const mint = () => { const a = w.record.allocId("GATH", "2026"); return "ok" in a ? null : a.id; };
  await call((g) => { minted.push(mint()); return { ok: false, reason: "NO_SUCH_SWEEP" }; });
  await call((g) => { minted.push(mint()); return { ok: false, reason: "NO_SUCH_SWEEP" }; });
  assert.equal(minted[0], minted[1], "the refused mutate's id was taken back");
  /* a mutate that leaves the object as it found it writes nothing */
  const same = await call((g) => g);
  assert.ok(same.ok && "existed" in same, JSON.stringify(same));
  assert.deepEqual([same.ok, same.existed, same.bundle], [true, true, GB]);
  assert.equal(untouched(w), before);
  /* a mutate that throws, or answers no object, is a refusal and writes nothing */
  assert.equal((await call(() => { throw new Error("boom"); })).ok, false);
  assert.equal((await call(() => null)).ok, false);
  assert.equal(untouched(w), before);
  /* control: a sweep the fence admits lands, and then the same call again is a no-op */
  const ok = await call((g) => { g.sweeps = [{ id: "ok1", title: "fine" }]; return g; });
  assert.ok(ok.ok, JSON.stringify(ok));
  assert.deepEqual([ok.ok, ok.bundle, typeof ok.revision], [true, GB, "string"]);
  assert.equal(ok.revision, headSha(w, GB));
  const again = await call((g) => { g.sweeps = [{ id: "ok1", title: "fine" }]; return g; });
  assert.ok(again.ok && "existed" in again, JSON.stringify(again));
  assert.deepEqual([again.ok, again.existed], [true, true]);
});

test("R77 the write's own refusals: a machine or empty author, a missing bundle, mutate or log are required-argument refusals; an absent or unseen bundle is ABSENT identically; a gathering file it cannot read is refused rather than overwritten", async () => {
  const w = world();
  w.inProject("PROJ-2026-0730-p", { owner: "carol" });
  w.promote(GB, infoMd(GB, ADDRESS, { enabled: false, lines: ["project: PROJ-2026-0730-p"] }));
  const host = w.m.sweepHost();
  /** @param {Members} g */
  const ok = (g) => g;
  /** @type {GatheringWrite} */
  const req = { bundle: GB, mutate: ok, author: CAROL, viewer: CAROL, log: "Changed for the test." };
  /** @type {[GatheringWrite, string][]} each write missing an argument, and the argument its refusal names */
  const missing = [[{ author: "" }, "author"], [{ author: DAEMON }, "author"], [{ author: "class:admin" }, "author"],
                   [{ bundle: "" }, "bundle"], [{ mutate: null }, "mutate"], [{ log: "" }, "log"], [{ log: "  " }, "log"]];
  for (const [o, argument] of missing) {
    const r = await host.write({ ...req, ...o });
    assert.ok(!r.ok && "argument" in r, JSON.stringify(r));
    assert.deepEqual([r.ok, r.reason, r.argument], [false, "REQUIRED_ARGUMENT_MISSING", argument], JSON.stringify(o));
  }
  assert.deepEqual(await host.write({ ...req, bundle: "INFO-2026-0799-none" }), { ok: false, reason: "ABSENT", bundleId: "INFO-2026-0799-none" });
  assert.deepEqual(await host.write({ ...req, author: ZED, viewer: ZED }), { ok: false, reason: "ABSENT", bundleId: GB });
  assert.equal(w.manifest(GB).length, 1);
  /* a file that is not readable as an object is not overwritten */
  /** @type {[string, string][]} */
  const unreadable = [["INFO-2026-0731-junk", "{not json"], ["INFO-2026-0732-list", "[]"]];
  for (const [id, text] of unreadable) {
    const md = infoMd(id, ADDRESS, { enabled: false });
    const rep = w.promotion.promote({ bundleId: id, base: null, snapKey: `20260920T000000Z_rp${id.slice(-4, -3)}${id.slice(-3, -2)}99`, author: ALICE, replay: true,
      meta: { object_type: "information", group: "test-group", title: `Monitored ${id}`, current_state: "collected", created: "2026-09-20T00:00:00Z", last_updated: "2026-09-20T00:00:00Z" },
      files: [{ path: "bundle.md", text: md, bytes: Buffer.byteLength(md), sha256: sha(md) }, gj(text)] });
    assert.equal(rep.ok, true, JSON.stringify(rep).slice(0, 200));
    const before = untouched(w, id);
    const r = await host.write({ ...req, bundle: id, author: ALICE, viewer: ALICE, mutate: (g) => { g.requests = []; return g; } });
    assert.ok(!r.ok && "code" in r && "findings" in r, JSON.stringify(r));
    assert.deepEqual([r.ok, r.reason, r.code], [false, "GATHERING_REFUSED", "GATHERING_REFUSED"], id);
    const [finding] = objectsOf(r.findings);
    assert.ok(finding && typeof finding.detail === "string", JSON.stringify(r));
    assert.match(finding.detail, /cannot be revised\. Nothing was written\.$/);
    assert.equal(untouched(w, id), before);
  }
  /* control: the owner of the project sees it and writes; the file is created when the bundle has none */
  const made = await host.write({ ...req, mutate: (g) => { g.requests = []; return g; } });
  assert.equal(made.ok, true, JSON.stringify(made));
  assert.deepEqual(held(w), { requests: [] });
});

test("R42 R75 the new rows join this module's table: C-18.22 MACHINE_CANNOT_SET_REQUEST and C-18.23 NAMED_REQUEST_REFUSED, each with its code, number, canned translation and a where naming this module's site", () => {
  assert.deepEqual(Object.entries(NAMED_REQUEST_CHECKS).map(([k, r]) => [k, r.check, r.where]),
    [["MACHINE_CANNOT_SET_REQUEST", "C-18.22", "src/monitoring/named-requests.mjs namedRequestSet > is-named-request-member"],
     ["NAMED_REQUEST_REFUSED", "C-18.23", "src/monitoring/named-requests.mjs namedRequestSet > is-named-request-shape"]]);
  /** @type {(keyof NamedRequestChecks)[]} the table's codes, as the assertion above holds them */
  const codes = ["MACHINE_CANNOT_SET_REQUEST", "NAMED_REQUEST_REFUSED"];
  for (const k of codes) {
    assert.deepEqual(MONITORING_CHECKS[k], NAMED_REQUEST_CHECKS[k]);
    assert.ok(Object.isFrozen(NAMED_REQUEST_CHECKS[k]));
    assert.ok(NAMED_REQUEST_CHECKS[k].translation.length > 40 && /Nothing was changed\.$/.test(NAMED_REQUEST_CHECKS[k].translation), "a canned sentence (DEC-49)");
  }
});

test("R75 R77 a new request whose id record-core cannot mint is answered record-core's MINT_EXHAUSTED as it gives it, writing nothing; control: the same act lands once an id is minted", async (t) => {
  const w = gatheringWorld();
  const before = textOf(w, GB), n = w.manifest(GB).length;
  /* record-core's own answer for a prefix it could draw no id for, made by its maker */
  const exhausted = mintExhausted("GATH");
  const stub = t.mock.method(w.record, "allocId", () => exhausted);
  const r = await ask(w);
  assert.deepEqual(r, exhausted, "relayed unchanged");
  assert.deepEqual([textOf(w, GB), w.manifest(GB).length, heldText(w)], [before, n, null], "nothing written");
  stub.mock.restore();
  const landed = accepted(await ask(w));
  assert.match(landed.request, /^GATH-2026-\d{4,}-the-council-minutes$/);
});
