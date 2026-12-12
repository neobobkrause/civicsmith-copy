/* citation: `cite`'s refusals, each with its negative control, and their order (R1, R11's rows as `cite` carries them),
   at the module's interface. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V, projMd, inqMd, biasMd, NOW } from "./fixture.mjs";
import { Citation, CITE_CHECKS, CITE_EXTENT_CHECKS, EXTENT_PARAMS } from "../../../src/citation/index.mjs";
import { INLINE_MAX } from "../../../src/promotion/index.mjs";
import { noSuchProject } from "../../../src/membership/index.mjs";
import { basisRefusals } from "../inquiry/fixtures.mjs";
/** @import { CiteArgs, CiteAnswer, ExtentBag, LegFinding, MoveArgs } from "../../../src/citation/index.mjs" */
/** @import { PromoteAnswer, StepRefusal } from "../../../src/promotion/index.mjs" */

/** @type {CiteArgs & MoveArgs} the stamps of a cite or a severance by ann */
const ANN = { viewer: V("ann"), owner: "o", author: "member:ann", identity: V("ann") };

async function setup() {
  const w = world();
  w.info("INFO-2026-0001");
  w.info("INFO-2026-0002");
  w.info("INFO-2026-0003", { state: "retired" });
  w.inquiry("INQ-2026-0001");
  const p = w.project();
  return { w, p, q: "INQ-2026-0001" };
}

/** @param {CiteAnswer} r @returns {unknown} the answer's reason, undefined where it names none */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);

/** @param {CiteAnswer} r @param {{readonly check: string, readonly translation: string}} row the code's row of its family
 *  @param {string} code */
const carries = (r, row, code) => {
  assert.equal(r.ok, false);
  assert.ok("reason" in r && "check" in r && "translation" in r, JSON.stringify(r));
  assert.equal(r.reason, code);
  assert.equal(r.check, row.check);
  assert.equal(r.translation, row.translation);
};

test("R1: the selection is asked first, at weight report (retrieval R19): an unknown handle is refused before any citing object is looked up", async () => {
  const { w } = await setup();
  const r = w.cit.cite({ project: "PROJ-2026-0000-nothing", handle: "sel-000000000000000000000000", ...ANN, note: "x\"y" });
  assert.equal(reasonOf(r), "NO_SUCH_SELECTION");
  const h = await w.select(["INFO-2026-0001"], { owner: "someone-else" });
  assert.equal(reasonOf(w.cit.cite({ project: "nope", handle: h, ...ANN })), "SELECTION_NOT_YOURS");
});

test("R1, R9: an absent citing object and a project the viewer may not see answer the same NO_SUCH_PROJECT, membership's own answer (its R78) byte for byte; existence-only sight answers membership's C-70.1", async () => {
  const { w, p } = await setup();
  const hv = await w.select(["INFO-2026-0001"], { viewer: V("vera"), owner: "v" });
  const hidden = w.cit.cite({ project: p, handle: hv, viewer: V("vera"), owner: "v", author: "member:vera", identity: V("vera") });
  const absent = w.cit.cite({ project: "PROJ-2026-9999-none", handle: hv, viewer: V("vera"), owner: "v", author: "member:vera", identity: V("vera") });
  assert.equal(reasonOf(hidden), "NO_SUCH_PROJECT");
  /** @type {unknown} */
  const hiddenUnnamed = { ...hidden, project: null };
  /** @type {unknown} */
  const absentUnnamed = { ...absent, project: null };
  assert.deepEqual(hiddenUnnamed, absentUnnamed);
  assert.ok("project" in hidden && "check" in hidden && "translation" in hidden, JSON.stringify(hidden));
  assert.equal(hidden.project, p);
  /* The answer is membership's one no-such-project answer (R78, N146, N208), with its row's check and translation. */
  assert.deepEqual(hidden, noSuchProject(p));
  assert.deepEqual(absent, noSuchProject("PROJ-2026-9999-none"));
  assert.equal(typeof hidden.check, "string");
  assert.equal(typeof hidden.translation, "string");
  /* A caller with no viewer sees no project (fail closed). */
  assert.equal(reasonOf(w.cit.cite({ project: p, handle: hv, viewer: null, owner: "v" })), "NO_SUCH_PROJECT");
  const disc = w.project("Open door", "ann", { visibility: "discoverable" });
  const seen = w.cit.cite({ project: disc, handle: hv, viewer: V("vera"), owner: "v", author: "member:vera", identity: V("vera") });
  assert.ok("reason" in seen && "project" in seen, JSON.stringify(seen));
  assert.deepEqual([seen.ok, seen.reason, seen.project], [false, "PROJECT_SEEN_NOT_A_PARTICIPANT", disc]);
  /* Control: the participant is not refused. */
  const ha = await w.select(["INFO-2026-0001"]);
  assert.equal(w.cit.cite({ project: disc, handle: ha, ...ANN }).ok, true);
});

