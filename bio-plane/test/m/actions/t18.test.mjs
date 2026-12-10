/* actions' T18 entries at its interface: N-A4 (R7's `completed`, R8's premise override, R9's addressee arms with
   `ADDRESSEE_NOT_AN_OFFICE`, R45 `contact`, R46 the plan link, R47 `actionCreate` and the ops `action`/`actions`,
   R48 pressure (its act moved to `action-holds` R1, T45; the key at `actionCorrespond` stays, R15), R49 no grade refusal) and the converts `risk-tier` (R51/R7, R25/R12, the D-505
   union arms; its R40 table is action-grammar's since T19) and `d526-refusal-order` (R2 with no envelope type). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, MACHINE, actionMd, CP, NOW_MS } from "./fixture.mjs";
import { determinationRead } from "../conformance/fixtures.mjs";
import * as actions from "../../../src/actions/index.mjs";
import * as grammar from "../../../src/action-grammar/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { FrontList, FrontMap, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */

/** A finding of this module's step refusal (R9), as promote relays it: the check, and the sentence that names the arm.
 *  @typedef {{check: string, detail: string}} StepFinding */
/** @param {unknown} v @returns {v is StepFinding[]} */
const isFindings = (v) => Array.isArray(v);
/** The findings this module's step refusal carries, as promote relays them; an answer with none fails the test here.
 *  @param {PromoteAnswer} r @returns {StepFinding[]} */
const findingsOf = (r) => {
  const f = "findings" in r ? r.findings : undefined;
  return isFindings(f) ? f : assert.fail(`no findings: ${JSON.stringify(r)}`);
};
/** A member read by name, as `o[name]` reads it, where the kind need not name it.
 *  @template {object} T @param {T} o @param {string} name @returns {unknown} */
const memberOf = (o, name) => Reflect.get(o, name);
/** A value read as text; anything else fails the test here. @param {unknown} v @returns {string} */
const textOf = (v) => (typeof v === "string" ? v : assert.fail(`not text: ${JSON.stringify(v)}`));
/** The front matter the record holds for a bundle; none fails the test here. @param {FrontMap | null} fm @returns {FrontMap} */
const held = (fm) => fm ?? assert.fail("no front matter is held");
/** A front-matter value read as a list; anything else fails the test here. @param {FrontValue | undefined} v @returns {FrontList} */
const listOf = (v) => (Array.isArray(v) ? v : assert.fail(`not a list: ${JSON.stringify(v)}`));
/** A front-matter value read as a map; anything else fails the test here. @param {FrontValue | undefined} v @returns {FrontMap} */
const mapOf = (v) => (typeof v === "object" && v !== null && !Array.isArray(v) ? v : assert.fail(`not a map: ${JSON.stringify(v)}`));

const A = "ACTN-2026-0001-a", B = "ACTN-2026-0002-b";
const M = V("alice");
/* conformance's own live determination (its published `determinationRead`, R9), and the participant who sees it. */
const F = determinationRead();
const D1 = F.live;
const conf = F.conformance;
const P = { author: F.viewer };
/** @param {string} id @param {string[]} lines @param {{state?: string}} [opts] @returns {string} */
const md = (id, lines, opts) => actionMd(id, ["action_kind: other", ...lines], opts);
/** @param {string} kind @param {string} role @param {string} org @returns {string[]} */
const named = (kind, role, org) => ["counterparty:", "  state: named", `  kind: ${kind}`, `  role: ${role}`, `  organisation: ${org}`];
/** conformance's live determination, held in the record as its document (a replay).
 *  @param {{promote: (id: string, text: string, options: {author: string, extra: {replay: boolean}}) => PromoteAnswer}} w */
function determination(w) {
  const r = w.promote(D1, ["---", `id: ${D1}`, "object_type: determination", `title: ${D1}`, "current_state: recorded",
    'created: "2026-09-01T00:00:00Z"', 'last_updated: "2026-09-01T00:00:00Z"', "---", "", "d", ""].join("\n"), { author: F.viewer, extra: { replay: true } });
  assert.equal(r.ok, true, JSON.stringify(r));
}

