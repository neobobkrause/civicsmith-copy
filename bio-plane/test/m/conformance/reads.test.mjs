/* conformance: the reads (R9–R11), their visibility (R15), and the ops that route to the module's services. Every test
   drives `conformance` at its interface over the real modules it uses (./fixture.mjs). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { scene, V, U, MACHINE, F, DOC, unstated } from "./fixture.mjs";
import { Conformance, CONFORMANCE_CHECKS, DETERMINATIONS_PAGE_MAX, FLAG_SAYS,
         noSuchDetermination } from "../../../src/conformance/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { DeterminationInput } from "../../../src/conformance/index.mjs" */

/** This module's rows, by code. @type {Map<string, {check: string}>} */
const ROWS = new Map(Object.entries(CONFORMANCE_CHECKS));
/** Asserts `r` is the refusal `code`, with its row's number where `code` is this module's.
 *  @param {{ok: boolean, reason?: unknown, check?: unknown}} r @param {string} code */
const refused = (r, code) => {
  assert.equal(r.ok, false, `expected ${code}, got ${JSON.stringify(r).slice(0, 300)}`);
  assert.equal(r.reason, code);
  const row = ROWS.get(code);
  if (row) assert.equal(r.check, row.check);
};
/** `fn`'s answer, asserting the read wrote nothing. @template T @param {{ snapshot(tables?: readonly unknown[] | null): unknown }} w @param {() => T} fn @returns {T} */
const quiet = (w, fn) => { const before = w.snapshot(); const r = fn(); assert.deepEqual(w.snapshot(), before, "a read writes nothing"); return r; };

test("R9 R19 R25: determinationRead answers R1's fields, the act's event with who took part, the per-standard outcomes, each finding's pinned edition with its frozen pair beside its live pair per axis (never composed), the author and time, the links and R10's flag", () => {
  const { w, proj, pin, std, ev, act, signer, input } = scene();
  const d = w.c.determine(input({ questions: [{ question: "Was a sign posted?" }] }));
  const r = quiet(w, () => w.c.determinationRead({ id: d.id, viewer: V("pat") }));
  assert.equal(r.ok, true);
  assert.deepEqual([r.id, r.project, r.author, r.at, r.supersedes, r.superseded_by, r.live, r.basis_changed],
    [d.id, proj, V("olive"), "2026-09-28T01:00:00Z", null, null, true, null]);
  /* the one shape (K248): exactly these keys, which consequences, actions, filings and escalation read */
  /* (T45) with R37's `cured_by` and `cures`; a determination that is not void carries no `void` key (R33) */
  assert.deepEqual(Object.keys(r).sort(), ["act", "at", "author", "basis_changed", "cause", "cause_says", "cured_by", "cures",
    "event", "findings", "id", "live", "ok", "outcomes", "outcomes_differ", "outcomes_differ_says", "project", "proposal",
    "questions", "reason", "standards", "superseded_by", "supersedes"]);
  /* N345: no cause stated reads "cause not established" (R22); one standard, so the outcomes do not differ (R9) */
  assert.deepEqual([r.cause, r.cause_says, r.outcomes_differ, r.outcomes_differ_says],
    [null, word("conformance.cause_established"), false, null]);
  assert.deepEqual(r.outcomes, [{ standard: std, outcome: "noncompliant" }]);
  assert.deepEqual(r.act, { id: act, event: act,
    actor: { role: "Director of Parks", body: "Parks Department", entity_id: null,
             entity_why: word("conformance.office_entity_held") },
    evidence: [ev.content], when: { start: "2026-03-02T00:00:00Z", end: "2026-03-03T00:00:00Z", precision: "day", zone: "UTC",
                                    value: "2026-03-02" } });
  /* R25: the act's event as events reads it, and the signer beside it as who took part, never the actor */
  assert.deepEqual([r.event.id, r.event.kind, r.event.when.value], [act, "order", "2026-03-02"]);
  assert.equal(r.event.attestations.length, 1);
  assert.deepEqual(r.event.participants.map((p) => [p.entity_id, p.role, p.attestation.attestation_id]),
    [[signer, "signatory", r.event.attestations[0].attestation_id]]);
  assert.match(r.event.participants_say, /never the actor/);
  assert.equal(JSON.stringify(r.act).includes(signer), false, "the person is never the actor");
  /* R27: the standard binds the act's body (Parks Department issued it), read from standards and labelled so */
  assert.deepEqual(r.standards, [{ standard: std, outcome: "noncompliant", in_force: "in_force", in_force_why: null,
    body: "Parks Department", binds: true, binds_why: "Parks Department issued it, and it is in force on 2026-03-02",
    binds_rests_on: [{ issuer: "Parks Department" }], label: "Standard · binds Parks Department",
    rows: [{ requires: "thirty days' public notice before a closure", did: "closed with no notice", reading: "diverges",
             content: [ev.content] }], disagreement: null }]);
  const [f] = r.findings;
  assert.deepEqual([f.finding, f.case, f.edition, f.version_sha, f.role], [F, "CASE-2026-0001", 1, pin, "load_bearing"]);
  assert.deepEqual(f.basis, { kind: "published", case: "CASE-2026-0001", edition: 1 });
  assert.deepEqual(f.frozen, { capture: { state: "graded", grade: "B" }, connection: { state: "graded", grade: "C" }, testimony: null });
  const live = unstated(w.strength.inquiryStrength({ id: F, viewer: V("pat") }));
  assert.deepEqual(f.live, { capture: { state: live.capture.state, grade: live.capture.grade },
    connection: { state: live.connection.state, grade: live.connection.grade },
    testimony: { state: live.testimony.state, grade: live.testimony.grade } });
  for (const k of ["strength", "grade", "score", "overall", "composed"]) { assert.equal(k in f, false, k); assert.equal(k in r, false, k); }
  assert.deepEqual(r.questions.map((q) => [q.question, q.opened]), [["Was a sign posted?", true]]);
  /* absent and unseen alike: NO_SUCH_DETERMINATION, one answer */
  /** @type {Array<[string | null, string]>} */
  const unseen = [["CONF-2026-0099-determination", V("pat")], [d.id, V("quinn")], [d.id, "nobody"], [null, V("pat")]];
  for (const [id, viewer] of unseen)
    refused(w.c.determinationRead({ id, viewer }), "NO_SUCH_DETERMINATION");
  const a = w.c.determinationRead({ id: "CONF-2026-0099-determination", viewer: V("quinn") });
  const b = w.c.determinationRead({ id: d.id, viewer: V("quinn") });
  assert.deepEqual(a, noSuchDetermination("CONF-2026-0099-determination"), "R19: answered through noSuchDetermination");
  assert.deepEqual(b, noSuchDetermination(d.id));
  assert.deepEqual({ ...a, determination: null }, { ...b, determination: null });
  /* a machine credential sees it; an administrator or the founder neither invited nor joined to this hidden project sees
     it only at EXISTENCE (D54), which never widens a read of what is inside it: answered as absent */
  assert.equal(w.c.determinationRead({ id: d.id, viewer: MACHINE }).ok, true);
  for (const viewer of [V("ron"), "admin", "member:admin"]) {
    assert.equal(w.membership.sight(proj, viewer), "existence", viewer);
    assert.deepEqual(w.c.determinationRead({ id: d.id, viewer }), noSuchDetermination(d.id), viewer);
  }
  /* the negative control: invited, the administrator sees the project whole and reads it */
  w.membership.projectInvite({ projectId: proj, handle: "h_ron", by: "olive", viewer: V("olive") });
  assert.equal(w.c.determinationRead({ id: d.id, viewer: V("ron") }).ok, true);
});