test("R1: NOT_A_PROJECT for a citing object that is neither a project nor an inquiry, naming what it is; a legacy question spelling is the inquiry arm", async () => {
  const { w } = await setup();
  const h = await w.select(["INFO-2026-0002"]);
  const r = w.cit.cite({ project: "INFO-2026-0001", handle: h, ...ANN });
  assert.ok("reason" in r && "project" in r && "got" in r, JSON.stringify(r));
  assert.deepEqual([r.ok, r.reason, r.project, r.got], [false, "NOT_A_PROJECT", "INFO-2026-0001", "information"]);
  w.put("FOCUS-2026-0001", inqMd("FOCUS-2026-0001").replace("object_type: inquiry", "object_type: focus").replace("schema: inquiry@1", "schema: focus@1"));
  const f = w.cit.cite({ project: "FOCUS-2026-0001", handle: h, ...ANN, role: "supports" });
  assert.equal(f.ok, true, JSON.stringify(f).slice(0, 300));
  assert.ok("citingObjectType" in f, JSON.stringify(f));
  assert.equal(f.citingObjectType, "inquiry");
});

test("R1: a project needs the actor joined (membership.projectAuthority): an administrator who sees it is refused, a joined owner is not; the question arm asks no position", async () => {
  const { w, p, q } = await setup();
  /** @type {CiteArgs} */
  const ADM = { viewer: V("adm"), owner: "a", author: "member:adm", identity: V("adm") };
  const h = await w.select(["INFO-2026-0001"], { viewer: V("adm"), owner: "a" });
  /* D54: an administrator, the founder included, neither invited nor joined to a hidden project sees it at EXISTENCE
     only, so citing into it answers membership's existence answer (its R77, with the owners' handles), asked before
     position, and writes nothing. */
  const hf = await w.select(["INFO-2026-0001"], { viewer: "admin", owner: "f" });
  const snap = w.snapshot();
  const hidden = w.cit.cite({ project: p, handle: h, ...ADM });
  assert.deepEqual(hidden, w.membership.existenceAct(p, V("adm")), "membership's one answer, byte for byte");
  assert.ok("reason" in hidden && "project" in hidden && "owners" in hidden, JSON.stringify(hidden));
  assert.deepEqual([hidden.ok, hidden.reason, hidden.project, hidden.owners], [false, "PROJECT_SEEN_NOT_A_PARTICIPANT", p, ["ann"]]);
  for (const viewer of ["admin", V("admin")]) {
    const f = w.cit.cite({ project: p, handle: hf, viewer, owner: "f", author: "member:admin", identity: V("admin") });
    assert.ok("reason" in f && "owners" in f, JSON.stringify(f));
    assert.deepEqual([f.reason, f.owners], ["PROJECT_SEEN_NOT_A_PARTICIPANT", ["ann"]], `the founder as ${viewer}`);
  }
  assert.deepEqual(w.snapshot(), snap, "nothing written");
  /* Negative controls: an administrator who sees a project whole (one set discoverable, or a hidden one it is invited
     to) is refused by position, not sight: invited is not joined. */
  const disc = w.project("Open door", "ann", { visibility: "discoverable" });
  const invited = w.project("Invited", "ann");
  assert.equal(w.membership.projectInvite({ projectId: invited, handle: "adm", by: "ann" }).ok, true);
  for (const at of [disc, invited]) {
    const r = w.cit.cite({ project: at, handle: h, ...ADM });
    assert.ok("reason" in r && "act" in r, JSON.stringify(r));
    assert.deepEqual([r.ok, r.reason, r.act], [false, "PROJECT_ACT_NOT_A_PARTICIPANT", "cite"], at);
  }
  const onQ = w.cit.cite({ project: q, handle: h, ...ADM, role: "supports" });
  assert.equal(onQ.ok, true);
  const h2 = await w.select(["INFO-2026-0001"]);
  assert.equal(w.cit.cite({ project: p, handle: h2, ...ANN }).ok, true);
});

