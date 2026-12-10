/* inquiry's share of every promotion (promotion R39): the check that refuses a malformed basis, subject, supersession,
   division disclosure or cycle before the write, and the projection written in the promotion's transaction. Driven
   through the real `promotion.promote`. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { world, inquiryMd, sha, storage, answered } from "./fixture.mjs";
import { INQUIRY_TABLES, inquiryOwns, Inquiry } from "../../../src/inquiry/index.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
/** @import { Promoted } from "./fixture.mjs" */
/** @import { InquiryParts } from "../../../src/inquiry/index.mjs" */

/** A member map as inquiry's step answers it through the promotion (R39): its own members, each read by the test.
 *  @typedef {{[member: string]: unknown}} Fields */
/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => typeof v === "object" && v !== null;
/** A list a promotion's answer holds (inquiry's refusal's findings, its projection's content), each item read member
 *  by member; a missing list fails as reading it would.
 *  @param {unknown} list @param {string} member @returns {Fields[]} */
const listOf = (list, member) => {
  if (!isList(list)) throw new TypeError(`Cannot read properties of undefined (reading '${member}')`);
  return list.map((x) => {
    if (!isFields(x)) throw new TypeError(`Cannot read properties of an item of ${member} that is not an object`);
    return x;
  });
};
/** The findings inquiry's refusal names, as the refused promotion hands them back.
 *  @param {Promoted} r @returns {Fields[]} */
const findingsOf = (r) => listOf("findings" in r ? r.findings : undefined, "findings");
/** The content rows inquiry's projection names (R12), as the accepted promotion hands them back.
 *  @param {Promoted} r @returns {Fields[]} */
const contentOf = (r) => listOf("content" in r ? r.content : undefined, "content");
/** The migration replay inquiry's projection records (R12), as the accepted promotion hands it back.
 *  @param {Promoted} r @returns {Fields} */
const replayOf = (r) => {
  const v = "migration_replay" in r ? r.migration_replay : undefined;
  if (!isFields(v)) throw new TypeError("Cannot read properties of undefined (reading 'capture')");
  return v;
};

/** A row the read found; none fails as reading it would. @template T @param {T | null | undefined} r @returns {T} */
const found = (r) => {
  if (r === null || r === undefined) throw new TypeError("Cannot read properties of null");
  return r;
};
/** A value the test reads as text: a string, or the test fails here. @param {unknown} v @returns {string} */
const str = (v) => { if (typeof v !== "string") assert.fail(`not a string: ${typeof v}`); return v; };

const A = "INFO-2026-0001-a", B = "INFO-2026-0002-b";

test("R11 check: the leg grammar at the write (BASIS_REFUSED with each finding, its code and translation), content refusals, SUBJECT_REFUSED", () => {
  const w = world(); w.doc(A); w.doc(B);
  const bad = w.promote("INQ-2026-0001-q", inquiryMd("INQ-2026-0001-q", { legs: [{ target: A, role: "maybe" }] }));
  assert.equal(bad.ok, false); assert.equal(bad.reason, "BASIS_REFUSED");
  assert.ok(findingsOf(bad).every((x) => x.check && x.detail));
  assert.equal(w.record.head("INQ-2026-0001-q"), null, "nothing written");
  const unknownRow = w.promote("INQ-2026-0001-q", inquiryMd("INQ-2026-0001-q", { legs: [{ target: A, content_id: "f".repeat(64) }] }));
  assert.equal(unknownRow.reason, "BASIS_REFUSED");
  assert.ok(findingsOf(unknownRow).some((x) => x.check === "C-45.5" || /CONTENT_ROW_UNKNOWN/.test(JSON.stringify(x))), JSON.stringify(unknownRow));
  const extent = w.promote("INQ-2026-0001-q", inquiryMd("INQ-2026-0001-q", { legs: [{ target: A }],
    extra: [] }).replace("    role: supports", "    role: supports\n    extent_kind: dom"));
  assert.equal(extent.reason, "BASIS_REFUSED");
  assert.ok(findingsOf(extent).some((x) => x.code && x.translation), "a finding with a code carries its translation");
  const subj = w.promote("INQ-2026-0001-q", inquiryMd("INQ-2026-0001-q", { subject: "ENT-2026-0999" }));
  assert.equal(subj.reason, "SUBJECT_REFUSED"); assert.equal(found(findingsOf(subj)[0]).check, "C-2.8");
  w.entity("ENT-2026-0999");
  assert.equal(w.promote("INQ-2026-0001-q", inquiryMd("INQ-2026-0001-q", { subject: "ENT-2026-0999" })).ok, true);
  /* a replay is exempt from the shape arms (the record's history is holdable verbatim) */
  const replay = w.promote("INQ-2026-0002-r", inquiryMd("INQ-2026-0002-r", { legs: [{ target: A, role: "maybe" }] }), null, { replay: true });
  assert.equal(replay.ok, true, JSON.stringify(replay));
});

