/* The gated read (R6, R22), the cache's pair (R13), the bar (R14–R16, R21, R24's C-32.9 and R15's C-107.1), the
   table's purge exemption (R23), the ops (K3) and the no-place rule (R25), driven at the module's interface. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, MACHINE, ADMIN, MEMBER, REASON } from "./fixture.mjs";
import { strengthOps, STRENGTH_BAR_CHECKS, STRENGTH_AXES, barAxisWords } from "../../../src/strength/index.mjs";
import { noSuchProject } from "../../../src/membership/index.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
import { migrateStrength } from "../../../src/strength/schema.mjs";
/** @import { RedactedAxis, GroupBarArgs, StrengthOpsTable } from "../../../src/strength/index.mjs" */
/** @import { LegInput } from "./fixture.mjs" */

const INQ = "INQ-2026-0001-a";
const PROJ = "PROJ-2026-0042-abc";

function projected() {
  const w = world();
  w.bundle("INFO-2026-0001-a");
  w.bundle("INFO-2026-0002-a");
  w.project(PROJ, ["alice"]);
  w.member("alice");
  w.member("carol");
  w.inquiry("INQ-2026-0002-a", [{ target: PROJ, grade: "C", axis: "connection", source: "resolution" }]);
  w.inquiry(INQ, [
    { target: "INFO-2026-0001-a", grade: "B", axis: "connection", source: "resolution" },
    { target: "INQ-2026-0002-a" },
  ]);
  return w;
}

test("R6: NO_ID; an absent or invisible id is NO_SUCH_BUNDLE, one answer; NOT_AN_INQUIRY after sight", () => {
  const w = projected();
  const noId = w.s.inquiryStrength({ viewer: MACHINE });
  assert.ok(!noId.ok && "detail" in noId);
  assert.equal(noId.reason, "NO_ID");
  assert.equal(noId.detail, localize("strength.index.the_derived_pair_is_asked", "the derived pair is asked of one inquiry: pass id=<record id>"));
  const absent = w.s.inquiryStrength({ id: "INQ-2026-0099-a", viewer: MACHINE });
  const unseen = w.s.inquiryStrength({ id: INQ, viewer: "someone" });
  assert.deepEqual(absent, { ok: false, reason: "NO_SUCH_BUNDLE", target: "INQ-2026-0099-a" });
  assert.deepEqual(unseen, { ok: false, reason: "NO_SUCH_BUNDLE", target: INQ });
  const doc = w.s.inquiryStrength({ id: "INFO-2026-0001-a", viewer: MACHINE });
  assert.ok(!doc.ok && "object_type" in doc);
  assert.equal(doc.reason, "NOT_AN_INQUIRY");
  assert.equal(doc.object_type, "information");
  /* N458: members read "record", never "bundle", in a refusal's sentence. */
  for (const r of [noId, doc]) assert.doesNotMatch(r.detail, /bundle/i);
});

/* Every id field a named member may carry, and every list of named members an axis or a ground holds. */
/** @type {Array<"bundle_id" | "target_id" | "inherited_from" | "through">} */
const ID_FIELDS = ["bundle_id", "target_id", "inherited_from", "through"];
/** @param {RedactedAxis} axis an axis as a viewer reads it */
const membersOf = (axis) => [axis, ...(axis.grounds ?? [])].flatMap((p) =>
  [...(p.weakest !== undefined ? [p.weakest] : []), ...(p.not_load_bearing ?? []), ...(p.undetermined_at ?? [])]);

