/* entities at T51's fix round 4 (C64-more; K4429): naming the same office again finds the first entry instead of making another
   (R65). Every test drives `entities` at its interface, the acts through the ops map as the door runs them. */
import test from "node:test";
import assert from "node:assert/strict";
import { world } from "./fixture.mjs";
import { entitiesOps } from "../../../src/entities/index.mjs";
/** @import { Entities, EntitiesOps, OpsUrl, CreateAnswer } from "../../../src/entities/index.mjs" */
/** @import { Row } from "../../../src/record-core/index.mjs" */
/** The parts of the fixture's world these helpers use. @typedef {{e: Entities, rows: (q: string, ...a: unknown[]) => Row[]}} World */

const NOTE = "the office that holds the department's records";
const LAW = "Test Stat. § 1.100";
function team() {
  const w = world({ profiles: ["test-port-ellery"] });
  for (const [id, role] of [["ada", "admin"], ["bea", "member"], ["cy", "member"]])
    w.st.sql.exec(`INSERT INTO members (member_id, cover, role, status, created, updated) VALUES (?, ?, ?, 'active', '2026-01-01', '2026-01-01')`, id, id, role);
  return w;
}
/** The ops map over a request carrying `query` and `body`, the acts called by name as the door runs them.
 *  @param {World} w @param {{query?: {[name: string]: unknown}, body?: unknown}} [request] @returns {EntitiesOps} */
const op = (w, { query = {}, body = null } = {}) => {
  const url = new URL("https://x.example/");
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));
  const params = url.searchParams;
  /** @type {OpsUrl} */
  const asked = { searchParams: { get: (name) => params.get(name) } };
  return entitiesOps(w.e, asked, body);
};
/** @param {World} w @param {string} by @param {string} label @param {{[field: string]: unknown}} [extra] @param {string} [kind] */
const make = (w, by, label, extra = {}, kind = "office") => op(w, { body: { kind, label, note: NOTE, declaredBy: by, ...extra } }).entitycreate();
/** Whether an answer says the office was already held, as it reads (absent: undefined). @param {CreateAnswer} r */
const existed = (r) => ("existed" in r ? r.existed : undefined);
/** A refusal's reason, as it reads (absent: undefined). @param {CreateAnswer} r */
const reason = (r) => ("reason" in r ? r.reason : undefined);
/** @param {World} w */
const rows = (w) => w.rows(`SELECT entity_id FROM entities ORDER BY 1`).length;
/** @param {World} w */
const aliasRows = (w) => w.rows(`SELECT entity_id, alias FROM entity_aliases ORDER BY 1, 2`);

test("R65 naming the same office again answers the first entry, existed: true, and writes nothing (a different casing or spacing is the same name), whichever member names it", () => {
  const w = team();
  const first = make(w, "bea", "Office of the City Clerk");
  assert.equal(first.ok, true, JSON.stringify(first));
  assert.equal(existed(first), undefined, "a new entry does not claim to have existed");
  const before = [rows(w), aliasRows(w)];
  /** @type {[string, string][]} */
  const namings = [["bea", "Office of the City Clerk"], ["cy", "  office of  the city CLERK "]];
  for (const [by, label] of namings) {
    const again = make(w, by, label);
    assert.equal(again.ok, true, JSON.stringify(again));
    assert.equal(existed(again), true, label);
    assert.equal(again.entity_id, first.entity_id, label);
    assert.equal(again.kind, "office");
    assert.equal(again.label, "Office of the City Clerk");
  }
  assert.deepEqual([rows(w), aliasRows(w)], before, "no entity and no alias written");
  const held = op(w, { query: { id: first.entity_id, viewer: "member:ann" } }).entity();
  assert.ok(held.ok && held.found, JSON.stringify(held));
  assert.equal(held.entity.named_by_member, true, "the mark is untouched by a repeat");
  /* R66: an administrator naming it again finds the first too (her twin is no longer a second entry); a machine still registers
     what it names, as before */
  const twin = make(w, "ada", "Office of the City Clerk");
  assert.equal(twin.ok && existed(twin) === true && twin.entity_id === first.entity_id, true, JSON.stringify(twin));
  assert.equal(make(w, "bea", "Office of the City Clerk").entity_id, first.entity_id);
});

test("R65 a name an office holds as a standing alias finds that office; a withdrawn alias does not", () => {
  const w = team();
  const first = make(w, "ada", "Office of the City Clerk", { aliases: ["City Clerk"] });
  assert.equal(make(w, "bea", "city clerk").entity_id, first.entity_id);
  assert.equal(existed(make(w, "bea", "city clerk")), true);
  const w2 = op(w, { query: { by: "ada" }, body: { entityId: first.entity_id, alias: "City Clerk", reason: "no longer used", withdrawnBy: "ada" } }).aliaswithdraw();
  assert.equal(w2.ok, true, JSON.stringify(w2));
  const fresh = make(w, "bea", "City Clerk");
  assert.equal(fresh.ok, true);
  assert.notEqual(fresh.entity_id, first.entity_id, "a withdrawn name matches nothing new (R8)");
  assert.equal(existed(fresh), undefined);
});

test("R65 control: a different office, another kind of the same name, and an office under another law are new entries", () => {
  const w = team();
  const first = make(w, "bea", "Office of the City Clerk", { law: LAW });
  assert.equal(first.ok, true, JSON.stringify(first));
  const other = make(w, "bea", "Office of the County Clerk");
  assert.equal(other.ok && existed(other) === undefined && other.entity_id !== first.entity_id, true, JSON.stringify(other));
  /* the same words as an organisation or a person are a different subject (R2: the same fold may be held by different entities) */
  const org = make(w, "ada", "Office of the City Clerk", {}, "institution");
  assert.equal(org.ok && existed(org) === undefined && org.entity_id !== first.entity_id, true, JSON.stringify(org));
  const person = make(w, "ada", "Office of the City Clerk", {}, "person");
  assert.equal(person.ok && existed(person) === undefined, true, JSON.stringify(person));
  /* the same name under a law the held office does not carry is another office; with none stated, or the same, it is the held one */
  w.st.sql.exec(`UPDATE entities SET law = 'Elsewhere Stat. § 2' WHERE entity_id = ?`, first.entity_id);
  const otherLaw = make(w, "bea", "Office of the City Clerk", { law: LAW });
  assert.equal(otherLaw.ok && existed(otherLaw) === undefined && otherLaw.entity_id !== first.entity_id, true, JSON.stringify(otherLaw));
  assert.equal(existed(make(w, "bea", "Office of the City Clerk", { law: LAW })), true, "now the second one is held");
  assert.equal(existed(make(w, "bea", "Office of the City Clerk")), true, "no law stated: a held office of that name");
});

test("R65 control: a refusal still comes first, an empty name or note is refused though an office of that name is held", () => {
  const w = team();
  make(w, "bea", "Office of the City Clerk");
  const n = rows(w);
  assert.equal(reason(make(w, "bea", "Office of the City Clerk", { note: "  " })), "ENTITY_NO_NOTE");
  assert.equal(rows(w), n);
});