/** A Conformance over the scene's modules whose sight withholds what `hidden(id, viewer)` names (membership R43 shows every
   non-project bundle to a member, so these arms are reached through a sight rule given as this module's membership).
   @param {World} w @param {(id: string, viewer: unknown) => boolean} hidden @returns {Conformance} */
const withholding = (w, hidden) => new Conformance({ storage: w.st, record: w.record, promotion: w.promotion, host: w.host,
  membership: new Proxy(w.membership, { get: (t, p) => (p === "inSight"
    ? /** @param {string} id @param {unknown} viewer */ (id, viewer) => (hidden(id, viewer) ? false : t.inSight(id, viewer))
    : typeof t[p] === "function" ? t[p].bind(t) : t[p]) }),
  content: w.content, inquiry: w.k, strength: w.strength, reevaluation: w.reevaluation, publication: w.publication,
  standards: w.standards, now: () => w.clock.now });

test("R9 R11 R24: a finding or standard the viewer may not see is withheld whole, with its outcome, rows and disagreement, and the read and each R11 item state out_of_view: true (no id, no placeholder, no count); a viewer who sees all is answered as before", () => {
  const { w, std, input } = scene();
  const d = w.c.determine(input());
  const c = withholding(w, (id, viewer) => (id === F || id === std) && viewer === V("pat"));
  const r = c.determinationRead({ id: d.id, viewer: V("pat") });
  const item = c.determinationsFor({ viewer: V("pat") }).items[0];
  assert.deepEqual([r.findings, r.outcomes, r.standards, r.out_of_view], [[], [], [], true]);
  assert.deepEqual([item.findings, item.outcomes, item.out_of_view], [[], [], true]);
  for (const a of [r, item]) {
    const s = JSON.stringify(a);
    for (const gone of [F, std, "an object you may not see"]) assert.equal(s.includes(gone), false, gone);
  }
  /* what is authored on the determination stands: the act, author, time, links, live and outcomes_differ */
  const full = w.c.determinationRead({ id: d.id, viewer: V("olive") });
  for (const k of ["act", "author", "at", "supersedes", "superseded_by", "live", "outcomes_differ", "cause_says"])
    assert.deepEqual(r[k], full[k], k);
  /* the negative control: olive sees all, gets no out_of_view key and today's answer */
  for (const a of [c.determinationRead({ id: d.id, viewer: V("olive") }), full]) {
    assert.equal("out_of_view" in a, false);
    assert.deepEqual(a.outcomes, [{ standard: std, outcome: "noncompliant" }]);
    assert.deepEqual(a.findings.map((f) => f.finding), [F]);
  }
  assert.deepEqual(c.determinationRead({ id: d.id, viewer: V("olive") }), full);
  assert.equal("out_of_view" in c.determinationsFor({ viewer: V("olive") }).items[0], false);
});

