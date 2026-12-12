/* ratification R18: the case ceremony's pre-flight (`caseRatifyPreflight`), driven beside the act it answers for. Each
   refusal of R2 and R3 that holds before a signature exists is listed, in R18's order, and each is the act's own
   refusal: the same object `op=caseratify` (the Worker half) or its commit (`ratifyCaseDocument`) answers, less only the
   act's envelope (`store`, `tokenClass` after the payload's refusals). It writes nothing and never throws. R19: a key
   verifies by membership R27's predicate alone, whatever its `origin` (membership R91). A member's own key is
   registered and revoked through credentials (its R9 and R10, were membership R89 and R90; K784, K791). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, plane, newKey, signCase, signBundle, cleanCase, cleanInfoMd, fmText, CASE_BODY, V } from "./fixture.mjs";
import { caseRatifyOp, ratifyOp } from "../../../src/ratification/ops.mjs";
import { caseConclusionRowLines } from "../../../src/ratification/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { CaseDocumentFacts, PreflightAnswer, PreflightViewer } from "../../../src/ratification/index.mjs" */
/** @import { AttestingKey } from "../../../src/credentials/index.mjs" */
/** @import { GateFinding } from "../../../src/gate.mjs" */
/** @import { FmObject, FmValue, FmMap, FmScalar, PlaneReply, PlaneOptions, SigningKey } from "./fixture.mjs" */
/** A provider's answer, or a value past its stated kind, read as it is: its kind left unstated until the provider takes what this file
 *  reads (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;

/** The case document facts a test steers, with the attribution and signers it sets beside them.
 *  @typedef {CaseDocumentFacts & {attribution: unknown, signers: AttestingKey[]}} SteeredFacts */
/** A refusal the pre-flight lists (or the act answers), as these tests read it: every member any arm may hold that the
 *  tests read. @typedef {{ok?: unknown, reason?: unknown, code?: unknown, check?: unknown, detail?: unknown,
 *  remedy?: unknown, signer?: unknown, translation?: unknown, findings?: readonly GateFinding[], observations?: unknown,
 *  uncorroborated?: unknown, unchosen?: unknown}} RefusalRead */
/** The act's answer as these tests read it (this module's own op). @typedef {RefusalRead & {store?: unknown,
 *  tokenClass?: unknown, attestor?: unknown}} ActRead */
/** The pre-flight's `publish_at` as these tests read it: every member either offer may hold.
 *  @typedef {{offered: boolean, zone: string | null, source: string | null, reason?: string, why?: string | null}} OfferRead */
/** One attribution row as a stand-in states it. @typedef {{observation?: string, capture?: string, level: string | null,
 *  shown?: string | null, why?: string | null}} AttrRow */
/** The attribution facts a stand-in `attributionFacts` answers. @typedef {{reached: string[], legacy: string[],
 *  stated: AttrRow[], current: AttrRow[]}} AttrStandIn */
/** One step of a test: the refusal, its check, and what relaxes it. @typedef {[string, string, () => void]} Step */

/** the value the test reads next, which it requires to be there @template T @param {T | undefined | null} v @returns {T} */
const present = (v) => { assert.ok(v !== undefined && v !== null, "the value read is there"); return v; };
/** The act's reply, its answer read as this module's own op writes it (its own channel), from the reply the stand-in
 *  plane's `json` built. @param {PlaneReply} res @returns {{status: number, body: ActRead}} */
const replyOf = (res) => ({ status: res.status, body: /** @type {ActRead} this module's own answer */ (res.body) });
/** The refusals a pre-flight lists, which the test requires it to have determined. @param {PreflightAnswer} pf @returns {RefusalRead[]} */
const refusalsOf = (pf) => { if (!pf.ok) return assert.fail(`the pre-flight was undetermined: ${pf.detail}`); return pf.refusals; };
/** A front-matter list the test requires to be one. @param {FmValue | undefined} v */
const listOf = (v) => (Array.isArray(v) ? v : assert.fail(`not a list: ${JSON.stringify(v)}`));
/** A front-matter row the test requires to be a map. @param {FmScalar | FmMap} v @returns {FmMap} */
const mapOf = (v) => (typeof v === "object" && v !== null && !Array.isArray(v) ? v : assert.fail(`not a map: ${JSON.stringify(v)}`));
/** What a member's register answers of its own key's registration (none on a refusal). @param {object} r */
const originOf = (r) => ("origin" in r ? r.origin : undefined);

const Q1 = "INQ-2026-0001-first", CASE = "CASE-2026-0001", OBS = "INFO-2026-0009-observation";
const OWN = { version: "first", claim: "the council approved it", falsifier: "f", falsifier_override: null,
              by: "member:alice", at: "2026-09-27T10:00:00Z" };
const ORDER = ["MACHINE_CANNOT_RATIFY_CASE", "OPERATOR_TOKEN_CANNOT_RATIFY_CASE", "TESTIMONY_CASE_UNPUBLISHABLE",
               "ATTRIBUTION_UNCHOSEN", "ATTRIBUTION_STATEMENT_STALE", "ANONYMOUS_TESTIMONY_UNCORROBORATED", "NO_ATTESTING_KEY", "CASE_SIGNER_NOT_AN_OWNER",
               "CASE_CONCLUSION_MOVED", "GATE_REFUSED"];
