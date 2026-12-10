/* retrieval: op=meaningrows as retrieval answers it (R10, R11, R13, R14, R28, R29), at the module's interface.
 *
 * Converted from the old battery's `test/meaningread.test.mjs` (PL-9, D-222 option C). Its retrieval share: the envelope
 * (its exact keys, the bound published as applied, `total` against paging, the query's warnings and arms, `cached` on
 * the filter route only), the gate (every statement the compiler's and carrying the mark, `applied` counting them, a
 * hidden project moving no row, total, scope or tally), and the refusals through the route. What `meaning.test.mjs`
 * already proves (C-23.1/C-23.2 and their rows, the four-level statement's branches, R12, R14's tally) is not repeated.
 * The compiler's own behaviour (the statement shapes, the grain against the schema, a basis returned whole, the row
 * withheld rather than redacted, `<col>_present`, the order) is query-language's; the source-text pins and the control
 * plane's ops table and viewer stamp are dropped. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V, T0 } from "./fixture.mjs";
import { Retrieval, PROJECTION_RELATION, MEANING_READ_CHECKS, retrievalRoutes } from "../../../src/retrieval/index.mjs";
import { compile, cachedNotes, GATE_MARK, MEANING, MEANING_LIMIT_DEFAULT, MEANING_LIMIT_MAX } from "../../../src/query.mjs";
/** @import { Cell, MeaningAnswer, MeaningRefused, RoutesCrossed, ScopeUnknown, Tally, Viewer } from "../../../src/retrieval/index.mjs" */
/** @import { Statement } from "../../../src/query.mjs" */
/** @import { TestStorage } from "./fixture.mjs" */
/** A world, as these tests write the rows other modules own into it. @typedef {{readonly st: TestStorage}} Writing */
/** A meaning read's answer, as retrieval states it. @typedef {MeaningAnswer | MeaningRefused | RoutesCrossed | ScopeUnknown} MeaningRead */
/** A read the hidden-project test asks, without its viewer. @typedef {{q: string, rows: string, limit?: number, offset?: number}} Ask */

/** A meaning read's answer, which the test goes on to read (a refusal fails). @param {MeaningRead} a @returns {MeaningAnswer} */
const meaning = (a) => {
  if (!a.ok) assert.fail(`a meaning answer, not ${a.reason}`);
  return a;
};
/** A meaning read's refusal for its rows, which the test goes on to read. @param {MeaningRead} a @returns {MeaningRefused} */
const refusal = (a) => {
  if (a.ok || !("check" in a)) assert.fail(`a refusal of the rows, not ${JSON.stringify(a).slice(0, 200)}`);
  return a;
};
/** A part the test goes on to read (absent, it throws as reading a member of it would).
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const need = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (${what})`);
  return v;
};
/** A count the test goes on to do sums with. @param {unknown} v @returns {number} */
const countOf = (v) => {
  if (typeof v !== "number") assert.fail(`a count, not ${String(v)}`);
  return v;
};

const ARMS = Object.keys(MEANING);
const ENVELOPE = ["arm", "cached", "count", "gate", "grain", "identity", "level", "levels", "limit", "offset", "ok", "query",
                  "rows", "says", "scope", "table", "total", "widen"];

/** @param {Writing} w @param {string} inq @param {number} ord @param {string} target @param {string} type
 *  @param {{role?: string, grade?: string | null, axis?: string, source?: string, ground?: string | null}} [options] */