test("R1, R11: BAD_NOTE (C-33.15) over 200 characters or with a quote, backslash or newline, carrying its row; a 200-character plain note passes", async () => {
  const { w, p } = await setup();
  const h = await w.select(["INFO-2026-0001"]);
  for (const note of ["x".repeat(201), 'a"b', "a\\b", "a\nb", "a\rb"]) carries(w.cit.cite({ project: p, handle: h, ...ANN, note }), CITE_CHECKS.BAD_NOTE, "BAD_NOTE");
  assert.equal(w.cit.cite({ project: p, handle: h, ...ANN, note: "y".repeat(200) }).ok, true);
});

test("R1, R11: on an inquiry NO_ROLE (C-33.16) and BAD_ROLE (C-33.17) carry the role vocabulary; on a project ROLE_NOT_APPLICABLE (C-33.18)", async () => {
  const { w, p, q } = await setup();
  const h = await w.select(["INFO-2026-0001"]);
  for (const role of [null, undefined, ""]) {
    /* an undefined role is sent as no role at all, which the act reads the same */
    const r = role === undefined ? w.cit.cite({ project: q, handle: h, ...ANN }) : w.cit.cite({ project: q, handle: h, ...ANN, role });
    carries(r, CITE_CHECKS.NO_ROLE, "NO_ROLE");
    assert.ok("roles" in r, JSON.stringify(r));
    assert.deepEqual(r.roles, ["supports", "cuts_against"]);
  }
  const bad = w.cit.cite({ project: q, handle: h, ...ANN, role: "maybe" });
  carries(bad, CITE_CHECKS.BAD_ROLE, "BAD_ROLE");
  assert.ok("got" in bad && "roles" in bad, JSON.stringify(bad));
  assert.deepEqual([bad.got, bad.roles], ["maybe", ["supports", "cuts_against"]]);
  const na = w.cit.cite({ project: p, handle: h, ...ANN, role: "supports" });
  carries(na, CITE_CHECKS.ROLE_NOT_APPLICABLE, "ROLE_NOT_APPLICABLE");
  assert.ok("got" in na, JSON.stringify(na));
  assert.equal(na.got, "supports");
  assert.equal(w.cit.cite({ project: q, handle: h, ...ANN, role: "cuts_against" }).ok, true);
});

test("R1: without inquiry's services the question arm is refused INQUIRY_UNAVAILABLE and writes nothing; the case arm is unaffected", async () => {
  const { w, p, q } = await setup();
  const bare = new Citation({ record: w.record, membership: w.membership, promotion: w.promotion, content: w.content,
                              retrieval: w.retrieval, now: () => NOW });
  const h = await w.select(["INFO-2026-0001"]);
  const before = w.md(q);
  const r = bare.cite({ project: q, handle: h, ...ANN, role: "supports" });
  assert.ok("reason" in r, JSON.stringify(r));
  assert.deepEqual([r.ok, r.reason], [false, "INQUIRY_UNAVAILABLE"]);
  assert.equal(w.md(q), before);
  assert.equal(bare.cite({ project: p, handle: h, ...ANN }).ok, true);
});

test("R1: NOT_CITABLE (inquiry) and NOT_INFORMATION (project) name every member neither information nor an inquiry, sorted, with `citable`, and never narrow the call", async () => {
  const { w, p, q } = await setup();
  const p2 = w.project("Another case");
  const h = await w.select(["INFO-2026-0001", p2, "INQ-2026-0001", p]);
  const onP = w.cit.cite({ project: p, handle: h, ...ANN });
  assert.ok("reason" in onP && "offenders" in onP && "citable" in onP, JSON.stringify(onP));
  assert.deepEqual([onP.reason, onP.offenders, onP.citable], ["NOT_INFORMATION", [p, p2].sort(), ["information", "inquiry"]]);
  const q2 = w.inquiry("INQ-2026-0002");
  const onQ = w.cit.cite({ project: q2, handle: h, ...ANN, role: "supports" });
  assert.ok("reason" in onQ && "offenders" in onQ && "citable" in onQ, JSON.stringify(onQ));
  assert.deepEqual([onQ.reason, onQ.offenders, onQ.citable], ["NOT_CITABLE", [p, p2].sort(), ["information", "inquiry"]]);
  assert.doesNotMatch(w.md(p), /INFO-2026-0001/, "nothing of the citable rest was written");
  /* Over-strictness: information and a question are citable on both arms. */
  const ok = await w.select(["INFO-2026-0001", q]);
  assert.equal(w.cit.cite({ project: p, handle: ok, ...ANN }).ok, true);
  assert.equal(w.cit.cite({ project: q2, handle: ok, ...ANN, role: "supports" }).ok, true);
});

