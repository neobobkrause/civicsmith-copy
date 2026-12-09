/* escalation over the real layer-9 providers merged into the tranche (K250, K252): conformance's own scene (a
   published finding, a standard in force, a project with olive its owner and pat joined), escalation reaching
   `conformanceOf`, `consequencesModule` and `actionsOf` through its factory defaults on the same host (K250, K252,
   K253) and `filingsOf` (B8); an action's confidential scope is recorded through `action-records` (its R5; T47, N961). */
import test from "node:test";
import assert from "node:assert/strict";
import { scene, V } from "../conformance/fixture.mjs";
import { escalationOf } from "../../../src/escalation/index.mjs";
import { actionsOf, noSuchAction } from "../../../src/actions/index.mjs";
import { noSuchDetermination, determinationSuperseded } from "../../../src/conformance/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { StandardCompliance } from "../../../src/escalation/index.mjs" */

/* A provider's answer read where its stated kind is open, handed on as it is: its kind left unstated until the provider
   states it (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). */
/** @param v */
const unstated = (v) => v;

/** Conformance's scene, with escalation on its host. */
function real() {
  const s = scene();
  const { w } = s;
  /* actions on this host without retrieval's projection columns, which conformance's scene does not migrate; escalation
     then reaches this instance through its default (one instance per host). */
  actionsOf(w.host, { record: w.record, membership: w.membership, promotion: w.promotion, retrieval: null, conformance: w.c });
  return { ...s, esc: escalationOf(w.host, { record: w.record, membership: w.membership, promotion: w.promotion,
                                             now: () => w.clock.now }) };
}

test("R1 R4 R14 over the real conformance: a live noncompliant determination opens at stage 1 pursuing its noncompliant standard, the actor's office proposes 1→2, and compliance is restored only by a later live compliant determination of the same act id; consequences, read through the real module, stays undetermined with none recorded", () => {
  const x = real();
  const d = x.w.c.determine(x.input());
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  /* pat, joined, opens it */
  const o = x.esc.escalationOpen({ reason: "Worth pursuing.", determination: d.id, author: V("pat"), viewer: V("pat") });
  assert.equal(o.ok, true, JSON.stringify(o).slice(0, 400));
  assert.ok(o.ok);
  assert.deepEqual(o.standards, [x.std]);
  assert.ok(o.proposed);
  assert.deepEqual(o.proposed.map((p) => [p.from, p.to, p.ids]), [[1, 2, [d.id]]]);
  /* quinn, outside the project, sees neither */
  const unseen = x.esc.escalationOpen({ reason: "Worth pursuing.", determination: d.id, author: V("quinn"), viewer: V("quinn") });
  assert.ok(!unseen.ok);
  assert.equal(unseen.reason, "NO_SUCH_DETERMINATION");
  const unread = x.esc.escalationRead({ id: o.id, viewer: V("quinn") });
  assert.ok(!unread.ok);
  assert.equal(unread.reason, "NO_SUCH_ESCALATION");
  const opened = x.esc.escalationRead({ id: o.id, viewer: V("pat") });
  assert.ok(opened.ok);
  let exit = opened.exit;
  assert.deepEqual([exit.compliance.state, exit.consequences.state, exit.consequences.why], ["not_met", "undetermined", word("escalation.consequence_recorded")]);
  /* a later compliant determination of the same act restores compliance; consequences still stops the end */
  x.w.clock.now = "2026-10-05T00:00:00Z";
  const act = x.w.c.determinationRead({ id: d.id, viewer: V("olive") }).act.id;
  const row = x.input().rows[0];
  assert.ok(row);
  const c = x.w.c.determine(x.input({ act: { ...x.input().act, id: act }, standards: [{ standard: x.std, outcome: "compliant" }],
    rows: [{ standard: x.std, requires: "thirty days' public notice before a closure", did: "gave the notice", reading: "aligns",
             content: row.content }] }));
  assert.equal(c.ok, true, JSON.stringify(c).slice(0, 300));
  const restored = x.esc.escalationRead({ id: o.id, viewer: V("pat") });
  assert.ok(restored.ok);
  exit = restored.exit;
  assert.deepEqual([exit.compliance.state, exit.compliance.ids], ["met", [c.id]]);
  const ended = x.esc.escalationEnd({ id: o.id, author: V("pat"), viewer: V("pat") });
  assert.ok(!ended.ok);
  assert.equal(ended.reason, "CONSEQUENCES_UNDETERMINED");
});