function leg(w, inq, ord, target, type, { role = "supports", grade = null, axis = "capture", source = "capture", ground = null } = {}) {
  w.st.sql.exec(`INSERT INTO inquiry_basis (bundle_id, ord, target_id, target_type, role, grade, grade_axis, grade_source, ground, at)
                 VALUES (?,?,?,?,?,?,?,?,?,?)`, inq, ord, target, type, role, grade, axis, source, ground, T0);
}
/** @param {Writing} w @param {string} capSha @param {string} bundleId @param {string} ref @param {string} entity */
function resolution(w, capSha, bundleId, ref, entity) {
  w.st.sql.exec(`INSERT INTO resolutions (capture_sha, bundle_id, ref, entity_id, grade, method, at) VALUES (?,?,?,?, 'A', 'exact', ?)`,
    capSha, bundleId, ref, entity, T0);
}
/** @param {Writing} w @param {string} capSha @param {string} bundleId @param {number} n */
function content(w, capSha, bundleId, n) {
  w.st.sql.exec(`INSERT INTO content (content_id, capture_sha, bundle_id, extent_kind, extent, ref, minted_by, at)
                 VALUES (?,?,?, 'pdf-page', ?, ?, 'plane', ?)`, `C-${bundleId}-${n}`, capSha, bundleId, JSON.stringify({ page: n }), `page ${n}`, T0);
}

/* Three inquiries resting on seven legs, two documents, one capture read at passage grain with a resolution and a
   cited extent: a row of every arm. */
function corpus() {
  const w = world();
  const c = w.cap("memo", "memo bytes");
  w.doc("INFO-1", {}, { captures: [c] });
  w.doc("INFO-2");
  for (const id of ["INQ-1", "INQ-2", "INQ-3"]) w.doc(id, { object_type: "inquiry", title: `Question ${id}` });
  leg(w, "INQ-1", 0, "INFO-1", "information", { grade: "B", axis: "connection", source: "hunch" });
  leg(w, "INQ-1", 1, "INFO-2", "information");
  leg(w, "INQ-1", 2, "INQ-2", "inquiry", { role: "cuts_against" });
  leg(w, "INQ-2", 0, "INFO-1", "information", { role: "cuts_against", grade: "C", axis: "connection", source: "hunch" });
  leg(w, "INQ-3", 0, "INFO-1", "information", { ground: "charter" });
  leg(w, "INQ-3", 1, "INFO-2", "information", { ground: "code" });
  leg(w, "INQ-3", 2, "INFO-2", "information", { ground: "code" });
  w.unit(c.sha, "INFO-1", 0, "the budget passed");
  w.unit(c.sha, "INFO-1", 1, "the budget line for parks");
  resolution(w, c.sha, "INFO-1", "vendor:77", "ENT-1");
  content(w, c.sha, "INFO-1", 1);
  w.observe({ level: "content", subject_kind: "capture", subject: c.sha, authority_kind: "extract", state: "PRESENT", authority: "INFO-1",
              at: "2026-09-26T00:00:00Z" });
  w.observe({ level: "content", subject_kind: "capture", subject: c.sha, authority_kind: "derive", state: "PRESENT", authority: "INFO-1",
              at: "2026-09-26T00:00:00Z" });
  return { w, c };
}
const LEGS = 7;

test("R11, R14: the envelope is an object carrying exactly its keys and no others — a passage answer adds only the content-axis vocabulary — and each arm names the arm asked, its table, grain and identity", () => {
  const { w } = corpus();
  for (const arm of ARMS) {
    const got = w.retrieval.meaningRows({ q: "", rows: arm, viewer: V("vera") });
    assert.equal(Array.isArray(got), false, arm);
    const r = meaning(got);
    const m = need(MEANING[arm], arm);
    assert.deepEqual(Object.keys(r).sort(), (arm === "passage" ? [...ENVELOPE, "content_axis"] : ENVELOPE).sort(), arm);
    assert.ok(Array.isArray(r.rows) && r.rows.length > 0, `${arm}: the corpus holds rows of this arm`);
    assert.deepEqual([r.arm, r.table, r.grain, r.identity], [arm, m.table, m.rowGrain, m.identity], arm);
    assert.deepEqual(Object.keys(r.gate).sort(), ["applied", "scope"], arm);
    assert.deepEqual(Object.keys(r.levels), ["internet", "document", "content", "meaning"], arm);
    const scopeKeys = ["documents", "documents_with_rows", "documents_without_rows", "existence_only_projects", "existence_only_count"];   /* R89 */
    if (arm === "passage")
      scopeKeys.push("captures_counted", "captures_truncated", "captures_bound", ...Object.keys(need(r.content_axis, "content_axis").vocabulary),
                     need(r.content_axis, "content_axis").undetermined_value, "not_read", "partial", "partial_reads", "partial_truncated");   /* R97 */
    assert.deepEqual(Object.keys(r.scope).sort(), scopeKeys.sort(), arm);
  }
  /* Two names over one table: each answer says which was asked. */
  const [res, con] = ["resolves", "concerns"].map((rows) => meaning(w.retrieval.meaningRows({ q: "", rows, viewer: V("vera") })));
  assert.deepEqual([need(res, "res").arm, need(con, "con").arm, need(res, "res").table, need(con, "con").table], ["resolves", "concerns", "resolutions", "resolutions"]);
});