test("R11 check: SUPERSESSION_REFUSED (itself, unknown), NO_SIBLING_DISCLOSURE (parent does not list it, siblings differ)", () => {
  const w = world(); w.doc(A);
  const P = "INQ-2026-0005-p";
  w.inquiry(P, { legs: [{ target: A }] });
  /** @param {string} id @param {string} target @param {string[]} [extra] */
  const sup = (id, target, extra = []) => w.promote(id, inquiryMd(id, { refs: [{ target, rel: "supersedes", reason: "split" }],
    extra: [`division_parent: ${target}`, "division_siblings: [INQ-2026-0007-s]", ...extra] }));
  assert.equal(sup("INQ-2026-0006-c", "INQ-2026-0006-c").reason, "SUPERSESSION_REFUSED", "itself");
  assert.equal(sup("INQ-2026-0006-c", "INQ-2026-0099-x").reason, "SUPERSESSION_REFUSED", "unknown");
  const noReason = w.promote("INQ-2026-0006-c", inquiryMd("INQ-2026-0006-c", { refs: [{ target: P, rel: "supersedes" }] }));
  assert.equal(noReason.reason, "SUPERSESSION_REFUSED");
  const orphan = sup("INQ-2026-0006-c", P);
  assert.equal(orphan.reason, "NO_SIBLING_DISCLOSURE", "the parent does not list the child");
  /* a parent that lists its children: the siblings must match */
  w.promote(P, found(w.text(P)).replace("---\n\n## Question", "division:\n  reason: \"split\"\n  apportioned_by: member:alice\n  at: \"2026-09-27T00:00:00Z\"\n  into: [INQ-2026-0006-c, INQ-2026-0007-s, INQ-2026-0008-t]\n---\n\n## Question"));
  const missing = sup("INQ-2026-0006-c", P);
  assert.equal(missing.reason, "NO_SIBLING_DISCLOSURE"); assert.deepEqual("missing" in missing ? missing.missing : undefined, ["INQ-2026-0008-t"]);
  const ok = w.promote("INQ-2026-0006-c", inquiryMd("INQ-2026-0006-c", { refs: [{ target: P, rel: "supersedes", reason: "split" }],
    extra: [`division_parent: ${P}`, "division_siblings: [INQ-2026-0007-s, INQ-2026-0008-t]"] }));
  assert.equal(ok.ok, true, JSON.stringify(ok));
  assert.deepEqual(w.k.supersededBy(P), ["INQ-2026-0006-c"], "R12: the superseded-by index is written in the same promotion");
});

