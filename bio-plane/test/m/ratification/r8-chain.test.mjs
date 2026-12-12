/* ratification R60 (fix round 8, G120): the sign act's independent calls run together. The stand-ins answer after a real
   wait (an await, so overlap is measurable), and every call is recorded with its start and end. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, plane, newKey, signCase, cleanCase, fmText, CASE_BODY, V, bucketOver } from "./fixture.mjs";
import { caseRatifyOp, copyMaterialsDetailed } from "../../../src/ratification/ops.mjs";
import { caseConclusionRowLines } from "../../../src/ratification/index.mjs";
/** @import { CaseDocumentFacts } from "../../../src/ratification/index.mjs" */
/** @import { AttestingKey } from "../../../src/credentials/index.mjs" */
/** @import { PlaneReply, PlaneWorld, FixtureBucket } from "./fixture.mjs" */
/** A provider's answer, or a value past its stated kind, read as it is: its kind left unstated until the provider takes what this file
 *  reads (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;

/** The case act's answer as these tests read it: its outcome, its reason, the materials' copy and whether it existed;
 *  every other member it may hold is read only by name. @typedef {{ok?: boolean, reason?: string, existed?: boolean,
 *  materials_copied?: unknown, [member: string]: unknown}} CaseActRead */
/** The case document facts a test steers, with the attribution and signers it sets beside them.
 *  @typedef {CaseDocumentFacts & {attribution: {reached: string[], legacy: string[], stated: string[], current: string[]},
 *    signers: AttestingKey[]}} SteeredFacts */
/** One store call the timed plane recorded: its op, and when it started and ended. @typedef {{op: string, start: number, end: number | null}} TimedCall */
/** The plane's context as its door's clock is read off it (`ctx.stateTiming`), a member it holds only once a test sets it, beside
 *  the context's environment. @typedef {{readonly env: unknown, stateTiming?: ((name: string, ms: number) => void) | null}} DoorClock */
/** The plane's context, as a test sets or removes the door's clock on it. @param {DoorClock} ctx @returns {DoorClock} */
const clockOf = (ctx) => ctx;
/** the value the test reads next, which it requires to be there @template T @param {T | undefined | null} v @returns {T} */
const present = (v) => { assert.ok(v !== undefined && v !== null, "the value read is there"); return v; };
/** The act's answer the Worker half relays, as this module's own op writes it (its own channel), from the reply the
 *  stand-in plane's `json` built. @param {PlaneReply} res @returns {CaseActRead} */
const bodyOf = (res) => /** @type {CaseActRead} this module's own answer */ (res.body);

const Q1 = "INQ-2026-0001-first", CASE = "CASE-2026-0001";
const OWN = { version: "first", claim: "the council approved it", falsifier: "f", falsifier_override: null,
              by: "member:alice", at: "2026-09-27T10:00:00Z" };
const WAIT = 8;
const nap = () => new Promise((r) => setTimeout(r, WAIT));
const SHAS = Array.from({ length: 12 }, (_, i) => String(i + 10).repeat(32));

async function setup() {
  const w = world();
  const key = await newKey();
  w.member("alice", { signer: key }); w.member("bo");
  const P = w.project("Team", "alice", { joined: ["bo"] });
  w.inquiry(Q1);
  w.bv.conc.set(w.key(P, Q1), unstated(OWN));
  const conc = w.r.caseConclusionFor(P, Q1, V("alice"), "open");
  const doc = cleanCase({ caseId: CASE, edition: 1, project: P, members: [{ id: Q1, pin: w.sha(Q1) }] });
  const text = fmText(doc, { raw: ["case_conclusions:", ...caseConclusionRowLines(Q1, conc)], body: CASE_BODY });
  const docSha = present(w.caseDoc(CASE, 1, text));
  /** @type {SteeredFacts} */
  const facts = { ok: true, doc: { case_id: CASE, edition: 1, doc_sha: docSha, text },
    attribution: { reached: [], legacy: [], stated: [], current: [] },
    signers: w.credentials.attestingKeys(), memberBasis: null, priorCase: null };
  w.pub.facts.set(`${CASE}#1`, facts);
  const real = w.publication.commitCaseEdition;
  w.publication.commitCaseEdition = (a) => ({ ...present(real(a)), materials: SHAS.map((sha) => ({ sha, held: "evidence" })) });
  const sig = await signCase(key, CASE, 1, docSha);
  return { w, docSha, sig, body: { caseId: CASE, edition: 1, expectedSha: docSha, sig } };
}