test("R11: limit is published as applied after clamping (200 by default, 1–1,000) and offset at least 0; total is the gated count of matching rows whatever the page, count the rows sent; a cut answer reads offset + count < total and a whole one does not; paging covers the set exactly once", () => {
  const { w } = corpus();
  /** @param {number | string | null} [limit] @param {number | string} [offset] */
  const read = (limit, offset) => meaning(w.retrieval.meaningRows({ q: "", rows: "leg", viewer: V("vera"), limit, offset }));
  assert.deepEqual([MEANING_LIMIT_DEFAULT, MEANING_LIMIT_MAX], [200, 1000]);
  for (const [ask, applied] of [[undefined, 200], [null, 200], ["x", 200], [0, 200], [99999, 1000], [1000, 1000], [-3, 1], [1, 1], ["7", 7]])
    assert.equal(read(ask).limit, applied, String(ask));
  for (const [ask, applied] of [[undefined, 0], [-5, 0], ["x", 0], ["3", 3]]) assert.equal(read(2, ask).offset, applied, String(ask));
  const whole = read(500);
  assert.deepEqual([whole.total, whole.count, whole.rows.length, whole.limit], [LEGS, LEGS, LEGS, 500]);
  const cut = read(2);
  assert.deepEqual([cut.total, cut.count, cut.rows.length], [LEGS, 2, 2], "total is not the page");
  /** @param {MeaningAnswer} a */
  const more = (a) => a.offset + a.count < countOf(a.total);
  assert.deepEqual([more(cut), more(whole)], [true, false]);
  const past = read(2, 50);
  assert.deepEqual([past.rows, past.count, past.total], [[], 0, LEGS], "past the end: an empty page, the same total");
  /* Page by two over the whole set: every row once, none twice, none missed, in the order of the whole answer. */
  /** @type {string[]} */
  const seen = [];
  for (let off = 0; off < countOf(whole.total); off += 2) {
    const p = read(2, off);
    assert.equal(p.total, whole.total);
    seen.push(...p.rows.map((r) => `${r.bundle_id}#${r.ord}`));
  }
  assert.deepEqual(seen, whole.rows.map((r) => `${r.bundle_id}#${r.ord}`));
  assert.equal(new Set(seen).size, LEGS);
  /* Every arm's total is what paging reaches. */
  for (const arm of ARMS) {
    const all = meaning(w.retrieval.meaningRows({ q: "", rows: arm, viewer: V("vera"), limit: 1000 }));
    assert.equal(all.total, all.rows.length, arm);
  }
});