const CLEAR = { reached: [], legacy: [], stated: [], current: [] };
const OBS2 = "INFO-2026-0010-observation";
const TIP = { ord: 0, target_id: OBS2, level: "group", state: "uncorroborated", corroborated_by: [] };

/* alice owns P and holds an administrator-registered key; bo joined P and holds none; eve is in no project. The case
   document is stored unsigned, and the act's facts are publication's for it, the attribution facts being whatever
   `case-tensions`' `attributionFacts` answers (the same read the pre-flight makes). */
/** @param {{mutate?: (d: FmObject) => FmObject, edition?: number, conclusions?: boolean, body?: string}} [opts] */
async function setup({ mutate = (d) => d, edition = 1, conclusions = true, body = CASE_BODY } = {}) {
  const w = world();
  const key = await newKey();
  w.member("alice", { signer: key }); w.member("bo"); w.member("eve");
  const P = w.project("Team", "alice", { joined: ["bo"] });
  w.inquiry(Q1);
  w.bv.conc.set(w.key(P, Q1), unstated(OWN));
  const conc = w.r.caseConclusionFor(P, Q1, V("alice"), "open");
  const text = fmText(mutate(cleanCase({ caseId: CASE, edition, project: P, members: [{ id: Q1, pin: w.sha(Q1) }] })),
                      { raw: conclusions ? ["case_conclusions:", ...caseConclusionRowLines(Q1, conc)] : [], body });
  const docSha = present(w.caseDoc(CASE, edition, text));
  /** @returns {SteeredFacts} */
  const facts = () => ({ ok: true, doc: { case_id: CASE, edition, doc_sha: docSha, text },
                         attribution: w.caseTensions.attributionFacts({ text, case_id: CASE, edition }),
                         signers: w.credentials.attestingKeys(), memberBasis: {},
                         priorCase: w.row(`SELECT edition, completeness, bias_acknowledgement FROM published_cases
                                            WHERE case_id=? AND edition<? AND ratified_at IS NOT NULL
                                            ORDER BY edition DESC LIMIT 1`, CASE, edition) });
  const sig = await signCase(key, CASE, edition, docSha);
  /* the act, through the Worker half, with the facts read as they stand at the call */
  /** @param {PlaneOptions} [o] @param {unknown} [body] */
  const act = async (o = {}, body = { caseId: CASE, edition, expectedSha: docSha, sig }) => {
    w.pub.facts.set(`${CASE}#${edition}`, facts());
    const p = plane(w, o);
    return replyOf(await caseRatifyOp(p.request(body), unstated(p.stub), p.ctx));
  };
  /* the commit, the store half, signed by `signer` and delivered by `deliveredBy` */
  /** @param {string} [signer] @param {string} [deliveredBy] */
  const commit = (signer = "alice", deliveredBy = V(signer)) => w.r.ratifyCaseDocument({ caseId: CASE, edition, docSha,
    sigArmored: sig, attestorKey: key.keyB64, attestorMember: signer, gateVersion: "g", deliveredBy });
  /** @param {{signer?: string | null, viewer?: PreflightViewer}} [o] */
  const preflight = (o = {}) => w.r.caseRatifyPreflight({ text, signer: "alice", viewer: V("alice"), ...o });
  return { w, P, key, text, docSha, sig, act, commit, preflight };
}
/* R58 adds `source` and `why` to `publish_at`: where a zone came from, which these tests do not ask (r7-publish-at.test.mjs does) */
/** @param {PreflightAnswer} a */
const withoutWhere = (a) => {
  if (!a.ok) return a;
  const { publish_at: p, ...rest } = a;
  /** @type {OfferRead} */
  const offer = p;
  const { source, why, ...kept } = offer;
  return { ...rest, publish_at: kept };
};
/** @param {ActRead} body */
const envelopeless = ({ store, tokenClass, ...rest }) => rest;
/** @param {PreflightAnswer} pf @param {string} reason */
const entry = (pf, reason) => refusalsOf(pf).find((r) => r.reason === reason);
/** The refusal the test requires the pre-flight to list. @param {PreflightAnswer} pf @param {string} reason */
const listed = (pf, reason) => present(entry(pf, reason));
/** @param {PreflightAnswer} pf */
const reasons = (pf) => refusalsOf(pf).map((r) => r.reason);

test("R18: a document its project's owner, holding an attesting key, may sign is ready — no refusal — and the act commits it", async () => {
  const { preflight, act } = await setup();
  for (const signer of ["alice", V("alice")])
    assert.deepEqual(withoutWhere(preflight({ signer })), { ok: true, ready: true, refusals: [],
      publish_at: { offered: false, zone: null, reason: "PUBLISH_AT_NO_ZONE" } }, signer);
  for (const viewer of [V("alice"), V("bo"), "admin", V("admin"), null])
    assert.deepEqual(refusalsOf(preflight({ viewer })), [], String(viewer));
  const r = await act();
  assert.deepEqual([r.status, r.body.ok], [200, true], JSON.stringify(r.body).slice(0, 300));
});