test("R6, R22: a member the viewer may not see is withheld whole, fields and prose; out_of_view says only that; record facts stand", () => {
  const w = projected();
  const machine = w.s.inquiryStrength({ id: INQ, viewer: MACHINE });
  assert.equal(machine.ok, true);
  assert.ok(machine.ok);
  assert.equal(machine.out_of_view, undefined);
  const live = w.s.strengthOf(INQ);
  assert.ok(live.ok);
  for (const axis of STRENGTH_AXES) {
    assert.equal(machine[axis].out_of_view, undefined, "a viewer who sees everything gets the derivation verbatim");
    assert.deepEqual(machine[axis], live[axis]);
  }
  const carol = w.s.inquiryStrength({ id: INQ, viewer: "member:carol" });
  assert.equal(carol.ok, true);
  assert.ok(carol.ok);
  assert.equal(carol.out_of_view, true);
  const c = carol.connection;
  assert.equal(c.out_of_view, true);
  assert.equal(c.grade, machine.connection.grade, "the grade does not change with the reader");
  assert.equal(c.state, machine.connection.state);
  const all = JSON.stringify(carol);
  assert.ok(!all.includes(PROJ), "the project is named nowhere, fields or prose");
  assert.doesNotMatch(all, /may not see|withheld|\bhidden\b/, "no placeholder stands where it was");
  /* The seen leg through which the unseen one was reached stays, with no `through` key at all. */
  assert.ok(c.weakest && machine.connection.weakest);
  assert.equal(c.weakest.target_id, "INQ-2026-0002-a");
  assert.ok(!("through" in c.weakest));
  assert.equal(machine.connection.weakest.through, PROJ);
  assert.ok(c.detail.startsWith(word("strength.arithmetic.no_stronger_than_the_weakest",
    { axis: "connection", grade: "C", leg: "INQ-2026-0002-a", via: "" })), "the sentence says what it derived, by key");
  assert.ok(c.detail.endsWith(word("strength.out_of_view_words")));
  for (const m of membersOf(c)) for (const f of ID_FIELDS) assert.notEqual(m?.[f], null, `no null ${f}`);
  const alice = w.s.inquiryStrength({ id: INQ, viewer: "member:alice" });
  assert.ok(alice.ok);
  assert.ok(JSON.stringify(alice.connection).includes(PROJ), "a participant sees the project");
  assert.equal(alice.out_of_view, undefined);
  for (const axis of STRENGTH_AXES) assert.ok(axis in carol);
});

/* Legs to projects carol may not see, in every place a member is named: the weakest, a ground's weakest, the not
   load-bearing list, and a load-bearing member no list names. `n` copies of each unseen leg. */
/** @param {number} n how many copies of each unseen leg */
function hiddenWorld(n) {
  const w = world();
  w.member("alice");
  w.member("carol");
  w.bundle("INFO-2026-0001-a");
  w.bundle("INFO-2026-0002-a");
  /** @type {LegInput[]} */
  const legs = [{ target: "INFO-2026-0001-a", grade: "C", axis: "connection", source: "resolution" },
                { target: "INFO-2026-0002-a", grade: "B", axis: "connection", source: "resolution", ground: "seen" }];
  for (let k = 0; k < n; k++) {
    /** @param {number} i */
    const p = (i) => `PROJ-2026-00${i}${k}-hid`;
    for (const i of [1, 2, 3, 4]) w.project(p(i), ["alice"]);
    legs.push({ target: p(1), grade: "D", axis: "connection", source: "resolution" },
              { target: p(2), grade: "A", axis: "connection", source: "resolution" },
              { target: p(3) },
              { target: p(4), grade: "D", axis: "connection", source: "resolution", ground: "unseen" });
  }
  w.inquiry(INQ, legs);
  return w;
}