test("R11: query carries q verbatim, the shared parser's warnings and the meaning arms that compiled; cached publishes the filter route only, identical for every viewer", () => {
  const { w } = corpus();
  const via = { projection: PROJECTION_RELATION };
  for (const q of ["leg:sorce=hunch", "leg:hunch", "passage:budget leg:hunch", "", "resolves:>=B"]) {
    const r = meaning(w.retrieval.meaningRows({ q, rows: "leg", viewer: V("vera") }));
    const plan = compile({ q, viewer: V("vera"), rows: "leg" }, via);
    assert.deepEqual(r.query, { q, warnings: plan.warnings, meaningArms: plan.meaningArms, scope: null }, q);
  }
  const warned = meaning(w.retrieval.meaningRows({ q: "leg:sorce=hunch", rows: "leg", viewer: V("vera") }));
  assert.ok(warned.query.warnings.some((x) => /sorce/.test(x)), "a mistyped sub-field is told here too");
  assert.deepEqual(meaning(w.retrieval.meaningRows({ q: "leg:hunch", rows: "leg", viewer: V("vera") })).query.meaningArms.map((a) => a.arm), ["leg"]);
  /* A cached field in the filter: the note is the filter route's alone (no facet, no sort at this grain). */
  w.st.sql.exec(`UPDATE bundles SET inquiry_capture_strength='B' WHERE bundle_id IN ('INQ-1','INQ-3')`);
  const q = "capture:B sort:capture";
  const plan = compile({ q, viewer: V("vera"), rows: "leg" }, via);
  const byVera = meaning(w.retrieval.meaningRows({ q, rows: "leg", viewer: V("vera") }));
  const byAnn = meaning(w.retrieval.meaningRows({ q, rows: "leg", viewer: V("ann") }));
  assert.ok(byVera.cached.length > 0, "armed: a cached column was read");
  assert.deepEqual(byVera.cached, cachedNotes(plan.cached, { facets: false, ordered: false }));
  assert.ok(byVera.cached.every((n) => JSON.stringify(n.via) === '["filter"]'));
  assert.deepEqual(byAnn.cached, byVera.cached, "the note does not vary with the reader");
  assert.deepEqual(new Set(byVera.rows.map((r) => r.bundle_id)), new Set(["INQ-1", "INQ-3"]));
});

test("R28, R11: every statement a meaning read runs is the compiler's own, carries the gate's mark and goes through the executor; gate.applied counts them — count, rows and levels, and the axis statement for passage; gate.scope names the gate compiled", () => {
  const { w } = corpus();
  /** @type {(Statement | null | undefined)[]} */
  const seen = [];
  /* the class's own executor, over the retrieval whose reads call it */
  const exec = Retrieval.prototype.runQuery.bind(w.retrieval);
  /** @param {Statement | null | undefined} stmt @param {Tally} tally */
  w.retrieval.runQuery = function (stmt, tally) { seen.push(stmt); return exec(stmt, tally); };
  const via = { projection: PROJECTION_RELATION };
  for (const arm of ARMS) {
    for (const [q, limit, offset] of [["", undefined, undefined], ["leg:hunch passage:budget", 3, 1]]) {
      seen.splice(0);
      const r = meaning(w.retrieval.meaningRows({ q, rows: arm, viewer: V("vera"), limit, offset }));
      const plan = compile({ q, viewer: V("vera"), ids: null, rows: arm, rowLimit: limit, rowOffset: offset }, via);
      const want = [plan.statements.meaning({ mode: "count" }), plan.statements.meaning(), plan.statements.meaning({ mode: "levels" }),
                    ...(arm === "passage" ? [plan.statements.meaning({ mode: "axis" })] : [])];
      assert.deepEqual(seen, want, `${arm} ${q}`);
      assert.ok(seen.every((s) => need(s, "the statement").sql.includes(GATE_MARK)), arm);
      assert.equal(r.gate.applied, want.length, arm);
      assert.equal(r.gate.scope, "participant", arm);
    }
  }
  /* A refusal runs nothing. */
  seen.splice(0);
  w.retrieval.meaningRows({ rows: "legs", viewer: V("vera") });
  w.retrieval.meaningRows({ viewer: V("vera") });
  assert.equal(seen.length, 0);
});