test("R9 over the real actions: a breach action resting on the determination attaches at stage 2; one not recorded for the breach does not; an absent one is NO_SUCH_ACTION", () => {
  const x = real();
  const d = x.w.c.determine(x.input());
  const o = x.esc.escalationOpen({ reason: "Worth pursuing.", determination: d.id, author: V("pat"), viewer: V("pat") });
  assert.ok(o.ok);
  const E = o.id;
  assert.equal(x.esc.escalationAdvance({ id: E, to: 2, reason: "Notify.", author: V("pat"), viewer: V("pat") }).ok, true);
  const actions = x.esc.actions;
  let k = 0;
  /** @param {string} id @param {boolean} breach @param {string} target */
  const actionMd = (id, breach, target) => ["---", `id: ${id}`, "object_type: action", `title: ${id}`, "current_state: planned",
    'created: "2026-09-28T01:00:00Z"', 'last_updated: "2026-09-28T01:00:00Z"', "action_kind: other",
    "counterparty:", "  state: named", "  role: Director of Parks", "  body: Parks Department",
    `breach: ${breach}`, "action_basis:", `  - target: ${target}`, "    kind: rests_on", "---", "", "A notice.", ""].join("\n");
  /** @param {string} id @param {boolean} breach @param {string} target */
  const make = (id, breach, target) => {
    const r = x.w.promotion.promote({ bundleId: id, base: null, snapKey: `20260928T010000Z_000000a${++k}`, author: V("pat"), viewer: V("pat"),
      files: [{ path: "bundle.md", text: actionMd(id, breach, target) }], meta: { object_type: "action" } });
    assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500));
    return id;
  };
  const N = make("ACTN-2026-0001-notice", true, d.id);
  const plain = make("ACTN-2026-0002-records", false, d.id);
  assert.equal(actions.actionRead({ id: N, viewer: V("pat") }).breach, true);
  assert.equal(x.esc.escalationAttach({ reason: "This act serves the stage.", id: E, action: plain, author: V("pat"), viewer: V("pat") }).reason, "NOT_A_BREACH_ACTION");
  assert.deepEqual(x.esc.escalationAttach({ reason: "This act serves the stage.", id: E, action: "ACTN-2026-0999-none", author: V("pat"), viewer: V("pat") }),
                   noSuchAction("ACTN-2026-0999-none"), "actions' one answer (its R43)");
  assert.equal(x.esc.escalationAttach({ reason: "This act serves the stage.", id: E, action: N, author: V("pat"), viewer: V("pat") }).ok, true);
  const attached = x.esc.escalationRead({ id: E, viewer: V("pat") });
  assert.ok(attached.ok);
  assert.deepEqual(attached.actions.map((a) => [a.action, a.stage]), [[N, 2]]);
  /* filings, reached through its default on this host, answers the available actions for the determination (R8's read) */
  const av = x.esc.filings.availableActions({ determination: d.id, viewer: V("pat") });
  assert.ok(av);
  assert.equal(av.ok, true, JSON.stringify(av).slice(0, 300));
  assert.ok("determination" in av);
  assert.equal(av.determination, d.id);
});

test("R5 R6 R7 over the real actions (K256): a sent entry on the attached breach action, recorded through actions.actionCorrespond, meets 2→3 at its date; a reply after it meets 3→4; the reply is evaluated at stage 4", () => {
  const x = real();
  const d = x.w.c.determine(x.input());
  const o = x.esc.escalationOpen({ reason: "Worth pursuing.", determination: d.id, author: V("pat"), viewer: V("pat") });
  assert.ok(o.ok);
  const E = o.id;
  assert.equal(x.esc.escalationAdvance({ id: E, to: 2, reason: "Notify.", author: V("pat"), viewer: V("pat") }).ok, true);
  const N = "ACTN-2026-0001-notice";
  const md = ["---", `id: ${N}`, "object_type: action", `title: ${N}`, "current_state: planned",
    'created: "2026-09-28T01:00:00Z"', 'last_updated: "2026-09-28T01:00:00Z"', "action_kind: other",
    "counterparty:", "  state: named", "  role: Director of Parks", "  body: Parks Department", "breach: true",
    "action_basis:", `  - target: ${d.id}`, "    kind: rests_on", "---", "", "A notice.", ""].join("\n");
  const made = x.w.promotion.promote({ bundleId: N, base: null, snapKey: "20260928T010000Z_000000b1", author: V("pat"),
    viewer: V("pat"), files: [{ path: "bundle.md", text: md }], meta: { object_type: "action" } });
  assert.equal(made.ok, true, JSON.stringify(made).slice(0, 400));
  assert.equal(x.esc.escalationAttach({ reason: "This act serves the stage.", id: E, action: N, author: V("pat"), viewer: V("pat") }).ok, true);
  /** The read's edge to `to`; the read answers and holds one (else it fails here). @param {number} to */
  const edge = (to) => {
    const r = x.esc.escalationRead({ id: E, viewer: V("pat") });
    assert.ok(r.ok);
    const t = r.triggers.find((t) => t.to === to);
    assert.ok(t, `an edge to ${to}`);
    return t;
  };
  assert.equal(edge(3).met, false);
  const sent = x.esc.actions.actionCorrespond({ target: N, direction: "sent", at: "2026-09-02", account: "we wrote to the office",
                                                viewer: V("pat"), author: V("pat") });
  assert.equal(sent.ok, true, JSON.stringify(sent).slice(0, 400));
  assert.ok("ord" in sent);
  const met3 = edge(3);
  assert.ok(met3.met);
  assert.deepEqual([met3.met, met3.instant, met3.ids], [true, "2026-09-02T00:00:00Z", [N, `${N}#${sent.ord}`]]);
  assert.equal(x.esc.escalationAdvance({ id: E, to: 3, reason: "Sent.", author: V("pat"), viewer: V("pat") }).ok, true);
  assert.equal(edge(4).met, false);
  const reply = x.esc.actions.actionCorrespond({ target: N, direction: "received", at: "2026-09-12", account: "they refused",
                                                 viewer: V("pat"), author: V("pat") });
  assert.equal(reply.ok, true, JSON.stringify(reply).slice(0, 400));
  assert.ok("ord" in reply);
  const met4 = edge(4);
  assert.ok(met4.met);
  assert.deepEqual([met4.met, met4.instant, met4.ids], [true, "2026-09-12T00:00:00Z", [N, `${N}#${sent.ord}`, `${N}#${reply.ord}`]]);
  assert.equal(x.esc.escalationAdvance({ id: E, to: 4, reason: "Replied.", author: V("pat"), viewer: V("pat") }).ok, true);
  const ev = x.esc.escalationEvaluate({ id: E, response: { action: N, ord: reply.ord }, reading: "denied", reason: "Refused.",
                                       author: V("pat"), viewer: V("pat") });
  assert.equal(ev.ok, true, JSON.stringify(ev).slice(0, 300));
  const evaluated = x.esc.escalationRead({ id: E, viewer: V("pat") });
  assert.ok(evaluated.ok);
  assert.deepEqual(evaluated.proposed.map((p) => p.to), [5, 7]);
});

