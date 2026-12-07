/* A flow's basis naming a held standard (R39; K1446): refused through standards' one answer when the reader may see
   none, PORTION_UNKNOWN for a portion it does not hold; kept with the version, and answered on read with standards'
   in-force answer for the read's date, never a stored one. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, MEMBER, portionUnknown } from "./fixture.mjs";
import { noSuchStandard } from "../../../src/standards/index.mjs";
/** @import { World, StandardHeld } from './fixture.mjs' */
/** @import { Declared, ProgressionRead, DefineArgs, BasisStandardView, InForceView } from '../../../src/progressions/index.mjs' */
/** @import { ProgressionRefusal, GenericRefusal } from '../../../src/progressions/checks.mjs' */

/** A definition read that found the definition (each use's assertions establish it). @typedef {ProgressionRead & { found: true }} FoundRead */
/** The standard a found read's basis names (each use's assertions establish it names one).
 *  @param {ProgressionRead | ProgressionRefusal | GenericRefusal} r @returns {BasisStandardView} */
const standardOf = (r) => /** @type {BasisStandardView} */ (/** @type {FoundRead} */ (r).basis.standard);
/** The in-force answer a read gives its basis's standard (R39: every read that names one gives it).
 *  @param {ProgressionRead | ProgressionRefusal | GenericRefusal} r @returns {InForceView} */
const inForceOf = (r) => /** @type {InForceView} */ (standardOf(r).in_force);

const STD = "STD-2026-0001";
const stages = [{ key: "need", cardinality: "1", required: "always" }, { key: "award", after: "need", cardinality: "1", required: "always" }];
/** @param {World} w @param {unknown} basis @param {DefineArgs} [extra] */
const D = (w, basis, extra = {}) =>
  w.p.defineProgression({ progressionKey: "proc", label: "Procurement", stages, declaredBy: "member:alice", basis, viewer: MEMBER, ...extra });

test("R39: a basis may name a held standard, {standard, portion?}; NO_SUCH_STANDARD and PORTION_UNKNOWN are standards' one answers; each writes nothing", () => {
  const w = world();
  w.std.held.set(STD, { portion: "sec 2.1", inForce: { state: "in_force", why: "its period covers the date" } });
  const before = w.snapshot();
  assert.deepEqual(D(w, { statement: "the code requires it", standard: "STD-2026-0099" }), noSuchStandard("STD-2026-0099"));
  // standards' own answer, field for field, with the portion it holds added (K1563 (10))
  assert.deepEqual(D(w, { statement: "the code requires it", standard: STD, portion: "sec 9" }),
                   portionUnknown(STD, "sec 9", { portion_held: "sec 2.1" }));
  // the member's statement is still required (R2): a standard alone is no basis statement
  assert.equal(/** @type {GenericRefusal} */ (D(w, { standard: STD })).code, "NO_BASIS");
  // the stage checks are heard first
  assert.equal(/** @type {GenericRefusal} */ (w.p.defineProgression({ progressionKey: "proc", label: "P", stages: [{ key: "a", cardinality: "1", required: "x" }],
                                       basis: { statement: "s", standard: "STD-2026-0099" } })).code, "BAD_REQUIRED");
  assert.deepEqual(w.snapshot(), before);
  // negative controls: the standard whole, and by the portion it holds
  const ok = /** @type {Declared} */ (D(w, { statement: "the code requires it", standard: STD }));
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.basis.standard, { standard: STD, portion: null });
  const rev = /** @type {Declared} */ (D(w, { statement: "narrowed to its section", standard: STD, portion: "sec 2.1" },
                { stages: [stages[0], { ...stages[1], within: "30 days" }], citation: "Ord. 3" }));
  assert.equal(rev.version, 2);
  assert.deepEqual(rev.basis.standard, { standard: STD, portion: "sec 2.1" });
  assert.deepEqual(w.rows(`SELECT version, basis_standard, basis_portion FROM progression_def_versions ORDER BY version`),
                   [{ version: 1, basis_standard: STD, basis_portion: null }, { version: 2, basis_standard: STD, basis_portion: "sec 2.1" }]);
  // a plain string basis still names none
  assert.equal(/** @type {Declared} */ (w.p.defineProgression({ progressionKey: "other", label: "O", stages, basis: "b" })).basis.standard, null);
});

test("R39 R5: the read answers the standard with standards.inForceAt on the read's date, its state and why, asked on every read and never stored", () => {
  const w = world();
  w.std.held.set(STD, { portion: null, inForce: { state: "in_force", why: "its period covers the date" } });
  D(w, { statement: "the code requires it", standard: STD });
  w.clock.now = "2026-09-10T12:00:00.000Z";
  const r = /** @type {FoundRead} */ (w.p.readProgression({ progressionKey: "proc", viewer: MEMBER }));
  assert.deepEqual(r.basis.standard, { standard: STD, portion: null,
    in_force: { date: "2026-09-10", state: "in_force", why: "its period covers the date" } });
  assert.deepEqual(w.std.asked.at(-1), { standard: STD, portion: null, date: "2026-09-10", viewer: MEMBER });
  // the answer follows standards on the next read (a repeal held since), nothing of it is stored
  /** @type {StandardHeld} */ (w.std.held.get(STD)).inForce = { state: "not_in_force", why: "repealed on 2026-09-05" };
  assert.deepEqual(inForceOf(w.p.readProgression({ progressionKey: "proc", viewer: MEMBER })).state, "not_in_force");
  const cols = w.rows(`PRAGMA table_info(progression_def_versions)`).map((c) => /** @type {string} */ (c.name));
  assert.ok(!cols.some((c) => /force/.test(c)));
  // a version that names no standard reads with none; a standards failure reads undetermined, never in force
  assert.equal(standardOf(w.p.readProgression({ progressionKey: "proc", version: 1 })).standard, STD);
  w.std.provider.inForceAt = () => { throw new Error("down"); };
  const u = inForceOf(w.p.readProgression({ progressionKey: "proc", viewer: MEMBER }));
  assert.equal(u.state, "undetermined");
  assert.match(u.why, /down/);
  // the read's date is its local day in the governing zone: just past midnight UTC is still the 10th in the zone
  w.std.provider.inForceAt = (a) => ({ ok: true, state: "in_force", why: "w", date: a.date });
  w.clock.now = "2026-09-11T02:00:00.000Z";
  assert.equal(inForceOf(w.p.readProgression({ progressionKey: "proc", viewer: MEMBER })).date, "2026-09-10");
  // no governing zone: the day is undetermined, never the UTC day
  w.tz.zone = null;
  const nz = inForceOf(w.p.readProgression({ progressionKey: "proc", viewer: MEMBER }));
  assert.deepEqual([nz.date, nz.state], [null, "undetermined"]);
  assert.match(nz.why, /no time zone governs/);
});
