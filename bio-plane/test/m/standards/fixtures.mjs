/* standards' published fixtures (fix-round 10, Wave A batch 1; K4990, K4993, K4995, K5044): what the module answers, made
 * by its real code over the real record, membership, content and entities each time a test calls one, never stored.
 * A module that uses a standards read takes its answer from here and never builds one by hand. Each export returns the
 * real answers together with the ids the real code minted, so a user's test names no id of its own. */
import { seeded, V, REASON } from "./fixture.mjs";
/** @import { World, Passage } from "./fixture.mjs" */
/** @import { Standards, StandardDeclared, StandardRecorded, Refused, StandardReadAnswer, BindsAnswer, VersionsAnswer,
 *            StandardsInAnswer, InForceAnswer, InForceAtAnswer } from "../../../src/standards/index.mjs" */
/** @import { Addresses, HostRefusal } from "../../../src/law-relations/index.mjs" */

/** What `standardRead` answers (R5, R17): the standard as read, or its refusal. @typedef {Refused | StandardReadAnswer} StandardRead */
/** A declaration's fields over a fixture's defaults. @typedef {{readonly [field: string]: unknown}} Fields */
/** A held policy a world declared: its id and its text passage's content id. @typedef {{id: string, contentId: string}} HeldPolicy */
/**
 * `bindsAt`'s fixture: the standard, the body that issued it and another body, the date asked, and the two real answers.
 * @typedef {{standard: string, body: string, elsewhere: string, date: string, binds: BindsAnswer, other: BindsAnswer}} BindsAtFixture
 */
/**
 * `standardRead`'s fixture: a held policy's id and text passage, an id the record does not hold, and the three real reads.
 * @typedef {{id: string, contentId: string, absentId: string, read: StandardRead, absent: StandardRead, unseen: StandardRead}} StandardReadFixture
 */
/**
 * `standardReadWorld`: the real instance, the two viewers, the instance's own read, and what declares a policy, a
 * standard or a passage over the same world.
 * @typedef {Object} StandardReadWorld
 * @property {Standards} standards
 * @property {string} member   a viewer who is a member of the world
 * @property {string} stranger   a viewer naming no member (R5)
 * @property {(a: {id?: string | null, viewer?: string | null}) => StandardRead} standardRead
 * @property {(over?: Fields) => HeldPolicy} policy
 * @property {(over?: Fields) => StandardDeclared} declare
 * @property {() => Passage} passage
 */
/**
 * `standardRow`'s fixture: the policy's id and its text passage's content id, the ordinance's id, the policy's read and
 * the `standardsIn` list of both.
 * @typedef {{std: string, cnt: string, ordinance: string, row: StandardRead, standards: Refused | StandardsInAnswer}} StandardRowFixture
 */
/** `standardsEmptyReads`' fixture: R32's two reads and law-relations' `addressesOf` over a record holding no standard.
 *  @typedef {{standardsAt: VersionsAnswer, standardsWithPortion: VersionsAnswer, addressesOf: Addresses | HostRefusal}} EmptyReadsFixture */
/**
 * `inForceKnown`'s fixture: the standard, the member and source recorded, the day decided and the day after, and the
 * three real reads.
 * @typedef {{standard: string, member: string, captureSha: string, extent: {kind: string, page: number}, through: string,
 *            after: string, known: Refused | InForceAnswer, knownAt: Refused | InForceAtAnswer, afterDay: Refused | InForceAnswer}} InForceKnownFixture
 */