/* R1 through conformance's own helpers (its R19, R20; N309, N312, K275, K400): escalation's answer to each condition is
   exactly the helper's. */
test("R1 over the real conformance: NO_SUCH_DETERMINATION (absent and unseen) and DETERMINATION_SUPERSEDED are conformance's own answers, R19's and R20's, exactly", () => {
  const x = real();
  const first = x.w.c.determine(x.input());
  assert.equal(first.ok, true, JSON.stringify(first).slice(0, 300));
  /** @param {string | undefined} determination @param {string} [who] */
  const open = (determination, who = "pat") => x.esc.escalationOpen({ reason: "Worth pursuing.", determination, author: V(who), viewer: V(who) });
  assert.deepEqual(open("CONF-2026-0999-determination"), noSuchDetermination("CONF-2026-0999-determination"));
  assert.deepEqual(open(first.id, "quinn"), noSuchDetermination(first.id), "unseen answers as absent");
  assert.deepEqual(open(undefined), noSuchDetermination(null));
  const second = x.w.c.determine(x.input({ supersedes: first.id, reason: "the act was misdated" }));
  assert.equal(second.ok, true, JSON.stringify(second).slice(0, 300));
  assert.deepEqual(open(first.id), determinationSuperseded(first.id, second.id));
});

test("R23 over the real actions (K600 (a)): a member's breach action stating a premise_override (with its ground, R74), written through actions with no determination to rest on, is refused ACTION_PREMISE_OVERRIDDEN at an attaching stage, ahead of NOT_A_BREACH_ACTION; one resting on the determination without the override attaches; once a revision adds the leg, the overridden action attaches with its override shown", () => {
  const x = real();
  const d = x.w.c.determine(x.input());
  const o = x.esc.escalationOpen({ reason: "Worth pursuing.", determination: d.id, author: V("pat"), viewer: V("pat") });
  assert.ok(o.ok);
  const E = o.id;
  assert.equal(x.esc.escalationAdvance({ id: E, to: 2, reason: "Notify.", author: V("pat"), viewer: V("pat") }).ok, true);
  /** @param {string} id @param {string[]} lines */
  const md = (id, lines) => ["---", `id: ${id}`, "object_type: action", `title: ${id}`, "current_state: planned",
    'created: "2026-09-28T01:00:00Z"', 'last_updated: "2026-09-28T01:00:00Z"', "action_kind: other",
    "counterparty:", "  state: named", "  role: Director of Parks", "  body: Parks Department", "breach: true",
    ...lines, "---", "", "A notice.", ""].join("\n");
  let k = 0;
  /** @param {string} id @param {string[]} lines */
  const make = (id, lines) => {
    const r = x.w.promotion.promote({ bundleId: id, base: null, snapKey: `20260928T010000Z_000000c${++k}`, author: V("pat"),
      viewer: V("pat"), files: [{ path: "bundle.md", text: md(id, lines) }], meta: { object_type: "action" } });
    assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500));
    return id;
  };
  /* actions R74 (T45): every override states its ground, flat-keyed in the document */
  const OVERRIDE = ["premise_override:", '  reason: "The office has not answered; we act before a determination."',
    "  ground_kind: legal_deadline", '  ground_citation: "Records Act s.6"', "  ground_date: 2026-10-30"];
  const over = make("ACTN-2026-0001-override", [...OVERRIDE, "action_basis: []"]);
  const read = x.esc.actions.actionRead({ id: over, viewer: V("pat") });
  assert.equal(read.ok, true, JSON.stringify(read).slice(0, 300));
  assert.equal(read.premise_override?.reason, "The office has not answered; we act before a determination.");
  const headBefore = x.w.record.head(E);
  assert.ok(headBefore);
  const before = headBefore.bundleSha;
  const r = x.esc.escalationAttach({ reason: "This act serves the stage.", id: E, action: over, author: V("pat"), viewer: V("pat") });
  assert.ok(!r.ok && "action" in r);
  assert.deepEqual([r.ok, r.reason, r.check, r.action], [false, "ACTION_PREMISE_OVERRIDDEN", "C-116.45", over]);
  const headAfter = x.w.record.head(E);
  assert.ok(headAfter);
  assert.equal(headAfter.bundleSha, before, "nothing written");
  const plain = make("ACTN-2026-0002-notice", ["action_basis:", `  - target: ${d.id}`, "    kind: rests_on"]);
  assert.equal(x.esc.escalationAttach({ reason: "This act serves the stage.", id: E, action: plain, author: V("pat"), viewer: V("pat") }).ok, true);
  /* R23 (T45; actions R8 (d)): a member's revision adds the leg on this determination, the override kept as written;
     the action then attaches, its override (ground, reason, who, when) recorded with the attachment and in the history */
  const head = x.w.record.head(over);
  assert.ok(head);
  const rev = x.w.promotion.promote({ bundleId: over, base: head.bundleSha, snapKey: `20260928T010000Z_000000d1`, author: V("pat"),
    viewer: V("pat"), files: [{ path: "bundle.md", text: md(over, [...OVERRIDE, "action_basis:", `  - target: ${d.id}`, "    kind: rests_on"]) }],
    meta: { object_type: "action" } });
  assert.equal(rev.ok, true, JSON.stringify(rev).slice(0, 500));
  const joined = x.esc.escalationAttach({ reason: "Now it rests on the breach.", id: E, action: over, author: V("pat"), viewer: V("pat") });
  assert.equal(joined.ok, true, JSON.stringify(joined).slice(0, 500));
  assert.ok(joined.ok);
  assert.ok(joined.premise_override);
  assert.deepEqual(joined.premise_override.ground, { kind: "legal_deadline", citation: "Records Act s.6", date: "2026-10-30" });
  assert.equal(joined.premise_override.reason, "The office has not answered; we act before a determination.");
  assert.equal(joined.premise_override.by, V("pat"));
  assert.equal(typeof joined.premise_override.at, "string");
  const afterJoin = x.esc.escalationRead({ id: E, viewer: V("pat") });
  assert.ok(afterJoin.ok);
  const h = afterJoin.history.find((e) => e.kind === "attach" && e.action === over);
  assert.ok(h && "premise_override" in h);
  assert.deepEqual(h.premise_override, joined.premise_override);
});