test("R1, R5, R11: RETIRED_NOT_CITABLE (C-33.39) names every retired member, on both arms, and is asked of a retired bias set too", async () => {
  const { w, p, q } = await setup();
  w.put("BIAS-2026-0001", biasMd("BIAS-2026-0001", "retired"));
  const h = await w.select(["INFO-2026-0003", "INFO-2026-0001", "BIAS-2026-0001"]);
  /* The bias set is refused as not citable before its retirement is asked (the type test comes first). */
  assert.equal(reasonOf(w.cit.cite({ project: p, handle: h, ...ANN })), "NOT_INFORMATION");
  const h2 = await w.select(["INFO-2026-0003", "INFO-2026-0001"]);
  for (const r of [w.cit.cite({ project: p, handle: h2, ...ANN }), w.cit.cite({ project: q, handle: h2, ...ANN, role: "supports" })]) {
    carries(r, CITE_CHECKS.RETIRED_NOT_CITABLE, "RETIRED_NOT_CITABLE");
    assert.ok("offenders" in r && "code" in r && "detail" in r, JSON.stringify(r));
    assert.deepEqual(r.offenders, ["INFO-2026-0003"]);
    assert.equal(r.code, "RETIRED_NOT_CITABLE");
    /* The member reads "record", never "bundle" (N458); the interface names stay. */
    const detail = r.detail;
    if (typeof detail !== "string") assert.fail(`no detail: ${JSON.stringify(r)}`);
    assert.match(detail, /re-collect the source as a new record and cite that/);
    assert.doesNotMatch(detail, /\bbundle\b(?!\.md)/);
  }
  assert.doesNotMatch(w.md(p), /INFO-2026-0001/);
});

test("R1: an unreadable citing document is NO_BUNDLE_MD or UNPARSEABLE_FRONTMATTER", async () => {
  const { w, p } = await setup();
  const h = await w.select(["INFO-2026-0001"]);
  assert.deepEqual(w.withDocument(p, null).cite({ project: p, handle: h, ...ANN }), { ok: false, reason: "NO_BUNDLE_MD", project: p });
  const u = w.withDocument(p, "no frontmatter here").cite({ project: p, handle: h, ...ANN });
  assert.ok("reason" in u && "project" in u, JSON.stringify(u));
  assert.deepEqual([u.ok, u.reason, u.project], [false, "UNPARSEABLE_FRONTMATTER", p]);
});

test("R1, R11: SEVERED_EDGE (C-33.19) for a member the citing object holds a severed edge to, naming only those, the whole call refused", async () => {
  const { w, p } = await setup();
  const h = await w.select(["INFO-2026-0001"]);
  w.cit.cite({ project: p, handle: h, ...ANN });
  assert.equal(w.cit.sever({ project: p, handle: h, ...ANN, reason: "wrong document" }).ok, true);
  const both = await w.select(["INFO-2026-0002", "INFO-2026-0001"]);
  const r = w.cit.cite({ project: p, handle: both, ...ANN });
  carries(r, CITE_CHECKS.SEVERED_EDGE, "SEVERED_EDGE");
  assert.ok("offenders" in r, JSON.stringify(r));
  assert.deepEqual(r.offenders, ["INFO-2026-0001"]);
  assert.doesNotMatch(w.md(p), /INFO-2026-0002/);
});