test("R6: no count of what is withheld can be read from the answer: one unseen leg of each kind and three answer alike", () => {
  const one = hiddenWorld(1), three = hiddenWorld(3);
  const all1 = one.s.strengthOf(INQ), all3 = three.s.strengthOf(INQ);
  assert.ok(all1.ok && all3.ok);
  assert.notEqual(all1.connection.population, all3.connection.population, "the record's own counts differ");
  const a = one.s.inquiryStrength({ id: INQ, viewer: "member:carol" });
  const b = three.s.inquiryStrength({ id: INQ, viewer: "member:carol" });
  assert.deepEqual(a, b, "the same answer, byte for byte, whatever the number withheld");
  assert.ok(a.ok);
  assert.equal(a.out_of_view, true);
  for (const axis of STRENGTH_AXES) {
    const x = a[axis];
    assert.equal(x.out_of_view, true);
    assert.equal(x.grade, all1[axis].grade, "the grade stands");
    assert.equal(x.state, all1[axis].state);
    for (const p of [x, ...(x.grounds ?? [])]) {
      assert.ok(!("load_bearing" in p) && !("population" in p), "no count");
      assert.ok(p.weakest === null || !("weakest" in p) || p.weakest.target_id.startsWith("INFO-"),
                "the weakest is named only when seen");
    }
    for (const m of membersOf(x)) {
      if (m == null) continue;
      for (const f of ID_FIELDS) if (f in m) {
        const id = m[f];
        assert.ok(typeof id === "string");
        assert.ok(id && !id.startsWith("PROJ-"), `${f} is seen`);
      }
    }
  }
  const text = JSON.stringify(a);
  assert.doesNotMatch(text, /PROJ-/);
  assert.doesNotMatch(text, /may not see|withheld|\bhidden\b/);
  /* The axis's weakest (a D on an unseen project) is withheld, its grade standing; the seen ground keeps its own. */
  assert.equal(a.connection.grade, "D");
  assert.ok(!("weakest" in a.connection));
  const derived = localize("strength.arithmetic.no_stronger_than_the_weakest",
    "{axis} {grade} — no stronger than the weakest {axis} it rests on, which is {leg}{via}.",
    { axis: "connection", grade: "D", leg: "@", via: "" }).split(", which is")[0];
  assert.ok(a.connection.detail.startsWith(`${derived}. `), "the sentence still says what it derived");
  assert.ok(a.connection.grounds);
  const g = Object.fromEntries(a.connection.grounds.map((x) => [x.ground, x]));
  assert.equal(g.seen.weakest.target_id, "INFO-2026-0002-a");
  assert.ok(!("weakest" in g.unseen));
  assert.deepEqual(a.connection.grounds.flatMap((x) => x.not_load_bearing), [], "the ungraded unseen leg is in no list");
  /* A participant sees every member and every count. */
  const alice = three.s.inquiryStrength({ id: INQ, viewer: "member:alice" });
  assert.ok(alice.ok);
  assert.equal(alice.out_of_view, undefined);
  assert.deepEqual(alice.connection, all3.connection);
});

test("R6: computed on read, never from a cache: a raised leg below shows at once", () => {
  const w = projected();
  const beforeAnswer = w.s.inquiryStrength({ id: INQ, viewer: MACHINE });
  assert.ok(beforeAnswer.ok);
  const before = beforeAnswer.connection.grade;
  const below = w.basis.get("INQ-2026-0002-a");
  assert.ok(below && below[0]);
  below[0].grade = "A";
  const afterAnswer = w.s.inquiryStrength({ id: INQ, viewer: MACHINE });
  assert.ok(afterAnswer.ok);
  const after = afterAnswer.connection.grade;
  assert.equal(before, "C");
  assert.equal(after, "B");
});

test("R13: the cache's pair is the capture and connection grade and state of R1–R5, and null for a bundle that is not an inquiry", () => {
  const w = projected();
  const s = w.s.strengthOf(INQ);
  const c = w.s.cacheOf(INQ, true);
  assert.ok(s.ok && c);
  assert.deepEqual(c.capture, { grade: s.capture.grade, state: s.capture.state });
  assert.deepEqual(c.connection, { grade: s.connection.grade, state: s.connection.state });
  assert.equal(w.s.cacheOf("INFO-2026-0001-a", false), null);
});

