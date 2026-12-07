/* investigation R24: a project closes at its owner's choice, quiet or not; R25: the module's DECLARED_OPS (`projectclose`),
   held true by calling the op as the door does (test-support R15). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { world, projectMd, keptGaps, ANN, BOB, DAN, AI, Q1 } from "./fixture.mjs";
import { investigationOps, DECLARED_OPS } from "../../../src/investigation/ops.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { CLOSED_REASONS } from "../../../src/intent/index.mjs";

/** @import { CloseAnswer } from "../../../src/investigation/index.mjs" */

/** A refused close's code; asserts the answer is a refusal. @param {CloseAnswer} r */
const refusedCode = (r) => {
  assert.equal(r.ok, false);
  return r.code;
};
/** The keys of the gaps a close answered; asserts each is a keyed gap. @param {unknown} gaps */
const gapKeys = (gaps) => {
  assert.ok(Array.isArray(gaps));
  /** @type {unknown[]} */
  const list = gaps;
  return list.map((g) => {
    assert.ok(g !== null && typeof g === "object" && "key" in g);
    return g.key;
  });
};

/* a world with a project the record holds as a document (a close is a revision through promotion), Ann its owner, Bob
   joined, its work NOT quiet (a step still open) and one gap open */
function openWorld() {
  const w = world();
  const made = w.promotion.promote({ base: null, snapKey: "k-p", author: ANN, meta: { object_type: "project" },
    files: [{ path: "bundle.md", text: projectMd(null, "The Closing Project").split("\n").filter((l) => !l.startsWith("id:")).join("\n") }] });
  assert.equal(made.ok, true, JSON.stringify(made));
  const P = made.bundleId;
  w.st.sql.exec(`INSERT OR REPLACE INTO project_sight (project_id, setting) VALUES (?, 'discoverable')`, P);
  w.participant(P, "ann", { owner: true }); w.participant(P, "bob");
  w.drawn.set(P, [{ inquiry: Q1 }]);
  w.gapsOf.set(P, [{ key: "intent::g9", basis: { says: "the vote record is to be requested" } }]);
  w.step({ work: "still open", place: { project: P } });
  const quiet = w.inv.quietState({ project: P, viewer: ANN });
  assert.equal(quiet.ok, true);
  assert.equal(quiet.quiet, false);
  /* what `project-stage` R2 rule 1 reads, and all it reads, of a project: its own document's recorded close (project-stage is
     a later layer's module, so its own R2 tests hold that this document reads as `closed` with the reason) */
  const stage = () => {
    const fm = parseFrontmatter(w.docText(P)).data || {};
    const closed = fm.current_state === "closed" && typeof fm.closed_reason === "string" && CLOSED_REASONS.includes(fm.closed_reason);
    return { stage: closed ? "closed" : "open", closed_reason: closed ? fm.closed_reason : null };
  };
  return { w, P, stage };
}

test("R24: an owner closes a project that is not quiet with each of the three reasons; the project's document then records closed with the reason, which is all `project-stage` R2 reads (the owner's recorded act), the gaps read at the act kept beside it", () => {
  for (const reason of ["resolved", "superseded", "abandoned"]) {
    const { w, P, stage } = openWorld();
    assert.notEqual(stage().stage, "closed");
    const r = w.inv.projectClose({ project: P, reason, note: "Chosen, not waited for.", by: ANN });
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.ok("closed_reason" in r);
    assert.deepEqual([r.project, r.closed_reason, gapKeys(r.gaps)], [P, reason, ["intent::g9"]]);
    const head = w.head(P);
    assert.deepEqual([head.currentState, head.priorState], ["closed", "forming"]);
    assert.match(w.docText(P), new RegExp(`closed_reason: ${reason}`));
    const s = stage();
    assert.deepEqual([s.stage, s.closed_reason], ["closed", reason], "the document records the close as project-stage R2 reads it");
    const act = w.row(`SELECT * FROM inv_quiet_acts WHERE project_id = ? AND act = 'close'`, P);
    assert.deepEqual([act.closed_reason, act.by_actor, keptGaps(act.gaps_json).gaps.map((g) => g.key)], [reason, ANN, ["intent::g9"]]);
  }
});

test("R24: a member who is not an owner is refused, whichever of the three reasons, and nothing is written (control: the owner's close, and the quiet path still refuses a project that is not quiet)", () => {
  const { w, P, stage } = openWorld();
  const before = w.snapshot();
  for (const reason of ["resolved", "superseded", "abandoned"]) {
    const r = w.inv.projectClose({ project: P, reason, by: BOB });
    assert.deepEqual([r.ok, refusedCode(r)], [false, "PROJECT_ACT_NOT_THE_OWNER"], reason);
  }
  assert.equal(w.snapshot(), before);
  assert.equal(w.head(P).currentState, "forming");
  assert.notEqual(stage().stage, "closed");
  /* the quiet path is unchanged: still gated on quiet, still any joined participant's door */
  assert.equal(refusedCode(w.inv.projectCloseWithGaps({ project: P, reason: "resolved", by: ANN })), "QUIET_NOT_QUIET");
  assert.equal(w.inv.projectClose({ project: P, reason: "resolved", by: ANN }).ok, true);
});