test("R29 over the real conformance, actions and consequences (their published shapes): the draft states the noncompliant standard with the basis the determination holds, the act, the breach action resting on it with its clock and its date passed at nowMs, and no consequence recorded; writes nothing", () => {
  const x = real();
  const d = x.w.c.determine(x.input());
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  const N = "ACTN-2026-0001-notice";
  const md = ["---", `id: ${N}`, "object_type: action", `title: ${N}`, "current_state: planned",
    'created: "2026-09-28T01:00:00Z"', 'last_updated: "2026-09-28T01:00:00Z"', "action_kind: other",
    "counterparty:", "  state: named", "  role: Director of Parks", "  body: Parks Department", "breach: true",
    "clock:", '  - text: "reply due"', '    description: "the office answers the notice"', '    date: "2026-10-10"', '    basis: "the notice rule"', "    status: pending",
    "action_basis:", `  - target: ${d.id}`, "    kind: rests_on", "---", "", "A notice.", ""].join("\n");
  const made = x.w.promotion.promote({ bundleId: N, base: null, snapKey: "20260928T010000Z_000000d1", author: V("pat"),
    viewer: V("pat"), files: [{ path: "bundle.md", text: md }], meta: { object_type: "action" } });
  assert.equal(made.ok, true, JSON.stringify(made).slice(0, 400));
  const held = x.w.c.determinationRead({ id: d.id, viewer: V("pat") });
  const row = held.standards[0].rows[0];
  const headBefore = x.w.record.head(N);
  assert.ok(headBefore);
  const before = headBefore.bundleSha;
  /* actions R12 (T33-73): the date is past on the office's local day, which needs the zone of an active profile */
  x.w.record.setSetting("jurisdiction_profiles", ["test-port-ellery"], "test");
  const r = x.esc.escalationReasonDraft({ determination: d.id, nowMs: Date.parse("2026-10-11T12:00:00Z"), viewer: V("pat") });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  assert.ok(r.ok);
  assert.deepEqual(r.parts.map((p) => p.id), [d.id, held.act.id, x.std, N, N, N, d.id]);
  const [, , standard, action, , passed, consequence] = r.parts;
  assert.ok(standard && action && passed && consequence);
  assert.equal(standard.text, `Standard ${x.std} is breached: it requires "${row.requires}"; the act did "${row.did}" `
    + `(reading: ${row.reading}; content ${row.content.join(", ")}). It was in force at the act's date.`);
  assert.equal(action.text, `Action ${N} (other) rests on the determination, addressed to Director of Parks, Parks Department; its state is planned.`);
  assert.equal(passed.text, `The date 2026-10-10 on action ${N} passed without a response: the entry is still pending on 2026-10-11.`);
  assert.equal(consequence.text, word("escalation.consequence_breach_recorded"));
  assert.deepEqual([r.label.state, r.label.machine_work], ["machine_proposed", true]);
  const headAfter = x.w.record.head(N);
  assert.ok(headAfter);
  assert.equal(headAfter.bundleSha, before);
  /* quinn, outside the project, is answered conformance's one answer */
  const unseen = x.esc.escalationReasonDraft({ determination: d.id, viewer: V("quinn") });
  assert.ok(!unseen.ok);
  assert.equal(unseen.reason, "NO_SUCH_DETERMINATION");
});

