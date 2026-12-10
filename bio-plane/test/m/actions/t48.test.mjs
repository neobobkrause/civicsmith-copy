/* actions' T48 entry at its interface (T48-48; N1035, N1040; K231, K3145, K3147, K3207): R102 the read's `project` and
   `title`, R103 the ops map without `action-records`' arms, R104 R65's refusal through `entities.notAProceeding`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, actionMd, CP } from "./fixture.mjs";
import * as actions from "../../../src/actions/index.mjs";
import { actionRecordsOps } from "../../../src/action-records/index.mjs";
import { notAProceeding } from "../../../src/entities/index.mjs";
/** @import { Entities } from "../../../src/entities/index.mjs" */
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */

const A = "ACTN-2026-0001-a", B = "ACTN-2026-0002-b", C = "ACTN-2026-0003-c";
const M = V("alice");
const P = "PRJ-2026-0001";

test("R102 actionRead answers the action's project (record-core R34's, through bundleInfo) and title (the document's, as held); an action with no project and no title answers both null", () => {
  const w = world();
  w.action(A);
  w.action(B);
  /* a document with no `title` key at all */
  const bare = actionMd(C, ["action_kind: other"]).split("\n").filter((l) => !l.startsWith("title:")).join("\n");
  const held = w.promote(C, bare);
  assert.equal(held.ok, true, `control: an action with no title is held ${JSON.stringify(held).slice(0, 300)}`);
  w.record.bundleInfo = ((orig) => (/** @type {string} */ id) => (id === A ? { ...(orig(id) ?? assert.fail(`${A} is held`)), project: P } : orig(id)))(w.record.bundleInfo.bind(w.record));
  const a = w.a.actionRead({ id: A, viewer: M });
  assert.deepEqual([a.ok, a.id, a.project, a.title], [true, A, P, A], "an action in a project answers its id, project and title");
  const b = w.a.actionRead({ id: B, viewer: M });
  assert.deepEqual([b.project, b.title], [null, B], "a project-less action answers null for its project");
  const c = w.a.actionRead({ id: C, viewer: M });
  assert.deepEqual([c.ok, c.project, c.title], [true, null, null], "no project and no title: both null");
  assert.equal(a.current_state, "planned", "nothing else in the block changes");
  const op = actions.actionsOps(w.a, new URL(`https://x/?id=${A}&viewer=${M}`), null).action();
  assert.deepEqual([op.project, op.title], [P, A], "op=action answers them too");
});

test("R103 actionsOps publishes this module's own arms only: none for action-records' six ops, which its own map still serves", () => {
  const w = world();
  const url = new URL(`https://x/?viewer=${M}&author=${M}`);
  const own = actions.actionsOps(w.a, url, null);
  /* each map's arms, read by the name a test writes (the maps hold no inherited arm) */
  const ownArms = new Map(Object.entries(own));
  for (const op of ["actionreceipt", "actionscope", "actionpromise", "actionlawspropose", "actionriskpropose", "actionseekspropose"])
    assert.equal(ownArms.get(op), undefined, `${op} is not this module's arm`);
  const theirs = actionRecordsOps(w.a.records, url, null);
  const theirArms = new Map(Object.entries(theirs));
  for (const op of Object.keys(theirs)) assert.equal(typeof theirArms.get(op), "function", `control: action-records serves ${op}`);
  /* the arms are this module's own map (R103); the acts R15 and R47 name are among them */
  for (const op of Object.keys(own)) assert.equal(typeof ownArms.get(op), "function", `control: ${op} is still this module's arm`);
  for (const op of ["actionmove", "actionlaws", "actionrisktier", "actioncorrespond"])
    assert.equal(typeof ownArms.get(op), "function", `control: ${op} is still this module's act`);
  assert.equal(Object.keys(own).some((k) => k in theirs), false, "no op is routed twice");
});

/* A registered entity (entities R1); a proceeding with its facet (entities R45). */
/** @param {{readonly a: {readonly entities: Entities}}} w the world, as far as entities' registry the instance reaches
 *  @param {string} kind @param {string} label @returns {string | undefined} the entity's id, as entities answers it */
function ent(w, kind, label) {
  const proceeding = kind === "proceeding"
    ? { forum: ent(w, "institution", `${label}, its forum`), kind: "commitment_suit", number: "MC-26-1001" } : undefined;
  const r = w.a.entities.createEntity({ kind, label, note: `${label}, registered by the test`, declaredBy: M, proceeding });
  assert.equal(r.ok, true, JSON.stringify(r));
  if (!r.ok) assert.fail(JSON.stringify(r));
  return r.entity_id;
}

/* What the write's refusal names beside promotion's own members: this module's step answer as promotion relays it,
   whose members promotion states no kind for; undefined where it names none. */
/** @param {PromoteAnswer} r @returns {unknown} */
const entityIdOf = (r) => ("entity_id" in r ? r.entity_id : undefined);
/** @param {PromoteAnswer} r @returns {unknown} */
const kindOf = (r) => ("kind" in r ? r.kind : undefined);

/* A member of what an act answers, as the language reads it. actions states its answers as unions whose arms name different
   members, so the member is read where the answer holds it: undefined where it holds none; null or undefined throws the
   TypeError the read itself throws. No runtime change. */