test("R24: another word is CLOSE_BAD_REASON; a machine, a non-participant and a bad note are refused as R18's are; nothing is written", () => {
  const { w, P } = openWorld();
  const before = w.snapshot();
  assert.equal(refusedCode(w.inv.projectClose({ project: P, reason: "done", by: ANN })), "CLOSE_BAD_REASON");
  assert.equal(refusedCode(w.inv.projectClose({ project: P, by: ANN })), "CLOSE_BAD_REASON");
  assert.equal(refusedCode(w.inv.projectClose({ project: P, reason: "resolved", note: "  ", by: ANN })), "INVESTIGATION_NO_REASON");
  assert.equal(refusedCode(w.inv.projectClose({ project: P, reason: "resolved", by: AI })), "INVESTIGATION_MEMBER_ONLY");
  assert.equal(refusedCode(w.inv.projectClose({ project: P, reason: "resolved", by: DAN })), "PROJECT_SEEN_NOT_A_PARTICIPANT");
  assert.equal(refusedCode(w.inv.projectClose({ project: "PROJ-2099-0001", reason: "resolved", by: ANN })), "NO_SUCH_PROJECT");
  assert.equal(refusedCode(w.inv.projectClose({ project: P, reason: "resolved" })), "NO_SUCH_PROJECT");
  assert.equal(w.snapshot(), before);
  assert.equal(w.head(P).currentState, "forming");
  assert.equal(w.inv.projectClose({ project: P, reason: "resolved", by: ANN }).ok, true, "control: the same call with a good reason closes it");
});

test("R25: the ops map serves projectclose and answers it as projectClose does", () => {
  const { w, P, stage } = openWorld();
  /** @param {{[field: string]: string}} query @param {{[field: string]: unknown}} body */
  const call = (query, body) => investigationOps(w.inv, new URL(`https://plane.invalid/?op=projectclose&${new URLSearchParams(query)}`), body).projectclose();
  assert.deepEqual(Object.keys(investigationOps(w.inv, new URL("https://plane.invalid/?op=projectclose"), {})), ["projectclose"]);
  assert.equal(refusedCode(call({ by: BOB, viewer: BOB }, { project: P, reason: "resolved" })), "PROJECT_ACT_NOT_THE_OWNER");
  assert.equal(refusedCode(call({ by: ANN, viewer: ANN }, { project: P, reason: "done" })), "CLOSE_BAD_REASON");
  /* the stamp is the query's: a body's copy of `by` never wins */
  assert.equal(refusedCode(call({ by: BOB, viewer: BOB }, { project: P, reason: "resolved", by: ANN })), "PROJECT_ACT_NOT_THE_OWNER");
  const r = call({ by: ANN, viewer: ANN, project: P, reason: "superseded" }, {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual([stage().stage, stage().closed_reason], ["closed", "superseded"]);
});

/* the call as the door runs it: the stamps and every field in the address, the fields as the body, a fresh world per call */
/** An answer's `ok`, as the door answers it. @param {unknown} v @returns {unknown} */
const okOf = (v) => (v !== null && typeof v === "object" && "ok" in v ? v.ok : undefined);
/** An answer's `code`, else its `reason`. @param {unknown} v @returns {unknown} */
const codeOf = (v) => (v !== null && typeof v === "object" ? ("code" in v && v.code != null ? v.code : "reason" in v ? v.reason : undefined) : undefined);
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => x && y && okOf(x) === okOf(y) && codeOf(x) === codeOf(y);
/** @param {{[field: string]: string[]}} codes */
const named = (codes) => (/** @type {unknown} */ answer, /** @type {string} */ field) => !!answer && typeof answer === "object"
  && (codes[field] || []).some((c) => ("code" in answer && answer.code === c) || ("reason" in answer && answer.reason === c));
/** @param {{[field: string]: unknown}} fields */
const door = async (fields) => {
  const { w, P } = openWorld();
  const given = { ...fields };
  if (given.project === "sample-project") given.project = P;
  const q = new URLSearchParams({ op: "projectclose", by: ANN, viewer: ANN, ...Object.fromEntries(Object.entries(given).map(([k, v]) => [k, String(v)])) });
  return investigationOps(w.inv, new URL(`https://plane.invalid/?${q}`), given).projectclose();
};

test("R25: investigation declares projectclose: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  assert.deepEqual(Object.keys(DECLARED_OPS), ["projectclose"]);
  await declaredOpHolds({ op: "projectclose", declaration: { fields: { accepts: [...DECLARED_OPS.projectclose.fields.accepts], requires: [...DECLARED_OPS.projectclose.fields.requires] } },
    call: door,
    refusedNaming: named({ project: ["NO_SUCH_PROJECT"], reason: ["CLOSE_BAD_REASON"] }),
    values: { project: "sample-project", reason: "resolved" }, same: sameCode });
});

test("R25: the declaration states what the screen sends and what the arm reads: project, reason and an optional note, the reason a refusal when missing", () => {
  const d = DECLARED_OPS.projectclose;
  assert.deepEqual([d.mutating, d.weight, d.fields.requires, [...d.fields.accepts].sort()], [true, "reasoned", ["project", "reason"], ["note", "project", "reason"]]);
  assert.equal(d.refusal, "CLOSE_BAD_REASON");
  assert.deepEqual(d.classes, ["admin", "member"]);
  assert.deepEqual(d.machineClasses, []);
  assert.equal(d.needs, "contribute");
});
