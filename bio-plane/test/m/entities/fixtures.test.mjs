/* The fixtures entities publishes for its users (K4990, K4993, K5044): each is made by entities' real code when it is called, and each test here calls it
 * and checks the real answer. Named with the requirement each answer carries. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { entitiesWorld, namingInRefused, unreadable, entitieskind } from "./fixtures.mjs";
import { NAMING_IN_CAPTURES_MAX, ENTITY_KINDS } from "../../../src/entities/index.mjs";
/** @import { Entities } from "../../../src/entities/index.mjs" */

/* Each reads one member of an answer as a plain read does: its value, or undefined where this variant of the answer
   has none (only some variants of a refusal-or-success answer carry it). */
/** @param {object} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/**
 * The identifier the fixture asks for (`w.ok`), or one member of it changed.
 * @typedef {{entityId: string | undefined, scheme: string, id: string, basis: string, by: string}} IdentifierAsked
 */
/* `addIdentifier` asked as the test asks it: each member it takes written out, `valid` absent as before. */
/** @param {Entities} e @param {IdentifierAsked} asked */
const identify = (e, asked) =>
  e.addIdentifier({ entityId: asked.entityId, scheme: asked.scheme, id: asked.id, valid: undefined, basis: asked.basis, by: asked.by });

test("R1 R43 entitiesWorld: the real createEntity refusals UNKNOWN_KIND, ENTITY_NO_LABEL, ENTITY_NO_NOTE, and the real addIdentifier refusals in their order", () => {
  const w = entitiesWorld();
  assert.equal(reasonOf(w.e.createEntity({ note: "n", kind: "nope", label: "L" })), "UNKNOWN_KIND");
  assert.equal(reasonOf(w.e.createEntity({ note: "n", kind: "office", label: " " })), "ENTITY_NO_LABEL");
  assert.equal(reasonOf(w.e.createEntity({ note: " ", kind: "office", label: "L" })), "ENTITY_NO_NOTE");
  assert.equal(reasonOf(identify(w.e, { ...w.ok, entityId: "ENT-2026-0404" })), "NO_SUCH_ENTITY");
  assert.equal(reasonOf(identify(w.e, { ...w.ok, scheme: "nope" })), "UNKNOWN_SCHEME");
  assert.equal(reasonOf(identify(w.e, { ...w.ok, entityId: w.office, id: "?" })), "SCHEME_NOT_FOR_KIND");
  assert.equal(reasonOf(identify(w.e, { ...w.ok, basis: "" })), "NO_BASIS");
  assert.equal(identify(w.e, w.ok).ok, true);
  assert.equal(reasonOf(identify(w.e, { ...w.ok, entityId: w.lee })), "IDENTIFIER_TAKEN");
});

test("R52 namingInRefused: namingIn's own NO_KIND, UNKNOWN_KIND, NO_SHA and TOO_MANY_CAPTURES, nothing read", () => {
  for (const code of ["NO_KIND", "UNKNOWN_KIND", "NO_SHA", "TOO_MANY_CAPTURES"]) {
    const r = namingInRefused({ code });
    assert.deepEqual([r.ok, reasonOf(r)], [false, code], code);
    assert.equal(typeof r.detail, "string", code);
  }
  const many = namingInRefused({ code: "TOO_MANY_CAPTURES" });
  assert.deepEqual([("count" in many ? many.count : undefined), ("max" in many ? many.max : undefined)], [NAMING_IN_CAPTURES_MAX + 1, NAMING_IN_CAPTURES_MAX]);
  const unknownKind = namingInRefused();
  assert.deepEqual(("kinds" in unknownKind ? unknownKind.kinds : undefined), [...ENTITY_KINDS]);
  assert.throws(() => namingInRefused({ code: "OTHER" }), /no refusal OTHER/);
});

test("R51 unreadable: entitiesOfKind over a registry whose read throws answers UNREADABLE with a detail, never a list", () => {
  const r = unreadable();
  assert.deepEqual([r.ok, reasonOf(r)], [false, "UNREADABLE"]);
  const detail = "detail" in r ? r.detail : undefined;
  assert.equal(typeof detail, "string");
  if (typeof detail !== "string") return;
  assert.match(detail, /the registry could not be read/);
  assert.equal(("entities" in r ? r.entities : undefined), undefined);
});

test("R51 entitieskind: the real body listing holds the two bodies the fixture registers, in entity id order, nothing truncated", () => {
  const r = entitieskind();
  assert.deepEqual([r.ok, ("kind" in r ? r.kind : undefined), ("count" in r ? r.count : undefined), ("truncated" in r ? r.truncated : undefined),
                    ("next" in r ? r.next : undefined)], [true, "body", 2, false, null]);
  if (!r.ok) return;
  assert.equal(r.bodies.length, 2);
  assert.deepEqual(r.entities.map((e) => e.entity_id), r.bodies);
  for (const e of r.entities) {
    assert.equal(e.kind, "body");
    assert.equal(e.forum_kind, null);
    assert.equal(typeof e.label, "string");
  }
});