test("R1, R11: the part — UNKNOWN_EXTENT_FIELD (C-45.7) listing the fields taken, EXTENT_NOT_APPLICABLE (C-45.8) on a project, EXTENT_ON_MANY (C-45.9) for more than one new member, BAD_EXTENT_VALUE (C-45.10)", async () => {
  const { w, p, q } = await setup();
  const one = await w.select(["INFO-2026-0001"]);
  const unk = w.cit.cite({ project: q, handle: one, ...ANN, role: "supports", extent: { extent_page: "1", extent_pgae: "2", zz: "" } });
  carries(unk, CITE_EXTENT_CHECKS.UNKNOWN_EXTENT_FIELD, "UNKNOWN_EXTENT_FIELD");
  assert.ok("got" in unk && "fields" in unk, JSON.stringify(unk));
  assert.deepEqual([unk.got, unk.fields], [["extent_pgae", "zz"], Object.keys(EXTENT_PARAMS)]);
  const na = w.cit.cite({ project: p, handle: one, ...ANN, extent: { extent_kind: "pdf-page", extent_page: "1" } });
  carries(na, CITE_EXTENT_CHECKS.EXTENT_NOT_APPLICABLE, "EXTENT_NOT_APPLICABLE");
  assert.ok("got" in na, JSON.stringify(na));
  assert.deepEqual(na.got, ["extent_kind", "extent_page"]);
  /* An empty value is not an authored one: a project call carrying only empty part fields passes. */
  assert.equal(w.cit.cite({ project: p, handle: one, ...ANN, extent: { extent_kind: "", extent_page: " " } }).ok, true);
  const two = await w.select(["INFO-2026-0002", "INFO-2026-0001"]);
  const many = w.cit.cite({ project: q, handle: two, ...ANN, role: "supports", extent: { extent_kind: "pdf-page", extent_page: "1" } });
  carries(many, CITE_EXTENT_CHECKS.EXTENT_ON_MANY, "EXTENT_ON_MANY");
  assert.ok("offenders" in many, JSON.stringify(many));
  assert.deepEqual(many.offenders, ["INFO-2026-0001", "INFO-2026-0002"]);
  for (const v of ["x".repeat(201), 'a"b', "a\\b", "a\nb", "a#b"]) {
    const r = w.cit.cite({ project: q, handle: one, ...ANN, role: "supports", extent: { extent_kind: "pdf-page", extent_ref: v } });
    carries(r, CITE_EXTENT_CHECKS.BAD_EXTENT_VALUE, "BAD_EXTENT_VALUE");
    assert.ok("field" in r, JSON.stringify(r));
    assert.equal(r.field, "extent_ref");
  }
  /* A part on many members is fine once all but one are already cited under that same part (the count is of NEW legs, R22). */
  /** @type {ExtentBag} */
  const page0 = { extent_kind: "pdf-page", extent_page: "0" };
  assert.equal(w.cit.cite({ project: q, handle: one, ...ANN, role: "supports" }).ok, true);
  carries(w.cit.cite({ project: q, handle: two, ...ANN, role: "supports", extent: page0 }), CITE_EXTENT_CHECKS.EXTENT_ON_MANY, "EXTENT_ON_MANY");
  assert.equal(w.cit.cite({ project: q, handle: one, ...ANN, role: "supports", extent: page0 }).ok, true);
  assert.equal(w.cit.cite({ project: q, handle: two, ...ANN, role: "supports", extent: page0 }).ok, true);
});

test("R1: a part the leg grammar refuses (inquiry.checkLegExtentGrammar) is BASIS_REFUSED with each finding, before anything is written", async () => {
  const { w, q } = await setup();
  const h = await w.select(["INFO-2026-0001"]);
  const before = w.md(q);
  /** @type {ExtentBag[]} */
  const extents = [{ extent_kind: "dom" }, { extent_kind: "pdf-page", extent_page: "x" }, { content_id: "not-hex" },
                   { extent_kind: "pdf-page", extent_page: "1", content_id: "a".repeat(64) }];
  for (const extent of extents) {
    const r = w.cit.cite({ project: q, handle: h, ...ANN, role: "supports", extent });
    assert.equal(reasonOf(r), "BASIS_REFUSED", JSON.stringify(extent));
    assert.ok("findings" in r, JSON.stringify(r));
    /* `cite`'s answer may also be the write's refusal as promotion's step relays it, whose findings it states no kind for */
    const findings = /** @type {LegFinding[]} */ (r.findings);
    assert.ok(findings.length >= 1 && findings.every((f) => f.check && typeof f.detail === "string" && Array.isArray(f.repairs)));
  }
  assert.equal(w.md(q), before);
});