test("R11 R24: determinationsFor states out_of_view on the item that withheld something, never on the page", () => {
  const { w, std, input } = scene();
  const second = w.standard("Parks Code 12.08.040", { period: { from: "2020-01-01", to: "2030-12-31" } });
  const a = w.c.determine(input());
  const b = w.c.determine(input({ standards: [{ standard: second, outcome: "compliant" }],
    rows: [{ standard: second, requires: "a sign", did: "a sign", reading: "aligns" }] }));
  const c = withholding(w, (id, viewer) => id === std && viewer === V("pat"));
  const page = c.determinationsFor({ viewer: V("pat") });
  assert.deepEqual(Object.keys(page).sort(), ["cursor", "items", "limit", "ok", "truncated"]);
  assert.deepEqual(page.items.map((i) => [i.id, i.out_of_view, i.outcomes.length]), [[a.id, true, 0], [b.id, undefined, 1]]);
  assert.equal("out_of_view" in page.items[1], false);
  /* each item is still a subset of determinationRead's shape */
  const read = c.determinationRead({ id: a.id, viewer: V("pat") });
  assert.deepEqual([read.out_of_view, read.outcomes, read.outcomes_differ], [true, [], false]);
});

test("R6 R9 R24: a question whose inquiry the viewer may not see keeps its question and opened, and loses its inquiry key; the read states out_of_view: true", () => {
  const { w, std, input } = scene();
  const d = w.c.determine(input({ standards: [{ standard: std, outcome: "unclear" }],
                                  questions: [{ question: "Was a sign posted?" }] }));
  const opened = d.questions[0].inquiry;
  assert.ok(opened);
  const c = withholding(w, (id, viewer) => id === opened && viewer === V("pat"));
  const r = c.determinationRead({ id: d.id, viewer: V("pat") });
  assert.deepEqual([r.questions, r.out_of_view], [[{ question: "Was a sign posted?", opened: true }], true]);
  assert.equal(JSON.stringify(r).includes(opened), false);
  const o = c.determinationRead({ id: d.id, viewer: V("olive") });
  assert.deepEqual([o.questions, "out_of_view" in o], [[{ question: "Was a sign posted?", inquiry: opened, opened: true }], false]);
});

test("R10 R24: a pinned finding hidden from the viewer and reopened: its cause is withheld with it, the read holds no trace of it and states out_of_view: true; basis_changed stands while another cause is left", () => {
  const { w, proj, input } = scene();
  const G = "INQ-2026-0300-deferred";
  w.inquiry(G, { state: "deferred", disposition: '"waiting on the minutes"', legs: [{ target: DOC }] });
  w.publish(G, proj, { caseId: "CASE-2026-0004" });
  const d = w.c.determine(input({ findings: [F, G] }));
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  const re = w.promotion.reopen({ target: G, reason: "the minutes arrived", viewer: V("olive"), author: V("olive") });
  assert.equal(re.ok, true, JSON.stringify(re).slice(0, 300));
  const c = withholding(w, (id, viewer) => id === G && viewer === V("pat"));
  const pat = c.determinationRead({ id: d.id, viewer: V("pat") });
  const olive = c.determinationRead({ id: d.id, viewer: V("olive") });
  assert.deepEqual(olive.basis_changed.causes.map((x) => `${x.kind}:${x.subject}:${x.source}`), [`finding:${G}:reopened`]);
  assert.equal("out_of_view" in olive, false);
  assert.deepEqual([pat.basis_changed, pat.findings.map((f) => f.finding), pat.out_of_view], [null, [F], true]);
  assert.equal(JSON.stringify(pat).includes(G), false);
  /* a cause pat may see stands beside the withheld one: basis_changed stands, naming only it */
  w.inquiry(F, { legs: [{ target: DOC }], question: "Revised?" });
  w.publish(F, proj, { edition: 2 });
  const later = c.determinationRead({ id: d.id, viewer: V("pat") });
  assert.deepEqual(later.basis_changed.causes.map((x) => `${x.kind}:${x.subject}:${x.source}`), [`finding:${F}:edition`]);
  assert.equal(later.out_of_view, true);
  assert.equal(JSON.stringify(later).includes(G), false);
  assert.deepEqual(c.determinationRead({ id: d.id, viewer: V("olive") }).basis_changed.causes
    .map((x) => `${x.kind}:${x.subject}:${x.source}`).sort(), [`finding:${F}:edition`, `finding:${G}:reopened`]);
});

test("R10 R24: a standard superseded by one the viewer may not see keeps its cause without the detail naming it; a passage cause the viewer may not see is withheld; each states out_of_view: true", () => {
  const { w, std, ev, input } = scene();
  w.at(ev.cap.sha, "ex.org/notice", "2026-09-01T00:00:00Z");
  const d = w.c.determine(input());
  const next = w.standard("Parks Code 12.08.030 (amended)", { period: { from: "2026-06-01", to: "2030-12-31" }, supersedes: std });
  const [b] = w.doc("INFO-2026-0500-notice2", [w.cap("INFO-2026-0500-notice2-0", "newer bytes")]);
  w.read(b.sha, [U(0, "page one"), U(1, "something else entirely")]);
  w.at(b.sha, "ex.org/notice", "2026-09-20T00:00:00Z");
  const full = w.c.determinationRead({ id: d.id, viewer: V("pat") });
  assert.deepEqual(full.basis_changed.causes.map((x) => `${x.kind}:${x.subject}`).sort(),
                   [`passage:${ev.content}`, `standard:${std}`].sort());
  assert.match(full.basis_changed.causes.find((x) => x.kind === "standard").detail, new RegExp(next));
  const c = withholding(w, (id, viewer) => (id === next || id === DOC) && viewer === V("pat"));
  const r = c.determinationRead({ id: d.id, viewer: V("pat") });
  const [only] = r.basis_changed.causes;
  assert.deepEqual([r.basis_changed.causes.length, only.kind, only.subject, "detail" in only, r.out_of_view],
                   [1, "standard", std, false, true]);
  /* the act's and the row's evidence, a passage of the hidden document, leave their lists */
  assert.deepEqual([r.act.evidence, r.standards[0].rows[0].content], [[], []]);
  for (const gone of [next, ev.content, DOC]) assert.equal(JSON.stringify(r).includes(gone), false, gone);
  assert.deepEqual(c.determinationRead({ id: d.id, viewer: V("olive") }), w.c.determinationRead({ id: d.id, viewer: V("olive") }));
});