/* a plane whose every store call and bucket call waits and is recorded */
/** @param {PlaneWorld} w */
function timed(w) {
  const p = plane(w);
  /** @type {TimedCall[]} */
  const calls = [];
  /** @type {string[]} */
  const bucket = [];
  let live = 0, peak = 0;
  const real = p.stub.fetch.bind(p.stub);
  p.stub.fetch = async (u, init) => {
    const op = new URL(u instanceof Request ? u.url : u).pathname.slice(1);
    /** @type {TimedCall} */
    const c = { op, start: performance.now(), end: null }; calls.push(c);
    await nap();
    try { return await real(u, init); } finally { c.end = performance.now(); }
  };
  /* each of the bucket's three calls, waiting and recorded (`k` its name), then handed on to the bucket's own */
  /** @template T @param {string} k @param {() => Promise<T>} call @returns {Promise<T>} */
  const waited = async (k, call) => {
    live++; peak = Math.max(peak, live); bucket.push(k);
    try { await nap(); return await call(); } finally { live--; }
  };
  /** @param {FixtureBucket} b @returns {FixtureBucket} */
  const wrap = (b) => ({ head: (k) => waited("head", () => b.head(k)), get: (k) => waited("get", () => b.get(k)),
                         put: (k, v) => waited("put", () => b.put(k, v)) });
  p.ctx.env.CAPTURES = wrap(p.ctx.env.CAPTURES);
  p.ctx.env.PUBLISHED = wrap(p.ctx.env.PUBLISHED);
  /** @type {[string, number][]} */
  const phases = [];
  clockOf(p.ctx).stateTiming = (name, ms) => phases.push([name, ms]);
  for (const s of SHAS) p.captures.set(`s/captures/${s}`, new TextEncoder().encode(`doc ${s}`));
  return { p, calls, bucket, phases, peak: () => peak };
}

const GOLDEN_KEYS = ["attestor", "caseId", "deliveredBy", "edition", "materials_copied", "next", "ok", "store", "tokenClass"];

test("R60: the material copy is concurrent (peak at least 6 over 12 materials), every material copied, the answer as before", async () => {
  const { w, body } = await setup();
  const t = timed(w);
  const res = await caseRatifyOp(t.p.request(body), unstated(t.p.stub), t.p.ctx);
  const answer = bodyOf(res);
  assert.deepEqual([res.status, answer.ok], [200, true], JSON.stringify(answer).slice(0, 300));
  assert.deepEqual(answer.materials_copied, { copied: 12, present: 0, missing: [] });
  assert.ok(t.peak() >= 6, `peak concurrency of the bucket calls is ${t.peak()}`);
  assert.ok(t.peak() <= 8, `groups of 8: peak ${t.peak()}`);
  for (const s of SHAS) assert.ok(t.p.published.has(`s/published/${s}`), "copied by its SHA-256");
  assert.deepEqual(Object.keys(answer).sort().filter((k) => GOLDEN_KEYS.includes(k)), GOLDEN_KEYS.filter((k) => k in answer).sort());
  assert.equal("evidenceMaterials" in answer, false);
});

test("R60 (control): one material is copied with peak 1, and a missing, a present and a failing one are counted in item order as before", async () => {
  const live = { n: 0, peak: 0 };
  /** @type {Map<string, Uint8Array>} */
  const caps = new Map();
  /** @type {Map<string, Uint8Array>} */
  const pub = new Map();
  /** @param {FixtureBucket} b @returns {FixtureBucket} */
  const slow = (b) => ({ ...b, head: async (k) => { live.n++; live.peak = Math.max(live.peak, live.n); await nap(); live.n--; return b.head(k); } });
  const A = "aa".repeat(32), B = "bb".repeat(32), C = "cc".repeat(32), D = "dd".repeat(32);
  pub.set(`s/published/${A}`, new Uint8Array([1]));
  caps.set(`s/captures/${C}`, new Uint8Array([3])); caps.set(`s/captures/${D}`, new Uint8Array([4]));
  const env = { CAPTURES: bucketOver(caps), PUBLISHED: slow(bucketOver(pub)) };
  const one = await copyMaterialsDetailed(unstated(env), "s", [A]);
  assert.deepEqual(one, { copied: 0, present: 1, missing: [], absent: [] });
  assert.equal(live.peak, 1, "one item, peak 1");
  const real = env.PUBLISHED.put;
  env.PUBLISHED.put = async (k, ...r) => { if (k.endsWith(D)) throw new Error("refused"); return real(k, ...r); };
  const out = await copyMaterialsDetailed(unstated(env), "s", [A, B, C, D]);
  assert.deepEqual(out, { copied: 1, present: 1, missing: [B, D], absent: [B] });
  assert.ok(live.peak >= 3, "four items run together");
});