test("R11 R29 check: SELF_BASIS and BASIS_CYCLE (naming the whole path) keep the basis a DAG, even on replay; C-33.22, C-33.23", () => {
  const w = world(); w.doc(A);
  const self = w.promote("INQ-2026-0001-q", inquiryMd("INQ-2026-0001-q", { legs: [{ target: "INQ-2026-0001-q" }] }));
  assert.equal(self.reason, "SELF_BASIS"); assert.equal(self.check, "C-33.22"); assert.ok(self.translation);
  w.inquiry("INQ-2026-0001-q", { legs: [{ target: A }] });
  w.inquiry("INQ-2026-0002-r", { legs: [{ target: "INQ-2026-0001-q" }] });
  w.inquiry("INQ-2026-0003-s", { legs: [{ target: "INQ-2026-0002-r" }] });
  const cyc = w.promote("INQ-2026-0001-q", inquiryMd("INQ-2026-0001-q", { legs: [{ target: A }, { target: "INQ-2026-0003-s" }] }), undefined, { replay: true });
  assert.equal(cyc.reason, "BASIS_CYCLE"); assert.equal(cyc.check, "C-33.23");
  assert.deepEqual(cyc.path, ["INQ-2026-0001-q", "INQ-2026-0003-s", "INQ-2026-0002-r", "INQ-2026-0001-q"]);
  assert.deepEqual(w.k.cyclePath("INQ-2026-0001-q", ["INQ-2026-0003-s"]), cyc.path);
  assert.equal(w.k.cyclePath("INQ-2026-0003-s", [A]), null);
});

test("R12 projection: inquiry_basis re-derived whole from basis[]; each leg's content row named, carried or minted; exclusions; count and subject", () => {
  const w = world(); const [capA] = w.doc(A); w.doc(B); w.entity("ENT-2026-0001");
  const first = w.inquiry("INQ-2026-0001-q", { subject: "ENT-2026-0001",
    legs: [{ target: A }, { target: B, role: "cuts_against", note: "against" }],
    extra: ["completeness:", '  statement: "what we covered"', "  author: member:alice", '  at: "2026-09-27T00:00:00Z"',
            "completeness_excluded:", `  - target: ${B}`, '    description: "the other memo"', '    reason: "out of scope"',
            '  - description: "a records request"', '    reason: "outstanding"'] });
  assert.deepEqual(contentOf(first).map((c) => [c.ord, c.minted, c.carried]), [[0, true, false], [1, true, false]]);
  const legs = w.rows(`SELECT ord, target_id, target_type, role, note, content_id FROM inquiry_basis WHERE bundle_id=? ORDER BY ord`, "INQ-2026-0001-q");
  assert.deepEqual(legs.map((l) => [l.ord, l.target_id, l.target_type, l.role, l.note]),
    [[0, A, "information", "supports", null], [1, B, "information", "cuts_against", "against"]]);
  assert.equal(found(w.row(`SELECT capture_sha FROM content WHERE content_id=?`, found(legs[0]).content_id)).capture_sha, capA);
  const x = w.rows(`SELECT ord, target_id, description, reason, author FROM inquiry_exclusions WHERE bundle_id=? ORDER BY ord`, "INQ-2026-0001-q");
  assert.deepEqual(x.map((r) => [r.target_id, r.description, r.reason, r.author]),
    [[B, "the other memo", "out of scope", "member:alice"], [null, "a records request", "outstanding", "member:alice"]]);
  const b = found(w.row(`SELECT inquiry_basis_count, inquiry_subject_entity FROM inquiry_bundle_facts WHERE bundle_id=?`,
                  "INQ-2026-0001-q"));
  assert.deepEqual([b.inquiry_basis_count, b.inquiry_subject_entity], [2, "ENT-2026-0001"],
    "the count and the subject in this module's table (R36, R40; N136)");
  assert.equal(found(w.row(`SELECT inquiry_subject_entity FROM bundles WHERE bundle_id=?`, "INQ-2026-0001-q")).inquiry_subject_entity,
               null, "nothing is written to bundles' old column");
  /* a re-promotion that REORDERS the legs keeps each leg's content row (carried, keyed by target and extent, not ord) */
  const again = w.promote("INQ-2026-0001-q", inquiryMd("INQ-2026-0001-q", { subject: "ENT-2026-0001",
    legs: [{ target: B, role: "cuts_against" }, { target: A }] }));
  assert.equal(again.ok, true, JSON.stringify(again));
  assert.deepEqual(contentOf(again).map((c) => [c.target, c.carried, c.minted]), [[B, true, false], [A, true, false]]);
  const after = w.rows(`SELECT target_id, content_id FROM inquiry_basis WHERE bundle_id=? ORDER BY ord`, "INQ-2026-0001-q");
  assert.equal(found(after[1]).content_id, found(legs[0]).content_id, "byte for byte the same row");
  assert.equal(w.count("inquiry_exclusions"), 0, "exclusions re-derived whole: the revision names none");
  /* a named content id is taken at its word */
  const named = w.promote("INQ-2026-0001-q", inquiryMd("INQ-2026-0001-q", { subject: "ENT-2026-0001",
    legs: [{ target: A, content_id: str(found(legs[0]).content_id) }] }));
  assert.deepEqual(contentOf(named).map((c) => [c.content_id, c.minted, c.carried]), [[found(legs[0]).content_id, false, false]]);
});