test("R10: flagged basis_changed, naming each cause (a finding reopened, superseded or published in a later edition; a standard superseded; a newer capture of a text or evidence passage that does not carry it); the determination and its outcome do not change", () => {
  const { w, proj, std, ev, input } = scene();
  /* the evidence and the standard's text each held at an address, so a newer capture can be told */
  w.at(ev.cap.sha, "ex.org/notice", "2026-09-01T00:00:00Z");
  const t = w.evidence("INFO-2026-0200-code", "the code requires thirty days");
  w.at(t.cap.sha, "ex.org/code", "2026-09-01T00:00:00Z");
  const coded = w.standard("Parks Code 12.08.050", { period: { from: "2020-01-01", to: "2030-12-31" }, text: t.content });
  /* a finding at a disposition, published, so it can be reopened */
  const G = "INQ-2026-0300-deferred";
  w.inquiry(G, { state: "deferred", disposition: '"waiting on the minutes"', legs: [{ target: DOC }] });
  w.publish(G, proj, { caseId: "CASE-2026-0004" });
  const d = w.c.determine(input({ findings: [F, G],
    standards: [{ standard: std, outcome: "noncompliant" }, { standard: coded, outcome: "noncompliant" }],
    rows: [...input().rows, { standard: coded, requires: "thirty days", did: "none", reading: "diverges" }] }));
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  const control = w.c.determine(input());
  assert.equal(d.basis_changed, null);
  const docBefore = w.text(d.id);
  const causes = () => w.c.determinationRead({ id: d.id, viewer: V("olive") }).basis_changed.causes
    .map((c) => `${c.kind}:${c.subject}:${c.source}`).sort();
  /* a finding reopened: reevaluation tells this module (its R8), and the record answers it too */
  const re = w.promotion.reopen({ target: G, reason: "the minutes arrived", viewer: V("olive"), author: V("olive") });
  assert.equal(re.ok, true, JSON.stringify(re).slice(0, 300));
  assert.deepEqual(causes(), [`finding:${G}:reopened`]);
  assert.equal(w.row(`SELECT COUNT(*) AS n FROM determination_flags WHERE determination_id=? AND subject=?`, d.id, G).n, 1,
    "reevaluation's notice is recorded");
  /* a finding published in a later edition of its case */
  w.inquiry(F, { legs: [{ target: DOC }], question: "Revised?" });
  w.publish(F, proj, { edition: 2 });
  /* a finding superseded: the reopened finding (no longer a case member at its current version, inquiry R35) divided by
     a member through inquiry's own act (its R23–R26), whose children supersede it (its R16) */
  const div = w.k.divide({ target: G, reason: "it was two questions", viewer: V("olive"), author: V("olive"),
    children: [{ id: "INQ-2026-0400-child", question: "Was the notice posted?", legs: [0] },
               { id: "INQ-2026-0401-child", question: "Was it posted thirty days ahead?", legs: [0] }] });
  assert.equal(div.ok, true, JSON.stringify(div).slice(0, 300));
  assert.deepEqual(w.k.supersededBy(G), ["INQ-2026-0400-child", "INQ-2026-0401-child"]);
  /* a standard superseded */
  w.standard("Parks Code 12.08.030 (amended)", { period: { from: "2026-06-01", to: "2030-12-31" }, supersedes: std });
  /* a newer capture of the act's evidence and of the standard's text, neither carrying the passage */
  /** @type {Array<[string, string]>} */
  const newer = [["ex.org/notice", "INFO-2026-0500-notice2"], ["ex.org/code", "INFO-2026-0501-code2"]];
  for (const [addr, id] of newer) {
    const [b] = w.doc(id, [w.cap(`${id}-0`, `newer bytes of ${addr}`)]);
    w.read(b.sha, [U(0, "page one"), U(1, "something else entirely")]);
    w.at(b.sha, addr, "2026-09-20T00:00:00Z");
  }
  assert.deepEqual(causes(), [`finding:${F}:edition`, `finding:${G}:reopened`, `finding:${G}:superseded`,
    `passage:${ev.content}:newer_capture`, `passage:${t.content}:newer_capture`, `standard:${std}:superseded`].sort());
  const r = w.c.determinationRead({ id: d.id, viewer: V("olive") });
  assert.equal(r.basis_changed.says, FLAG_SAYS);
  assert.ok(r.basis_changed.causes.every((c) => typeof c.detail === "string" && c.detail));
  assert.equal(r.basis_changed.causes.find((c) => c.kind === "passage").affects, "affected");
  /* a notice only: the determination, its outcomes and its pins are as recorded */
  assert.deepEqual(r.standards.map((s) => s.outcome), ["noncompliant", "noncompliant"]);
  assert.deepEqual(r.findings.map((f) => f.edition), [1, 1]);
  assert.equal(w.text(d.id), docBefore);
  assert.equal(unstated(w.record.head(d.id)).rowVersion, 1);
  assert.equal(r.live, true);
  /* a determination resting on none of it is flagged only for what it rests on */
  assert.deepEqual(w.c.determinationRead({ id: control.id, viewer: V("olive") }).basis_changed.causes
    .map((c) => `${c.kind}:${c.subject}:${c.source}`).sort(),
    [`finding:${F}:edition`, `passage:${ev.content}:newer_capture`, `standard:${std}:superseded`].sort());
});