test("R18: C-32.13 and C-32.15 are read from the viewer stamp, each the act's own refusal", async () => {
  const { preflight, act } = await setup();
  const ai = preflight({ viewer: "class:ai" });
  assert.deepEqual(reasons(ai), ["MACHINE_CANNOT_RATIFY_CASE", "OPERATOR_TOKEN_CANNOT_RATIFY_CASE"],
    "an agent credential did not arrive through a session either");
  assert.deepEqual(refusalsOf(ai)[0], (await act({ aiCred: { tokenId: "t1" }, cls: "ai" })).body);
  assert.deepEqual(refusalsOf(ai)[1], (await act({ viaSession: false, cls: "ai" })).body);
  assert.deepEqual(reasons(preflight({ viewer: "class:ai/t1" })).slice(0, 2), reasons(ai));
  for (const cls of ["admin", "member", "probe"]) {
    const op = preflight({ viewer: `class:${cls}` });
    assert.deepEqual(reasons(op), ["OPERATOR_TOKEN_CANNOT_RATIFY_CASE"], cls);
    assert.deepEqual(refusalsOf(op)[0], (await act({ viaSession: false, cls })).body, cls);
  }
});

test("R18 (N407): a viewer carrying a minted agent credential holds both machine fences, each the act's own, whatever its stamp; a member-scoped agent is told from its member", async () => {
  const { preflight, act } = await setup();
  const agentOfAlice = { stamp: V("alice"), aiCred: { tokenId: "t9", principal: V("alice") } };
  const pf = preflight({ viewer: agentOfAlice });
  assert.deepEqual(reasons(pf), ["MACHINE_CANNOT_RATIFY_CASE", "OPERATOR_TOKEN_CANNOT_RATIFY_CASE"]);
  assert.deepEqual(refusalsOf(pf)[0], (await act({ aiCred: agentOfAlice.aiCred, cls: "ai" })).body);
  assert.deepEqual(refusalsOf(pf)[1], (await act({ viaSession: false, cls: "ai" })).body);
  for (const stamp of ["class:ai", "founder", "", null])
    assert.deepEqual(reasons(preflight({ viewer: { stamp, aiCred: { tokenId: "t9" } } })).slice(0, 2), reasons(pf), String(stamp));
  /* negative controls: the member herself, as a stamp or as a viewer carrying no credential, holds neither */
  for (const viewer of [V("alice"), { stamp: V("alice") }, { stamp: V("alice"), aiCred: null }])
    assert.deepEqual(refusalsOf(preflight({ viewer })), [], JSON.stringify(viewer));
  assert.deepEqual(reasons(preflight({ viewer: { stamp: "class:admin" } })), ["OPERATOR_TOKEN_CANNOT_RATIFY_CASE"],
    "a carried stamp is read as the stamp is");
});

test("R18 (N385): C-32.13 is chosen by the machine-identity predicate, never by the word \"ai\" in a name", async () => {
  const { preflight, act } = await setup();
  /** @type {unknown[]} */
  const both = ["MACHINE_CANNOT_RATIFY_CASE", "OPERATOR_TOKEN_CANNOT_RATIFY_CASE"];
  /* machine identities whose names hold no "ai": each is a machine by the predicate, so each holds both fences */
  for (const viewer of ["claude", "agent", "daemon", "token:claude", "Token:Probe", "class:bot/t7", "class:admin/t2"]) {
    const pf = preflight({ viewer });
    assert.deepEqual(reasons(pf).slice(0, 2), both, viewer);
    assert.deepEqual(reasons(pf).filter((x) => both.includes(x)), both, viewer);
  }
  /* the act's own refusal, for a minted agent credential of a class whose name holds no "ai" */
  assert.deepEqual(refusalsOf(preflight({ viewer: "class:bot/t7" }))[0],
                   (await act({ aiCred: { tokenId: "t7" }, cls: "bot" })).body);
  /* members whose names hold "ai" are no machine: neither fence */
  for (const viewer of [V("ai"), V("kai"), V("aisha"), "member:AI", V("admin")])
    assert.deepEqual(reasons(preflight({ viewer })).filter((x) => both.includes(x)), [], viewer);
  /* an operator's bearer stamp holds C-32.15 alone, whatever its class word, as the act answers it */
  for (const cls of ["daemon", "wait", "main"]) {
    const op = preflight({ viewer: `class:${cls}` });
    assert.deepEqual(reasons(op), ["OPERATOR_TOKEN_CANNOT_RATIFY_CASE"], cls);
    assert.deepEqual(refusalsOf(op)[0], (await act({ viaSession: false, cls })).body, cls);
  }
});