test("R7 R13 `completed` ends an action of any kind, at the move and at the write; another word is still refused", () => {
  const w = world();
  assert.deepEqual([...grammar.RESOLUTIONS], ["complied", "denied", "escalated", "withdrawn", "completed"]);
  w.action(A);
  assert.equal(w.a.actionMove({ target: A, to: "active", reason: "sent", viewer: M, author: M }).ok, true);
  const no = w.a.actionMove({ target: A, to: "resolved", resolution: "finished", reason: "done", viewer: M, author: M });
  assert.equal(no.reason, "NO_RESOLUTION"); assert.ok(no.legal); assert.ok(no.legal.includes("completed"));
  assert.match(no.translation, /completed/, "C-33.3 names it");
  const done = w.a.actionMove({ target: A, to: "resolved", resolution: "completed", reason: "held the meeting", viewer: M, author: M });
  assert.deepEqual([done.ok, done.resolution], [true, "completed"]);
  assert.equal(held(w.fm(A)).resolution, "completed");
  /* at the write, on a kind no counterparty's answer decides */
  assert.equal(w.promote(B, md(B, [...CP, "resolution: completed"], { state: "resolved" })).ok, true);
  const bad = w.promote("ACTN-2026-0003-c", md("ACTN-2026-0003-c", [...CP, "resolution: done"], { state: "resolved" }));
  assert.equal(bad.reason, "ACTION_RESOLUTION_REFUSED"); assert.match(textOf(bad.translation), /completed/, "C-101.4 names it");
  assert.deepEqual(w.a.audit({ files: new Map([["bundle.md", w.text(B)]]) }).filter((x) => /resolution/.test(x.message)), []);
});

test("R9 the addressee's arms: office, press, organisation, group, audience, undetermined; each refusal names its arm", () => {
  const w = world();
  /** @param {string} id @param {string[]} lines */
  const ok = (id, lines) => assert.equal(w.promote(id, md(id, lines)).ok, true, JSON.stringify(lines));
  ok("ACTN-2026-0010-a", CP);
  ok("ACTN-2026-0011-a", ["counterparty:", "  state: named", "  kind: office", "  role: Town Clerk", "  body: Town of Port Ellery"]);
  ok("ACTN-2026-0012-a", named("press", "City desk reporter", "Port Ellery Gazette"));
  ok("ACTN-2026-0013-a", named("organisation", "Policy director", "Harbour Tenants Union"));
  ok("ACTN-2026-0014-a", named("group", "Coordinator", "Friends of the Library"));
  ok("ACTN-2026-0015-a", ["counterparty:", "  state: audience", '  description: "residents of the harbour ward"']);
  ok("ACTN-2026-0016-a", ["counterparty:", "  state: undetermined", '  basis: "the office is not yet known"']);
  /** @param {string[]} lines @param {string} arm */
  const refused = (lines, arm) => {
    const r = w.promote(B, md(B, lines));
    assert.equal(r.reason, "COUNTERPARTY_REFUSED", JSON.stringify(lines)); assert.equal(r.check, "C-101.3");
    assert.ok(findingsOf(r).some((f) => f.detail.includes(`arm: ${arm}`)), `${arm}: ${JSON.stringify("findings" in r ? r.findings : undefined)}`);
  };
  refused(["counterparty:", "  state: named", "  kind: press", "  role: Reporter"], "press");
  refused(["counterparty:", "  state: named", "  kind: organisation", "  organisation: Union"], "organisation");
  refused(["counterparty:", "  state: named", "  kind: group", "  role: Chair", "  organisation: Friends", "  body: Town"], "group");
  refused(["counterparty:", "  state: named", "  kind: person", "  role: Neighbour", "  organisation: none"], "kind");
  refused(["counterparty:", "  state: audience"], "audience");
  refused(["counterparty:", "  state: audience", `  description: "${"x".repeat(501)}"`], "audience");
  refused(["counterparty:", "  state: audience", '  description: "readers"', "  role: Editor"], "audience");
  refused(["counterparty:", "  state: undetermined", '  basis: "unknown"', "  organisation: Union"], "undetermined");
  refused(["counterparty:", "  state: named", "  role: Town Clerk"], "office");
  const ph = w.promote(B, md(B, named("press", word("action-grammar.named"), "Gazette")));
  assert.equal(ph.reason, "COUNTERPARTY_REFUSED", "the placeholder anywhere");
  /* R3, R27: the matching name, "role, organisation" for the named non-office arms, none for an audience. */
  assert.equal(grammar.counterpartyName({ state: "named", kind: "press", role: "Reporter", organisation: "Gazette" }), "Reporter, Gazette");
  assert.equal(grammar.counterpartyName({ state: "audience", description: "residents" }), null);
  assert.equal(grammar.counterpartyName({ state: "named", name: "City Clerk" }), "City Clerk", "the earlier shape reads as written");
  assert.equal(w.a.actionsFor({ viewer: M, counterparty: "City desk reporter, Port Ellery Gazette" }).items[0].id, "ACTN-2026-0012-a");
});