test("R10: reevaluation's notice is recorded once per cause, and one that names nothing this module holds flags nothing", () => {
  const { w, input } = scene();
  const d = w.c.determine(input());
  const e = { kind: "finding", subject: F, source: "supersession", since: "2026-09-28T02:00:00Z", detail: "moved", dependents: [] };
  assert.deepEqual(w.c.basisChanged(e), { flagged: 1 });
  w.c.basisChanged(e);
  assert.equal(w.count("determination_flags"), 1);
  assert.deepEqual(w.c.basisChanged({ ...e, subject: "INQ-2026-0099-none" }), { flagged: 0 });
  assert.deepEqual(w.c.basisChanged({ kind: "passage", subject: "a".repeat(64), affects: "affected" }), { flagged: 0 });
  assert.deepEqual(w.c.basisChanged({ kind: "passage", subject: input().act.evidence[0], affects: "unaffected" }), { flagged: 0 });
  assert.deepEqual(w.c.basisChanged({ kind: "passage", subject: input().act.evidence[0], affects: "affected" }), { flagged: 1 });
  assert.deepEqual(w.c.basisChanged(null), { flagged: 0 });
  const r = w.c.determinationRead({ id: d.id, viewer: V("olive") });
  /* reevaluation's `supersession` is read in this module's word for it, `superseded`, so one cause is named once (the
     R10 test above: a real division, told and read); the notice is stored as it was told */
  assert.deepEqual(r.basis_changed.causes.map((c) => [c.kind, c.source]).sort(), [["finding", "superseded"], ["passage", "newer_capture"]]);
  assert.equal(w.row(`SELECT source FROM determination_flags WHERE kind='finding'`).source, "supersession");
});

test("R11 R15: determinationsFor lists at most 200 a page in id order (a lower limit honoured, a higher not), truncated by reading one past, with its filters, and only determinations in projects the viewer sees", () => {
  const { w, proj, std, ev, input } = scene();
  const second = w.standard("Parks Code 12.08.040", { period: { from: "2020-01-01", to: "2030-12-31" } });
  const a = w.c.determine(input());
  const b = w.c.determine(input({ supersedes: a.id, reason: "restated",
    standards: [{ standard: second, outcome: "compliant" }],
    rows: [{ standard: second, requires: "a sign", did: "a sign", reading: "aligns" }] }));
  const c = w.c.determine(input({ act: { ...input().act, event: w.event(ev) }, standards: [{ standard: std, outcome: "unclear" }],
                                  questions: [{ question: "Q?" }] }));
  const ids = (x) => x.items.map((i) => i.id);
  const all = quiet(w, () => w.c.determinationsFor({ viewer: V("pat") }));
  assert.deepEqual([ids(all), all.truncated, all.limit, all.cursor], [[a.id, b.id, c.id], false, DETERMINATIONS_PAGE_MAX, null]);
  assert.deepEqual(all.items[0], { id: a.id, project: proj, act: a.act, outcomes: [{ standard: std, outcome: "noncompliant" }],
    findings: [{ finding: F, case: "CASE-2026-0001", edition: 1, version_sha: a.findings[0].version_sha, role: "load_bearing" }],
    author: V("olive"), at: a.at, supersedes: null, superseded_by: b.id, live: false });
  /* each item is a subset of determinationRead's one shape */
  const read = w.c.determinationRead({ id: a.id, viewer: V("pat") });
  for (const [k, v] of Object.entries(all.items[0]))
    if (k === "findings") assert.deepEqual(v, read.findings.map(({ finding, case: c, edition, version_sha, role }) =>
      ({ finding, case: c, edition, version_sha, role })));
    else assert.deepEqual(v, read[k], k);
  assert.deepEqual(ids(w.c.determinationsFor({ live: true, viewer: V("pat") })), [b.id, c.id]);
  assert.deepEqual(ids(w.c.determinationsFor({ act: a.act.id, viewer: V("pat") })), [a.id, b.id]);
  assert.deepEqual(ids(w.c.determinationsFor({ standard: second, viewer: V("pat") })), [b.id]);
  assert.deepEqual(ids(w.c.determinationsFor({ outcome: "unclear", viewer: V("pat") })), [c.id]);
  assert.deepEqual(ids(w.c.determinationsFor({ finding: F, viewer: V("pat") })), [a.id, b.id, c.id]);
  assert.deepEqual(ids(w.c.determinationsFor({ finding: DOC, viewer: V("pat") })), []);
  assert.deepEqual(ids(w.c.determinationsFor({ project: proj, viewer: V("pat") })), [a.id, b.id, c.id]);
  /* a lower limit honoured, the cursor continues */
  const p1 = w.c.determinationsFor({ limit: 2, viewer: V("pat") });
  assert.deepEqual([ids(p1), p1.truncated, p1.cursor, p1.limit], [[a.id, b.id], true, b.id, 2]);
  assert.deepEqual(ids(w.c.determinationsFor({ limit: 2, after: p1.cursor, viewer: V("pat") })), [c.id]);
  /* R15: an outsider sees none; naming the project answers as membership says */
  assert.deepEqual(ids(w.c.determinationsFor({ viewer: V("quinn") })), []);
  assert.deepEqual(ids(w.c.determinationsFor({ viewer: "nobody" })), []);
  refused(w.c.determinationsFor({ project: proj, viewer: V("quinn") }), "NO_SUCH_PROJECT");
  refused(w.c.determinationsFor({ project: "PROJ-2026-9999-none", viewer: V("pat") }), "NO_SUCH_PROJECT");
  /* D54: an administrator or the founder neither invited nor joined sees this hidden project only at EXISTENCE: none of
     its determinations is listed, and naming it answers membership's existence refusal */
  for (const viewer of [V("ron"), "admin"]) {
    assert.deepEqual(ids(w.c.determinationsFor({ viewer })), [], viewer);
    refused(w.c.determinationsFor({ project: proj, viewer }), "PROJECT_SEEN_NOT_A_PARTICIPANT");
  }
  /* the cap: 200 a page whatever limit is asked; the 201st is behind the cursor */
  for (let i = 0; i < DETERMINATIONS_PAGE_MAX; i++)
    w.st.sql.exec(`INSERT INTO determinations (determination_id, project_id, act_id, act_description, act_role, act_body,
                     act_evidence, author, at) VALUES (?,?,?,?,?,?,?,?,?)`,
                  `CONF-2027-${String(i).padStart(4, "0")}-determination`, proj, "ACT-2027-0001", "d", "r", "b", "[]",
                  V("olive"), "2027-01-01T00:00:00Z");
  for (const limit of [undefined, 500, 201]) {
    const page = w.c.determinationsFor({ limit, viewer: V("pat") });
    assert.deepEqual([page.items.length, page.truncated, page.limit], [DETERMINATIONS_PAGE_MAX, true, DETERMINATIONS_PAGE_MAX]);
  }
  const rest = w.c.determinationsFor({ after: w.c.determinationsFor({ viewer: V("pat") }).cursor, viewer: V("pat") });
  assert.deepEqual([rest.items.length, rest.truncated], [3, false]);
});