test("R12 projection: a creation admitted as a migration replay records its capture and promotion key", () => {
  const w = world();
  const r = w.promote("INQ-2026-0001-q", inquiryMd("INQ-2026-0001-q"), null, { migrationReplay: { capture: "c".repeat(64), promotion: "P-1" } });
  assert.equal(r.ok, true); assert.deepEqual([replayOf(r).capture, replayOf(r).promotion], ["c".repeat(64), "P-1"]);
  assert.equal(found(w.row(`SELECT promotion_key FROM inquiry_migration_replays WHERE bundle_id=?`, "INQ-2026-0001-q")).promotion_key, "P-1");
});

test("R34 a leg that cuts against travels the projection like a supporting one", () => {
  const w = world(); w.doc(A);
  w.inquiry("INQ-2026-0001-q", { legs: [{ target: A, role: "cuts_against" }] });
  assert.equal(found(found(answered(w.k.basisFor("INQ-2026-0001-q")).legs)[0]).role, "cuts_against");
  assert.equal(found(found(answered(w.k.restingOn(A)).dependents)[0]).role, "cuts_against");
});

test("R36 the module's tables carry bundle_id and are declared to record-core's purge, which clears them per bundle", () => {
  const w = world(); w.doc(A);
  assert.equal(w.promote("INQ-2026-0001-q", inquiryMd("INQ-2026-0001-q", { legs: [{ target: A }] }), null,
    { memberUserAgent: "Mozilla/5.0" }).ok, true);
  assert.equal(w.promote("INQ-2026-0001-q", found(w.text("INQ-2026-0001-q")).replace("---\n\n## Question",
    `contradiction:\n  candidate: ${"c".repeat(64)}\n---\n\n## Question`)).ok, true);
  assert.deepEqual(INQUIRY_TABLES, ["inquiry_exclusions", "inquiry_migration_replays", "inquiry_member_agents",
                                    "inquiry_contradiction_links", "inquiry_bundle_facts", "inquiry_findings",
                                    "inquiry_dated_waits", "inquiry_person_warnings", "inquiry_ground_changes"]);
  /* T33 (plan Rules (6)): each declared explicitly, with the default form's classes, the sight of the bundle it names,
     and the dated waits told to their setter alone */
  const declared = w.record.declaredTables().filter((d) => d.module === "inquiry");
  assert.deepEqual(declared.map((d) => d.name), INQUIRY_TABLES);
  for (const d of declared)
    assert.deepEqual({ purge: d.purge, expunge: d.expunge, export: d.export, sight: d.sight, derive: d.derive,
                       version_chain: d.version_chain }, { purge: "clear", expunge: "none", export: "admin-only",
      sight: d.name === "inquiry_dated_waits" ? "owner" : "bundle", derive: "stored", version_chain: false }, d.name);
  assert.deepEqual([...found(found(declared.find((d) => d.name === "inquiry_findings")).keys)], ["bundle_id", "project_id"]);
  for (const t of INQUIRY_TABLES) {
    assert.ok(w.rows(`PRAGMA table_info(${t})`).some((c) => c.name === "bundle_id"), t);
    assert.ok(inquiryOwns(t) && inquiryOwns({ name: t }));
  }
  /* R53's finding row, keyed by its question and by the project its lens was read for */
  w.st.sql.exec(`INSERT INTO inquiry_findings (bundle_id, project_id, lens_state, at) VALUES (?,?,?,?)`,
    "INQ-2026-0001-q", "PROJ-2026-0001-p", "none", "2026-09-28T01:00:00Z");
  const r = w.record.purge({ bundleId: "INQ-2026-0001-q" });
  assert.equal(w.count("inquiry_findings"), 0, "R53's finding is purged with its question");
  assert.equal(w.count("inquiry_basis"), 0, "leg-earning's table (R40, its R12) clears with the inquiry too");
  assert.equal(found(w.record.declaredTables().find((d) => d.name === "inquiry_basis")).module, "leg-earning",
    "inquiry_basis is declared by leg-earning, not here (K1505 (2))");
  assert.equal(w.count("inquiry_member_agents"), 0);
  assert.equal(w.count("inquiry_contradiction_links"), 0, "R48's projection is purged with its inquiry");
  assert.equal(w.count("inquiry_bundle_facts"), 0, "the leg count and superseded-by index are purged with it (N136)");
  /* the list is every table this module's migration creates, and only those: none is left undeclared to purge */
  const bare = storage();
  new Inquiry(/** @type {InquiryParts} a bare store's parts: migration reads its storage alone */ (/** @type {unknown} */ ({ storage: bare }))).migrate();
  assert.deepEqual(bare.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`).map((t) => t.name),
                   [...INQUIRY_TABLES].sort(), "the tables a bare store's migration creates are the tables declared");
});

test("R37 no place is named in this module's behaviour or outward text", () => {
  const dir = new URL("../../../src/inquiry/", import.meta.url);
  for (const f of readdirSync(dir)) {
    const text = readFileSync(new URL(f, dir), "utf8");
    assert.ok(!/oakland|alameda/i.test(text), `${f} names a place`);
  }
});

test("R40 R43 the read contract: inquiry_basis's columns and inquiry_bundle_facts.inquiry_subject_entity, as R12 records them", () => {
  const w = world(); w.doc(A); w.entity("ENT-2026-0001");
  w.inquiry("INQ-2026-0001-q", { subject: "ENT-2026-0001", legs: [{ target: A, note: "n" }] });
  const cols = w.rows(`PRAGMA table_info(inquiry_basis)`).map((c) => c.name);
  for (const c of ["bundle_id", "ord", "role", "target_id", "content_id", "note"]) assert.ok(cols.includes(c), c);
  const fcols = w.rows(`PRAGMA table_info(inquiry_bundle_facts)`);
  assert.deepEqual(fcols.filter((c) => c.name === "inquiry_subject_entity").map((c) => c.type), ["TEXT"]);
  assert.equal(found(fcols.find((c) => c.name === "bundle_id")).pk, 1, "one row per bundle");
  const joined = found(w.row(`SELECT ib.bundle_id, ib.ord, ib.role, ib.target_id, ib.content_id, ib.note, f.inquiry_subject_entity
                          FROM inquiry_basis ib LEFT JOIN inquiry_bundle_facts f ON f.bundle_id = ib.bundle_id`));
  assert.deepEqual([joined.bundle_id, joined.ord, joined.role, joined.target_id, joined.note, joined.inquiry_subject_entity],
    ["INQ-2026-0001-q", 0, "supports", A, "n", "ENT-2026-0001"]);
  const contentId = joined.content_id;
  if (typeof contentId !== "string") throw new TypeError(`The "string" argument must be of type string, got ${typeof contentId}`);
  assert.match(contentId, /^[0-9a-f]{64}$/);
  assert.equal(w.k.subjectEntityOf("INQ-2026-0001-q"), "ENT-2026-0001", "R43 answers the recorded subject");
  w.promote("INQ-2026-0001-q", inquiryMd("INQ-2026-0001-q", { legs: [{ target: A }] }));
  assert.equal(found(w.row(`SELECT inquiry_subject_entity FROM inquiry_bundle_facts WHERE bundle_id=?`, "INQ-2026-0001-q"))
    .inquiry_subject_entity, null, "null for none");

  assert.equal(w.k.subjectEntityOf("INQ-2026-0001-q"), null);
  assert.equal(w.k.subjectEntityOf("INQ-2026-0099-x"), null, "a bundle with no row reads as null");
  assert.equal(w.k.subjectEntityOf(null), null, "never throws");
});

test("R11 K681 the entry arm at the write: inquiry-grammar's entry requirements, division block and subject shape refuse a promotion synchronously, BASIS_REFUSED at C-2.8; a replay is exempt", () => {
  const w = world(); w.doc(A);
  const Q = "INQ-2026-0011-e";
  const robot = w.promote(Q, inquiryMd(Q).replace("surfaced_by: human", "surfaced_by: robot"));
  assert.deepEqual([robot.ok, robot.reason], [false, "BASIS_REFUSED"]);
  assert.ok(findingsOf(robot).some((x) => x.check === "C-2.8" && x.detail === localize("inquiry-grammar.grammar.surfaced_by_surfaced_by_is_p",
    "who surfaced this inquiry is '{surfaced_by}', which is not one of: agent, human", { surfaced_by: "robot" })), JSON.stringify(robot));
  assert.equal(w.record.head(Q), null, "nothing written");
  /* a question resting on nothing: no basis, no grounds, still judged (the arm is not only the leg grammar) */
  const deferred = w.promote(Q, inquiryMd(Q, { state: "deferred" }));
  assert.ok(findingsOf(deferred).some((x) => x.detail === localize("inquiry-grammar.grammar.current_state_state_requires_a_p",
    "the {current_state} state requires a non-empty reason", { current_state: "deferred" })));
  const concluded = w.promote(Q, inquiryMd(Q, { state: "concluded" }));
  assert.deepEqual(concluded.reason, "BASIS_REFUSED");
  assert.ok(findingsOf(concluded).some((x) => /concluded state requires a non-empty conclusion/.test(String(x.detail))));
  assert.ok(findingsOf(concluded).some((x) => /at least one basis leg/.test(String(x.detail))));
  const divided = w.promote(Q, inquiryMd(Q, { state: "divided", legs: [{ target: A }] }));
  assert.ok(findingsOf(divided).some((x) => /divided state requires a division block/.test(String(x.detail))));
  const shape = w.promote(Q, inquiryMd(Q, { subject: "not-an-entity" }));
  assert.ok(findingsOf(shape).some((x) => x.check === "C-2.8" && x.detail === localize("inquiry-grammar.grammar.subject_entity_string_is_not_p",
    "the subject entity '{String}' is not an entry in the subject registry", { String: "not-an-entity" })), "the shape before the registry");
  const caseKey = w.promote(Q, inquiryMd(Q, { extra: ["case_id: CASE-2026-0001"] }));
  assert.ok(findingsOf(caseKey).some((x) => x.detail === localize("inquiry-grammar.grammar.a_finding_s_bytes_name_p",
    "this inquiry carries case facts of its own: since the case document took over, the case's identity, edition, producing project, scope, roster, load-bearing partition, bias acknowledgement and bar are signed once, in the case document a member reviews and ratifies, and not in each member's front matter. An inquiry is a member of a case because the case pinned its version, and that pin is inside the bytes the case's signer signed",
    { k: "case_id" })));
  /* negative controls: the well-formed question lands, and a replay of the malformed one is held verbatim */
  assert.equal(w.promote(Q, inquiryMd(Q)).ok, true);
  assert.equal(w.promote("INQ-2026-0012-r", inquiryMd("INQ-2026-0012-r").replace("surfaced_by: human", "surfaced_by: robot"),
    null, { replay: true }).ok, true);
});