test("R9 R8 a breach action addresses an office, else ADDRESSEE_NOT_AN_OFFICE; one stating no addressee lands", () => {
  const w = world({ conformance: conf });
  determination(w);
  /** @param {string} id @param {string[]} cp @returns {string} */
  const breach = (id, cp) => md(id, [...cp, "breach: true", "action_basis:", `  - target: ${D1}`, "    kind: rests_on"]);
  for (const cp of [named("press", "Reporter", "Gazette"), ["counterparty:", "  state: audience", '  description: "voters"'],
                    ["counterparty:", "  state: undetermined", '  basis: "not known"']]) {
    const r = w.promote(B, breach(B, cp), P);
    assert.deepEqual([r.reason, r.check], ["ADDRESSEE_NOT_AN_OFFICE", "C-117.7"], JSON.stringify(cp));
    const translation = r.translation;
    assert.ok(typeof translation === "string" && translation.length > 40);
  }
  assert.equal(w.record.head(B), null, "nothing was written");
  assert.equal(w.promote(A, breach(A, CP), P).ok, true, "an office");
  assert.equal(w.promote("ACTN-2026-0003-c", breach("ACTN-2026-0003-c", []), P).ok, true, "no addressee yet: a draft");
  assert.equal(w.promote("ACTN-2026-0004-d", md("ACTN-2026-0004-d", named("press", "Reporter", "Gazette"))).ok, true,
    "an action that seeks attention is not asked");
});

test("R8 a member's premise override stands in for the determination, stamped who and when, never edited, removed or added later", () => {
  const w = world({ conformance: conf });
  w.doc("INFO-2026-0001-d");
  const leg = ["action_basis:", "  - target: INFO-2026-0001-d", "    kind: rests_on"];
  /* R74 (T45): the override states a ground; its bytes hold it flat (J2's reading). */
  const GROUND = ["  ground_kind: legal_deadline", '  ground_citation: "Records Act s.6"', "  ground_date: 2026-10-30"];
  /** @param {string} reason @returns {string[]} */
  const ov = (reason) => ["premise_override:", `  reason: "${reason}"`, ...GROUND];
  /* without one, a breach action resting on no determination is refused */
  assert.equal(w.promote(A, md(A, [...CP, "breach: true", ...leg])).reason, "ACTION_NO_DETERMINATION");
  /* a machine may not state one */
  const m = w.promote(A, md(A, [...CP, "breach: true", ...leg, ...ov("the deadline will pass")]), { author: MACHINE });
  assert.deepEqual([m.reason, m.check], ["MACHINE_CANNOT_OVERRIDE", "C-117.8"]);
  assert.equal(w.promote(A, md(A, [...CP, "breach: true", ...leg, "premise_override:", '  reason: ""'])).reason, "PREMISE_OVERRIDE_REFUSED",
    "an empty reason is refused, never read as no override");
  const shape = w.promote(A, md(A, [...CP, "breach: true", ...leg, "premise_override:", `  reason: "${"x".repeat(501)}"`]));
  assert.deepEqual([shape.reason, shape.check], ["PREMISE_OVERRIDE_REFUSED", "C-117.19"]);
  const extra = w.promote(A, md(A, [...CP, "breach: true", ...leg, ...ov("why"), "  by: member:alice"]));
  assert.equal(extra.reason, "PREMISE_OVERRIDE_REFUSED", "who and when are stamped, never stated");
  /* a member's lands */
  const ok = w.promote(A, md(A, [...CP, "breach: true", ...leg, ...ov("the deadline will pass before a determination")]));
  assert.equal(ok.ok, true, JSON.stringify(ok));
  const r = w.a.actionRead({ id: A, viewer: M });
  assert.ok(r.ok === true && r.premise_override, JSON.stringify(r).slice(0, 300));
  assert.deepEqual(r.premise_override, { ground: { kind: "legal_deadline", citation: "Records Act s.6", date: "2026-10-30" },
    reason: "the deadline will pass before a determination", by: M, at: "2026-09-28T12:00:00Z", says: r.premise_override.says });
  assert.match(r.premise_override.says, /Rests on an unestablished premise/);
  /* never edited or removed */
  const edit = w.promote(A, textOf(w.text(A)).replace("before a determination", "soon"));
  assert.deepEqual([edit.reason, edit.check], ["PREMISE_OVERRIDE_REWRITTEN", "C-117.9"]);
  assert.equal(w.promote(A, textOf(w.text(A)).replace(/premise_override:\n(  .*\n)+/, "")).reason, "PREMISE_OVERRIDE_REWRITTEN");
  assert.equal(w.promote(A, textOf(w.text(A)).replace("An action.", "Revised.")).ok, true, "carried forward lands");
  w.clock.ms += 60000;
  w.promote(A, textOf(w.text(A)).replace("Revised.", "Revised again."));
  const again = w.a.actionRead({ id: A, viewer: M });
  assert.ok(again.ok === true && again.premise_override, JSON.stringify(again).slice(0, 300));
  assert.equal(again.premise_override.at, "2026-09-28T12:00:00Z", "stamped once");
  /* only on the write that first marks the action a breach */
  w.action(B, leg);
  const late = w.promote(B, textOf(w.text(B)).replace("action_kind: records_request", 'action_kind: records_request\npremise_override:\n  reason: "later"'));
  assert.equal(late.reason, "PREMISE_OVERRIDE_REWRITTEN", "not with no breach");
  /* an action that seeks evidence is never asked */
  assert.equal(w.a.actionRead({ id: B, viewer: M }).premise_override, null);
  /* the stamp purges with the action */
  w.record.purge({ bundleId: A });
  assert.equal(w.rows(`SELECT COUNT(*) AS n FROM action_overrides WHERE bundle_id=?`, A)[0].n, 0);
});