test("R14: a project's bar: a declared axis carries its letter, an undeclared one is null and stated in words; none is absent, not zero", () => {
  const w = projected();
  w.file(PROJ, "bundle.md", "---\nrequired_strength:\n  capture: B\n  testimony: A\n---\n# P\n");
  const bar = w.s.projectBar(PROJ);
  assert.equal(bar.declared, true);
  assert.equal(bar.capture, "B");
  assert.equal(bar.connection, null);
  assert.ok(!("testimony" in bar), "the bar stays a pair");
  assert.ok(bar.detail.includes(`capture B, ${word("strength.map.bar_set_axis", { axis: "connection" })}`));
  assert.equal(barAxisWords({ capture: null, connection: "C" }), `${word("strength.map.bar_set_axis", { axis: "capture" })}, connection C`);
  w.project("PROJ-2026-0043-def");
  w.file("PROJ-2026-0043-def", "bundle.md", "---\nrequired_strength:\n  capture: Z\n---\n");
  const none = w.s.projectBar("PROJ-2026-0043-def");
  assert.equal(none.declared, false);
  assert.equal(none.capture, null);
  assert.equal(none.detail, localize("strength.index.declares_no_required_evidentiary_strength",
    "{project} declares no required evidentiary strength, so nothing in this case was measured against one. An absent bar is not a bar of zero, and this case makes no claim to have cleared any standard. A project declares its bar by its own act, written into the project's document as an authored, dated, on-the-record entry.",
    { project: "PROJ-2026-0043-def" }));
});

test("R15, R24: a machine is refused C-32.9; a member who is not an active administrator C-107.1; an active administrator may", () => {
  const w = projected();
  w.member(ADMIN, "admin");
  w.member(MEMBER);
  w.member("admin-gone", "admin", "revoked");
  for (const who of ["", "class:member", "token:daemon"]) {
    const r = w.s.strengthBarSet({ reason: REASON, capture: "B", author: who });
    assert.equal(r.reason, "MACHINE_CANNOT_DECLARE", who);
    assert.ok(!r.ok && "check" in r);
    assert.equal(r.check, "C-32.9");
    assert.equal(r.translation, STRENGTH_BAR_CHECKS.MACHINE_CANNOT_DECLARE.translation);
  }
  for (const who of [MEMBER, "admin-gone", "nobody"]) {
    const r = w.s.strengthBarSet({ reason: REASON, capture: "B", author: who });
    assert.equal(r.reason, "STRENGTH_BAR_NOT_ADMIN", who);
    assert.ok(!r.ok && "check" in r);
    assert.equal(r.check, "C-107.1");
    assert.equal(r.translation, STRENGTH_BAR_CHECKS.STRENGTH_BAR_NOT_ADMIN.translation);
  }
  const written = w.rows(`SELECT COUNT(*) AS n FROM group_strength_bar`)[0];
  assert.ok(written);
  assert.equal(written.n, 0, "nothing was written");
  assert.equal(w.s.strengthBarSet({ reason: REASON, capture: "B", author: ADMIN }).ok, true);
});

test("R15: the group named or the producing group; BAD_GRADE; NO_BAR; the answer says it seeds new projects and gates nothing", () => {
  const w = projected();
  w.member(ADMIN, "admin");
  /* N208: BAD_GRADE is strength's own condition with its own row in C-107, for either axis, and writes nothing. */
  /** @type {Array<[GroupBarArgs, string]>} */
  const bars = [[{ capture: "E" }, "capture"], [{ capture: "B", connection: "AA" }, "connection"],
                [{ connection: 3 }, "connection"]];
  for (const [bar, axis] of bars) {
    const bad = w.s.strengthBarSet({ ...bar, author: ADMIN });
    assert.equal(bad.ok, false);
    assert.ok(!bad.ok && "axis" in bad);
    assert.equal(bad.reason, "BAD_GRADE");
    assert.equal(bad.code, "BAD_GRADE");
    assert.equal(bad.axis, axis);
    assert.equal(bad.check, "C-107.2");
    assert.equal(bad.check, STRENGTH_BAR_CHECKS.BAD_GRADE.check);
    assert.equal(bad.translation, STRENGTH_BAR_CHECKS.BAD_GRADE.translation);
    assert.equal(bad.detail, localize("strength.index.axis_must_be_one_of_or_null",
      "{axis} must be one of {grades}, or null", { axis, grades: "A, B, C, D" }));
  }
  const written = w.rows(`SELECT COUNT(*) AS n FROM group_strength_bar`)[0];
  assert.ok(written);
  assert.equal(written.n, 0, "a refused grade writes nothing");
  assert.equal(w.s.strengthBarSet({ author: ADMIN }).reason, "NO_BAR");
  const r = w.s.strengthBarSet({ reason: REASON, capture: "B", author: ADMIN });
  assert.ok(r.ok);
  assert.equal(r.group, "grp-one");
  assert.equal(r.author, ADMIN);
  assert.equal(r.at, w.clock.now);
  assert.equal(r.note, word("strength.note.default_project_starts", { bar_honest_note: HONEST_NOTE }));
  const named = w.s.strengthBarSet({ reason: REASON, group: "grp-two", connection: "C", author: ADMIN });
  assert.ok(named.ok);
  assert.equal(named.group, "grp-two");
  assert.deepEqual(w.rows(`SELECT group_id, capture, connection, author FROM group_strength_bar ORDER BY group_id`),
    [{ group_id: "grp-one", capture: "B", connection: null, author: ADMIN },
     { group_id: "grp-two", capture: null, connection: "C", author: ADMIN }]);
  const u = world({ group: null });
  u.member(ADMIN, "admin");
  const und = u.s.strengthBarSet({ reason: REASON, capture: "B", author: ADMIN });
  assert.equal(und.reason, "GROUP_UNDETERMINED");
  assert.ok(!und.ok && "check" in und);
  assert.ok(und.check);
});