test("R18: C-53.12, C-92.10 and C-92.11 over publication's attribution facts for these bytes, each the act's own", async () => {
  const s = await setup();
  /** @type {AttrStandIn} */
  let attr = { reached: [OBS], legacy: [OBS], stated: [], current: [{ observation: OBS, level: null, why: "no choice made" }] };
  s.w.caseTensions.attributionFacts = () => unstated(attr);
  const all = s.preflight();
  assert.deepEqual(reasons(all), ["TESTIMONY_CASE_UNPUBLISHABLE", "ATTRIBUTION_UNCHOSEN", "ATTRIBUTION_STATEMENT_STALE"]);
  /** @type {Step[]} */
  const steps = [
    ["TESTIMONY_CASE_UNPUBLISHABLE", "C-53.12", () => { attr = { ...attr, legacy: [] }; }],
    ["ATTRIBUTION_UNCHOSEN", "C-92.10", () => { attr = { ...attr, current: [{ observation: OBS, level: "group", shown: null, why: null }] }; }],
    ["ATTRIBUTION_STATEMENT_STALE", "C-92.11", () => { attr = { ...attr, stated: [{ observation: OBS, level: "group", shown: null }] }; }],
  ];
  for (const [reason, check, relax] of steps) {
    const got = entry(s.preflight(), reason);
    const r = await s.act();
    assert.deepEqual([r.status, r.body.reason, r.body.check], [409, reason, check], reason);
    assert.deepEqual(got, envelopeless(r.body), `${reason}: the act's refusal, less its envelope`);
    relax();
  }
  assert.deepEqual(refusalsOf(s.preflight()), [], "every author chose, and the document states it");
  assert.equal((await s.act()).status, 200);
});

test("R18: the attribution facts are publication's real read over the bytes given (an observation reached by the roster)", async () => {
  const { w, preflight } = await setup();
  w.bv.reach = { self: [], via: [{ finding: Q1, observation: OBS }] };
  assert.deepEqual(reasons(preflight()), ["TESTIMONY_CASE_UNPUBLISHABLE", "ATTRIBUTION_UNCHOSEN", "ATTRIBUTION_STATEMENT_STALE"]);
  assert.deepEqual(listed(preflight(), "TESTIMONY_CASE_UNPUBLISHABLE").observations, [OBS]);
});

test("R18, R19: NO_ATTESTING_KEY when the signer holds no attesting key, its remedy naming credentials R9 (was membership R89); a self-registered key counts as an administrator's does, a revoked one does not", async () => {
  const { w, preflight } = await setup();
  const bo = await newKey();
  const none = listed(preflight({ signer: "bo" }), "NO_ATTESTING_KEY");
  assert.deepEqual([none.ok, none.code, none.signer], [false, "NO_ATTESTING_KEY", "bo"]);
  assert.match(String(none.remedy), /op=signerregister/);
  assert.match(String(none.remedy), /credentials R9\b/);
  assert.equal(originOf(w.credentials.signerRegisterOwn({ keyB64: bo.keyB64, by: "bo" })), "self");
  assert.equal(entry(preflight({ signer: "bo" }), "NO_ATTESTING_KEY"), undefined, "a self-registered key attests");
  assert.equal(w.credentials.signerRevokeOwn({ keyB64: bo.keyB64, by: "bo" }).status, "revoked");
  assert.ok(entry(preflight({ signer: V("bo") }), "NO_ATTESTING_KEY"), "a revoked key does not");
  for (const signer of [null, "", "class:ai", "daemon"])
    assert.deepEqual(listed(preflight({ signer }), "NO_ATTESTING_KEY").signer, null, String(signer));
});

test("R18: CASE_SIGNER_NOT_AN_OWNER is the commit's own, for a signer who is not the project's owner and for a document naming no project", async () => {
  const s = await setup();
  const got = entry(s.preflight({ signer: "bo" }), "CASE_SIGNER_NOT_AN_OWNER");
  assert.deepEqual(got, (await s.commit("bo")));
  assert.equal(listed(s.preflight({ signer: "bo", viewer: V("eve") }), "CASE_SIGNER_NOT_AN_OWNER").reason,
    "CASE_SIGNER_NOT_AN_OWNER", "the deliverer is not asked: eve has no role and is not named");
  assert.equal(reasons(s.preflight({ signer: "bo", viewer: V("eve") })).includes("PROJECT_ACT_NOT_A_PARTICIPANT"), false);
  const loose = await setup({ mutate: (d) => ({ ...d, case_project: "null" }) });
  assert.deepEqual(entry(loose.preflight(), "CASE_SIGNER_NOT_AN_OWNER"), (await loose.commit("alice")));
});

test("R18: C-65.1 is the commit's own, compared against the bytes given and read for the signer", async () => {
  const s = await setup();
  s.w.bv.conc.set(s.w.key(s.P, Q1), unstated({ ...OWN, version: "second", at: "2026-09-28T00:00:00Z" }));
  const got = listed(s.preflight(), "CASE_CONCLUSION_MOVED");
  assert.equal(got.check, "C-65.1");
  assert.deepEqual(got, (await s.commit()));
  const unrecorded = await setup({ conclusions: false });
  assert.deepEqual(entry(unrecorded.preflight(), "CASE_CONCLUSION_MOVED"), (await unrecorded.commit()),
    "a document recording no conclusion for a project that concluded");
  /** @type {unknown[]} */
  const seen = [];
  const conc = s.w.bv.conc;
  s.w.r.basisVersions.conclusionOf = (p, q, viewer) => { seen.push(viewer); return conc.get(s.w.key(p, q)) ?? null; };
  s.preflight({ signer: "alice", viewer: V("bo") });
  assert.deepEqual([...new Set(seen)], [V("alice")], "the signer is the viewer the conclusion is read for");
});