test("R45 contact: a member id, set or changed by a member only, naming a member; shown in the read", async () => {
  const w = world();
  for (const id of ["alice", "carol"])
    assert.equal((await w.membership.memberAdd({ memberId: id, cover: id, role: "admin", by: MACHINE })).ok, true);
  const m = w.promote(A, md(A, [...CP, "contact: carol"]), { author: MACHINE });
  assert.deepEqual([m.reason, m.check], ["MACHINE_CANNOT_SET_CONTACT", "C-117.10"]);
  const none = w.promote(A, md(A, [...CP, "contact: nobody-here"]));
  assert.deepEqual([none.reason, none.check], ["CONTACT_NOT_A_MEMBER", "C-117.11"]);
  assert.equal(w.promote(A, md(A, [...CP, "contact: carol"])).ok, true);
  assert.equal(w.a.actionRead({ id: A, viewer: M }).contact, "carol");
  assert.equal(w.promote(A, textOf(w.text(A)).replace("contact: carol", "contact: member:alice"), { author: MACHINE }).reason,
    "MACHINE_CANNOT_SET_CONTACT", "a change, by a machine");
  assert.equal(w.promote(A, textOf(w.text(A)).replace("contact: carol", "contact: member:alice")).ok, true, "the stamp form names a member too");
  assert.equal(w.promote(A, textOf(w.text(A)).replace("An action.", "Revised."), { author: MACHINE }).ok, true, "carried forward by a machine");
  assert.equal(w.a.actionRead({ id: A, viewer: M }).contact, "member:alice");
});

test("R46 plan and option: set on creation only, never changed or removed; shown in the read", () => {
  const w = world();
  const link = ["plan: PLN-2026-0001", "option: opt-2"];
  assert.equal(w.promote(A, md(A, [...CP, ...link])).ok, true);
  const r = w.a.actionRead({ id: A, viewer: M });
  assert.deepEqual([r.plan, r.option], ["PLN-2026-0001", "opt-2"]);
  const ch = w.promote(A, textOf(w.text(A)).replace("option: opt-2", "option: opt-3"));
  assert.deepEqual([ch.reason, ch.check], ["PLAN_LINK_REWRITTEN", "C-117.12"]);
  assert.equal(w.promote(A, textOf(w.text(A)).replace("plan: PLN-2026-0001\n", "")).reason, "PLAN_LINK_REWRITTEN", "removed");
  w.action(B);
  assert.equal(w.promote(B, textOf(w.text(B)).replace("action_kind: records_request", "action_kind: records_request\nplan: PLN-2026-0001\noption: o"))
    .reason, "PLAN_LINK_REWRITTEN", "never added by a revision");
  for (const bad of [["plan: INQ-2026-0001", "option: o"], ["plan: PLN-2026-0001"], ["option: o"], ["plan: PLN-2026-0001", 'option: "two words"']]) {
    const x = w.promote("ACTN-2026-0005-e", md("ACTN-2026-0005-e", [...CP, ...bad]));
    assert.deepEqual([x.reason, x.check], ["PLAN_LINK_REFUSED", "C-117.13"], JSON.stringify(bad));
  }
  assert.deepEqual([w.a.actionRead({ id: B, viewer: M }).plan, w.a.actionRead({ id: B, viewer: M }).option], [null, null]);
});