/* T33-76 over the real conformance (T33-70, K1654): the act is an event, its actor carrying the office entity the bridge
   seeds (conformance R25, its `officeEntityOf`). */
test("R4 R29 R30 over the real conformance: the actor's office entity, filled by the bridge, is resolved through entities; one the bridge does not hold is unresolved and still proposes 1→2; the draft words the act from its event; the timeline source finds the escalation by the act's event and by the actor's entity", () => {
  const x = real();
  /* no office entity seeded for the actor yet */
  const bare = x.w.c.determine(x.input());
  assert.equal(bare.ok, true, JSON.stringify(bare).slice(0, 300));
  const o1 = x.esc.escalationOpen({ reason: "Worth pursuing.", determination: bare.id, author: V("pat"), viewer: V("pat") });
  assert.equal(o1.ok, true, JSON.stringify(o1).slice(0, 300));
  assert.ok(o1.ok);
  let r = x.esc.escalationRead({ id: o1.id, viewer: V("pat") });
  assert.ok(r.ok && r.actor.state === "unresolved");
  assert.deepEqual([r.actor.state, r.actor.entity_id, r.actor.role], ["unresolved", null, "Director of Parks"]);
  assert.match(r.actor.why, /names no office entity/);
  assert.deepEqual(r.proposed.map((p) => [p.from, p.to]), [[1, 2]]);
  /* the bridge seeds the office: a new determination carries its entity_id, which escalation resolves */
  const office = x.w.entity("office", "Director of Parks");
  x.w.offices.set("Director of Parks|Parks Department", office);
  const d = x.w.c.determine(x.input());
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  const held = x.w.c.determinationRead({ id: d.id, viewer: V("pat") });
  assert.deepEqual([held.act.event, held.act.actor.entity_id], [x.act, office]);
  const o2 = x.esc.escalationOpen({ reason: "Worth pursuing.", determination: d.id, author: V("pat"), viewer: V("pat") });
  assert.ok(o2.ok);
  r = x.esc.escalationRead({ id: o2.id, viewer: V("pat") });
  assert.ok(r.ok && r.actor.state === "resolved");
  assert.deepEqual([r.actor.state, r.actor.entity_id, r.actor.label], ["resolved", office, "Director of Parks"]);
  /* R29: the act worded from its event, its kind and its when as events holds them; no description is invented */
  const draft = x.esc.escalationReasonDraft({ determination: d.id, viewer: V("pat") });
  assert.equal(draft.ok, true, JSON.stringify(draft).slice(0, 300));
  assert.ok(draft.ok);
  const actPart = draft.parts[1];
  assert.ok(actPart);
  assert.equal(actPart.id, held.act.id);
  assert.match(actPart.text, new RegExp(`the event ${x.act} \\(order\\), by Director of Parks, Parks Department, on `));
  assert.ok(actPart.text.includes(held.act.when.start.slice(0, 10)), actPart.text);
  assert.doesNotMatch(actPart.text, /could not be read|does not state/);
  /* R30: the act's event and the actor's office entity each find the escalation; the first escalation's act has the
     same event, so it is found by the event too, and not by the office entity it never named */
  /** @param {string[]} set */
  const kinds = (set) => {
    const t = x.esc.timelineSource({ set, viewer: V("pat") });
    assert.ok("items" in t);
    return t.items.map((i) => [i.ref, i.kind]);
  };
  assert.deepEqual(kinds([office]), [[o2.id, "open"]]);
  assert.deepEqual(kinds([x.act]), [[o1.id, "open"], [o2.id, "open"]]);
  assert.deepEqual(kinds([x.act]).length, 2);
  const unseen = x.esc.timelineSource({ set: [x.act], viewer: V("quinn") });
  assert.ok("items" in unseen);
  assert.deepEqual(unseen.items, [], "quinn, outside the project, sees none");
});

/* T33-76 over the real actions (T33-73, K1657): a stage-7 act addressed to an office by its `counterparty.entity_id`
   (actions R9), the lines read through the real `lines` on the same host. */
