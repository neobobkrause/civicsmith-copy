/* standards: reading standards (R5, R7, R8). Reads write nothing. */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, V, MACHINE, UNKNOWN_CITE, REASON } from "./fixture.mjs";
import { WORD } from "./words.mjs";
import { STANDARDS_CHECKS, PAGE_MAX, IN_FORCE_STATES, noSuchStandard } from "../../../src/standards/index.mjs";
/** @import { StandardDeclared, StandardRecorded, Why } from "../../../src/standards/index.mjs" */

/** An answer's reason, where it states one. @param {object} r @returns {unknown} */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** The standard a declaration recorded; a refusal fails the test, as reading the standard would.
 *  @param {StandardDeclared} r @returns {StandardRecorded} */
const held = (r) => (r.ok ? r : assert.fail(JSON.stringify(r).slice(0, 300)));
/** A reason the answer gives as a sentence; one given keyed fails the test, as reading it as text would.
 *  @param {Why} why @returns {string} */
const sentence = (why) => (typeof why === "string" ? why : assert.fail(JSON.stringify(why).slice(0, 300)));
/** A value content gives that standards passes on as it gives it (a text's standing, its notice), read member by member.
 *  @param {unknown} v @returns {v is {readonly [member: string]: unknown}} */
const isRecord = (v) => v !== null && typeof v === "object";
/** A listed standard, with R7's answer where `at` asks for it. @typedef {{readonly in_force?: {readonly state: unknown}}} InForceItem */

test("R5 standardRead answers R1's fields, R3's source, the declarer and time, both ends of a supersession, and for each text passage its standing and whether a newer capture of its document holds it, moving nothing; STANDARD_NO_ID (N269: coded, R5's NO_ID); an absent id and any id for a viewer naming no member are NO_SUCH_STANDARD, one answer", () => {
  const w = seeded();
  const a = w.passage("statute", { address: "https://ex.org/code" });
  const b = w.passage("other");
  const r = held(w.declare({ text: [a.contentId, b.contentId], period: { from: "2021-01-01", to: null } }));
  /* a newer capture of the first passage's document, at the same address */
  w.passage("statute-v2", { address: "https://ex.org/code", retrieved: "2026-09-20T00:00:00Z" });
  const before = w.snapshot();
  const read = w.s.standardRead({ id: r.id, viewer: V("carol") });
  assert.deepEqual(w.snapshot(), before, "the read writes nothing");
  assert.equal(read.ok, true);
  assert.deepEqual([read.id, read.cite, read.kind, read.issuer, read.text, read.period],
                   [r.id, r.cite, "ordinance", "Port Ellery Selectboard", [a.contentId, b.contentId], { from: "2021-01-01", to: null }]);
  assert.deepEqual(read.source, r.source);
  assert.deepEqual([read.declared_by, read.declared_at, read.supersedes, read.superseded_by, read.proposal],
                   [V("bob"), r.declared_at, null, null, null]);
  assert.deepEqual(read.texts.map(/** @param {{readonly content_id: unknown}} t */ (t) => t.content_id), [a.contentId, b.contentId]);
  const [ta, tb] = read.texts;
  if (!ta || !tb) assert.fail(JSON.stringify(read.texts).slice(0, 300));
  assert.deepEqual(ta.standing, w.content.standings([a.contentId])[a.contentId], "content's standing, as content answers it");
  assert.equal(isRecord(ta.standing) ? ta.standing.stale : undefined, false);
  assert.equal(isRecord(ta.newer) ? ta.newer.ok : undefined, true);
  assert.equal(isRecord(ta.newer) && "newer" in ta.newer ? ta.newer.newer : undefined, true, "a newer capture of its document is seen");
  assert.deepEqual(ta.newer, w.content.passageNotice({ contentId: a.contentId, viewer: V("carol") }), "content's notice, as content answers it");
  assert.equal(isRecord(tb.newer) && "state" in tb.newer ? tb.newer.state : undefined, "chain_unread", "no recorded address: unread, never read as none");
  assert.deepEqual(read.text, [a.contentId, b.contentId], "nothing was moved");
  assert.equal(read.says.note, WORD("standard.note"));
  /* R5's NO_ID, refused through its own row as STANDARD_NO_ID (N269, K275), never codeless; for any viewer */
  for (const id of [null, undefined, "", "  "])
    for (const viewer of [V("carol"), null]) {
      const n = w.s.standardRead({ id, viewer });
      if (!("check" in n)) assert.fail(JSON.stringify(n).slice(0, 300));
      assert.deepEqual([n.ok, n.reason, n.code, n.check, n.translation],
                       [false, "STANDARD_NO_ID", "STANDARD_NO_ID", STANDARDS_CHECKS.STANDARD_NO_ID.check,
                        STANDARDS_CHECKS.STANDARD_NO_ID.translation]);
      assert.equal(typeof n.detail, "string");
    }
  assert.equal(STANDARDS_CHECKS.STANDARD_NO_ID.check, "C-112.11");
  /* absent, and any id for a viewer the record admits to nothing: one answer */
  /** @param {object} x */
  const strip = (x) => ({ ...x, id: null, standard: null });
  const absent = w.s.standardRead({ id: "STD-2026-9999-ordinance", viewer: V("carol") });
  if (!("check" in absent)) assert.fail(JSON.stringify(absent).slice(0, 300));
  assert.equal(absent.reason, "NO_SUCH_STANDARD");
  assert.equal(absent.check, STANDARDS_CHECKS.NO_SUCH_STANDARD.check);
  for (const viewer of [null, undefined, "", "nobody", "member:"])
    assert.deepEqual(strip(w.s.standardRead({ id: r.id, viewer })), strip(absent), String(viewer));
  /* a member, the founder and a machine credential see a standard */
  for (const viewer of [V("bob"), V("carol"), "admin", MACHINE]) assert.equal(w.s.standardRead({ id: r.id, viewer }).ok, true, viewer);
});