/** @template {{readonly ok?: unknown} | null | undefined} A @param {A} r @param {string} what @returns {A} */
const must = (r, what) => {
  if (!r || r.ok !== true) throw new Error(`fixture ${what} refused: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** A declaration the fixture needs held: the standard recorded, or the refusal thrown.
 *  @param {StandardDeclared} r @param {string} what @returns {StandardRecorded} */
const held = (r, what) => {
  if (!r.ok) throw new Error(`fixture ${what} refused: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** The viewer that is a member of the world, and one that names no member (R5). */
/** @type {string} */
export const MEMBER = V("carol");
/** @type {string} */
export const STRANGER = "nobody";

/** `bindsAt` (R43) as the module answers it for a body that issued a standard in force on the date, and for another body
 *  the standard does not bind: `binds` and `other` are the two real answers. */
/** @param {{date?: string}} [options] @returns {BindsAtFixture} */
export function bindsAt({ date = "2025-01-01" } = {}) {
  const w = seeded();
  const body = w.entity("Port Ellery Selectboard"), elsewhere = w.entity("Marlow Schools Board");
  const standard = held(w.declare({ issuer: body, period: { from: "2020-01-01", to: "2040-12-31" } }), "bindsAt standard").id;
  /** @param {string} b */
  const ask = (b) => w.s.bindsAt({ standard, body: b, date, viewer: MEMBER });
  return { standard, body, elsewhere, date, binds: ask(body), other: ask(elsewhere) };
}

/** A world with a policy that has every field R5 answers: cite, issuer, designation, edition, access, requires and texts. */
/** @param {World<StandardDeclared>} w @param {Fields} [over] @returns {HeldPolicy} */
function heldPolicy(w, over = {}) {
  const passage = w.passage();
  /** @type {{readonly [field: string]: unknown}} */
  const fields = { cite: "Administrative Instruction 9.1, §2", kind: "policy", issuer: "Public Works", designation: "AI 9.1",
                   edition: "2023", access: "free", text: [passage.contentId], requires: [passage.contentId],
                   period: { from: "2023-01-01", to: null } };
  const policy = held(w.declare({ ...fields, ...over }), "policy");
  return { id: policy.id, contentId: passage.contentId };
}

/** `standardRead` (R5, R17) over a seeded world: the read of a held policy, and the one answer (`NO_SUCH_STANDARD`) for
 *  an id the record does not hold and for a held id read by a viewer naming no member.
 *  @returns {StandardReadFixture} */
export function standardRead() {
  const w = seeded();
  const { id, contentId } = heldPolicy(w);
  /** @type {string} */
  const absentId = "STD-2026-9999-policy";
  return { id, contentId, absentId,
           read: w.s.standardRead({ id, viewer: MEMBER }),
           absent: w.s.standardRead({ id: absentId, viewer: MEMBER }),
           unseen: w.s.standardRead({ id, viewer: STRANGER }) };
}

/** `standardReadWorld`: the real `standardsOf` instance with the policies a test declares through `policy`, read for the
 *  viewers named here. `standardRead({id, viewer})` is the instance's own.
 *  @returns {StandardReadWorld} */
export function standardReadWorld() {
  const w = seeded();
  return {
    standards: w.s, member: MEMBER, stranger: STRANGER,
    standardRead: /** @param {{id?: string | null, viewer?: string | null}} a */ (a) => w.s.standardRead(a),
    policy: (/** @type {Fields} */ over = {}) => heldPolicy(w, over),
    declare: (/** @type {Fields} */ over = {}) => w.declare(over),
    passage: () => w.passage(),
  };
}

/** `standardRow`: a held policy and an ordinance as one read answers the first (cite, kind, issuer, texts, period), with
 *  the `standardsIn` list of both; `std` and `cnt` are the policy's id and its text passage's content id.
 *  @returns {StandardRowFixture} */
export function standardRow() {
  const w = seeded();
  const ord = held(w.declare({ cite: "Municipal Code §12.04", kind: "ordinance", issuer: "City Council" }), "ordinance");
  const { id: std, contentId: cnt } = heldPolicy(w);
  return { std, cnt, ordinance: ord.id,
           row: w.s.standardRead({ id: std, viewer: MEMBER }),
           standards: w.s.standardsIn({ viewer: MEMBER }) };
}

/** `standardsEmptyReads` (R32 and law-relations' addressesOf): the reads by key and portion, by a portion's content id
 *  and for the addresses of a key, over a record that holds no standard.
 *  @returns {EmptyReadsFixture} */
export function standardsEmptyReads() {
  const w = seeded();
  return { standardsAt: w.s.standardsAt({ key: "/eli/none", viewer: MEMBER }),
           standardsWithPortion: w.s.standardsWithPortion({ contentId: "CNT-2026-0001", viewer: MEMBER }),
           addressesOf: w.s.addressesOf({ key: "/eli/none", viewer: MEMBER }) };
}

/** `standardsIn` (R8) over a record that holds no standard. @returns {Refused | StandardsInAnswer} */
export function standardsIn() {
  return seeded().s.standardsIn({ viewer: MEMBER });
}

/** `standardinforce` (R7) and `inForceAt` (R20) for a version known in force through a date by a member's record (R50): the
 *  real answers on the day the record decides (`known`, carrying `known_through {through, source: {captureSha, extent}, by}`
 *  beside `why`), the day after (`after`, resting on no record, carrying none), with the member and source the real act
 *  recorded. K5178.
 *  @returns {InForceKnownFixture} */
export function inForceKnown() {
  const w = seeded();
  const src = w.passage("portal", { address: "https://ex.org/portal", retrieved: "2026-09-01T18:00:00Z" });
  const extent = { kind: "pdf-page", page: 0 };
  const standard = held(w.declare({ period: { from: "2020-01-01", to: null } }), "inForceKnown standard").id;
  const member = V("bob");
  must(w.s.inForceThroughRecord({ standard, through: "2026-09-01", source: { captureSha: src.capSha, extent }, reason: REASON,
                                  author: member, viewer: member }), "inForceKnown record");
  return { standard, member, captureSha: src.capSha, extent, through: "2026-09-01", after: "2026-09-02",
           known: w.s.inForce(standard, "2026-09-01"), knownAt: w.s.inForceAt({ standard, date: "2026-09-01", viewer: MEMBER }),
           afterDay: w.s.inForce(standard, "2026-09-02") };
}