test("R12 over the real actions and conformance: an oversight request to an office the profile marks not an oversight body is refused with no line held, and lands once that office holds an oversees line to the actor's office entity on the day, the read naming the line; the stage-7 read offers that office as a target", () => {
  const x = real();
  x.w.record.setSetting("jurisdiction_profiles", ["test-port-ellery"], "test");
  const parks = x.w.entity("office", "Director of Parks");
  x.w.offices.set("Director of Parks|Parks Department", parks);
  const d = x.w.c.determine(x.input());
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  const o = x.esc.escalationOpen({ reason: "Worth pursuing.", determination: d.id, author: V("pat"), viewer: V("pat") });
  assert.ok(o.ok);
  const E = o.id;
  /** @param {number} to */
  const go = (to) => { const r = x.esc.escalationAdvance({ id: E, to, reason: `to ${to}`, author: V("pat"), viewer: V("pat") }); assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400)); };
  let k = 0;
  /** @param {string} id @param {{ role: string, body: string, entity_id?: string }} cp */
  const make = (id, cp) => {
    const md = ["---", `id: ${id}`, "object_type: action", `title: ${id}`, "current_state: planned",
      'created: "2026-09-28T01:00:00Z"', 'last_updated: "2026-09-28T01:00:00Z"', "action_kind: other",
      "counterparty:", "  state: named", `  role: ${cp.role}`, `  body: ${cp.body}`, ...(cp.entity_id ? [`  entity_id: ${cp.entity_id}`] : []),
      "breach: true", "action_basis:", `  - target: ${d.id}`, "    kind: rests_on", "---", "", "An act.", ""].join("\n");
    const r = x.w.promotion.promote({ bundleId: id, base: null, snapKey: `20260928T010000Z_000000e${++k}`, author: V("pat"), viewer: V("pat"),
      files: [{ path: "bundle.md", text: md }], meta: { object_type: "action" } });
    assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500));
    return id;
  };
  go(2);
  const N = make("ACTN-2026-0001-notice", { role: "Director of Parks", body: "Parks Department" });
  assert.equal(x.esc.escalationAttach({ reason: "The notice.", id: E, action: N, author: V("pat"), viewer: V("pat") }).ok, true);
  x.esc.actions.actionCorrespond({ target: N, direction: "sent", at: "2026-09-02", account: "we wrote", author: V("pat"), viewer: V("pat") });
  go(3);
  const reply = x.esc.actions.actionCorrespond({ target: N, direction: "received", at: "2026-09-12", account: "refused", author: V("pat"), viewer: V("pat") });
  assert.ok("ord" in reply);
  go(4);
  assert.equal(x.esc.escalationEvaluate({ id: E, response: { action: N, ord: reply.ord }, reading: "denied", reason: "Refused.", author: V("pat"), viewer: V("pat") }).ok, true);
  go(7);
  /* the real lines on this host (reached by escalation's default), its tables laid down as the plane's start does */
  x.esc.lines.migrate();
  /* the harbour board: the profile marks it not an oversight body (oversight: false) */
  const harbour = x.w.entity("office", "Harbour District Board");
  const A = make("ACTN-2026-0002-oversight", { role: "Harbour District Board", body: "Port Ellery Harbour District", entity_id: harbour });
  const held = x.esc.actions.actionRead({ id: A, viewer: V("pat") });
  assert.ok(held.ok);
  const cp = held.counterparty;
  assert.ok(cp !== null && typeof cp === "object" && !Array.isArray(cp) && "entity_id" in cp);
  assert.equal(cp.entity_id, harbour, "actions R9 answers the office's entity");
  const attach = () => x.esc.escalationAttach({ reason: "Ask the board to oversee.", id: E, action: A, purpose: "oversight_request",
                                                standards: [x.std], author: V("pat"), viewer: V("pat") });
  const unheld = attach();
  assert.ok(!unheld.ok);
  assert.equal(unheld.reason, "COUNTERPARTY_NOT_OVERSIGHT", "no line held: the profile's flag refuses");
  const line = x.esc.lines.recordLine({ kind: "oversees", from: harbour, to: parks, valid: { from: "2020-01-01", to: "2030-12-31" },
                                        basis: { statement: "the district's charter" }, by: V("pat") });
  assert.ok("ok" in line && "line_id" in line);
  assert.equal(line.ok, true, JSON.stringify(line).slice(0, 300));
  const r = attach();
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  const read = x.esc.escalationRead({ id: E, viewer: V("pat") });
  assert.ok(read.ok);
  const item = read.actions.find((a) => a.action === A);
  assert.ok(item && item.oversight && item.oversight.state === "held");
  assert.deepEqual([item.oversight.state, item.oversight.lines.map((l) => l.line.line_id)], ["held", [line.line_id]]);
  assert.ok(read.targets);
  assert.deepEqual(read.targets.offices.map((o) => [o.entity, o.line.line_id]), [[harbour, line.line_id]]);
});