/* R15 (DEC-105, H12; DEC-124): the bar's honest note, in the ruling's words with the product named Civicsmith, as a
   reader checks for it. */
const HONEST_NOTE = word("strength.bar_honest_note");
/** @param {{ readonly note: unknown }} answer an answer of the bar, or one stripped of its note */
const noteHolds = (answer) => assert.ok(typeof answer.note === "string" && answer.note.includes(HONEST_NOTE),
                                        "the answer's note carries DEC-105's words");

test("R15 (DEC-105): the answer's note carries the bar's honest note in DEC-105's words, beside that it seeds new projects and gates nothing (negative control: an answer without it fails)", () => {
  const w = projected();
  w.member(ADMIN, "admin");
  const r = w.s.strengthBarSet({ reason: REASON, capture: "B", author: ADMIN });
  assert.equal(r.ok, true);
  assert.ok(r.ok);
  noteHolds(r);
  assert.equal(r.note, word("strength.note.default_project_starts", { bar_honest_note: HONEST_NOTE }));
  assert.ok(!r.note.includes("CivicOS"), "the product is named as DEC-124 names it");
  for (const stripped of [{ ...r, note: r.note.replace(HONEST_NOTE, "") }, { ...r, note: undefined },
                          { ...r, note: HONEST_NOTE.slice(0, 40) },
                          { ...r, note: r.note.replace("Civicsmith", "CivicOS") }])
    assert.throws(() => noteHolds(stripped), assert.AssertionError);
});

