/* ratification R53 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, ratificationOps, caseConclusionRowLines } from "../../../src/ratification/index.mjs";
import { caseRatifyOp, publishAtOp } from "../../../src/ratification/ops.mjs";
import { world as ratificationWorld, plane, newKey, signCase, cleanCase, fmText, CASE_BODY } from "./fixture.mjs";
import { world as retrievalWorld, V, sha, infoMd } from "../retrieval/fixture.mjs";
import { ratificationOf } from "../../../src/ratification/index.mjs";
import { contradictionOf } from "../../../src/contradiction/index.mjs";
import { canonicalJson } from "../../../src/record-grammar/index.mjs";
/** @import { Ratification } from "../../../src/ratification/index.mjs" */
/** A provider's answer, or a value past its stated kind, read as it is: its kind left unstated until the provider takes what this file
 *  reads (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). Here also retrieval's world's host, whose
 *  storage (record-core's test storage) answers rows of record-core's `SqlValue`, bytes among them, where contradiction's
 *  `ContradictionHost` and bias's `BiasStorage` (in this module's `RatificationHost`) state rows that hold no bytes. @param v */
const unstated = (v) => v;
/** the value the test reads next, which it requires to be there @template T @param {T | undefined | null} v @returns {T} */
const present = (v) => { assert.ok(v !== undefined && v !== null, "the value read is there"); return v; };
/** The fields of a call, by name, as the test gives them. @typedef {{[field: string]: unknown}} Fields */
/** What a release or retire call runs over: this module's instance and the selection's handle. @typedef {{r: Ratification, handle: string}} Env */
/** The reply the test's own plane built (`plane`'s `ctx.json`: a status and this module's op's JSON body), which the Worker
 *  half hands back as its Response; the test states what it built. @typedef {{status: number, body: object}} Reply */
/** @param {Response} res @returns {Reply} */
const replyOf = (res) => /** @type {Reply} */ (/** @type {unknown} */ (res));
const OWNER = "o", WHO = V("ann");
const DATASET = JSON.stringify({ v: 1 });
const HASH = `sha256:${sha(present(canonicalJson(JSON.parse(DATASET))))}`;
const FULL = [{ path: "data/dataset.json", text: DATASET }, { path: "snapshots/capture.html", text: "<html/>" }];
const BODY = "\n## Summary\n\nA posting.\n\n## Session Log\n\n### Session 2026-07-02T00:00:00Z | Formation | assisted\nTrigger: intake\nChanges: created.\n\n## Review Notes\n";
/* test-support's `declaredOpHolds` (its R15) states `refusedNaming` and `same` as taking `unknown`, so these read each
   answer's members from an unknown by `in`; the answers are this module's own op replies. */
/** @param {unknown} v @returns {{ok: unknown, code: unknown, reason: unknown}} the members `sameCode` reads */
const parts = (v) => (typeof v === "object" && v !== null
  ? { ok: "ok" in v ? v.ok : undefined, code: "code" in v ? v.code : undefined, reason: "reason" in v ? v.reason : undefined }
  : { ok: undefined, code: undefined, reason: undefined });
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => { const px = parts(x), py = parts(y);
  return x && y && px.ok === py.ok && (px.code ?? px.reason) === (py.code ?? py.reason); };
/* retrieval's world with this module over it, one collected document ready to be released, and a selection holding it */
/** @returns {Promise<Env>} */
const mkSelection = async () => {
  const w = retrievalWorld();
  const host = unstated(w.host);
  contradictionOf(host).migrate();
  const r = ratificationOf(host, { storage: w.st, record: w.record, membership: w.membership, promotion: unstated(w.promotion), retrieval: w.retrieval, publication: unstated({}) });
  const id = "INFO-2026-0001-a";
  const text = infoMd(id, { content_hash: HASH }).replace(/\n## Summary[\s\S]*$/, BODY);
  const res = w.promotion.promote({ bundleId: id, base: null, snapKey: "r1", author: WHO, replay: false,
    files: [{ path: "bundle.md", text }, ...FULL], meta: { object_type: "information", criticality: "supporting" } });
  assert.equal(res.ok, true, JSON.stringify(res).slice(0, 300));
  const made = await w.retrieval.selectionCreate({ owner: OWNER, viewer: WHO, ids: [id] });
  if (!made.ok) return assert.fail(`selection refused: ${JSON.stringify(made)}`);
  return { r, handle: made.handle };
};
/* the real selection stands for the one the call names */
/** @param {Fields} fields @param {Env} env @returns {Fields} */
const real = (fields, env) => ("handle" in fields ? { ...fields, handle: env.handle } : fields);

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] */
const named = (codes, strict = false) => (/** @type {unknown} */ answer, /** @type {string} */ field) => {
  if (!answer || typeof answer !== "object") return false;
  /** @param {string} c */
  const hit = (c) => ("code" in answer && answer.code === c) || ("reason" in answer && answer.reason === c)
    || ("error" in answer && answer.error === c);
  if ((codes[field] || []).some(hit)) return true;
  const code = "code" in answer ? answer.code : undefined, detail = "detail" in answer ? answer.detail : undefined;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([code, detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/**
 * @param {"release" | "retire"} op
 * @param {{[k: string]: string}} [stamps]
 * @param {(() => Promise<Env>) | null} [setup]
 * @param {((url: URL, fields: Fields, env: Env, op: string) => unknown) | null} [invoke]
 * @param {((given: Fields, env: Env) => Fields) | null} [adapt]
 */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (/** @type {Fields} */ given) => {
  const env = setup ? await setup() : await (mkSelection());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op, ...stamps, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (ratificationOps(env.r, url, fields)[op]());
};

test("R53 ratification declares release: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "release", declaration: DECLARED_OPS["release"], call: mk("release", {"viewer":"member:ann","owner":"o","author":"member:ann"}, null, null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"handle":["NO_SUCH_SELECTION"],"acknowledgment":["NO_ACKNOWLEDGMENT"],"mitigation":["NO_MITIGATION"]}, true), same: sameCode });
});

test("R53 ratification declares retire: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "retire", declaration: DECLARED_OPS["retire"], call: mk("retire", {"viewer":"member:ann","owner":"o","author":"member:ann"}, null, null, (fields, env) => (real(fields, env))),
    refusedNaming: named({"handle":["NO_SUCH_SELECTION"],"reason":["NO_REASON"]}, true), same: sameCode });
});