test("R7 inForce answers in_force, not_in_force or undetermined with why: not_in_force only when a stated bound excludes the date, undetermined when a bound needed is null, never a default", () => {
  const w = seeded();
  const both = held(w.declare({ period: { from: "2020-01-01", to: "2020-12-31" } })).id;
  const fromOnly = held(w.declare({ period: { from: "2020-01-01", to: null } })).id;
  const toOnly = held(w.declare({ period: { from: null, to: "2020-12-31" } })).id;
  const none = held(w.declare({ period: null })).id;
  const cases = [
    [both, "2020-06-01", "in_force"], [both, "2020-01-01", "in_force"], [both, "2020-12-31", "in_force"],
    [both, "2019-12-31", "not_in_force"], [both, "2021-01-01", "not_in_force"],
    [fromOnly, "2019-06-01", "not_in_force"], [fromOnly, "2025-01-01", "undetermined"],
    [toOnly, "2021-06-01", "not_in_force"], [toOnly, "2019-01-01", "undetermined"],
    [none, "2020-06-01", "undetermined"],
  ];
  for (const [id, date, state] of cases) {
    const r = w.s.inForce(id, date);
    assert.equal(r.ok, true);
    assert.equal(r.state, state, `${id} on ${date}`);
    assert.ok(IN_FORCE_STATES.includes(r.state));
    assert.equal(typeof r.why, "string");
    assert.ok(sentence(r.why).length > 10);
  }
  const unstated = w.s.inForce(none, "2020-06-01");
  if (!unstated.ok) assert.fail(JSON.stringify(unstated).slice(0, 300));
  assert.match(sentence(unstated.why), /does not state when it came into force or when it ceased/);
  const open = w.s.inForce(fromOnly, "2025-01-01");
  if (!open.ok) assert.fail(JSON.stringify(open).slice(0, 300));
  assert.match(sentence(open.why), /ceased to be in force/);
  for (const date of ["2020-02-30", "20200101", null, ""])
    assert.equal(reasonOf(w.s.inForce(both, date)), "STANDARD_DATE_INVALID", String(date));
  assert.equal(reasonOf(w.s.inForce("STD-2026-9999-x", "2020-01-01")), "NO_SUCH_STANDARD");
  for (const id of [null, "", " "]) {
    const n = w.s.inForce(id, "2020-01-01");
    if (!("check" in n)) assert.fail(JSON.stringify(n).slice(0, 300));
    assert.deepEqual([n.reason, n.check], ["STANDARD_NO_ID", STANDARDS_CHECKS.STANDARD_NO_ID.check],
                     "naming no standard is refused through its row");
  }
});