test("R47 actionCreate is a promotion of an action document, its id minted; op=actioncreate, op=action and op=actions", () => {
  const w = world();
  const doc = actionMd("", [...CP, "action_kind: other"]).replace("id: \n", "");
  const c = w.a.actionCreate({ document: doc, viewer: M, author: M });
  assert.equal(c.ok, true, JSON.stringify(c)); assert.ok("id" in c, JSON.stringify(c)); const cId = textOf(c.id); assert.match(cId, /^ACTN-2026-\d{4}$/);
  assert.equal(held(w.fm(cId)).id, cId, "the plane writes the minted id");
  /* R9 (T33-73): an office addressee's answer says whether its entity was filled from the bridge; none is held here */
  assert.deepEqual(Object.keys(c).sort(), ["addressee", "id", "ok"]);
  assert.ok(c.addressee, JSON.stringify(c));
  assert.deepEqual([c.addressee.entity_id, c.addressee.filled], [null, "none"]);
  const aud = w.a.actionCreate({ document: actionMd("", ["counterparty:", "  state: audience", '  description: "readers"',
    "action_kind: other"]).replace("id: \n", ""), viewer: M, author: M });
  assert.deepEqual(Object.keys(aud).sort(), ["id", "ok"], "another addressee: the answer is {ok, id}");
  assert.ok("id" in aud, JSON.stringify(aud));
  /* its refusals are the promotion's (R1–R11 at the act) */
  const k = w.a.actionCreate({ document: doc.replace("action_kind: other", "action_kind: grand_jury"), viewer: M, author: M });
  assert.equal(k.reason, "ACTION_KIND_UNKNOWN");
  assert.equal(w.a.actionCreate({ document: doc.replace("action_kind: other", "action_kind: other\nrisk_tier: 1"), author: MACHINE }).reason,
    "MACHINE_CANNOT_SET_RISK_TIER");
  assert.equal(w.a.actionCreate({ document: doc.replace("object_type: action", "object_type: information"), author: M }).reason, "NOT_AN_ACTION");
  /* the ops, with the stamps the control plane makes */
  /** @param {Record<string, string>} q @returns {URL} */
  const url = (q) => new URL(`https://x/?${new URLSearchParams(q)}`);
  const op = actions.actionsOps(w.a, url({ viewer: M, author: M }), { document: doc }).actioncreate();
  assert.equal(op.ok, true); assert.ok("id" in op, JSON.stringify(op)); const opId = textOf(op.id);
  const read = actions.actionsOps(w.a, url({ id: opId, viewer: M }), null).action();
  assert.ok("id" in read, JSON.stringify(read));
  assert.deepEqual([read.ok, read.id, read.kind], [true, opId, "other"]);
  const unseen = actions.actionsOps(w.a, url({ id: opId, viewer: "nobody" }), null).action();
  assert.ok("reason" in unseen, JSON.stringify(unseen));
  assert.equal(unseen.reason, "NO_SUCH_ACTION", "R106: invisible answers as absent, through R43");
  const list = actions.actionsOps(w.a, url({ viewer: M, kind: "other" }), null).actions();
  assert.deepEqual(list.items.map((x) => x.id), [c.id, aud.id, op.id]);
});