test("R29, R11, R13: an absent or unrecognised viewer is answered an honest empty — no row, a zero total and a zero document scope, the gate named DENY — never refused and never answered ungated", () => {
  const { w } = corpus();
  for (const viewer of [null, undefined, "", "nobody"]) {
    for (const arm of ARMS) {
      const r = meaning(w.retrieval.meaningRows({ q: "", rows: arm, viewer }));
      assert.deepEqual([r.ok, r.rows, r.count, r.total, r.scope.documents, r.scope.documents_with_rows], [true, [], 0, 0, 0, 0],
        `${arm} ${viewer}`);
      assert.match(r.says, /no document was in scope/, `${arm} ${viewer}`);
      if (arm === "passage") assert.equal(r.scope.captures_counted, 0, String(viewer));
    }
  }
  assert.equal(meaning(w.retrieval.meaningRows({ q: "", rows: "leg", viewer: null })).gate.scope, "DENY");
  /* And the entitled viewer over the same corpus does see them. */
  assert.equal(meaning(w.retrieval.meaningRows({ q: "", rows: "leg", viewer: V("vera") })).total, LEGS);
});

test("R29, R13, R14: hidden answers as absent at meaning grain — a project the viewer cannot see, holding a passage, a resolution, a cited extent and a capture, with a visible inquiry's leg naming it, moves no byte of any arm's answer for her: no row, total, document scope, capture tally or sentence; its participant sees them", () => {
  const { w, c } = corpus();
  /** @type {Ask[]} */
  const asks = [];
  for (const arm of ARMS) for (const q of ["", "passage:budget", "passage:zzqx", "leg:hunch"]) asks.push({ q, rows: arm });
  asks.push({ q: "", rows: "leg", limit: 2, offset: 2 });
  /** The read `a` asks, for `viewer` (a bound it leaves out is handed as undefined, which the read takes as not given).
   *  @param {Ask} a @param {Viewer} viewer */
  const ask = (a, viewer) => w.retrieval.meaningRows({ q: a.q, rows: a.rows, limit: a.limit, offset: a.offset, viewer });
  /** @param {Viewer} viewer */
  const answers = (viewer) => JSON.stringify(asks.map((a) => ask(a, viewer)));
  const before = answers(V("vera"));
  const annBefore = asks.map((a) => meaning(ask(a, V("ann"))));
  /* The project, and the rows its owners write into it. */
  const hid = w.cap("secret", "secret bytes");
  const proj = w.project("Secret Budget Fund", "ann", { captures: [hid] });
  w.unit(hid.sha, proj, 0, "the budget was moved in secret");
  resolution(w, hid.sha, proj, "vendor:77", "ENT-1");
  content(w, hid.sha, proj, 1);
  w.observe({ level: "content", subject_kind: "capture", subject: hid.sha, authority_kind: "extract", state: "PRESENT", authority: proj,
              at: "2026-09-27T04:00:00Z" });
  w.observe({ level: "content", subject_kind: "capture", subject: hid.sha, authority_kind: "derive", state: "PRESENT", authority: proj,
              at: "2026-09-27T04:00:00Z" });
  leg(w, "INQ-1", 3, proj, "project", { role: "supports" });
  assert.equal(answers(V("vera")), before, "byte-identical for the viewer who cannot see the project");
  /* Armed: the owner's answers moved, arm by arm. */
  const annAfter = asks.map((a) => meaning(ask(a, V("ann"))));
  /** @param {string} arm @param {string} q */
  const idx = (arm, q) => asks.findIndex((a) => a.rows === arm && a.q === q && a.limit === undefined);
  /** The answer to the read of `arm` and `q`. @param {MeaningAnswer[]} answered @param {string} arm @param {string} q */
  const of = (answered, arm, q) => need(answered[idx(arm, q)], `${arm} ${q}`);
  assert.equal(of(annAfter, "leg", "").total, countOf(of(annBefore, "leg", "").total) + 1);
  for (const arm of ["resolves", "concerns", "content", "passage"]) {
    assert.equal(of(annAfter, arm, "").total, countOf(of(annBefore, arm, "").total) + 1, arm);
    assert.equal(of(annAfter, arm, "").scope.documents, of(annBefore, arm, "").scope.documents + 1, arm);
    assert.ok(of(annAfter, arm, "").rows.some((r) => r.bundle_id === proj), arm);
  }
  assert.equal(of(annAfter, "passage", "passage:zzqx").scope.captures_counted,
               countOf(of(annBefore, "passage", "passage:zzqx").scope.captures_counted) + 1, "the owner's tally counts the project's capture");
  assert.equal(of(annAfter, "passage", "passage:budget").total, 3);
  /* An id list naming the hidden project admits nothing of it. */
  const byIds = meaning(w.retrieval.meaningRows({ q: "", rows: "passage", viewer: V("vera"), ids: [proj] }));
  assert.deepEqual([byIds.rows, byIds.total, byIds.scope.documents, byIds.scope.captures_counted], [[], 0, 0, 0]);
  const ownIds = meaning(w.retrieval.meaningRows({ q: "", rows: "passage", viewer: V("ann"), ids: [proj] }));
  assert.deepEqual([ownIds.total, ownIds.scope.documents], [1, 1]);
  assert.ok(c);
});