test("R14 over the real conformance (T45-23, K2852): a later act of the same office, determined compliant after the escalation opened and linked through conformance.cureLink, restores compliance (escalationEnd then asks the consequences); before the link, and for another office's compliant act never linked, COMPLIANCE_NOT_RESTORED names the standard", () => {
  const x = real();
  const { w, std, ev, input } = x;
  w.clock.now = "2026-09-28T01:00:00Z";
  const target = w.c.determine(input());
  assert.equal(target.ok, true, JSON.stringify(target).slice(0, 300));
  w.clock.now = "2026-09-28T02:00:00Z";
  const o = x.esc.escalationOpen({ reason: "Worth pursuing.", determination: target.id, author: V("pat"), viewer: V("pat") });
  assert.ok(o.ok);
  const E = o.id;
  const end = () => x.esc.escalationEnd({ id: E, author: V("pat"), viewer: V("pat") });
  /* control: another office's later act, compliant, never linked */
  w.clock.now = "2026-09-28T03:00:00Z";
  const later = w.event(ev, { date: "2026-04-01" });
  /** @param {{ role: string, body: string }} actor */
  const compliant = (actor) => input({ act: { ...input().act, event: later, actor }, standards: [{ standard: std, outcome: "compliant" }],
                                       rows: [{ ...input().rows[0], reading: "aligns" }] });
  const other = w.c.determine(compliant({ role: "City Manager", body: "City Administration" }));
  assert.equal(other.ok, true, JSON.stringify(other).slice(0, 300));
  let r = end();
  assert.ok(!r.ok);
  assert.equal(r.reason, "COMPLIANCE_NOT_RESTORED");
  /* the refusal's standards, read as the plain read reads them: promotion's step refusal, in the act's answer beside this
     module's refusal, states its members open, so the kind is left unstated until promotion states it (ARCH, PR 2039:
     a conversion leaves unstated what a provider cannot yet take) */
  assert.deepEqual(unstated(r).standards.filter((/** @type {StandardCompliance} */ s) => !s.met).map((/** @type {StandardCompliance} */ s) => s.standard), [std]);
  /* the same office's later act, compliant: not restored until a member links it as the cure */
  const cure = w.c.determine(compliant({ role: "Director of Parks", body: "Parks Department" }));
  assert.equal(cure.ok, true, JSON.stringify(cure).slice(0, 300));
  const unlinked = end();
  assert.ok(!unlinked.ok);
  assert.equal(unlinked.reason, "COMPLIANCE_NOT_RESTORED");
  const linked = w.c.cureLink({ determination: target.id, standard: std, cure: cure.id, author: V("olive"), viewer: V("olive") });
  assert.equal(linked.ok, true, JSON.stringify(linked).slice(0, 300));
  const read = x.esc.escalationRead({ id: E, viewer: V("pat") });
  assert.ok(read.ok);
  assert.equal(read.exit.compliance.state, "met", JSON.stringify(read.exit.compliance).slice(0, 400));
  assert.ok(read.exit.compliance.standards);
  const first = read.exit.compliance.standards[0];
  assert.ok(first && first.cured_by);
  assert.deepEqual(first.cured_by.map((c) => c.cure), [cure.id]);
  /* compliance restored: the end now asks the consequences, none recorded (K172) */
  r = end();
  assert.ok(!r.ok);
  assert.equal(r.reason, "CONSEQUENCES_UNDETERMINED");
});

