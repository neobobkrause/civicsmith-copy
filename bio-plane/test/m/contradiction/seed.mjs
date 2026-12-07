/* Candidates laid down through the module's own doors (the pairing forms them, `propose` writes them), for the tests of
   PRESENT, RESOLVE and DEC-85. Ids are canonical (a slug tail), so a contradiction inquiry taken up from them passes
   inquiry's grammar at promotion. */
import { world, sha, MACHINE } from "./fixture.mjs";
/** @import { World, WorldOpts } from "./fixture.mjs" */
/** What `refusedWith` asserts with: `assert.equal` (node:assert's, strict or not).
 *  @typedef {{ equal(actual: unknown, expected: unknown, message?: string | Error): void }} Asserter */
/** A catalogue of refusals, by code: each row's check and words (`CONTRADICTION_CANDIDATE_CHECKS` and its kin).
 *  @typedef {{ readonly [code: string]: { readonly check: string, readonly translation: string } }} CheckRows */
/** An answer `refusedWith` reads: whatever the module answered, read for its refusal's members.
 *  @typedef {{ readonly ok?: unknown, readonly code?: unknown, readonly reason?: unknown, readonly check?: unknown,
 *    readonly translation?: unknown }} Answered */
/** A coordinate the machine recommends, with its reason (R37). @typedef {{ coordinate?: unknown, reason?: unknown }} Coordinate */

export const RUN = "RUN-2026-0001";
export const PRINCIPAL = "member:m1";
export const M1 = "member:m1", M2 = "member:m2", M3 = "member:m3", OUT = "member:outsider";

/* Two inquiries on subject E1 with accepted claims (K2), each resting on its own passage of its own document (K1 and
   K4 material too), and two passages of one inquiry, one supporting and one cutting against it (K1). */
export const IQ = { a: "INQ-2026-0001-rose", b: "INQ-2026-0002-fell", c: "INQ-2026-0003-legs" };
export const INFO = { a: "INFO-2026-0001-rule", b: "INFO-2026-0002-act" };
export const CID = { a: sha("passage a"), b: sha("passage b") };

/** `world()` with the fixture's run, the two inquiries on E1, their documents and readings (see above).
 *  @param {WorldOpts} [opts] @returns {World} */
export function seeded(opts = {}) {
  const w = world(opts);
  w.runs.set(RUN, { status: "running", principal: PRINCIPAL });
  w.inquiry(IQ.a, { subject: "E1" }); w.version(IQ.a, "v1", { claim: "the fee rose" });
  w.inquiry(IQ.b, { subject: "E1" }); w.version(IQ.b, "v1", { claim: "the fee fell" });
  w.content(CID.a, "capA", INFO.a);
  w.content(CID.b, "capB", INFO.b);
  w.inquiry(IQ.c);
  w.leg(IQ.c, 0, "supports", { content: CID.a, target: INFO.a });
  w.leg(IQ.c, 1, "cuts_against", { content: CID.b, target: INFO.b });
  w.resolution("capA", INFO.a, "E1");
  w.resolution("capB", INFO.b, "E1");
  w.reading("capA", INFO.a, { contentType: "rule", date: "2026-01-01" });
  w.reading("capB", INFO.b, { contentType: "act", date: "2026-03-01" });
  return w;
}

/** Propose the first pair `key` forms (for the machine's sight) with `label`; answers the candidate id.
 *  @param {World} w @param {string} key @param {string} label
 *  @param {{ reason?: string, viewer?: string, index?: number }} [opts] @returns {string} */
export function cand(w, key, label, { reason = "the machine's reason", viewer = MACHINE, index = 0 } = {}) {
  const formed = w.c.pairs({ key, viewer });
  /* a refused read holds no pair list: reading one fails as it always did */
  if (formed.ok === false) throw new TypeError(`Cannot read properties of undefined (reading '${index}')`);
  const p = formed.pairs[index];
  if (!p) throw new Error(`no ${key} pair formed`);
  const r = w.c.propose({ run: RUN, proposedBy: "class:ai/tok1", viewer, caller: PRINCIPAL,
                          proposals: [{ key, a: p.a, b: p.b, label, reason }] });
  if (!r.ok) throw new Error(`propose refused: ${JSON.stringify(r).slice(0, 300)}`);
  const first = r.candidates[0];
  /* propose answers each candidate it wrote as its row: a written one always carries its id */
  if (!first) throw new TypeError("Cannot read properties of undefined (reading 'candidate')");
  if (typeof first.candidate !== "string") throw new TypeError(`propose answered a candidate with no id: ${JSON.stringify(first).slice(0, 300)}`);
  return first.candidate;
}

/** The recommendation door (R37) for a candidate, with the fixture's run; `extra` over the fixture's arguments.
 *  @param {World} w @param {string} candidate @param {readonly Coordinate[] | null} coordinates
 *  @param {{ run?: string, proposedBy?: string, viewer?: string, caller?: string, at?: string | null, candidate?: never,
 *    coordinates?: never }} [extra] the door's other arguments (never the candidate or its coordinates, given above) */
export function recommend(w, candidate, coordinates, extra = {}) {
  return w.c.recommend({ run: RUN, candidate, coordinates, proposedBy: "class:ai/tok1", viewer: MACHINE, caller: PRINCIPAL,
                         ...extra });
}

/** Assert a refusal carries its code and its row.
 *  @param {Asserter} assert @param {CheckRows} rows @param {Answered} r @param {string} code @returns {void} */
export function refusedWith(assert, rows, r, code) {
  assert.equal(r.ok, false, JSON.stringify(r).slice(0, 400));
  assert.equal(r.code, code, JSON.stringify(r).slice(0, 400));
  assert.equal(r.reason, code);
  const row = rows[code];
  /* a code the catalogue does not hold fails here, as reading its row always did */
  if (!row) throw new TypeError(`Cannot read properties of undefined (reading 'check')`);
  assert.equal(r.check, row.check);
  assert.equal(r.translation, row.translation);
}