const CASE = "CASE-2026-0001", Q1 = "INQ-2026-0001-first";
const OWN = { version: "first", claim: "the council approved it", falsifier: "f", falsifier_override: null,
              by: "member:alice", at: "2026-09-27T10:00:00Z" };

test("R54 ratification declares caseratify: its requires alone raise no refusal naming a field, each missing one is refused naming it by the door's Worker half, and an undeclared field is dropped", async () => {
  const w = ratificationWorld();
  const key = await newKey();
  w.member("alice", { signer: key }); w.member("bo");
  const P = w.project("Team", "alice", { joined: ["bo"] });
  w.inquiry(Q1);
  w.bv.conc.set(w.key(P, Q1), unstated(OWN));
  const conc = w.r.caseConclusionFor(P, Q1, V("alice"), "open");
  const doc = cleanCase({ caseId: CASE, edition: 1, project: P, members: [{ id: Q1, pin: w.sha(Q1) }] });
  const text = fmText(doc, { raw: ["case_conclusions:", ...caseConclusionRowLines(Q1, conc)], body: CASE_BODY });
  const docSha = w.caseDoc(CASE, 1, text);
  w.pub.facts.set(`${CASE}#1`, unstated({ ok: true, doc: { case_id: CASE, edition: 1, doc_sha: docSha, text },
    attribution: { reached: [], legacy: [], stated: [], current: [] }, signers: w.credentials.attestingKeys(),
    memberBasis: null, priorCase: null }));
  const sig = await signCase(key, CASE, 1, docSha);
  /* the call as the door runs it: the Worker half, over the request's body, with the member's session */
  const call = async (/** @type {Fields} */ fields) => { const p = plane(w);
    const res = replyOf(await caseRatifyOp(p.request(fields), unstated(p.stub), p.ctx));
    return { status: res.status, ...res.body }; };
  await declaredOpHolds({ op: "caseratify", declaration: DECLARED_OPS.caseratify, call, same: sameCode,
                          values: { caseId: CASE, edition: 1, expectedSha: docSha, sig },
                          outside: ["undeclared_field_caseratify"] });
});

test("R53 ratification declares publishat (K5196): its requires alone raise no refusal naming a declared field, each missing one is refused naming it by the door's Worker half, and an undeclared field is dropped", async () => {
  const w = ratificationWorld();
  const key = await newKey();
  w.member("alice", { signer: key }); w.member("bo");
  const P = w.project("Team", "alice", { joined: ["bo"] });
  w.inquiry(Q1);
  w.bv.conc.set(w.key(P, Q1), unstated(OWN));
  const conc = w.r.caseConclusionFor(P, Q1, V("alice"), "open");
  const doc = cleanCase({ caseId: CASE, edition: 1, project: P, members: [{ id: Q1, pin: w.sha(Q1) }] });
  const text = fmText(doc, { raw: ["case_conclusions:", ...caseConclusionRowLines(Q1, conc)], body: CASE_BODY });
  const docSha = w.caseDoc(CASE, 1, text);
  w.pub.facts.set(`${CASE}#1`, unstated({ ok: true, doc: { case_id: CASE, edition: 1, doc_sha: docSha, text },
    attribution: { reached: [], legacy: [], stated: [], current: [] }, signers: w.credentials.attestingKeys(),
    memberBasis: null, priorCase: null }));
  const sig = await signCase(key, CASE, 1, docSha);
  /* R45: publishat needs a litigation-hold reader registered (none, its answer is SCHEDULE_UNCHECKABLE, not a field) */
  w.r.registerHoldReader({ holdsOn: () => ({ held: false }) });
  /* the call as the door runs it: the Worker half of publishat, over the request's body, with the member's session */
  const call = async (/** @type {Fields} */ fields) => { const p = plane(w);
    const res = replyOf(await publishAtOp(p.request(fields), unstated(p.stub), p.ctx));
    return { status: res.status, ...res.body }; };
  await declaredOpHolds({ op: "publishat", declaration: DECLARED_OPS.publishat, call, same: sameCode,
                          values: { caseId: CASE, edition: 1, expectedSha: docSha, sig, at: { date: "2026-12-01", time: "09:00" } },
                          outside: ["undeclared_field_publishat"] });
});
