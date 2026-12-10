/* entities' published fixtures (K4990, K4993, K4995, K5044): each is made by entities' real code when a test runs and never stored. A later module's test
   takes the answer from here instead of hand-building entities' answer (a refusal with a code, a listing over a registry that cannot be read). Each is
   checked by `fixtures.test.mjs`, which calls it and compares the real answer. */
import { world, sha } from "./fixture.mjs";
/** @import { NamingInAnswer, KindPageAnswer } from "../../../src/entities/index.mjs" */

const NOTE = "a subject the fixture registers";
const PROFILES = ["test-port-ellery"];

/** `entitiesWorld`: a real `Entities` (`w.e`, the instance `entitiesOf` gives) over a real record, with the test profile active, and three entities it
 *  registered: the person `w.pat`, a second person `w.lee` and the office `w.office`. `w.ok` is an `addIdentifier` act that succeeds (scheme `marlow_bar`,
 *  held by persons). Its refusals are the real ones: `createEntity` answers UNKNOWN_KIND, ENTITY_NO_LABEL and ENTITY_NO_NOTE, and `addIdentifier`
 *  NO_SUCH_ENTITY, UNKNOWN_SCHEME, SCHEME_NOT_FOR_KIND, NO_BASIS and (once `w.ok` is held by `w.pat`, and asked for `w.lee`) IDENTIFIER_TAKEN. */
/** @param {{profiles?: string[]}} [options] */
export function entitiesWorld({ profiles = PROFILES } = {}) {
  const w = world({ profiles });
  /* A registration's id; no refusal of `createEntity` carries one. */
  /** @param {string} kind @param {string} label @returns {string | undefined} */
  const made = (kind, label) => { const r = w.e.createEntity({ note: NOTE, kind, label }); return r.ok ? r.entity_id : undefined; };
  const pat = made("person", "Pat Quill"), lee = made("person", "Lee Quill"), office = made("office", "Harbourmaster");
  const ok = { entityId: pat, scheme: "marlow_bar", id: "bar 12345", basis: "the bar's published roll", by: "member:ann" };
  return { ...w, pat, lee, office, ok };
}

/** `namingInRefused`: the real refusal of `namingIn({captureShas, kinds})` for an input it refuses: `kinds` that name nothing known (NO_KIND, UNKNOWN_KIND),
 *  no capture named (NO_SHA), or more than the cap of captures (TOO_MANY_CAPTURES, with `count` and `max`). Nothing is read or written. */
/** @param {{code?: string}} [options] @returns {NamingInAnswer} */
export function namingInRefused({ code = "UNKNOWN_KIND" } = {}) {
  const { e } = world({ profiles: PROFILES });
  /** @type {{captureShas: string[], kinds: string[]}} */
  const NO_KIND = { captureShas: [sha("c")], kinds: [] };
  /** @type {{captureShas: string[], kinds: string[]}} */
  const UNKNOWN_KIND = { captureShas: [sha("c")], kinds: ["office", "court"] };
  /** @type {{captureShas: string[], kinds: string[]}} */
  const NO_SHA = { captureShas: [], kinds: ["office"] };
  /** @type {{captureShas: string[], kinds: string[]}} */
  const TOO_MANY_CAPTURES = { captureShas: Array.from({ length: 201 }, (_, i) => sha(`c${i}`)), kinds: ["office"] };
  const input = code === "NO_KIND" ? NO_KIND : code === "UNKNOWN_KIND" ? UNKNOWN_KIND : code === "NO_SHA" ? NO_SHA
    : code === "TOO_MANY_CAPTURES" ? TOO_MANY_CAPTURES : undefined;
  if (!input) throw new Error(`namingInRefused: no refusal ${code}`);
  return e.namingIn({ captureShas: input.captureShas, kinds: input.kinds, viewer: "member:ann" });
}

/** `unreadable`: the real `entitiesOfKind({kind: "office"})` over a registry whose read throws (the entities table is gone):
 *  `{ok: false, reason: "UNREADABLE", detail}`, the detail beginning "the registry could not be read". */
/** @param {{kind?: string}} [options] @returns {KindPageAnswer} */
export function unreadable({ kind = "office" } = {}) {
  const w = world({ profiles: PROFILES });
  w.st.sql.exec(`DROP TABLE entities`);
  return w.e.entitiesOfKind({ kind, viewer: "member:ann" });
}

/** `entitieskind`: the real `entitiesOfKind({kind: "body"})` over a world holding two bodies the fixture registers (`w.bodies`, in entity id order):
 *  each an organisation kind, so each item carries its `sector` (undetermined here) and `forum_kind` (`null`). Nothing else is registered, so the
 *  list is exactly those two, `truncated` false, `next` null. */
/** @param {{kind?: string}} [options] @returns {KindPageAnswer & {bodies: (string | undefined)[]}} */
export function entitieskind({ kind = "body" } = {}) {
  const w = world({ profiles: PROFILES });
  /* A registration's id; no refusal of `createEntity` carries one. */
  /** @param {string} label @returns {string | undefined} */
  const made = (label) => { const r = w.e.createEntity({ note: NOTE, kind, label }); return r.ok ? r.entity_id : undefined; };
  const bodies = [made("Harbour Review Board"), made("Marlow Ward Council")].sort();
  return { ...w.e.entitiesOfKind({ kind, viewer: "member:ann" }), bodies };
}
