/* review T51 (fix round 10, follow-up 53; K5130): a draft that asked for a NEW case and has prepared it stands, for its
   observations, at the prepared case and edition (R16, `case-authoring` R83's `prepared`), so its authors' attribution
   choices for that edition are read; a draft not yet prepared reads each unchosen, with its reason. Driven through the real
   acts: `casedraft` (review), `publishCase` (case-authoring, the preparation), `attributeObservation` (case-tensions, the
   author's choice) and `reviewcopy`, over case-authoring's real fixture (real record-core, membership, basis-versions,
   provenance, publication, case-tensions). R8 stays as it was for both kinds of draft: a grant bound before the
   preparation and one after both read the draft at the identity they were bound to. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, AUTHORED } from "../case-authoring/fixture.mjs";
import { caseTensionsOf } from "../../../src/case-tensions/index.mjs";
import { reviewOf } from "../../../src/review/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { sha as shaOf, drafted, granted, copied } from "./fixture.mjs";
/** @import { Review, ReviewCopy, ReviewRefusal, Observation } from "../../../src/review/index.mjs" */
/* A host handed on as it is, its kind left unstated: duties' and case-tensions' stated hosts state rows that leave out the bytes (`Uint8Array`) node:sqlite
   hands back, which this fixture's storage answers as the plane's does (ARCH, "A conversion leaves unstated what a provider
   cannot yet take"); waits on duties and case-tensions. */
/** @param v */
const unstated = (v) => v;
/** What a preparation answers, as these tests read it. @typedef {{ok?: unknown, edition?: unknown, caseId?: unknown}} Prepared */

const DOC = "INFO-2026-0001-a", Q = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-q";
const SECRET_A = shaOf("secret-r171-a"), SECRET_B = shaOf("secret-r171-b");
const WORDS = "I was at the meeting.";

function setup() {
  const w = world({ provider: false });
  for (const m of ["alice", "bo"]) w.member(m);
  w.doc(DOC);
  /* two members' firsthand observations, reached through one question's testimony leg */
  const obs = ["alice", "bo"].map((author, i) => {
    const o = w.prov.testify({ words: `${WORDS} (${author})`, observedAt: "2026-09-20", title: `At the meeting ${i}`, author });
    assert.equal(o.ok, true, JSON.stringify(o).slice(0, 300));
    return o.bundle_id;
  });
  w.finding(Q, [{ target: DOC, grade: "C", grade_axis: "capture", grade_source: "capture" }]);
  w.finding(Q2, obs.map((target) => ({ target, grade: "D", grade_axis: "testimony", grade_source: "testimony" })));
  const P = w.project("Team", "alice", [Q, Q2]);
  const r = reviewOf(unstated(w.host), { record: w.record, membership: w.membership, strength: w.strength,
    basisVersions: w.basisVersions, publication: w.publication, caseAuthoring: w.ca, caseInputs: w.ci,
    caseAccount: w.cacc, ratification: w.ratification, caseTensions: caseTensionsOf(unstated(w.host)), now: () => w.clock.ms });
  return { w, P, r, obs };
}
const ROLES = { [Q]: "load_bearing", [Q2]: "supporting" };
/** @param {Review} r @param {string} P @param {{[field: string]: unknown}} [over] */
const newCaseDraft = (r, P, over = {}) => {
  const d = r.act({ act: "draft", author: "alice", project: P, newCase: true, targets: [Q, Q2], roles: ROLES, ...AUTHORED, ...over });
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  return drafted(d).draftId;
};
/* the preparation: op=publish over the draft's own arguments, as the editor's publish does, naming the draft */
/* `w` is case-authoring's fixture world, left unstated until that fixture states its kind (ARCH: a conversion leaves
   unstated what a provider cannot yet take). */
/** @param w @param {string} P @param {string} draft @returns {Prepared} */
const prepare = (w, P, draft) => {
  const p = w.publish(P, "alice", [Q, Q2], { newCase: true, draft, roles: ROLES });
  assert.equal(p.ok, true, JSON.stringify(p).slice(0, 400));
  assert.equal(p.edition, 1);
  return p;
};
/* `w` is handed to case-tensions as it is (above). */
/** @param w @param {Prepared} p @param {string} observation @param {string} by @param {string} level */
const choose = (w, p, observation, by, level) => {
  const c = caseTensionsOf(w.host).attributeObservation({ caseId: p.caseId, edition: 1, observation, level,
    reason: `I choose ${level} for this edition.`, by });
  assert.equal(c.ok, true, JSON.stringify(c).slice(0, 300));
};
/** @param {Review} r @param {string} draft */
const member = (r, draft) => copied(r.copy({ draft, viewer: V("alice") }));
/** @param {ReviewCopy} c @returns {{[observation: string]: Observation}} */
const byObs = (c) => Object.fromEntries(c.observations.map((o) => [o.observation, o]));