test("R18: the case gate's findings, as the act's GATE_REFUSED, with the previous ratified edition and each member's basis at its pin", async () => {
  const bad = await setup({ mutate: (d) => ({ ...d, case_scope: "" }) });
  const got = listed(bad.preflight(), "GATE_REFUSED");
  const r = await bad.act();
  assert.deepEqual([r.status, r.body.reason], [409, "GATE_REFUSED"]);
  assert.deepEqual(got, envelopeless(r.body));
  assert.deepEqual(present(got.findings).map((f) => f.check), ["C-41.5"]);
  /* edition 2, reprinting edition 1's statement and acknowledgement: C-21.1 twice, from `published_cases` */
  const s = await setup();
  assert.equal((await s.act()).status, 200);
  const q = present(s.w.sha(Q1));
  assert.equal(present(s.w.r.publish({ bundleId: Q1, bundleSha: q, attestorKey: s.key.keyB64, attestorMember: "alice",
    gateVersion: "g", sigArmored: "s", shas: [{ sha256: q, path: "bundle.md", kind: "bundle", bytes: 1 }],
    deliveredBy: V("alice") })).ok, true, "edition 1's last member lands, so it is the previous ratified edition");
  const text2 = fmText(cleanCase({ caseId: CASE, edition: 2, project: s.P, members: [{ id: Q1, pin: q }] }),
    { raw: ["case_conclusions:", ...caseConclusionRowLines(Q1, s.w.r.caseConclusionFor(s.P, Q1, V("alice"), "open"))],
      body: CASE_BODY });
  const second = s.w.r.caseRatifyPreflight({ text: text2, signer: "alice", viewer: V("alice") });
  assert.deepEqual(present(listed(second, "GATE_REFUSED").findings).map((f) => f.check), ["C-21.1", "C-21.1"]);
  /* a member whose pinned bytes carry a graded testimony leg: C-2.8's testimony row, read at the pin */
  const leg = await setup({ mutate: (d) => ({ ...d, case_roles: listOf(d.case_roles).map((x) => ({ ...mapOf(x), version_sha: "d".repeat(64) })) }) });
  leg.w.record.textAtSha = (id, pin) => (id === Q1 && pin === "d".repeat(64)
    ? "---\nid: x\nbasis:\n  - target: INFO-2026-0003-said\n    role: supports\n    grade: D\n    grade_axis: testimony\n    grade_source: testimony\n---\n"
    : null);
  const tf = present(listed(leg.preflight(), "GATE_REFUSED").findings);
  assert.ok(tf.some((f) => f.check === "C-2.8" && /testimony axis/.test(f.detail)), JSON.stringify(tf).slice(0, 400));
});

test("R18: every refusal that holds is listed, each asked on its own, in R18's order", async () => {
  const s = await setup({ mutate: (d) => ({ ...d, case_scope: "" }) });
  s.w.caseTensions.attributionFacts = () => unstated({ reached: [OBS, OBS2], legacy: [OBS], stated: [],
    current: [{ observation: OBS, level: null, why: "none" }, { observation: OBS2, level: "group", shown: "g", why: null }] });
  s.w.corroboration.set(Q1, [TIP]);
  s.w.bv.conc.set(s.w.key(s.P, Q1), unstated({ ...OWN, version: "second" }));
  const pf = s.preflight({ signer: "eve", viewer: "class:ai" });
  assert.deepEqual([pf.ok, "ready" in pf ? pf.ready : undefined], [true, false]);
  assert.deepEqual(reasons(pf), ORDER);
  assert.ok(refusalsOf(pf).every((x) => x.ok === false));
});