test("R10, R11: through retrievalRoutes a missing arm is C-23.1 and an unknown one C-23.2, a refusal carrying its check, translation and detail and no rows or total; the arm is read trimmed and case-folded; q, rows, viewer, limit, offset and ids reach the read", () => {
  const { w } = corpus();
  /** @param {string} qs */
  const url = (qs) => new URL(`http://x/meaningrows?${qs}`);
  /** @param {string} qs @param {unknown} [body] the request's body, as the door parsed it */
  const route = (qs, body) => retrievalRoutes(w.retrieval, url(qs), body).meaningrows();
  const noArm = route("viewer=member:vera");
  assert.deepEqual(Object.keys(noArm).sort(), ["check", "detail", "ok", "reason", "translation"]);
  const none = refusal(noArm);
  assert.deepEqual([none.ok, none.reason, none.check, none.translation],
    [false, "MEANING_ROWS_NO_ARM", "C-23.1", MEANING_READ_CHECKS.MEANING_ROWS_NO_ARM.translation]);
  for (const blank of ["rows=", "rows=%20%20"])
    assert.equal(refusal(route(`${blank}&viewer=member:vera`)).reason, "MEANING_ROWS_NO_ARM", blank);
  const unknownArm = route("rows=legs&viewer=member:vera");
  assert.deepEqual(Object.keys(unknownArm).sort(), ["check", "detail", "ok", "reason", "translation"]);
  const bad = refusal(unknownArm);
  assert.deepEqual([bad.ok, bad.reason, bad.check, bad.translation],
    [false, "MEANING_ROWS_UNKNOWN_ARM", "C-23.2", MEANING_READ_CHECKS.MEANING_ROWS_UNKNOWN_ARM.translation]);
  assert.deepEqual(ARMS.filter((a) => !bad.detail.includes(a)), []);
  /* Case and surrounding space do not make an arm unknown. */
  const leg = JSON.stringify(w.retrieval.meaningRows({ q: "leg:hunch", rows: "leg", viewer: V("vera") }));
  for (const spelled of ["LEG", " leg ", "Leg"])
    assert.equal(JSON.stringify(w.retrieval.meaningRows({ q: "leg:hunch", rows: spelled, viewer: V("vera") })), leg, spelled);
  /* The route hands every argument through: its answer is the method's over the same arguments. */
  const routedAnswer = route(`rows=leg&q=${encodeURIComponent("has:leg")}&viewer=member:vera&limit=2&offset=1`, { ids: ["INQ-1", "INQ-3"] });
  const direct = w.retrieval.meaningRows({ q: "has:leg", rows: "leg", viewer: V("vera"), limit: "2", offset: "1", ids: ["INQ-1", "INQ-3"] });
  assert.deepEqual(routedAnswer, direct);
  const routed = meaning(routedAnswer);
  assert.deepEqual([routed.limit, routed.offset, routed.count, routed.total], [2, 1, 2, 6]);
  /** @type {ReadonlyArray<Cell>} */
  const asked = ["INQ-1", "INQ-3"];
  assert.ok(routed.rows.every((r) => asked.includes(r.bundle_id)), "the ids narrowed the scope");
  assert.equal(meaning(route("rows=leg")).total, 0, "no viewer stamp, nothing");
});