test("R16 (K5130): a new-case draft that has prepared its case reads each author's choice for the prepared edition, at both doors; a draft not yet prepared reads each unchosen, saying why", () => {
  const { w, P, r, obs } = setup();
  const [oa, ob] = obs;
  assert.ok(oa && ob);
  const draft = newCaseDraft(r, P);
  assert.equal(r.act({ act: "grant", author: "alice", draft, recipient: "Early reader", secretSha: SECRET_A }).ok, true);
  /* not yet prepared: unchosen, with its reason; the case it stands at is none */
  const before = member(r, draft);
  assert.equal(before.case.case_id, null);
  assert.deepEqual(before.observations.map((o) => o.chosen), [false, false]);
  for (const o of before.observations) assert.match(o.stated, /names no case yet, so no level can be chosen/);
  /* prepared, nobody has chosen: unchosen, now naming the prepared case and edition */
  const p = prepare(w, P, draft);
  for (const c of [member(r, draft), copied(r.copy({ secretSha: SECRET_A, bySecret: true }))]) {
    assert.deepEqual(c.observations.map((o) => o.chosen), [false, false]);
    for (const o of c.observations)
      assert.match(o.stated, new RegExp(`chosen no level for ${p.caseId} edition 1; the edition cannot be signed`));
  }
  /* writer-b chose cover, then name: the later choice is in force; writer-a has chosen nothing */
  choose(w, p, ob, "bo", "cover");
  choose(w, p, ob, "bo", "name");
  const after = [member(r, draft), copied(r.copy({ secretSha: SECRET_A, bySecret: true }))];
  for (const c of after) {
    const o = byObs(c);
    /** @type {Observation | undefined} */
    const xa = o[oa];
    /** @type {Observation | undefined} */
    const xb = o[ob];
    assert.ok(xa && xb);
    assert.deepEqual([xa.chosen, xb.chosen], [false, true]);
    assert.equal(xb.stated, word("review.stated.author_chosen_level", { case_id: p.caseId, edition: "1" }));
    assert.equal(JSON.stringify(c.observations).includes("\"name\""), false, "never the level itself");
  }
  const [m0, m1] = after;
  assert.ok(m0 && m1);
  assert.deepEqual(m0.observations, m1.observations, "both doors alike");
  /* the copy still states the draft's own case as none; only the observations read the prepared one */
  assert.equal(m0.case.case_id, null);
});

test("R16 control (K5130): a draft that asked for a new case and has not prepared reads unchosen though a sibling prepared and chose; a draft's choices are read for its own preparation only", () => {
  const { w, P, r, obs } = setup();
  const [oa, ob] = obs;
  assert.ok(oa && ob);
  const prepared = newCaseDraft(r, P);
  const idle = newCaseDraft(r, P);
  const p = prepare(w, P, prepared);
  choose(w, p, oa, "alice", "group");
  const [pa, pb] = [byObs(member(r, prepared))[oa], byObs(member(r, prepared))[ob]];
  assert.ok(pa && pb);
  assert.deepEqual([pa.chosen, pb.chosen], [true, false]);
  const c = member(r, idle);
  assert.deepEqual(c.observations.map((o) => o.chosen), [false, false]);
  for (const o of c.observations) assert.match(o.stated, /names no case yet, so no level can be chosen/);
});

test("R8, R16 (K5130): a grant bound before the preparation and one bound after both stay live and read the same copy; revoking one leaves the other; the dead answer is unchanged", () => {
  const { w, P, r } = setup();
  const draft = newCaseDraft(r, P);
  const g1 = r.act({ act: "grant", author: "alice", draft, recipient: "Before", secretSha: SECRET_A });
  assert.equal(g1.ok, true);
  const p = prepare(w, P, draft);
  const g2 = r.act({ act: "grant", author: "alice", draft, recipient: "After", secretSha: SECRET_B });
  assert.equal(g2.ok, true);
  for (const s of [SECRET_A, SECRET_B]) {
    assert.ok(r.liveGrant(s), "live");
    const answer = r.copy({ secretSha: s, bySecret: true });
    assert.equal(answer.ok, true);
    const c = copied(answer);
    assert.equal(c.draft, draft);
    const [first] = c.observations;
    assert.ok(first);
    assert.match(first.stated, new RegExp(`${p.caseId} edition 1`));
  }
  assert.equal(r.act({ act: "revoke", author: "alice", grant: granted(g1).grantId }).ok, true);
  assert.equal(r.liveGrant(SECRET_A), null);
  assert.ok(r.liveGrant(SECRET_B));
  assert.deepEqual(r.copy({ secretSha: SECRET_A, bySecret: true }), r.copy({ secretSha: shaOf("never"), bySecret: true }));
});