test("R15, C-107.3 (DEC-88): a reason absent, not a string, blank or of 2,001 characters is refused BAR_NO_REASON, asked after NO_BAR, with nothing written and the earlier default and its reason unchanged", () => {
  const w = projected();
  w.member(ADMIN, "admin");
  const first = w.s.strengthBarSet({ reason: "  The first reason.  ", capture: "C", author: ADMIN });
  assert.equal(first.ok, true);
  assert.equal(first.reason, "The first reason.", "recorded trimmed, as judged");
  const held = () => w.rows(`SELECT group_id, capture, connection, author, at, reason FROM group_strength_bar`);
  const before = held();
  w.clock.now = "2026-09-29T00:00:00.000Z";
  for (const reason of [undefined, null, 42, ["a reason"], { text: "a reason" }, "", "   \n\t ", "x".repeat(2001),
                        ` ${"y".repeat(2001)} `]) {
    const r = w.s.strengthBarSet({ reason, capture: "A", connection: "B", author: ADMIN });
    assert.equal(r.ok, false, String(reason).slice(0, 20));
    assert.ok(!r.ok && "limit" in r);
    assert.equal(r.reason, "BAR_NO_REASON");
    assert.equal(r.code, "BAR_NO_REASON");
    assert.equal(r.check, "C-107.3");
    assert.equal(r.translation, STRENGTH_BAR_CHECKS.BAR_NO_REASON.translation);
    assert.equal(r.limit, 2000);
    assert.deepEqual(held(), before, "nothing written: the earlier default and its reason stand");
  }
  const absentReason = w.s.strengthBarSet({ capture: "A", author: ADMIN });
  assert.ok(!absentReason.ok);
  assert.equal(absentReason.detail, localize("strength.index.give_the_reason_the_team_sets_this_bar",
    "give the reason the team sets this bar, as text in your own words (reason=…). Nothing was declared."));
  const blankReason = w.s.strengthBarSet({ reason: " ", capture: "A", author: ADMIN });
  assert.ok(!blankReason.ok);
  assert.equal(blankReason.detail, localize("strength.index.the_reason_given_is_blank_why_the_team",
    "the reason given is blank; say in your own words why the team sets this bar. Nothing was declared."));
  const longReason = w.s.strengthBarSet({ reason: "z".repeat(2001), capture: "A", author: ADMIN });
  assert.ok(!longReason.ok);
  assert.equal(longReason.detail,
    localize("strength.index.the_reason_given_is_characters_team",
      "the reason given is {length} characters, and a reason is at most {max}. Nothing was declared.", { length: 2001, max: 2000 }));
  /* Order: every earlier refusal is asked first. */
  assert.equal(w.s.strengthBarSet({ author: ADMIN }).reason, "NO_BAR");
  assert.equal(w.s.strengthBarSet({ capture: "E", author: ADMIN }).reason, "BAD_GRADE");
  assert.equal(w.s.strengthBarSet({ capture: "A", author: MEMBER }).reason, "STRENGTH_BAR_NOT_ADMIN");
  assert.equal(w.s.strengthBarSet({ capture: "A", author: MACHINE }).reason, "MACHINE_CANNOT_DECLARE");
  /* At the bound it is accepted, and replaces the default with its own reason. */
  const at = w.s.strengthBarSet({ reason: "r".repeat(2000), capture: "A", author: ADMIN });
  assert.equal(at.ok, true);
  assert.deepEqual(held(), [{ group_id: "grp-one", capture: "A", connection: null, author: ADMIN, at: w.clock.now,
                              reason: "r".repeat(2000) }]);
});

test("R15, R16 (DEC-88): a reasoned bar is read back by strengthBarOf with the default; one set before DEC-88 reads its reason as null; the op passes the body's reason whole", () => {
  const w = projected();
  w.member(ADMIN, "admin");
  w.s.strengthBarSet({ reason: REASON, capture: "B", connection: "C", author: ADMIN });
  const read = w.s.strengthBarOf({ viewer: MACHINE });
  assert.ok(read.ok && "seeds_new_projects" in read);
  assert.deepEqual(read.bar, { group_id: "grp-one", capture: "B", connection: "C", author: ADMIN, at: w.clock.now,
                               reason: REASON });
  assert.equal(read.seeds_new_projects, true);
  /* The dispatch: the body whole, the stamped author. */
  /** @param {string} qs @param {unknown} body */
  const op = (qs, body) => strengthOps(w.s, new URL(`http://x/?${qs}`), body).strengthbar();
  assert.equal(op(`author=${ADMIN}`, { group: "grp-two", connection: "A" }).reason, "BAR_NO_REASON");
  const viaOp = op(`author=${ADMIN}`, { group: "grp-two", connection: "A", reason: "Set through the op." });
  assert.equal(viaOp.ok, true);
  const viaOpRead = w.s.strengthBarOf({ group: "grp-two", viewer: MACHINE });
  assert.ok(viaOpRead.ok && "seeds_new_projects" in viaOpRead && viaOpRead.bar);
  assert.equal(viaOpRead.bar.reason, "Set through the op.");
  /* A store whose table predates the reason gains the column, its rows' reason null. */
  const old = world();
  old.st.db.exec(`DROP TABLE group_strength_bar`);
  old.st.db.exec(`CREATE TABLE group_strength_bar (group_id TEXT PRIMARY KEY, capture TEXT, connection TEXT,
                  author TEXT NOT NULL, at TEXT NOT NULL)`);
  old.st.db.exec(`INSERT INTO group_strength_bar VALUES ('grp-one', 'B', NULL, 'admin-ann', '2026-01-01T00:00:00.000Z')`);
  migrateStrength(old.st.sql);
  migrateStrength(old.st.sql);
  const oldRead = old.s.strengthBarOf({ viewer: MACHINE });
  assert.ok(oldRead.ok);
  assert.deepEqual(oldRead.bar,
    { group_id: "grp-one", capture: "B", connection: null, author: "admin-ann", at: "2026-01-01T00:00:00.000Z", reason: null });
});