test("R35, R2, R18: a member resting on group- or project-level testimony strength answers uncorroborated is refused ANONYMOUS_TESTIMONY_UNCORROBORATED (C-58.5) after C-92.11, by the act and the pre-flight byte for byte, naming member and observation and never the author; corroborated, or at cover or name, it passes", async () => {
  for (const level of ["group", "project"]) {
    const s = await setup();
    const stated = [{ observation: OBS2, level, shown: "g" }];
    /** @type {AttrStandIn} */
  let attr = { reached: [OBS2], legacy: [], stated, current: [{ ...present(stated[0]), why: null }] };
    s.w.caseTensions.attributionFacts = () => unstated(attr);
    s.w.corroboration.set(Q1, [{ ...TIP, level }]);
    const pf = s.preflight();
    assert.deepEqual(reasons(pf), ["ANONYMOUS_TESTIMONY_UNCORROBORATED"], level);
    const got = listed(pf, "ANONYMOUS_TESTIMONY_UNCORROBORATED");
    assert.deepEqual([got.code, got.check], ["ANONYMOUS_TESTIMONY_UNCORROBORATED", "C-58.5"]);
    assert.deepEqual(got.uncorroborated, [{ member: Q1, observation: OBS2 }]);
    assert.match(String(got.detail), new RegExp(`${Q1} on ${OBS2}`));
    assert.match(String(got.detail), /independent leg.*cover or name.*drop the finding/s, "the ways forward");
    assert.ok(!/alice|author_id|"author"/.test(JSON.stringify(got)), "never the observation's author");
    const asked = present(s.w.corroborationAsked.at(-1));
    assert.deepEqual([asked.inquiry, asked.levels, asked.viewer, asked.version], [Q1, { [OBS2]: level }, "class:daemon", "first"],
      "judged at its pinned bytes: the reading the document records for it (K1074)");
    const r = await s.act();
    assert.deepEqual([r.status, r.body.reason], [409, "ANONYMOUS_TESTIMONY_UNCORROBORATED"]);
    assert.deepEqual(got, envelopeless(r.body), "the act's refusal, less its envelope");
    /* after C-92.11: with the statement stale as well, the act answers C-92.11 and the pre-flight lists both in order */
    attr = { ...attr, stated: [] };
    assert.deepEqual(reasons(s.preflight()), ["ATTRIBUTION_STATEMENT_STALE", "ANONYMOUS_TESTIMONY_UNCORROBORATED"]);
    assert.equal((await s.act()).body.reason, "ATTRIBUTION_STATEMENT_STALE");
    attr = { ...attr, stated };
    /* negative controls: an independent corroborating leg lets it pass */
    s.w.corroboration.set(Q1, unstated([{ ...TIP, level, state: "corroborated", corroborated_by: [1] }]));
    assert.deepEqual(refusalsOf(s.preflight()), []);
    assert.equal((await s.act()).status, 200);
  }
  /* a document recording no conclusion row for the member: its live basis, `version` null */
  const nc = await setup({ conclusions: false });
  nc.w.caseTensions.attributionFacts = () => unstated({ reached: [OBS2], legacy: [], stated: [{ observation: OBS2, level: "group", shown: "g" }],
                                               current: [{ observation: OBS2, level: "group", shown: "g", why: null }] });
  nc.w.corroboration.set(Q1, [TIP]);
  nc.preflight();
  assert.equal(present(nc.w.corroborationAsked.at(-1)).version, null);
  for (const level of ["cover", "name"]) {
    const s = await setup();
    const stated = [{ observation: OBS2, level, shown: "x" }];
    s.w.caseTensions.attributionFacts = () => unstated({ reached: [OBS2], legacy: [], stated, current: [{ ...stated[0], why: null }] });
    s.w.corroboration.set(Q1, [TIP]);
    assert.deepEqual(refusalsOf(s.preflight()), [], level);
    assert.equal(s.w.corroborationAsked.length, 0, `a leg at ${level} is not asked`);
  }
});

/* N519, N523 (DEC-119 (3); K1275): an off-the-record capture's attesting member is asked as an observation's author is.
   publication R60 answers the member's level beside the observations, keyed by the capture's SHA-256. */
const CAP = "ab".repeat(32), DOC = "INFO-2026-0011-document";

test("R2, R18, R14: an off-the-record capture whose attesting member chose no level is ATTRIBUTION_UNCHOSEN (C-92.10), naming the capture, and a stated level no longer in force ATTRIBUTION_STATEMENT_STALE (C-92.11), by the act and the pre-flight byte for byte; once the member chose and the document states it, it passes", async () => {
  const s = await setup();
  /** @type {AttrStandIn} */
  let attr = { reached: [], legacy: [], stated: [], current: [{ capture: CAP, level: null, why: "no choice made" }] };
  s.w.caseTensions.attributionFacts = () => unstated(attr);
  assert.deepEqual(reasons(s.preflight()), ["ATTRIBUTION_UNCHOSEN", "ATTRIBUTION_STATEMENT_STALE"]);
  const un = listed(s.preflight(), "ATTRIBUTION_UNCHOSEN");
  assert.deepEqual(un.unchosen, [{ capture: CAP, why: "no choice made" }]);
  assert.match(String(un.detail), /attesting member/);
  assert.equal(un.translation, word("refusal.ATTRIBUTION_UNCHOSEN"), "R14's re-worded translation");
  /** @type {Step[]} */
  const steps = [
    ["ATTRIBUTION_UNCHOSEN", "C-92.10", () => { attr = { ...attr, current: [{ capture: CAP, level: "project", shown: null, why: null }] }; }],
    ["ATTRIBUTION_STATEMENT_STALE", "C-92.11", () => { attr = { ...attr, stated: [{ capture: CAP, level: "project", shown: null }] }; }],
  ];
  for (const [reason, check, relax] of steps) {
    const got = entry(s.preflight(), reason);
    if (reason === "ATTRIBUTION_STATEMENT_STALE") assert.deepEqual(present(got).observations, [CAP], "the capture is named");
    const r = await s.act();
    assert.deepEqual([r.status, r.body.reason, r.body.check], [409, reason, check], reason);
    assert.deepEqual(got, envelopeless(r.body), `${reason}: the act's refusal, less its envelope`);
    relax();
  }
  /* negative control: a stated level for an observation of the same id does not answer for the capture */
  attr = { ...attr, stated: [{ observation: CAP, level: "project", shown: null }] };
  assert.deepEqual(reasons(s.preflight()), ["ATTRIBUTION_STATEMENT_STALE"]);
  attr = { ...attr, stated: [{ capture: CAP, level: "project", shown: null }] };
  s.w.corroboration.set(Q1, []);
  assert.deepEqual(refusalsOf(s.preflight()), []);
  assert.equal((await s.act()).status, 200);
});