test("R1: EMPTY_SELECTION when every member left the selection (purged), after the part is judged", async () => {
  const { w, p } = await setup();
  w.info("INFO-2026-0009");
  const h = await w.select(["INFO-2026-0009"]);
  w.record.purge({ bundleId: "INFO-2026-0009" });
  const r = w.cit.cite({ project: p, handle: h, ...ANN });
  assert.ok("reason" in r && "drift" in r, JSON.stringify(r));
  const drift = r.drift;
  if (!drift || typeof drift !== "object" || !("purged" in drift)) assert.fail(`no drift: ${JSON.stringify(r)}`);
  assert.deepEqual([r.ok, r.reason, drift.purged], [false, "EMPTY_SELECTION", ["INFO-2026-0009"]]);
});

test("R1: UNSPLICEABLE_REFERENCES when the references block cannot be extended in place, UNSPLICEABLE_BASIS for the basis block", async () => {
  const { w, p, q } = await setup();
  const h = await w.select(["INFO-2026-0001"]);
  const oddRefs = w.md(p).replace("references: []", "references: somewhere");
  assert.equal(reasonOf(w.withDocument(p, oddRefs).cite({ project: p, handle: h, ...ANN })), "UNSPLICEABLE_REFERENCES");
  const oddQRefs = w.md(q).replace("references: []", "references: somewhere");
  assert.equal(reasonOf(w.withDocument(q, oddQRefs).cite({ project: q, handle: h, ...ANN, role: "supports" })), "UNSPLICEABLE_REFERENCES");
  const oddBasis = w.md(q).replace("references: []", "references: []\nbasis: somewhere");
  assert.equal(reasonOf(w.withDocument(q, oddBasis).cite({ project: q, handle: h, ...ANN, role: "supports" })), "UNSPLICEABLE_BASIS");
});

test("R1: past 1 MiB, CITATION_TOO_LARGE with how many would fit, nothing written", async () => {
  const { w } = await setup();
  const base = projMd("Big case").length;
  const pad = "\n" + "z".repeat(INLINE_MAX - base - 120) + "\n";
  const p = w.project("Big case", "ann", { body: pad });
  const h = await w.select(["INFO-2026-0001", "INFO-2026-0002"]);
  const before = w.md(p);
  const r = w.cit.cite({ project: p, handle: h, ...ANN });
  assert.ok("reason" in r && "requested" in r && "limit" in r && "bytes" in r && "roomFor" in r, JSON.stringify(r));
  assert.deepEqual([r.ok, r.reason, r.requested, r.limit], [false, "CITATION_TOO_LARGE", 2, INLINE_MAX]);
  const { bytes, roomFor } = r;
  if (typeof bytes !== "number" || typeof roomFor !== "number") assert.fail(JSON.stringify(r));
  assert.ok(bytes > INLINE_MAX);
  assert.ok(Number.isInteger(roomFor) && roomFor >= 0 && roomFor < 2);
  assert.equal(w.md(p), before);
});

test("R1: a refusal from the write (inquiry R11: BASIS_REFUSED, SELF_BASIS, BASIS_CYCLE; (T42) inquiry R62's and run-productions R25's PROPOSAL_NOT_TAKEN_UP, MACHINE_PASSAGE_UNCHECKED) is answered unchanged, with the handle and drift", async () => {
  const { w, q } = await setup();
  /** @type {PromoteAnswer | null} what the registered step answers: a refusal, or nothing to let the write through */
  let refusal = null;
  w.promotion.registerStep("inquiry", { check: (c) => (c.bundleId === q ? refusal : null) });
  const h = await w.select(["INFO-2026-0001"]);
  /* The four inquiry's step gives are the answers of its real promotion of a bad basis (inquiry's published fixture); the
     fifth is run-productions' (a later module, no fixture gives it): a code the relay must pass on whatever it is. */
  const real = basisRefusals();
  /** @type {StepRefusal} */
  const proposalNotTakenUp = { ok: false, reason: "PROPOSAL_NOT_TAKEN_UP", code: "PROPOSAL_NOT_TAKEN_UP", check: "C-104.32",
    legs: [{ ord: 0, target: "INFO-2026-0001" }], detail: "refused: PROPOSAL_NOT_TAKEN_UP" };
  for (const answer of [real.basisRefused, real.selfBasis, real.basisCycle, proposalNotTakenUp, real.machinePassageUnchecked]) {
    if (answer.ok) assert.fail(`not a refusal: ${JSON.stringify(answer)}`);
    /* inquiry's fixture states its answers as a promotion's (`ok` a boolean); the step hands back the refusal it is. */
    refusal = { ...answer, ok: false };
    const reason = answer.reason;
    const before = w.md(q);
    const r = w.cit.cite({ project: q, handle: h, ...ANN, role: "supports" });
    assert.ok("drift" in r, JSON.stringify(r));
    /* R21: a BASIS_REFUSED also states its repairs, none here (the basis is not grouped) */
    /** @type {unknown} */
    const relayed = { ...answer, project: q, handle: h, drift: r.drift, ...(reason === "BASIS_REFUSED" ? { repairs: [] } : {}) };
    assert.deepEqual(r, relayed, String(reason));
    const drift = r.drift;
    if (!drift || typeof drift !== "object" || !("kind" in drift)) assert.fail(`no drift: ${JSON.stringify(r)}`);
    assert.equal(drift.kind, "enumerated");
    assert.equal(w.md(q), before, `${reason}: nothing written`);
  }
  /* Negative control: the write refusing nothing, the same cite lands. */
  refusal = null;
  assert.equal(w.cit.cite({ project: q, handle: h, ...ANN, role: "supports" }).ok, true);
});