test("R8 standardsIn lists what its filters admit, in id order, at most 200 a page (a lower limit honoured, a higher not), truncated measured one past the page; with at, each carries R7's answer and not_in_force ones are left out", () => {
  const w = seeded();
  const text = w.passage().contentId;
  /** @type {string[]} */
  const ids = [];
  for (let i = 0; i < PAGE_MAX + 3; i++)
    ids.push(held(w.s.standardDeclare({ cite: `PEBL § ${i}`, kind: i % 2 ? "ordinance" : "statute", issuer: "Selectboard", reason: REASON, text,
                                   period: { from: "2020-01-01", to: i % 3 === 0 ? "2020-12-31" : null }, author: V("bob") })).id);
  /** standardsIn's page; a refusal fails the test, as reading its page would.
   *  @param {{at?: string | null, kind?: string | null, source?: string | null, cite?: string | null, family?: string | null,
   *           after?: string | null, limit?: number | string | null, viewer?: string | null}} args */
  const listed = (args) => {
    const r = w.s.standardsIn(args);
    if (!r.ok) assert.fail(JSON.stringify(r).slice(0, 300));
    return r;
  };
  const before = w.snapshot();
  const all = listed({ viewer: V("carol") });
  assert.deepEqual(w.snapshot(), before, "the list writes nothing");
  assert.equal(PAGE_MAX, 200);
  assert.deepEqual([all.count, all.limit, all.truncated, all.cursor], [200, 200, true, ids[199]]);
  assert.deepEqual(all.items.map(/** @param {{readonly id: unknown}} x */ (x) => x.id), [...ids].sort().slice(0, 200), "id order");
  const rest = listed({ viewer: V("carol"), after: all.cursor ?? null });
  assert.deepEqual([rest.count, rest.truncated, rest.cursor], [3, false, null]);
  assert.equal(listed({ viewer: V("carol"), limit: 500 }).count, 200, "a higher limit is not honoured");
  const five = listed({ viewer: V("carol"), limit: 5 });
  assert.deepEqual([five.count, five.limit, five.truncated], [5, 5, true], "a lower limit is honoured");
  assert.equal(listed({ viewer: V("carol"), limit: 203 - 0, after: ids[2] ?? null }).count, 200);
  /* filters */
  const ord = listed({ viewer: V("carol"), kind: "ordinance", limit: 200 });
  assert.ok(ord.items.every(/** @param {{readonly kind: unknown}} x */ (x) => x.kind === "ordinance"));
  assert.equal(ord.count, 101);
  assert.equal(reasonOf(w.s.standardsIn({ viewer: V("carol"), kind: "guideline" })), "STANDARD_KIND_UNKNOWN");
  assert.deepEqual(listed({ viewer: V("carol"), cite: "pebl § 20" }).items.map(/** @param {{readonly cite: unknown}} x */ (x) => x.cite),
                   ["PEBL § 20", "PEBL § 200", "PEBL § 201", "PEBL § 202"], "cite, case-insensitive, a part of the citation");
  assert.equal(listed({ viewer: V("carol"), source: "Port Ellery Bylaws" }).count, 200);
  const u = held(w.s.standardDeclare({ cite: UNKNOWN_CITE, kind: "statute", issuer: "X", reason: REASON, text, author: V("bob") }));
  assert.deepEqual(listed({ viewer: V("carol"), source: "undetermined" }).items.map(/** @param {{readonly id: unknown}} x */ (x) => x.id), [u.id]);
  assert.equal(listed({ viewer: V("carol"), source: "No Such Source" }).count, 0);
  /* at: R7's answer on each; not_in_force left out, undetermined kept and stated */
  const at = listed({ viewer: V("carol"), at: "2022-06-01", limit: 200, after: null });
  assert.ok(at.items.every(/** @param {InForceItem} x */ (x) => x.in_force && x.in_force.state !== "not_in_force"));
  assert.ok(!at.items.some(/** @param {{readonly period: {readonly to: unknown}}} x */ (x) => x.period.to === "2020-12-31"), "those ended in 2020 are left out");
  assert.ok(at.items.every(/** @param {InForceItem} x */ (x) => x.in_force?.state === "undetermined"), "no end stated: undetermined, stated");
  const in2020 = listed({ viewer: V("carol"), at: "2020-06-01", kind: "statute", limit: 200 });
  assert.ok(in2020.items.some(/** @param {InForceItem} x */ (x) => x.in_force?.state === "in_force"));
  assert.equal(listed({ viewer: V("carol"), at: "2019-06-01" }).count, 1, "only the one with no period");
  assert.equal(reasonOf(w.s.standardsIn({ viewer: V("carol"), at: "June 2020" })), "STANDARD_DATE_INVALID");
  /* a viewer the record admits to nothing is listed nothing */
  assert.equal(listed({ viewer: "nobody" }).count, 0);
  assert.equal(listed({}).count, 0);
  assert.equal(listed({ viewer: MACHINE, limit: 1 }).count, 1);
});