test("R15: every read answers a determination in a project the viewer may not see as an absent one; a hidden project's determinations reach nobody outside it", () => {
  const { w, input } = scene();
  const d = w.c.determine(input());
  const hidden = w.project("Hidden", "olive");
  w.join(hidden, "olive", "pat");
  const H = "INQ-2026-0600-hidden";
  w.inquiry(H);
  w.publish(H, hidden, { caseId: "CASE-2026-0006" });
  const h = w.c.determine(input({ project: hidden, findings: [H] }));
  assert.equal(h.ok, true, JSON.stringify(h).slice(0, 200));
  for (const viewer of [V("quinn"), V("sam"), "nobody", "", null]) {
    for (const id of [d.id, h.id]) refused(w.c.determinationRead({ id, viewer }), "NO_SUCH_DETERMINATION");
    assert.deepEqual(w.c.determinationsFor({ viewer }).items, []);
  }
  /* pat is in both, olive owns both; a machine sees every one */
  for (const viewer of [V("pat"), V("olive"), MACHINE])
    assert.deepEqual(w.c.determinationsFor({ viewer }).items.map((i) => i.id), [d.id, h.id]);
  /* participation, not the determination's author, decides: a member who leaves the project entirely loses sight */
  w.membership.projectRemove({ projectId: hidden, handle: "h_pat", by: "olive", comment: "left", viewer: V("olive") });
  refused(w.c.determinationRead({ id: h.id, viewer: V("pat") }), "NO_SUCH_DETERMINATION");
  assert.deepEqual(w.c.determinationsFor({ viewer: V("pat") }).items.map((i) => i.id), [d.id]);
});

test("R9 R11 R12 R15 (D54): an administrator or the founder neither invited nor joined to a hidden project reads none of its determinations or comparisons; at a discoverable project, or invited, they read them whole (negative control)", () => {
  const { w, proj, input } = scene();
  const d = w.c.determine(input());
  const p = w.c.comparisonPropose({ project: proj, act: input().act, standards: [], rows: [], proposer: V("olive"), viewer: V("olive") });
  assert.equal(p.ok, true, JSON.stringify(p).slice(0, 300));
  /* a discoverable project with its own determination */
  const open = w.project("Open", "olive", { visibility: "discoverable" });
  const O = "INQ-2026-0620-open";
  w.inquiry(O, { legs: [{ target: DOC }] });
  w.publish(O, open, { caseId: "CASE-2026-0009" });
  const o = w.c.determine(input({ project: open, findings: [O] }));
  assert.equal(o.ok, true, JSON.stringify(o).slice(0, 300));
  const ids = (x) => x.items.map((i) => i.id);
  for (const viewer of [V("ron"), "admin", "member:admin"]) {
    assert.deepEqual([w.membership.sight(proj, viewer), w.membership.sight(open, viewer)], ["existence", "full"], viewer);
    const r = quiet(w, () => w.c.determinationRead({ id: d.id, viewer }));
    assert.deepEqual(r, noSuchDetermination(d.id), viewer);
    assert.equal(JSON.stringify(r).includes(proj), false, "not even the project is named by the read");
    assert.equal(w.c.comparisonRead({ id: p.proposal.id, viewer }).ok, false, viewer);
    assert.deepEqual(ids(w.c.determinationsFor({ viewer })), [o.id], viewer);
    assert.deepEqual(ids(w.c.determinationsFor({ act: d.act.id, viewer })), [o.id], viewer);
    /* the controls: at the discoverable project the determination reads whole */
    const whole = w.c.determinationRead({ id: o.id, viewer });
    assert.deepEqual([whole.ok, whole.project, whole.findings.map((f) => f.finding)], [true, open, [O]], viewer);
  }
  /* invited, the administrator sees the hidden project whole and reads both; the founder, not invited, still does not */
  w.membership.projectInvite({ projectId: proj, handle: "h_ron", by: "olive", viewer: V("olive") });
  assert.equal(w.c.determinationRead({ id: d.id, viewer: V("ron") }).ok, true);
  assert.equal(w.c.comparisonRead({ id: p.proposal.id, viewer: V("ron") }).ok, true);
  assert.deepEqual(ids(w.c.determinationsFor({ viewer: V("ron") })), [d.id, o.id]);
  assert.deepEqual(ids(w.c.determinationsFor({ viewer: "admin" })), [o.id]);
});