test("R35, R2, R18, R14: a member resting on a document whose off-the-record capture's attesting member is at group or project, which strength answers uncorroborated, is refused C-58.5 after C-92.11 by the act and the pre-flight byte for byte, naming member and document, never the member, the capture's source or its author; corroborated, or at cover or name, it passes", async () => {
  const LEG = { ord: 1, target_id: DOC, level: "group", kind: "evidence", capture: CAP, state: "uncorroborated", corroborated_by: [] };
  for (const level of ["group", "project"]) {
    const s = await setup();
    const stated = [{ capture: CAP, level, shown: "g" }];
    s.w.caseTensions.attributionFacts = () => unstated({ reached: [], legacy: [], stated, current: [{ ...stated[0], why: null }] });
    s.w.corroboration.set(Q1, [{ ...LEG, level }]);
    const pf = s.preflight();
    assert.deepEqual(reasons(pf), ["ANONYMOUS_TESTIMONY_UNCORROBORATED"], level);
    const got = listed(pf, "ANONYMOUS_TESTIMONY_UNCORROBORATED");
    assert.deepEqual(got.uncorroborated, [{ member: Q1, document: DOC }]);
    assert.match(String(got.detail), new RegExp(`${Q1} on ${DOC}`));
    assert.match(String(got.detail), /unnamed source.*independent leg.*attesting member to choose cover or name.*drop the finding/s);
    assert.equal(got.translation, word("refusal.ANONYMOUS_TESTIMONY_UNCORROBORATED"), "R14's re-worded translation");
    assert.ok(!/alice|eve|author_id|"author"|source_id/.test(JSON.stringify(got)), "never the member or the source");
    assert.deepEqual(present(s.w.corroborationAsked.at(-1)).levels, { [CAP]: level }, "the capture's level is handed to strength");
    const r = await s.act();
    assert.deepEqual([r.status, r.body.reason], [409, "ANONYMOUS_TESTIMONY_UNCORROBORATED"]);
    assert.deepEqual(got, envelopeless(r.body), "the act's refusal, less its envelope");
    s.w.corroboration.set(Q1, [{ ...LEG, level, state: "corroborated", corroborated_by: [{ ord: 2, target_id: "INFO-2026-0012-document" }] }]);
    assert.deepEqual(refusalsOf(s.preflight()), [], `${level}, corroborated`);
    assert.equal((await s.act()).status, 200);
  }
  /* testimony and evidence together are named side by side */
  const both = await setup();
  const stated = [{ observation: OBS2, level: "group", shown: "g" }, { capture: CAP, level: "project", shown: "p" }];
  both.w.caseTensions.attributionFacts = () => unstated({ reached: [OBS2], legacy: [], stated, current: stated.map((x) => ({ ...x, why: null })) });
  both.w.corroboration.set(Q1, [TIP, LEG]);
  assert.deepEqual(listed(both.preflight(), "ANONYMOUS_TESTIMONY_UNCORROBORATED").uncorroborated,
                   [{ member: Q1, observation: OBS2 }, { member: Q1, document: DOC }]);
  assert.deepEqual(present(both.w.corroborationAsked.at(-1)).levels, { [OBS2]: "group", [CAP]: "project" });
  for (const level of ["cover", "name"]) {
    const s = await setup();
    const st = [{ capture: CAP, level, shown: "x" }];
    s.w.caseTensions.attributionFacts = () => unstated({ reached: [], legacy: [], stated: st, current: [{ ...st[0], why: null }] });
    s.w.corroboration.set(Q1, [LEG]);
    assert.deepEqual(refusalsOf(s.preflight()), [], level);
    assert.equal(s.w.corroborationAsked.length, 0, `a capture at ${level} is not asked`);
  }
});


test("R8, R2, R18: C-41.16 — edition 2 with no \"What changed\" statement, or a blank one, is refused GATE_REFUSED naming C-41.16 by the act and the pre-flight, byte for byte; edition 1 without one, and edition 2 with one, pass", async () => {
  const NO_WC = "# Case\n\n## What This Excludes\n\nNothing named.\n";
  for (const body of [NO_WC, `${NO_WC}\n## What Changed in This Edition, and Why\n\n \n`]) {
    const s = await setup({ edition: 2, body });
    const pf = s.preflight();
    assert.deepEqual(reasons(pf), ["GATE_REFUSED"]);
    assert.deepEqual(present(listed(pf, "GATE_REFUSED").findings).map((x) => x.check), ["C-41.16"]);
    const r = await s.act();
    assert.deepEqual([r.status, r.body.reason], [409, "GATE_REFUSED"]);
    assert.deepEqual(entry(pf, "GATE_REFUSED"), envelopeless(r.body), "the act's refusal, less its envelope");
    assert.equal(s.w.row(`SELECT ratified_at FROM case_documents WHERE case_id=? AND edition=2`, CASE)?.ratified_at, null,
                 "nothing was signed");
  }
  /** @type {[number, string][]} */
  const passing = [[1, NO_WC], [2, CASE_BODY]];
  for (const [edition, body] of passing) {
    const s = await setup({ edition, body });
    assert.deepEqual(refusalsOf(s.preflight()), [], `edition ${edition}`);
    assert.equal((await s.act()).status, 200, `edition ${edition}`);
  }
});