test("R15 R34 (T45; action-holds R1) a pressure mark stated with a received entry stays on the entry, flat, and the read answers it; a mark on a sent entry or of another shape is refused by its row; the act and its table are action-holds'", () => {
  const w = world();
  const s = w.doc("INFO-2026-0001-d");
  w.action(A);
  const P = { kind: "legal", note: "a letter threatening a suit" };
  /** @param {{pressure: {kind: string, note: string}}} x */
  const c = (x) => w.a.actionCorrespond({ target: A, direction: "received", at: "2026-09-03", artifactSha: s, viewer: M, author: M, ...x });
  /** @param {ReturnType<typeof c>} x */
  const reasonOf = (x) => { assert.ok("reason" in x, JSON.stringify(x)); return x.reason; };
  assert.deepEqual([reasonOf(c({ pressure: { kind: "lawsuit", note: "x" } })), reasonOf(c({ pressure: { kind: "legal", note: "" } })),
    reasonOf(c({ pressure: { kind: "legal", note: 'a"b' } })), reasonOf(c({ pressure: { kind: "legal", note: "x".repeat(501) } }))],
    ["PRESSURE_REFUSED", "PRESSURE_REFUSED", "PRESSURE_REFUSED", "PRESSURE_REFUSED"]);
  const sent = w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", account: "asked", pressure: P, viewer: M, author: M });
  assert.ok("reason" in sent && "check" in sent, JSON.stringify(sent));
  assert.deepEqual([sent.reason, sent.check], ["PRESSURE_NOT_RECEIVED", "C-117.16"]);
  assert.equal(held(w.fm(A)).correspondence, undefined, "nothing was written");
  w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", account: "asked", viewer: M, author: M });
  const at = c({ pressure: P });
  assert.ok(at.ok === true && "ord" in at && "pressure" in at, JSON.stringify(at));
  assert.deepEqual([at.ok, at.ord, at.pressure], [true, 1, P]);
  assert.deepEqual([mapOf(listOf(held(w.fm(A)).correspondence)[1]).pressure_kind, mapOf(listOf(held(w.fm(A)).correspondence)[1]).pressure_note], ["legal", P.note], "on the entry, flat");
  assert.deepEqual(w.a.actionRead({ id: A, viewer: M }).entries.find((e) => e.ord === 1).pressure, P);
  /* the op */
  const op = actions.actionsOps(w.a, new URL(`https://x/?target=${A}&direction=received&at=2026-09-04&artifact_sha=${s}&pressure_kind=other&pressure_note=n&viewer=${M}&author=${M}`), null)
    .actioncorrespond();
  assert.ok("pressure" in op, JSON.stringify(op));
  assert.deepEqual(op.pressure, { kind: "other", note: "n" });
  /* the act and its table moved (R48 retired here): no op, no table of this module's */
  assert.equal(memberOf(actions.actionsOps(w.a, new URL("https://x/"), null), "actionpressure"), undefined);
  assert.ok(!actions.ACTIONS_TABLES.includes("action_pressure"));
});

test("R49 no action is refused for the grade of what it rests on: a breach action resting on a determination and a document of any grade lands", () => {
  const w = world({ conformance: conf });
  determination(w);
  /* a document captured second-hand (a Drive export grades B, an archive copy C): this module reads no grade */
  w.doc("INFO-2026-0002-export", "an exported copy, graded B where acquired");
  const r = w.promote(A, md(A, [...CP, "breach: true", "action_basis:", `  - target: ${D1}`, "    kind: rests_on",
    "  - target: INFO-2026-0002-export", "    kind: rests_on"]), P);
  assert.equal(r.ok, true, JSON.stringify(r));
  const codes = Object.keys({ ...grammar.ACTION_CATALOGUE_CHECKS, ...grammar.ACTION_FENCE_CHECKS, ...grammar.ACTION_ACT_CHECKS });
  assert.ok(!codes.some((k) => /GRADE/.test(k)), "no refusal compares a grade with a floor");
});

test("R51 R7 the C-2.10 audit's tier arm reports a tier of 9 or 'unknown', and the write refuses both by name", () => {
  const w = world();
  for (const t of ["9", "unknown"]) {
    const text = md(A, [...CP, `risk_tier: ${t}`]);
    assert.ok(w.a.audit({ files: new Map([["bundle.md", text]]) }).some((f) => f.check === "C-2.10" && /risk_tier/.test(f.message)), t);
    assert.equal(w.promote(A, text).reason, "RISK_TIER_REFUSED", t);
  }
  assert.deepEqual(w.a.audit({ files: new Map([["bundle.md", md(A, [...CP, "risk_tier: undetermined"])]]) }), [], "undetermined is a tier state");
});