/** @param {unknown} v @param {string} member the member the read names @returns {object} */
const holder = (v, member) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${member}')`);
  return typeof v === "object" ? v : {};
};
/** @param {unknown} v @returns {unknown} */
const reasonOf = (v) => { const o = holder(v, "reason"); return "reason" in o ? o.reason : undefined; };
/** @param {unknown} v @returns {unknown} */
const codeOf = (v) => { const o = holder(v, "code"); return "code" in o ? o.code : undefined; };
/** @param {unknown} v @returns {unknown} */
const checkOf = (v) => { const o = holder(v, "check"); return "check" in o ? o.check : undefined; };
/** @param {unknown} v @returns {unknown} */
const translationOf = (v) => { const o = holder(v, "translation"); return "translation" in o ? o.translation : undefined; };
/** @param {unknown} v @returns {unknown} */
const detailOf = (v) => { const o = holder(v, "detail"); return "detail" in o ? o.detail : undefined; };
/** @param {unknown} v @returns {unknown} */
const targetOf = (v) => { const o = holder(v, "target"); return "target" in o ? o.target : undefined; };
/** @param {unknown} v @returns {unknown} */
const atOf = (v) => { const o = holder(v, "at"); return "at" in o ? o.at : undefined; };
/** @param {unknown} v @returns {unknown} */
const artifactShaOf = (v) => { const o = holder(v, "artifact_sha"); return "artifact_sha" in o ? o.artifact_sha : undefined; };
/** One case of R101: the code, the check, the act's answer and the site its row's where names.
 *  @template R @param {string} code @param {string} check @param {R} r @param {string} fn @returns {[string, string, R, string]} */
const kase = (code, check, r, fn) => [code, check, r, fn];

test("R104 R65's refusal of an entity not of kind proceeding is entities.notAProceeding's answer: its code, row and fixed fields, the caller's own entity_id and kind beside them; a proceeding lands", () => {
  const w = world();
  const office = ent(w, "office", "Clerk of the Court"), P2 = ent(w, "proceeding", "Harbour suit");
  /** @param {string[]} extra */
  const md = (extra) => actionMd(A, [...CP, "action_kind: other", ...extra]);
  const r = w.promote(A, md([`proceeding: ${office}`]));
  const site = notAProceeding("x", { entity_id: office, kind: "office" });
  assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation], [false, "NOT_A_PROCEEDING", "NOT_A_PROCEEDING", site.check, site.translation]);
  assert.deepEqual([entityIdOf(r), kindOf(r)], [office, "office"]);
  assert.equal(typeof r.detail, "string");
  assert.equal(w.record.head(A), null, "nothing was written");
  assert.equal(w.promote(A, md([`proceeding: ${P2}`])).ok, true, "control: an entity of kind proceeding lands");
});

test("R101 actionCorrespond answers C-32.4, C-33.6, C-33.7, C-33.8 and C-33.9 each as its row, whose where names action-records' one site, with this act's target and detail; BAD_DIRECTION stays its own, its row's where naming actions; a well-formed entry lands", async () => {
  const { censusRows } = await import("../../system/row-census.mjs");
  const byCheck = Object.fromEntries((await censusRows(new URL("../../../../", import.meta.url).pathname)).rows.map((r) => [r.check, r]));
  const { sha } = await import("./fixture.mjs");
  const w = world();
  w.action(A);
  /** the act itself, its arguments beside the ones every call here gives @type {typeof w.a.actionCorrespond} */
  const c = (o) => w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", account: "asked", viewer: M, author: M, ...o });
  const registered = sha("registered bytes");
  const cases = [
    kase("MACHINE_CANNOT_CORRESPOND", "C-32.4", c({ author: "class:daemon" }), "correspondFence"),
    kase("BAD_DATE", "C-33.6", c({ at: "2026-02-31" }), "correspondEntryRefusal"),
    kase("CAPTURE_AND_TESTIMONY", "C-33.7", c({ artifactSha: registered }), "correspondEntryRefusal"),
    kase("NEITHER_CAPTURE_NOR_TESTIMONY", "C-33.8", c({ account: "" }), "correspondEntryRefusal"),
    kase("UNREGISTERED_ARTIFACT", "C-33.9", c({ account: "", artifactSha: registered }), "unregisteredArtifact"),
  ];
  for (const [code, check, r, fn] of cases) {
    assert.deepEqual([r.ok, reasonOf(r), codeOf(r), checkOf(r)], [false, code, code, check], code);
    assert.equal(translationOf(r), (byCheck[check] ?? assert.fail(`${code}: no census row ${check}`)).translation, `${code}: its row's translation`);
    assert.ok(((byCheck[check] ?? assert.fail(`${code}: no census row ${check}`)).where ?? assert.fail(`${code}: its row names no where`)).startsWith(`src/action-records/index.mjs ${fn} >`), `${code}: where names action-records' site`);
    assert.equal(typeof detailOf(r), "string", `${code}: the act's own detail`);
    if (code !== "MACHINE_CANNOT_CORRESPOND") assert.equal(targetOf(r), A, `${code}: target`);
  }
  assert.equal(atOf((cases[1] ?? assert.fail("no case 1"))[2]), "2026-02-31");
  assert.equal(artifactShaOf((cases[4] ?? assert.fail("no case 4"))[2]), registered);
  const dir = c({ direction: "sideways" });
  if (!("legal" in dir) || !Array.isArray(dir.legal)) return assert.fail(`the refusal names no legal directions: ${JSON.stringify(dir)}`);
  assert.deepEqual([reasonOf(dir), dir.legal.includes("sent")], ["BAD_DIRECTION", true]);
  assert.equal((byCheck["C-33.5"] ?? assert.fail("no census row C-33.5")).where, "src/actions/index.mjs actionCorrespond > is-correspond-direction");
  assert.equal(c({}).ok, true, "control: a well-formed entry lands");
});