test("R1 R9 R11 R12 R18 R21: the ops route to the services, and the author, proposer and viewer are the control plane's stamps, never the body's", () => {
  const { w, proj, input } = scene();
  /** @type {DeterminationInput} */
  const body = { ...input(), author: V("pat"), viewer: V("pat") };
  delete body.author;
  const machineBody = { ...body, author: V("olive") };
  refused(w.op("determine", { author: MACHINE, viewer: MACHINE }, machineBody), "MACHINE_CANNOT_DETERMINE");
  const d = w.op("determine", { author: V("olive"), viewer: V("olive") }, { ...body, author: MACHINE });
  assert.deepEqual([d.ok, d.author], [true, V("olive")]);
  assert.equal(w.op("determination", { id: d.id, viewer: V("pat") }).id, d.id);
  refused(w.op("determination", { id: d.id, viewer: V("quinn") }), "NO_SUCH_DETERMINATION");
  assert.deepEqual(w.op("determinations", { project: proj, live: "true", viewer: V("pat") }).items.map((i) => i.id), [d.id]);
  const p = w.op("comparisonpropose", { author: MACHINE, viewer: MACHINE },
                 { project: proj, act: input().act, proposer: V("olive"), rows: [], standards: [] });
  assert.deepEqual([p.ok, p.proposal.proposer, p.proposal.machine_work], [true, MACHINE, true]);
  assert.equal(w.op("comparison", { id: p.proposal.id, viewer: V("pat") }).proposal.id, p.proposal.id);
  /* R21 (N345): comparisonfacts, the viewer the control plane's stamp; the body's viewer never wins */
  const x = w.contradicted();
  const f = w.op("comparisonfacts", { viewer: V("pat") }, { contradiction: x.inquiry, standardSide: "b", viewer: "nobody" });
  assert.deepEqual([f.ok, f.contradiction, f.standard_side], [true, x.inquiry, "b"]);
  refused(w.op("comparisonfacts", { viewer: "nobody" }, { contradiction: x.inquiry, standardSide: "b", viewer: V("pat") }),
          "NO_SUCH_CONTRADICTION_INQUIRY");
  assert.equal(w.op("comparisonfacts", { viewer: V("pat"), contradiction: x.inquiry, standardSide: "a" }).standard_side, "a");
});

test("R12 R24: comparisonRead withholds whole a standard the viewer may not see, with its rows, and an evidence id or question inquiry the same, stating out_of_view: true; a viewer who sees all is answered as before", () => {
  const { w, proj, std, ev, input } = scene();
  const second = w.standard("Parks Code 12.08.040", { period: { from: "2020-01-01", to: "2030-12-31" } });
  const q = "INQ-2026-0610-asked";
  w.inquiry(q);
  const p = w.c.comparisonPropose({ project: proj, act: input().act, standards: [std, second],
    rows: [input().rows[0], { standard: second, requires: "a sign", did: "a sign", reading: "aligns", content: [ev.content] }],
    questions: [{ question: "Was a sign posted?", inquiry: q }], proposer: V("olive"), viewer: V("olive") });
  assert.equal(p.ok, true, JSON.stringify(p).slice(0, 300));
  const c = withholding(w, (id, viewer) => [std, DOC, q].includes(id) && viewer === V("pat"));
  const r = c.comparisonRead({ id: p.proposal.id, viewer: V("pat") }).proposal;
  assert.deepEqual([r.standards, r.rows.map((x) => [x.standard, x.content]), r.act.evidence, r.questions, r.out_of_view],
    [[second], [[second, []]], [], [{ question: "Was a sign posted?" }], true]);
  for (const gone of [std, ev.content, q]) assert.equal(JSON.stringify(r).includes(gone), false, gone);
  const full = w.c.comparisonRead({ id: p.proposal.id, viewer: V("pat") }).proposal;
  assert.deepEqual([full.standards, "out_of_view" in full, full.contradiction], [[std, second], false, null]);
  assert.deepEqual(c.comparisonRead({ id: p.proposal.id, viewer: V("olive") }).proposal, full);
});

