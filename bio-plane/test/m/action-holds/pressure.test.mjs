/* action-holds R1 at its interface: pressure marked on a received entry (moved from `actions` R48, K597 (1); T45,
   K2781 (1)): stated with `actions`' `actionCorrespond` or later by this module's `actionPressure`, in one table, never
   rewriting the entry (one stated with the entry stays on the entry, flat, and is read through `actions.actionRead`,
   K2849); read apart from the ledger by `pressureFor` (R12's read, in place of `actions` R25's list and
   `actionsFor`'s `pressure: true`). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, MACHINE, accepted, refused, present } from "./fixture.mjs";
import * as holds from "../../../src/action-holds/index.mjs";
import * as grammar from "../../../src/action-grammar/index.mjs";
/** @import { PressureMarked, HoldsRefusal } from "../../../src/action-holds/index.mjs" */
/** @import { FrontMap, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */

/** The reason an act answered, none for a mark written. @param {PressureMarked | HoldsRefusal} r @returns {string | undefined} */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** The catalogue row an act's refusal answers beside its reason (DEC-49), none for a mark written.
 *  @param {PressureMarked | HoldsRefusal} r @returns {{code: unknown, check: unknown, translation: unknown}} */
const rowOf = (r) => ({ code: "code" in r ? r.code : undefined, check: "check" in r ? r.check : undefined,
                        translation: "translation" in r ? r.translation : undefined });
/** The action and position a pressure item arrived at, none for a record. @param {{arrived: {action: string, ord: number} | {pressure: string}}} p */
const entryOf = (p) => ("ord" in p.arrived ? p.arrived : { action: undefined, ord: undefined });
/** A field of an action's `i`th correspondence entry, as its front matter holds it; none where there is no such entry.
 *  @param {FrontMap | null} fm @param {number} i @param {string} k @returns {FrontValue | undefined} */
const entryField = (fm, i, k) => {
  const list = fm ? fm.correspondence : undefined;
  const entry = Array.isArray(list) ? list[i] : undefined;
  return entry && typeof entry === "object" && !Array.isArray(entry) ? entry[k] : undefined;
};

const A = "ACTN-2026-0001-a", B = "ACTN-2026-0002-b";
const M = V("alice");