test("R6 R30 over the real actions (T45-27, K2859): a notification action stating reply_owed: false (with its reason) never triggers 3→4 by its clock, the read saying no reply owed, and the control owing one is triggered by a recorded lack of reply; a confidential attached action (action-records' actionScope, its R5) leaves the timeline, and an escalation whose only attached action is confidential is not answered", () => {
  const x = real();
  const { w, input } = x;
  const d = x.w.c.determine(input());
  const o = x.esc.escalationOpen({ reason: "Worth pursuing.", determination: d.id, author: V("pat"), viewer: V("pat") });
  assert.ok(o.ok);
  const E = o.id;
  assert.equal(x.esc.escalationAdvance({ id: E, to: 2, reason: "Notify.", author: V("pat"), viewer: V("pat") }).ok, true);
  /** @param {string} id @param {string[]} lines */
  const md = (id, lines) => ["---", `id: ${id}`, "object_type: action", `title: ${id}`, "current_state: planned",
    'created: "2026-09-28T01:00:00Z"', 'last_updated: "2026-09-28T01:00:00Z"', "action_kind: other",
    "counterparty:", "  state: named", "  role: Director of Parks", "  body: Parks Department", "breach: true",
    "action_basis:", `  - target: ${d.id}`, "    kind: rests_on", "clock:", '  - text: "reply due"', '    description: "the reply the rule asks for"', '    date: "2026-09-20"',
    '    basis: "the rule"', "    status: pending", ...lines, "---", "", "A notice.", ""].join("\n");
  let k = 0;
  /** @param {string} id @param {string[]} lines */
  const make = (id, lines) => {
    const r = w.promotion.promote({ bundleId: id, base: null, snapKey: `20260928T010000Z_000000e${++k}`, author: V("pat"),
      viewer: V("pat"), files: [{ path: "bundle.md", text: md(id, lines) }], meta: { object_type: "action" } });
    assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500));
    return id;
  };
  const quiet = make("ACTN-2026-0011-quiet", ["reply_owed: false", 'reply_owed_reason: "a public statement, no reply sought"']);
  const quietRead = x.esc.actions.actionRead({ id: quiet, viewer: V("pat") });
  assert.ok(quietRead.ok);
  const owed = quietRead.reply_owed;
  assert.ok(owed !== null && typeof owed === "object" && !Array.isArray(owed) && "owed" in owed);
  assert.equal(owed.owed, false);
  assert.equal(x.esc.escalationAttach({ reason: "The notice.", id: E, action: quiet, author: V("pat"), viewer: V("pat") }).ok, true);
  const sent = x.esc.actions.actionCorrespond({ target: quiet, direction: "sent", at: "2026-09-02", account: "we wrote to the office",
    author: V("pat"), viewer: V("pat") });
  assert.equal(sent.ok, true, JSON.stringify(sent).slice(0, 400));
  assert.equal(x.esc.escalationAdvance({ id: E, to: 3, reason: "Sent.", author: V("pat"), viewer: V("pat") }).ok, true);
  const late = Date.parse("2026-12-01T00:00:00Z");
  let r = x.esc.escalationRead({ id: E, nowMs: late, viewer: V("pat") });
  assert.ok(r.ok);
  const quietEdge = r.triggers.find((t) => t.to === 4);
  assert.ok(quietEdge);
  assert.equal(quietEdge.met, false);
  assert.deepEqual(r.notes.map((n) => [n.action, n.reply_owed]), [[quiet, false]]);
  /* R30: the attachment is answered; once the action is confidential it is not, and the escalation (its only attached
     action confidential) is not answered at all */
  const set = x.w.c.determinationRead({ id: d.id, viewer: V("pat") }).act.event;
  const items = () => { const t = x.esc.timelineSource({ set: [set], viewer: V("pat") }); assert.ok("items" in t); return t.items; };
  assert.ok(items().some((i) => i.kind === "attach"), JSON.stringify(items()).slice(0, 300));
  /* the scope is action-records' act (its R5; the split map §5, N961), reached through actions' getter (§3), read back
     through actions.actionRead */
  const scoped = x.esc.actions.records.actionScope({ target: quiet, confidential: true, reason: "Counsel asked us to keep it in the group.",
    author: V("pat"), viewer: V("pat") });
  assert.equal(scoped.ok, true, JSON.stringify(scoped).slice(0, 400));
  assert.deepEqual(items(), []);
  /* control: an action owing a reply */
  const y = real();
  const d2 = y.w.c.determine(y.input());
  const o2 = y.esc.escalationOpen({ reason: "Worth pursuing.", determination: d2.id, author: V("pat"), viewer: V("pat") });
  assert.ok(o2.ok);
  const E2 = o2.id;
  y.esc.escalationAdvance({ id: E2, to: 2, reason: "Notify.", author: V("pat"), viewer: V("pat") });
  /** @param {string} id */
  const md2 = (id) => md(id, []).replaceAll(d.id, d2.id);
  const p = y.w.promotion.promote({ bundleId: "ACTN-2026-0012-owed", base: null, snapKey: "20260928T010000Z_000000f1", author: V("pat"),
    viewer: V("pat"), files: [{ path: "bundle.md", text: md2("ACTN-2026-0012-owed") }], meta: { object_type: "action" } });
  assert.equal(p.ok, true, JSON.stringify(p).slice(0, 400));
  y.esc.escalationAttach({ reason: "The notice.", id: E2, action: "ACTN-2026-0012-owed", author: V("pat"), viewer: V("pat") });
  y.esc.actions.actionCorrespond({ target: "ACTN-2026-0012-owed", direction: "sent", at: "2026-09-02", account: "we wrote to the office",
    author: V("pat"), viewer: V("pat") });
  y.esc.escalationAdvance({ id: E2, to: 3, reason: "Sent.", author: V("pat"), viewer: V("pat") });
  /* this scene holds no zone for the office's local day, so the owed action's clock reads undetermined, never "no reply
     owed"; a recorded lack of a reply triggers on it (on the quiet one actions refuses it, NO_REPLY_OWED) */
  r = y.esc.escalationRead({ id: E2, nowMs: late, viewer: V("pat") });
  assert.ok(r.ok);
  const note = r.notes[0];
  assert.ok(note);
  assert.equal(note.reply_owed, undefined);
  assert.doesNotMatch(note.says, /no reply owed/);
  const none = y.esc.actions.actionCorrespond({ target: "ACTN-2026-0012-owed", direction: "no_response", at: "2026-09-25",
    account: "nothing came back", author: V("pat"), viewer: V("pat") });
  assert.equal(none.ok, true, JSON.stringify(none).slice(0, 400));
  r = y.esc.escalationRead({ id: E2, nowMs: late, viewer: V("pat") });
  assert.ok(r.ok);
  const owedEdge = r.triggers.find((t) => t.to === 4);
  assert.ok(owedEdge);
  assert.equal(owedEdge.met, true, JSON.stringify(r.triggers));
});