test("R11 (N841): a page's reads do not grow with its items: supersessions, standards and findings are read once per page, an ACT- id's event once per distinct id; the answer is unchanged, item for item, from each item read alone", () => {
  const { w, proj, std, ev, act, input } = scene();
  const second = w.standard("Parks Code 12.08.040", { period: { from: "2020-01-01", to: "2030-12-31" } });
  /* real determinations: one superseded, two standards, an unclear one with a question */
  const a = w.c.determine(input());
  const b = w.c.determine(input({ supersedes: a.id, reason: "restated",
    standards: [{ standard: std, outcome: "noncompliant" }, { standard: second, outcome: "compliant" }],
    rows: [input().rows[0], { standard: second, requires: "a sign", did: "a sign", reading: "aligns" }] }));
  assert.equal(b.ok, true, JSON.stringify(b).slice(0, 300));
  /* legacy rows naming three ACT- ids, one aliased to the scene's event, each with standards and findings rows */
  const actIds = ["ACT-2025-0001", "ACT-2025-0002", "ACT-2025-0003"];
  /** @param {number} from @param {number} n */
  const fill = (from, n) => {
    for (let i = from; i < from + n; i++) {
      const id = `CONF-2027-${String(i).padStart(4, "0")}-determination`;
      w.st.sql.exec(`INSERT INTO determinations (determination_id, project_id, act_id, act_description, act_role, act_body,
                       act_evidence, author, at) VALUES (?,?,?,?,?,?,?,?,?)`,
                    id, proj, actIds[i % 3], "d", "r", "b", JSON.stringify([ev.content]), V("olive"), "2027-01-01T00:00:00Z");
      w.st.sql.exec(`INSERT INTO determination_standards (determination_id, ord, standard_id, outcome, in_force)
                     VALUES (?,?,?,?,?)`, id, 0, i % 2 ? std : second, i % 2 ? "noncompliant" : "compliant", "in_force");
      w.st.sql.exec(`INSERT INTO determination_findings (determination_id, ord, finding_id, case_id, edition)
                     VALUES (?,?,?,?,?)`, id, 0, F, "CASE-2026-0001", 1);
    }
  };
  fill(0, 1);
  assert.equal(w.events.aliasAct({ actId: actIds[0], eventId: act, by: V("olive") }).ok, true);
  /* counted: every statement naming this module's determination tables, and every eventForAct */
  /** @type {{sql: number, alias: unknown[]}} */
  const counts = { sql: 0, alias: [] };
  const exec = w.st.sql.exec;
  w.st.sql.exec = (q, ...args) => { if (/\bdetermination/.test(q)) counts.sql++; return exec.call(w.st.sql, q, ...args); };
  const eventForAct = w.events.eventForAct.bind(w.events);
  w.events.eventForAct = (id) => { counts.alias.push(id); return eventForAct(id); };
  /** `fn`'s answer, with the statements and eventForAct ids it made. @template T @param {() => T} fn
   *  @returns {{r: T, sql: number, alias: unknown[]}} */
  const measure = (fn) => { counts.sql = 0; counts.alias = []; const r = fn(); return { r, sql: counts.sql, alias: [...counts.alias] }; };
  const small = measure(() => w.c.determinationsFor({ viewer: V("pat") }));
  assert.equal(small.r.items.length, 3);
  w.st.sql.exec = exec;
  fill(1, 197);
  w.st.sql.exec = (q, ...args) => { if (/\bdetermination/.test(q)) counts.sql++; return exec.call(w.st.sql, q, ...args); };
  const big = measure(() => w.c.determinationsFor({ viewer: V("pat") }));
  assert.deepEqual([big.r.items.length, big.r.truncated], [DETERMINATIONS_PAGE_MAX, false]);
  assert.equal(big.sql, small.sql, "the determination statements are a fixed count per page");
  assert.ok(big.sql <= 4, `at most the page, its supersessions, standards and findings: ${big.sql}`);
  assert.deepEqual(big.alias.sort(), actIds, "eventForAct once per distinct ACT- id");
  /* the act filter shares the page's aliases: still once per distinct id */
  const filtered = measure(() => w.c.determinationsFor({ act: actIds[0], viewer: V("pat") }));
  assert.equal(filtered.r.items.length, 2 + 66);
  assert.deepEqual([...new Set(filtered.alias)].length, filtered.alias.length, "no id asked twice");
  w.st.sql.exec = exec;
  w.events.eventForAct = eventForAct;
  /* the answer, item for item, is each item read alone (a page of one), for a viewer who sees all and one who does not */
  const c = withholding(w, (id, viewer) => id === std && viewer === V("pat"));
  /** @type {Array<[Conformance, string]>} */
  const readers = [[w.c, V("pat")], [c, V("pat")], [c, V("olive")]];
  for (const [svc, viewer] of readers) {
    const page = svc.determinationsFor({ viewer });
    /** @type {unknown[]} */
    const alone = [];
    /** @type {string | null} */
    let after = null;
    for (;;) {
      const one = svc.determinationsFor({ viewer, limit: 1, after });
      if (!one.items.length) break;
      alone.push(one.items[0]);
      after = one.items[0].id;
    }
    assert.equal(JSON.stringify(page.items), JSON.stringify(alone), viewer);
  }
  const withheld = c.determinationsFor({ viewer: V("pat") }).items;
  assert.ok(withheld.some((i) => i.out_of_view === true) && withheld.some((i) => !("out_of_view" in i)),
            "the withholding is each item's own");
  const first = w.c.determinationsFor({ viewer: V("pat") }).items;
  assert.deepEqual(first.find((i) => i.id === a.id).superseded_by, b.id);
  assert.deepEqual(first.find((i) => i.id === b.id).outcomes.map((o) => o.standard), [std, second]);
  assert.deepEqual(first.find((i) => i.act.id === actIds[0]).act.event, act, "an aliased ACT- id answers its event");
  assert.equal(first.find((i) => i.act.id === actIds[1]).act.act_unaliased, true);
});