test("C-107.3, R24: BAR_NO_REASON is this module's row, after C-107.2, its where naming the bar's act", () => {
  const row = STRENGTH_BAR_CHECKS.BAR_NO_REASON;
  assert.equal(row.check, "C-107.3");
  assert.equal(row.where, "src/strength/index.mjs strengthBarSet > is-strength-bar-reason");
  assert.equal(row.translation, word("refusal.BAR_NO_REASON"));
  assert.deepEqual(Object.values(STRENGTH_BAR_CHECKS).map((r) => r.check), ["C-32.9", "C-107.1", "C-107.2", "C-107.3", "C-107.4", "C-107.5"]);
  assert.ok(Object.isFrozen(STRENGTH_BAR_CHECKS));
});

test("R16: target= is refused by name; an unseen project is NO_SUCH_PROJECT; NOT_A_PROJECT; else R14; no project, the group default", () => {
  const w = projected();
  w.member(ADMIN, "admin");
  const onTarget = w.s.strengthBarOf({ target: "INFO-2026-0001-a", viewer: MACHINE });
  assert.ok(!onTarget.ok);
  assert.equal(onTarget.reason, "BAR_IS_A_PROJECT_PROPERTY");
  /* N208: an unseen and an absent project are both membership's one answer (its R78), minted there. */
  const unseen = w.s.strengthBarOf({ project: PROJ, viewer: "member:carol" });
  const absent = w.s.strengthBarOf({ project: "PROJ-2026-0044-zzz", viewer: "member:carol" });
  assert.deepEqual(unseen, noSuchProject(PROJ));
  assert.deepEqual(absent, noSuchProject("PROJ-2026-0044-zzz"));
  assert.equal(unseen.reason, "NO_SUCH_PROJECT");
  assert.ok(unseen.check && unseen.translation);
  assert.equal(unseen.detail, absent.detail, "one fixed sentence, whatever the id");
  assert.deepEqual(w.s.strengthBarOf({ project: ` ${PROJ} `, viewer: "nobody" }), noSuchProject(PROJ));
  const notAProject = w.s.strengthBarOf({ project: INQ, viewer: MACHINE });
  assert.ok(!notAProject.ok);
  assert.equal(notAProject.reason, "NOT_A_PROJECT");
  const seen = w.s.strengthBarOf({ project: PROJ, viewer: "member:alice" });
  assert.equal(seen.ok, true);
  assert.ok(seen.ok);
  assert.deepEqual(seen.bar, w.s.projectBar(PROJ));
  const none = w.s.strengthBarOf({ viewer: MACHINE });
  assert.ok(none.ok && "seeds_new_projects" in none);
  assert.equal(none.bar, null);
  assert.equal(none.seeds_new_projects, true);
  assert.equal(none.detail, localize("strength.index.no_team_default_is_declared",
    "no team default is declared. An absent bar gates nothing and is not a bar of zero."));
  w.s.strengthBarSet({ reason: REASON, capture: "A", author: ADMIN });
  const def = w.s.strengthBarOf({ viewer: MACHINE });
  assert.ok(def.ok && "seeds_new_projects" in def && def.bar);
  assert.equal(def.group, "grp-one");
  assert.equal(def.bar.capture, "A");
  assert.equal(def.seeds_new_projects, true);
});