test("R1: the refusals come in the stated order", async () => {
  const { w, p, q } = await setup();
  const p2 = w.project("Other");
  const bad = await w.select(["INFO-2026-0003", p2]);   // a retired member and a non-citable one
  /** @param {CiteArgs} args */
  const order = (args) => reasonOf(w.cit.cite({ project: q, handle: bad, ...ANN, ...args }));
  /* note before role before citability before retirement */
  assert.equal(order({ note: 'q"', role: "maybe" }), "BAD_NOTE");
  assert.equal(order({ role: "maybe" }), "BAD_ROLE");
  assert.equal(order({ role: "supports" }), "NOT_CITABLE");
  const retired = await w.select(["INFO-2026-0003", "INFO-2026-0001"]);
  assert.equal(reasonOf(w.cit.cite({ project: q, handle: retired, ...ANN, role: "supports", extent: { nope: "1" } })), "RETIRED_NOT_CITABLE");
  /* severed before the part */
  const h = await w.select(["INFO-2026-0001"]);
  w.cit.cite({ project: p, handle: h, ...ANN });
  w.cit.sever({ project: p, handle: h, ...ANN, reason: "no" });
  assert.equal(reasonOf(w.cit.cite({ project: p, handle: h, ...ANN, extent: { nope: "1" } })), "SEVERED_EDGE");
  /* unknown field before not-applicable, not-applicable before many, many before bad value, bad value before the grammar */
  const two = await w.select(["INFO-2026-0001", "INFO-2026-0002"]);
  const p3 = w.project("Third");
  assert.equal(reasonOf(w.cit.cite({ project: p3, handle: two, ...ANN, extent: { nope: "1", extent_kind: "pdf-page" } })), "UNKNOWN_EXTENT_FIELD");
  assert.equal(reasonOf(w.cit.cite({ project: p3, handle: two, ...ANN, extent: { extent_ref: 'a"' } })), "EXTENT_NOT_APPLICABLE");
  assert.equal(reasonOf(w.cit.cite({ project: q, handle: two, ...ANN, role: "supports", extent: { extent_ref: 'a"' } })), "EXTENT_ON_MANY");
  assert.equal(reasonOf(w.cit.cite({ project: q, handle: h, ...ANN, role: "supports", extent: { extent_kind: "dom", extent_ref: 'a"' } })), "BAD_EXTENT_VALUE");
  /* sight and position before the note */
  const hv = await w.select(["INFO-2026-0001"], { viewer: V("vera"), owner: "v" });
  assert.equal(reasonOf(w.cit.cite({ project: p, handle: hv, viewer: V("vera"), owner: "v", identity: V("vera"), note: '"' })), "NO_SUCH_PROJECT");
  /* D54: an administrator not invited to the hidden project is answered at EXISTENCE before the note; invited, it sees
     the project whole and is answered by position before the note. */
  const ha = await w.select(["INFO-2026-0001"], { viewer: V("adm"), owner: "a" });
  const asAdm = () => reasonOf(w.cit.cite({ project: p, handle: ha, viewer: V("adm"), owner: "a", identity: V("adm"), note: '"' }));
  assert.equal(asAdm(), "PROJECT_SEEN_NOT_A_PARTICIPANT");
  assert.equal(w.membership.projectInvite({ projectId: p, handle: "adm", by: "ann" }).ok, true);
  assert.equal(asAdm(), "PROJECT_ACT_NOT_A_PARTICIPANT");
});