test("R18: it writes nothing and never throws", async () => {
  const s = await setup();
  const tables = s.w.st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`).map((x) => x.name);
  const snap = () => JSON.stringify(tables.map((t) => s.w.st.sql.exec(`SELECT * FROM "${t}"`)));
  const before = snap();
  s.preflight(); s.preflight({ signer: "eve", viewer: "class:ai" });
  for (const text of [null, undefined, 3, "", "no front matter", "---\n---\n", "---\ncase_id: [\n---\n"])
    for (const o of [{}, { signer: {} }, { viewer: 7 }, { signer: null, viewer: null }]) {
      const pf = s.w.r.caseRatifyPreflight(/** @type {{text?: unknown, signer?: unknown, viewer?: PreflightViewer}} a signer and viewer of no kind, on purpose */ (/** @type {unknown} */ ({ text, ...o })));
      assert.equal(pf.ok, true, JSON.stringify([text, o]));
      assert.ok(reasons(pf).includes("GATE_REFUSED"), "unreadable bytes are the gate's to refuse");
    }
  assert.doesNotThrow(() => s.w.r.caseRatifyPreflight());
  assert.equal(snap(), before, "nothing was written");
  s.w.caseTensions.attributionFacts = () => { throw new Error("disk"); };
  /** @type {{ok: boolean, reason?: unknown, detail?: unknown}} */
  const u = s.preflight();
  assert.deepEqual([u.ok, u.reason, "refusals" in u], [false, "PREFLIGHT_UNDETERMINED", false]);
  assert.doesNotMatch(String(u.detail), /disk/);
  assert.equal(snap(), before);
});

test("R19: a signature by a member's self-registered key verifies exactly as an administrator-registered key's, in both ceremonies; revoked, it does not", async () => {
  const s = await setup();
  const own = await newKey();
  assert.equal(originOf(s.w.credentials.signerRegisterOwn({ keyB64: own.keyB64, by: "alice" })), "self");
  const sig = await signCase(own, CASE, 1, s.docSha);
  const r = await s.act({}, { caseId: CASE, edition: 1, expectedSha: s.docSha, sig });
  assert.deepEqual([r.status, r.body.attestor], [200, { member: "alice", key_b64: own.keyB64 }]);
  /* op=ratify, over the evidence the case's finding rests on */
  const DOC = "INFO-2026-0001-report";
  s.w.promote(DOC, cleanInfoMd(DOC), "information");
  s.w.pub.resting.set(DOC, [{ case_id: CASE, finding: Q1, project: s.P }]);
  /** @param {SigningKey} key */
  const run = async (key) => {
    const p = plane(s.w);
    const docSha = present(s.w.sha(DOC));
    return replyOf(await ratifyOp(p.request({ bundleId: DOC, expectedSha: docSha, sig: await signBundle(key, DOC, docSha) }),
                                  unstated(p.stub), p.ctx));
  };
  s.w.credentials.signerRevokeOwn({ keyB64: own.keyB64, by: "alice" });
  const revoked = await run(own);
  assert.deepEqual([revoked.status, revoked.body.reason], [403, "SIG_UNKNOWN_KEY"], "a revoked self key attests nothing");
  const fresh = await newKey();
  s.w.credentials.signerRegisterOwn({ keyB64: fresh.keyB64, by: "alice" });
  const ok = await run(fresh);
  assert.deepEqual([ok.status, ok.body.attestor], [200, "alice"], JSON.stringify(ok.body).slice(0, 300));
});

test("R18, R2 (C-92.11; T47-72): a case document stating a level for an observation the edition no longer reaches is ATTRIBUTION_STATEMENT_STALE naming that observation, never a refusal naming nothing; a document stating none is not asked", async () => {
  const { world: mk, cleanCase: cc, fmText: ft, CASE_BODY: body, newKey: nk, V: v } = await import("./fixture.mjs");
  const w = mk();
  const key = await nk();
  w.member("iris", { signer: key });
  const P = w.project("Team", "iris");
  const doc = (/** @type {string[]} */ raw) => ft(cc({ caseId: "CASE-2026-0092", edition: 1, project: P, members: [] }), { raw, body });
  const stray = w.r.caseRatifyPreflight({ text: doc(["observation_attributions:", "  - observation: OBS-2026-0092",
                                                     "    level: name", '    shown: "Iris"']), signer: "iris", viewer: v("iris") });
  const stale = refusalsOf(stray).find((r) => r.reason === "ATTRIBUTION_STATEMENT_STALE");
  assert.ok(stale, JSON.stringify(stray).slice(0, 400));
  assert.deepEqual(stale.observations, ["OBS-2026-0092"]);
  const none = w.r.caseRatifyPreflight({ text: doc([]), signer: "iris", viewer: v("iris") });
  assert.equal(refusalsOf(none).some((r) => r.reason === "ATTRIBUTION_STATEMENT_STALE"), false, "negative control");
});