test("R21: the bar is a declaration beside the strength, never a gate on the pair", () => {
  const w = projected();
  w.member(ADMIN, "admin");
  const before = w.s.strengthOf(INQ);
  w.s.strengthBarSet({ reason: REASON, capture: "A", connection: "A", author: ADMIN });
  w.file(PROJ, "bundle.md", "---\nrequired_strength:\n  connection: A\n---\n");
  assert.deepEqual(w.s.strengthOf(INQ), before, "a bar above the pair changes nothing about the pair");
  assert.equal(w.s.inquiryStrength({ id: INQ, viewer: MACHINE }).ok, true);
});

test("R23: group_strength_bar is keyed by group and survives a whole-store purge as an instance setting", () => {
  const w = projected();
  w.member(ADMIN, "admin");
  w.s.strengthBarSet({ reason: REASON, capture: "B", author: ADMIN });
  const cols = w.rows(`PRAGMA table_info(group_strength_bar)`);
  assert.deepEqual(cols.filter((c) => c.pk).map((c) => c.name), ["group_id"]);
  assert.ok(!cols.some((c) => c.name === "bundle_id"));
  w.record.purge({});
  const afterWhole = w.rows(`SELECT COUNT(*) AS n FROM group_strength_bar`)[0];
  assert.ok(afterWhole);
  assert.equal(afterWhole.n, 1);
  w.record.purge({ bundleId: PROJ });
  const afterOne = w.rows(`SELECT COUNT(*) AS n FROM group_strength_bar`)[0];
  assert.ok(afterOne);
  assert.equal(afterOne.n, 1);
});

test("R6, R16: the ops route to the services with the control plane's stamps (K3)", () => {
  const w = projected();
  /** @param {keyof StrengthOpsTable} name @param {string} qs @param {unknown} [body] */
  const op = (name, qs, body = null) => strengthOps(w.s, new URL(`http://x/?${qs}`), body)[name]();
  assert.deepEqual(op("strength", `id=${INQ}`), w.s.strengthOf(INQ));
  assert.deepEqual(op("inquirystrength", `id=${INQ}&viewer=member:carol`), w.s.inquiryStrength({ id: INQ, viewer: "member:carol" }));
  const noVersion = op("versionstrength", `id=${INQ}&viewer=${MACHINE}`);
  assert.ok(!noVersion.ok);
  assert.equal(noVersion.reason, "VERSION_STRENGTH_NO_VERSION");
  assert.equal(op("partitionindependence", `id=${INQ}&viewer=${MACHINE}`, { partition: [[0], [1]] }).ok, true);
  const notAdmin = op("strengthbar", `author=${MEMBER}`, { capture: "B", reason: REASON, author: ADMIN });
  assert.ok(!notAdmin.ok);
  assert.equal(notAdmin.reason, "STRENGTH_BAR_NOT_ADMIN",
               "the stamped author wins over a body's");
  const ofTarget = op("strengthbarof", `target=${INQ}`);
  assert.ok(!ofTarget.ok);
  assert.equal(ofTarget.reason, "BAR_IS_A_PROJECT_PROPERTY");
});

test("R25: no place is named in this module's answers", () => {
  const w = projected();
  w.member(ADMIN, "admin");
  const out = JSON.stringify([
    w.s.strengthOf(INQ), w.s.inquiryStrength({ id: INQ, viewer: "member:carol" }), w.s.projectBar(PROJ),
    w.s.strengthBarSet({ reason: REASON, capture: "B", author: ADMIN }), w.s.strengthBarSet({ author: "class:member" }),
    w.s.strengthBarOf({ target: INQ }), w.s.versionStrength({ viewer: MACHINE }),
    w.s.partitionIndependence({ id: INQ, viewer: MACHINE, partition: "x" }),
    Object.values(STRENGTH_BAR_CHECKS),
  ]);
  assert.doesNotMatch(out, /oakland|alameda|california|berkeley/i);
});