test("R17 noSuchStandard is the one answer to one condition, no standard the caller may read: {ok: false, reason and code NO_SUCH_STANDARD, check and translation its row's (C-112.10, its where naming this function), standard as asked or null, detail one fixed sentence}; extra adds a caller's fields and never replaces these; R5 and R7 answer through it; it writes nothing and never throws", () => {
  const w = seeded();
  const r = held(w.declare());
  const row = STANDARDS_CHECKS.NO_SUCH_STANDARD;
  assert.equal(row.check, "C-112.10");
  assert.match(row.where, /\bnoSuchStandard > is-standard-held$/, "its one row names this function");
  const before = w.snapshot();
  const a = noSuchStandard("STD-2026-0001-statute");
  assert.deepEqual(Object.keys(a).sort(), ["check", "code", "detail", "ok", "reason", "standard", "translation"]);
  assert.deepEqual([a.ok, a.reason, a.code, a.check, a.translation, a.standard],
                   [false, "NO_SUCH_STANDARD", "NO_SUCH_STANDARD", row.check, row.translation, "STD-2026-0001-statute"]);
  assert.equal(typeof a.detail, "string");
  assert.ok(a.detail.length > 20);
  /* the id as asked, or null when none; one detail for every caller and every id */
  for (const id of [undefined, null]) assert.equal(noSuchStandard(id).standard, null);
  const long = `STD-${"x".repeat(300)}`;
  assert.equal(noSuchStandard(long).standard, long, "as asked, never cut");
  for (const id of [undefined, null, "", "STD-X", long]) assert.equal(noSuchStandard(id).detail, a.detail);
  /* extra adds a caller's own fields and never replaces the fixed ones */
  const e = noSuchStandard("STD-X", { determination: "DET-1", ok: true, reason: "OTHER", code: "OTHER", check: "C-0",
                                      translation: "t", standard: "STD-Y", detail: "mine" });
  assert.deepEqual([e.ok, e.reason, e.code, e.check, e.translation, e.standard, e.detail],
                   [false, "NO_SUCH_STANDARD", "NO_SUCH_STANDARD", row.check, row.translation, "STD-X", a.detail]);
  assert.equal("determination" in e ? e.determination : undefined, "DET-1");
  /* it never throws, whatever it is handed */
  const hostile = new Proxy({}, { ownKeys() { throw new Error("no"); } });
  for (const extra of [null, undefined, 7, "s", [1, 2], hostile, { a: 1 }])
    for (const id of [null, 7, {}, "STD-X"])
      assert.doesNotThrow(() => { const x = noSuchStandard(id, extra); assert.equal(x.reason, "NO_SUCH_STANDARD"); });
  assert.deepEqual(w.snapshot(), before, "it writes nothing");
  /* R5 and R7 answer through it: the same answer, naming the id also as id */
  const absent = "STD-2026-9999-ordinance";
  assert.deepEqual(w.s.standardRead({ id: absent, viewer: V("carol") }), noSuchStandard(absent, { id: absent }));
  for (const viewer of [null, "nobody", "member:"])
    assert.deepEqual(w.s.standardRead({ id: r.id, viewer }), noSuchStandard(r.id, { id: r.id }), String(viewer));
  assert.deepEqual(w.s.inForce(absent, "2020-01-01"), noSuchStandard(absent, { id: absent }));
});