test("R25 R12 a stated undetermined tier reads back undetermined, never defaulted; its fact is null", () => {
  const w = world();
  w.action(A, ["risk_tier: undetermined"]);
  const r = w.a.actionRead({ id: A, viewer: M });
  assert.deepEqual([r.risk_tier, r.risk_tier_words], ["undetermined", grammar.RISK_TIERS.undetermined]);
  assert.equal(actions.actionFacts(w.text(A), NOW_MS).risk_tier, null);
  assert.equal(w.decorate(A).action.risk_tier, "undetermined");
});

test("R1 the D-505 union: an action is known by its document or its envelope, and the union only adds refusals", () => {
  const w = world();
  /** @param {string} id @param {string} text @param {{object_type?: string}} meta @param {string} [author] */
  const env = (id, text, meta, author = MACHINE) => w.promotion.promote({ bundleId: id, base: null, snapKey: `u-${id}`, author,
    files: [{ path: "bundle.md", text }], meta });
  /* the document says action, the envelope says nothing: the machine's tier is refused */
  assert.equal(env(A, md(A, [...CP, "risk_tier: 1"]), {}).reason, "MACHINE_CANNOT_SET_RISK_TIER");
  /* the envelope says action and the document says another type: refused, by the envelope rule or this fence */
  const mirror = env(B, md(B, [...CP, "risk_tier: 1"]).replace("object_type: action", "object_type: information"), { object_type: "action" });
  assert.equal(mirror.ok, false);
  assert.equal(w.record.head(A), null); assert.equal(w.record.head(B), null);
  /* over-strictness: a member's tier through either spelling lands */
  assert.equal(env(A, md(A, [...CP, "risk_tier: 2"]), {}, M).ok, true);
});

/* convert: test/d526-refusal-order.test.mjs (actions' share) */
test("R2 GOVERNING_LAWS_REWRITTEN with no envelope type: the document alone makes it an action", () => {
  const w = world();
  const text = md(A, [...CP, "governing_laws:", "  - level: state", '    citation: "X"', 'governing_laws_by: "member:alice"',
    'governing_laws_at: "2026-09-01T00:00:00Z"']);
  const r = w.promotion.promote({ bundleId: A, base: null, snapKey: "d526", author: M, files: [{ path: "bundle.md", text }], meta: {} });
  assert.deepEqual([r.reason, r.check], ["GOVERNING_LAWS_REWRITTEN", "C-73.1"]);
  assert.equal(w.record.head(A), null);
});

/* B5 (K707): entities joined the uses, so R9's person arm is met through the subject registry (entities R5). */
test("R9 an entity_id the subject registry holds as a person is refused COUNTERPARTY_REFUSED, its finding naming the arm; on an office arm one naming no office entity too; an office's lands", () => {
  const w = world();
  /** @param {string} kind @param {string} label */
  const ent = (kind, label) => {
    const r = w.a.entities.createEntity({ kind, label, note: `registered to test the addressee: ${label}`, declaredBy: M });
    assert.equal(r.ok, true, JSON.stringify(r)); return textOf(r.entity_id);
  };
  const person = ent("person", "A private resident"), office = ent("office", "Town Clerk");
  /** @param {string} id @returns {string} */
  const withId = (id) => md(B, [...CP, `  entity_id: ${id}`]);
  const r = w.promote(B, withId(person));
  assert.deepEqual([r.reason, r.check], ["COUNTERPARTY_REFUSED", "C-101.3"]);
  assert.ok(findingsOf(r).some((f) => /arm: person/.test(f.detail)), JSON.stringify("findings" in r ? r.findings : undefined));
  assert.equal(w.record.head(B), null, "nothing was written");
  assert.equal(w.promote(B, withId(office)).ok, true, "an office in the registry");
  /* T33-73 (R9 narrowed, K1484 row 5): an office arm's entity id names an office entity: an unheld id, or another kind,
     is refused, its finding naming the arm */
  for (const id of ["ENT-2026-9999", ent("body", "Port Ellery Selectboard")]) {
    const x = w.promote(A, md(A, [...CP, `  entity_id: ${id}`]));
    assert.equal(x.reason, "COUNTERPARTY_REFUSED", id);
    assert.ok(findingsOf(x).some((f) => /arm: office/.test(f.detail)), JSON.stringify("findings" in x ? x.findings : undefined));
  }
  const press = w.promote("ACTN-2026-0003-c", md("ACTN-2026-0003-c", [...named("press", "Reporter", "Gazette"), `  entity_id: ${person}`]));
  assert.equal(press.reason, "COUNTERPARTY_REFUSED", "on every named arm");
});