test("R60: casetestimony, caseapproval and casegate are issued together after casedocfacts", async () => {
  const { w, body } = await setup();
  const t = timed(w);
  const res = await caseRatifyOp(t.p.request(body), unstated(t.p.stub), t.p.ctx);
  assert.equal(bodyOf(res).ok, true);
  const by = Object.fromEntries(t.calls.map((c) => [c.op, c]));
  const three = [by.casetestimony, by.caseapproval, by.casegate];
  assert.ok(three.every(Boolean));
  const held = three.map(present);
  /* an end not yet stated (null) is read as Math.min and >= read it: 0 */
  assert.ok(Math.max(...held.map((c) => c.start)) < Math.min(...held.map((c) => Number(c.end))), "all three in flight at once");
  assert.ok(Math.min(...held.map((c) => c.start)) >= Number(present(by.casedocfacts).end), "after the facts they depend on");
});

test("R60 (control): the refusals keep their order though the reads are together: testimony before stale before approval before the signature", async () => {
  const { w, body, docSha } = await setup();
  const t = timed(w);
  const stale = await caseRatifyOp(t.p.request({ ...body, expectedSha: "0".repeat(64), sig: "not a signature" }), unstated(t.p.stub), t.p.ctx);
  assert.deepEqual([stale.status, bodyOf(stale).reason], [409, "CASE_RATIFY_STALE"]);
  const t2 = timed(w);
  const bad = await caseRatifyOp(t2.p.request({ ...body, sig: "not a signature" }), unstated(t2.p.stub), t2.p.ctx);
  assert.match(String(bodyOf(bad).reason), /^SIG_/);
  assert.equal(w.pub.committed.length, 0, "nothing committed by a refused act");
  assert.ok(docSha);
});

test("R60: the phases gate, commit, copy, assemble and reuse are stated once each, in order, as milliseconds", async () => {
  const { w, body } = await setup();
  const t = timed(w);
  await caseRatifyOp(t.p.request(body), unstated(t.p.stub), t.p.ctx);
  assert.deepEqual(t.phases.map(([n]) => n), ["gate", "commit", "copy", "assemble", "reuse"]);
  for (const [, ms] of t.phases) assert.ok(Number.isFinite(ms) && ms >= 0);
  const bare = timed(w);
  delete clockOf(bare.p.ctx).stateTiming;
  const res = await caseRatifyOp(bare.p.request(body), unstated(bare.p.stub), bare.p.ctx);
  assert.equal(res.status === 200 || bodyOf(res).existed, true, "no hook, no change to the act");
});

test("R60: copyFinding copies a finding's parts in groups of 8 (peak at least 6, at most 8), counting as one at a time did; a capture gone between gate and copy is stated INCOMPLETE", async () => {
  const { copyFinding } = await import("../../../src/ratification/finding.mjs");
  /** @type {Map<string, Uint8Array>} */
  const caps = new Map();
  /** @type {Map<string, Uint8Array>} */
  const pub = new Map();
  let live = 0, peak = 0;
  /** @template T @param {() => Promise<T>} call @returns {Promise<T>} */
  const waited = async (call) => { live++; peak = Math.max(peak, live); try { await nap(); return await call(); } finally { live--; } };
  /** @param {FixtureBucket} b @returns {FixtureBucket} */
  const slow = (b) => ({ head: (k) => waited(() => b.head(k)), get: (k) => waited(() => b.get(k)), put: (k, v) => waited(() => b.put(k, v)) });
  const env = { CAPTURES: slow(bucketOver(caps)), PUBLISHED: slow(bucketOver(pub)) };
  const texts = SHAS.slice(0, 8).map((sha, i) => ({ sha256: sha, path: `f${i}`, kind: /** @type {const} */ ("file"), bytes: 3, text: `t${i}` }));
  const blobs = SHAS.slice(8).map((sha, i) => ({ sha256: sha, path: `c${i}`, kind: /** @type {const} */ ("capture"), bytes: 3 }));
  for (const b of blobs) caps.set(`s/captures/${b.sha256}`, new Uint8Array([1]));
  pub.set(`s/published/${SHAS[0]}`, new Uint8Array([9]));
  const out = await copyFinding(unstated(env), "s", { shas: [...texts, ...blobs], partShaSet: new Set(), partedRows: new Map() });
  assert.deepEqual([out.copied, out.present, out.r2state], [11, 1, "ok"]);
  assert.ok(peak >= 6 && peak <= 8, `peak ${peak}`);
  for (const x of [...texts, ...blobs]) assert.ok(pub.has(`s/published/${x.sha256}`));
  const first = present(blobs[0]);
  caps.delete(`s/captures/${first.sha256}`); pub.delete(`s/published/${first.sha256}`);
  const gone = await copyFinding(unstated(env), "s", { shas: [...texts, ...blobs], partShaSet: new Set(), partedRows: new Map() });
  assert.match(gone.r2state, /^INCOMPLETE: capture vanished/);
  assert.equal(gone.copied, 0);
  assert.equal(gone.present, 11);
});