test("R1 pressure: marked on a received entry by a member, with actionCorrespond or later by actionPressure; never rewritten; read apart, the entry's through actionRead; pressureFor lists the actions holding one", () => {
  const w = world();
  const s = w.doc("INFO-2026-0001-d");
  w.action(A);
  w.action(B);
  const P = { kind: "legal", note: "a letter threatening a suit" };
  /* at actions' act: the mark stated with the entry lands in this module's table, read here alike */
  /** @param {{pressure: {kind: string, note: string}}} x */
  const c = (x) => w.a.actionCorrespond({ target: A, direction: "received", at: "2026-09-03", artifactSha: s, viewer: M, author: M, ...x });
  w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", account: "asked", viewer: M, author: M });
  const at = c({ pressure: P });
  accepted(at);
  assert.ok("ord" in at && "pressure" in at, JSON.stringify(at));
  assert.deepEqual([at.ok, at.ord, at.pressure], [true, 1, P]);
  /* (K2849) a mark stated with the entry stays on the entry, flat, and is read here through actions.actionRead */
  assert.deepEqual([entryField(w.fm(A), 1, "pressure_kind"), entryField(w.fm(A), 1, "pressure_note")], ["legal", P.note]);
  assert.equal(w.rows(`SELECT COUNT(*) AS n FROM action_pressure WHERE bundle_id=?`, A)[0].n, 0, "not in this module's table");
  const statedPage = w.h.pressureFor({ action: A, viewer: M });
  accepted(statedPage);
  const stated = present(statedPage.items[0], "the mark stated with the entry");
  assert.deepEqual([stated.arrived, stated.kind, stated.note, stated.by, stated.at],
    [{ action: A, ord: 1 }, "legal", P.note, M, "2026-09-28T12:00:00Z"], "who and when are the entry's");
  const due = w.h.holdsDue({ viewer: M });
  accepted(due);
  assert.deepEqual(due.items.map((x) => x.arrived), [{ action: A, ord: 1 }], "a legal mark on the entry is due");
  const held = w.h.actionHold({ target: A, from: { mark: { target: A, ord: 1 } }, hold: "in_place", reason: "r", viewer: M,
                                author: M });
  assert.ok("from" in held, JSON.stringify(held));
  assert.deepEqual(held.from, { mark: { target: A, ord: 1 } }, "and may prompt a hold");
  const dueAfter = w.h.holdsDue({ viewer: M });
  accepted(dueAfter);
  assert.deepEqual(dueAfter.items, [], "which takes it off the list");
  /* later, by actionPressure */
  w.a.actionCorrespond({ target: A, direction: "received", at: "2026-09-04", artifactSha: s, viewer: M, author: M });
  /** @param {object} x */
  const X = (x) => w.h.actionPressure({ target: A, ord: 2, pressure: { kind: "retaliation", note: "funding cut" }, viewer: M, author: M, ...x });
  const mach = X({ author: MACHINE });
  assert.deepEqual([reasonOf(mach), rowOf(mach).check], ["MACHINE_CANNOT_MARK_PRESSURE", "C-117.14"], "the shape rows stay action-grammar's");
  assert.equal(reasonOf(X({ author: "" })), "MACHINE_CANNOT_MARK_PRESSURE");
  assert.deepEqual([reasonOf(X({ target: "" })), reasonOf(X({ pressure: { kind: "x", note: "y" } })), reasonOf(X({ target: "ACTN-2026-0404-x" })),
    reasonOf(X({ target: "INFO-2026-0001-d" })), reasonOf(X({ ord: 9 })), reasonOf(X({ ord: "one" })), reasonOf(X({ ord: 0 })), reasonOf(X({ ord: 1 }))],
    ["NO_TARGET", "PRESSURE_REFUSED", "NO_SUCH_BUNDLE", "NOT_AN_ACTION", "PRESSURE_NO_ENTRY", "PRESSURE_NO_ENTRY",
     "PRESSURE_NOT_RECEIVED", "PRESSURE_MARKED"]);
  /* PRESSURE_REFUSED: every arm of the shape */
  for (const pressure of [{ kind: "lawsuit", note: "x" }, { kind: "legal", note: "" }, { kind: "legal", note: 'a"b' },
                          { kind: "legal", note: "x".repeat(501) }, { kind: "legal" }, null, "not json", [P]])
    assert.equal(reasonOf(X({ pressure })), "PRESSURE_REFUSED", JSON.stringify(pressure));
  assert.equal(reasonOf(X({ pressure: { kind: "legal", note: "x".repeat(500) }, ord: 9 })), "PRESSURE_NO_ENTRY", "500 characters pass the shape");
  /* this module's own rows (C-149), minted at the regions their `where` names; the shape rows action-grammar's */
  /** @type {[PressureMarked | HoldsRefusal, "PRESSURE_NO_ENTRY" | "PRESSURE_MARKED", string, string][]} */
  const rowCases = [[X({ ord: 9 }), "PRESSURE_NO_ENTRY", "C-149.7", "actionPressure > is-pressure-entry"],
                    [X({ ord: 1 }), "PRESSURE_MARKED", "C-149.6", "actionPressure > is-pressure-marked"]];
  for (const [r, code, check, region] of rowCases) {
    const row = rowOf(r);
    assert.deepEqual([reasonOf(r), row.code, row.check, row.translation], [code, code, check, holds.ACTION_HOLDS_CHECKS[code].translation]);
    assert.equal(holds.ACTION_HOLDS_CHECKS[code].where, `src/action-holds/index.mjs ${region}`);
  }
  assert.deepEqual([rowOf(X({ ord: 0 })).check, rowOf(X({ pressure: { kind: "x", note: "y" } })).check], ["C-117.16", "C-117.15"]);
  assert.equal(grammar.ACTION_CATALOGUE_CHECKS.PRESSURE_NOT_RECEIVED.check, "C-117.16");
  /* absent and invisible alike */
  const hidden = X({ viewer: "nobody" }), absent = X({ target: "ACTN-2026-0404-x" });
  assert.deepEqual([reasonOf(hidden), Object.keys(hidden)], [reasonOf(absent), Object.keys(absent)]);
  assert.equal(w.rows(`SELECT COUNT(*) AS n FROM action_pressure WHERE ord=2`)[0].n, 0, "no refusal writes a mark");
  const text = w.text(A);
  const ok = X({ ord: "2" });
  assert.deepEqual(ok, { ok: true, target: A, ord: 2, pressure: { kind: "retaliation", note: "funding cut" }, by: M,
                         at: "2026-09-28T12:00:00Z", weight: "single" });
  assert.equal(w.text(A), text, "never rewrites the entry");
  assert.deepEqual([reasonOf(X({})), rowOf(X({})).check], ["PRESSURE_MARKED", "C-149.6"]);
  /* the read lists them apart from the ledger, both acts' marks alike */
  const r = w.h.pressureFor({ action: A, viewer: M });
  accepted(r);
  assert.deepEqual(r.items.map((p) => [entryOf(p).ord, p.kind, p.by]), [[1, "legal", M], [2, "retaliation", M]]);
  const read = w.a.actionRead({ id: A, viewer: M });
  accepted(read);
  const correspondence = present(read.correspondence, "the action's correspondence");
  assert.ok(Array.isArray(correspondence), "a list");
  assert.equal(correspondence.length, 3);
  /* pressureFor with no action: every visible action holding a mark (actionsFor's `pressure: true`) */
  const every = w.h.pressureFor({ viewer: M });
  accepted(every);
  assert.deepEqual([...new Set(every.items.map((x) => entryOf(x).action))], [A]);
  const unseen = w.h.pressureFor({ viewer: "nobody" });
  accepted(unseen);
  assert.deepEqual(unseen.items, [], "an invisible action's marks are never listed");
  const hiddenAction = w.h.pressureFor({ action: A, viewer: "nobody" });
  refused(hiddenAction);
  assert.equal(hiddenAction.reason, "NO_SUCH_BUNDLE");
  /* the op, with the stamps the control plane makes */
  const op = holds.actionHoldsOps(w.h, new URL(`https://x/?target=${B}&ord=0&pressure_kind=other&pressure_note=n&viewer=${M}&author=${M}`), null)
    .actionpressure();
  assert.equal(reasonOf(op), "PRESSURE_NO_ENTRY");
  const viaBody = holds.actionHoldsOps(w.h, new URL(`https://x/?viewer=${M}&author=${MACHINE}`),
    { target: A, ord: 2, pressure: P, author: M }).actionpressure();
  assert.equal(reasonOf(viaBody), "MACHINE_CANNOT_MARK_PRESSURE", "the author is the stamp, never the body's");
  /* purged with the action */
  w.record.purge({ bundleId: A });
  assert.equal(w.rows(`SELECT COUNT(*) AS n FROM action_pressure WHERE bundle_id=?`, A)[0].n, 0);
});
