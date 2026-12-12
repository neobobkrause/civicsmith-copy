/* entities' T33 work at its interface (T33-25): the ENT- counter without a ceiling (R1), the sector (R42), scheme
   identifiers and the identifier tier (R9, R43, R44), the proceeding facet and its registration from a capture (R45,
   R46), the declared relations as a connection owner (R26, R47, R48) and the explicit table declarations (R49). Run
   over the test profile (a jurisdiction that is not the first profile's, layers.md rule 3). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, sha, MACHINE } from "./fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { entitiesOf, SECTORS, ORGANISATION_KINDS, CONNECTION_KINDS, CONNECTION_DECLARES, OWNER_REGISTRATION,
         TABLE_DECLARATIONS, ENTITIES_TABLES } from "../../../src/entities/index.mjs";
import { combine } from "../../../../jurisdictions/index.mjs";
import { reasonText } from "../../../src/civil-time/index.mjs";
import { kindOf, neighbours as registryNeighbours, ownerConformance, checkConnection, BOUNDS, DECLARED_LABEL,
         LOWEST_GRADE, isRecordId } from "../../../src/connection-grammar/index.mjs";
/** @import { SqlRow, ReadEntityAnswer, EntityView, EntityByIdentifierAnswer, CreateAnswer, DeclareRelationAnswer, RelationNeighbours,
 *            RelationConnection, ResolveSetAnswer, Resolution, IdentifiersAnswer, IdentifierView, CreateEntityArgs, WithdrawIdentifierAnswer,
 *            Withdrawal, IdentifierHolder, ProceedingFacetShown, Unresolved } from "../../../src/entities/index.mjs" */
/** @import { NeighboursCall, Declares, KindDecl } from "../../../src/connection-grammar/index.mjs" */
/** `addIdentifier`'s arguments, each judged by the act, so any value may be handed.
 *  @typedef {{entityId?: unknown, scheme?: unknown, id?: unknown, valid?: unknown, basis?: unknown, by?: unknown}} IdentifierArgs */
/** `registerProceeding`'s arguments, each judged by the act, so any value may be handed.
 *  @typedef {{captureSha?: unknown, extent?: unknown, forum?: unknown, number?: unknown, kind?: unknown, caption?: unknown,
 *             declaredBy?: unknown, viewer?: unknown}} RegisterArgs */

/* Each reads one member of an answer as a plain read does: its value, or undefined where this variant of the answer
   has none (only some variants of a refusal-or-success answer carry it). */
/** @param {object} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** @param {object} r */
const refusedOf = (r) => ("refused" in r ? r.refused : undefined);
/** @param {object} r */
const methodOf = (r) => ("method" in r ? r.method : undefined);
/* A value a member is then read from: reading one of null or undefined throws, as the plain read did. */
/** @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => { if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v}`); return v; };
/* A value assert.match reads: one that is not a string fails the match, as assert.match fails it. */
/** @param {unknown} v @returns {string} */
const text = (v) => (typeof v === "string" ? v : assert.fail(`The "string" argument must be of type string. Received type ${typeof v}`));
/* The `key` of a keyed reason, read as a plain read does: undefined where the value carries none; null or undefined throws. */
/** @param {unknown} v */
const keyOf = (v) => { const x = present(v); return (typeof x === "object" || typeof x === "function") && x !== null && "key" in x ? x.key : undefined; };
/* The members of an answer that the test reads whole; reading one of an answer that holds none throws, as the plain read did. */
/** @param {ReadEntityAnswer} r @returns {EntityView} */
const entityIn = (r) => present("entity" in r ? r.entity : undefined);
/** @param {RelationNeighbours} r @returns {RelationConnection[]} */
const itemsOf = (r) => present("items" in r ? r.items : undefined);
/** @param {ResolveSetAnswer} r @returns {Resolution[]} */
const resolvedOf = (r) => present(r.ok && "resolved" in r ? r.resolved : undefined);
/** @param {IdentifiersAnswer} r @returns {IdentifierView[]} */
const identifiersIn = (r) => present("identifiers" in r ? r.identifiers : undefined);
/** @param {EntityByIdentifierAnswer} r */
const holderIdOf = (r) => { const h = present(r); return "entity_id" in h ? h.entity_id : undefined; };
/** @param {EntityByIdentifierAnswer} r */
const undeterminedOf = (r) => present(r).undetermined;
/* The id a registration this test makes answers; none of them is refused, and a refusal throws here. */
/** @param {CreateAnswer} r @returns {string} */
const idOf = (r) => present(r.ok ? r.entity_id : undefined);
/** @param {DeclareRelationAnswer} r @returns {string} */
const relationIdOf = (r) => { const id = "relation_id" in r ? r.relation_id : undefined; if (typeof id !== "string") throw new TypeError("no relation declared"); return id; };
/** @param {object} r */
const fieldOf = (r) => ("field" in r ? r.field : undefined);
/** @param {object} r */
const existedOf = (r) => ("existed" in r ? r.existed : undefined);
/** @param {object} r */
const entityIdOf = (r) => ("entity_id" in r ? r.entity_id : undefined);
/** @param {object} r */
const captionAddedOf = (r) => ("caption_added" in r ? r.caption_added : undefined);
/** @param {object} r */
const basisOf = (r) => ("basis" in r ? r.basis : undefined);
/** @param {ResolveSetAnswer} r @returns {Unresolved[]} */
const unresolvedOf = (r) => present(r.ok && "unresolved" in r ? r.unresolved : undefined);
/** Who withdrew an identifier, when and why, as a withdrawal answers it; an answer without one throws, as the plain read did.
 *  @param {WithdrawIdentifierAnswer} r @returns {Withdrawal} */
const withdrawalOf = (r) => present(present(r.ok ? r.identifier : undefined).withdrawn);
/** The one holder an identifier lookup answers: it asserts the answer names one entity (null throws, as the plain read did).
 *  @param {EntityByIdentifierAnswer} r @returns {IdentifierHolder} */
const holding = (r) => { const h = present(r); assert.ok("entity_id" in h, JSON.stringify(h)); return h; };
/** A proceeding's facet as its registration answers it; an answer with none throws, as the plain read did.
 *  @param {CreateAnswer} r @returns {ProceedingFacetShown} */
const facetOf = (r) => present(r.ok && "proceeding" in r ? r.proceeding : undefined);
/** The owner's kinds as the battery is handed them, each a fresh copy of its kind, word and class. @returns {KindDecl[]} */
const kindDecls = () => CONNECTION_KINDS.map((k) => ({ kind: k.kind, word: k.word, class: String(k.class) }));

const PE = ["test-port-ellery"];
const NOTE = "a subject the test registers";
const MIN = "https://minutes.port-ellery.example/a/1";
/** @param {{rows: (q: string, ...a: unknown[]) => SqlRow[]}} w @param {string} t */
const count = (w, t) => present(w.rows(`SELECT COUNT(*) AS n FROM ${t}`)[0]).n;

test("R1 the ENT- counter has no ceiling: after ENT-<year>-9999 the next is ENT-<year>-10000, allocated, read back and a record id", () => {
  const w = world();
  w.st.sql.exec(`INSERT INTO seq (scope, next) VALUES ('ENT-2026', 9999)`);
  const a = w.e.createEntity({ note: NOTE, kind: "office", label: "Nine Thousand" });
  const b = w.e.createEntity({ note: NOTE, kind: "office", label: "Ten Thousand" });
  assert.deepEqual([a.entity_id, b.entity_id], ["ENT-2026-9999", "ENT-2026-10000"]);
  assert.equal(entityIn(w.e.readEntity({ entityId: b.entity_id })).label, "Ten Thousand");
  assert.equal(w.e.has("ENT-2026-10000"), true);
  assert.equal(isRecordId("ENT-2026-10000"), true, "the id grammar accepts it");
  const r = w.e.declareRelation({ relation: "overlaps", fromEntity: a.entity_id, toEntity: b.entity_id, justification: "j", citation: "c" });
  assert.equal(r.ok, true, "the 10,000th is usable wherever an id is");
});

test("R42 an organisation carries a sector of the closed eight: absent is undetermined, never guessed; outside the list UNKNOWN_SECTOR, a sector on another kind NOT_AN_ORGANISATION, each before anything is written; sectors() answers the list", () => {
  const w = world();
  assert.deepEqual(SECTORS, ["government", "company", "nonprofit", "association", "political", "religious", "education", "other"]);
  assert.deepEqual(w.e.sectors(), [...SECTORS]);
  w.e.sectors().push("x");
  assert.equal(w.e.sectors().length, 8);
  assert.deepEqual(ORGANISATION_KINDS, ["institution", "body", "movement"]);
  for (const kind of ORGANISATION_KINDS) {
    const none = w.e.createEntity({ note: NOTE, kind, label: `A ${kind}` });
    assert.equal(none.sector, "undetermined", kind);
    assert.equal(entityIn(w.e.readEntity({ entityId: none.entity_id })).sector, "undetermined");
    for (const sector of SECTORS) {
      const s = w.e.createEntity({ note: NOTE, kind, label: `${kind} ${sector}`, sector });
      assert.equal(entityIn(w.e.readEntity({ entityId: s.entity_id })).sector, sector, `${kind} ${sector}`);
    }
  }
  const before = [count(w, "entities"), count(w, "entity_aliases"), present(w.rows(`SELECT next FROM seq WHERE scope='ENT-2026'`)[0]).next];
  for (const sector of ["undetermined", "Government", "club", 7, ""]) {
    const r = w.e.createEntity({ note: NOTE, kind: "body", label: "Club", sector });
    assert.deepEqual([r.ok, reasonOf(r), ("sectors" in r ? r.sectors : undefined)], [false, "UNKNOWN_SECTOR", [...SECTORS]], JSON.stringify(sector));
  }
  for (const kind of ["office", "person", "fund", "proceeding", "place", "program"]) {
    const r = w.e.createEntity({ note: NOTE, kind, label: "X", sector: "government" });
    assert.deepEqual([r.ok, reasonOf(r), r.kind], [false, "NOT_AN_ORGANISATION", kind], kind);
  }
  assert.deepEqual([count(w, "entities"), count(w, "entity_aliases"), present(w.rows(`SELECT next FROM seq WHERE scope='ENT-2026'`)[0]).next], before,
                   "no id allocated, nothing written");
  const office = w.e.createEntity({ note: NOTE, kind: "office", label: "Clerk's Office" });
  assert.equal("sector" in office, false);
  assert.equal(entityIn(w.e.readEntity({ entityId: office.entity_id })).sector, null, "a kind that is not an organisation has none");
  /* an organisation registered before T33 (no sector held) reads undetermined */
  w.st.sql.exec(`INSERT INTO entities (entity_id, kind, label, note, declared_by, at) VALUES ('ENT-2025-0001', 'institution', 'Old', 'n', null, '2025-01-01')`);
  assert.equal(entityIn(w.e.readEntity({ entityId: "ENT-2025-0001" })).sector, "undetermined");
});

test("R42 setSector sets or corrects by a stamped act, refusing NO_SUCH_ENTITY, NOT_AN_ORGANISATION, UNKNOWN_SECTOR, then NO_REASON; the earlier value is kept in its history, never erased; a repeat writes nothing", () => {
  const w = world();
  const org = idOf(w.e.createEntity({ note: NOTE, kind: "institution", label: "Harbour Trust" }));
  const office = idOf(w.e.createEntity({ note: NOTE, kind: "office", label: "Harbourmaster" }));
  assert.equal(reasonOf(w.e.setSector({ sector: "company", note: "n" })), "NO_ENTITY");
  assert.equal(reasonOf(w.e.setSector({ entityId: "ENT-2026-0404", sector: "company", note: "n" })), "NO_SUCH_ENTITY");
  assert.equal(reasonOf(w.e.setSector({ entityId: office, sector: "zzz", note: "" })), "NOT_AN_ORGANISATION", "the kind before the value");
  assert.equal(reasonOf(w.e.setSector({ entityId: org, sector: "zzz", note: "" })), "UNKNOWN_SECTOR", "the value before the note");
  assert.equal(reasonOf(w.e.setSector({ entityId: org, sector: "undetermined", note: "n" })), "UNKNOWN_SECTOR");
  for (const note of [undefined, null, "", "  "]) assert.equal(reasonOf(w.e.setSector({ entityId: org, sector: "company", note })), "NO_REASON");
  assert.equal(count(w, "entity_sectors"), 0);
  assert.equal(entityIn(w.e.readEntity({ entityId: org })).sector, "undetermined");
  const s1 = w.e.setSector({ entityId: org, sector: "nonprofit", note: "its filing says a public benefit trust", by: "member:ann" });
  assert.deepEqual([s1.ok, ("sector" in s1 ? s1.sector : undefined), ("prior" in s1 ? s1.prior : undefined), ("by" in s1 ? s1.by : undefined)],
                   [true, "nonprofit", "undetermined", "member:ann"]);
  const s2 = w.e.setSector({ entityId: org, sector: "company", note: "corrected: it is a company", by: MACHINE });
  assert.deepEqual([("prior" in s2 ? s2.prior : undefined), ("by" in s2 ? s2.by : undefined)], ["nonprofit", MACHINE]);
  const again = w.e.setSector({ entityId: org, sector: "company", note: "again", by: "member:bo" });
  assert.deepEqual([again.ok, ("already" in again ? again.already : undefined)], [true, true]);
  const ent = entityIn(w.e.readEntity({ entityId: org }));
  assert.equal(ent.sector, "company");
  assert.deepEqual(ent.sector_history.map((h) => [h.prior, h.sector, h.by, h.note]),
                   [["undetermined", "nonprofit", "member:ann", "its filing says a public benefit trust"],
                    ["nonprofit", "company", MACHINE, "corrected: it is a company"]]);
  assert.equal(ent.sector_history_truncated, false);
  assert.equal(count(w, "entity_sectors"), 2, "the repeat wrote nothing");
});

/* A person with the test profile's schemes, and a capture of a minute book that the record located on 2026-09-27. */
function people() {
  const w = world({ profiles: PE });
  const pat = idOf(w.e.createEntity({ note: NOTE, kind: "person", label: "Pat Quill" }));
  const lee = idOf(w.e.createEntity({ note: NOTE, kind: "person", label: "Lee Quill" }));
  const office = idOf(w.e.createEntity({ note: NOTE, kind: "office", label: "Harbourmaster" }));
  return { ...w, pat, lee, office };
}

test("R43 addIdentifier refuses, in order and writing nothing, NO_ENTITY, NO_SUCH_ENTITY, UNKNOWN_SCHEME naming the schemes, SCHEME_NOT_FOR_KIND, IDENTIFIER_NOT_IN_SPACE, BAD_VALIDITY, NO_BASIS, then IDENTIFIER_TAKEN naming the holder", () => {
  const w = people();
  /** @type {IdentifierArgs} */
  const ok = { entityId: w.pat, scheme: "marlow_bar", id: "bar 12345", basis: "the bar's published roll", by: "member:ann" };
  assert.equal(reasonOf(w.e.addIdentifier({ ...ok, entityId: "" })), "NO_ENTITY");
  assert.equal(reasonOf(w.e.addIdentifier({ ...ok, entityId: "ENT-2026-0404", scheme: "nope" })), "NO_SUCH_ENTITY");
  const us = w.e.addIdentifier({ ...ok, scheme: "nope", id: "?" });
  /* naming the active profiles' identifier_schemes, as jurisdictions' own combine gives them (its R52), never a list held here */
  const schemes = present(present(combine(PE).view).identifier_schemes).map((x) => x.scheme);
  assert.deepEqual([reasonOf(us), ("schemes" in us ? us.schemes : undefined)], ["UNKNOWN_SCHEME", schemes]);
  assert.ok(schemes.includes("ellery_person") && schemes.includes("marlow_bar"));
  assert.equal(reasonOf(w.e.addIdentifier({ ...ok, scheme: "proceeding" })), "UNKNOWN_SCHEME", "the reserved scheme is held only through a proceeding's facet");
  assert.equal(reasonOf(world().e.addIdentifier({ ...ok, entityId: world().e.createEntity({ note: NOTE, kind: "person", label: "P" }).entity_id })),
               "NO_SUCH_ENTITY", "(a fresh world's id is not this one's)");
  const nk = w.e.addIdentifier({ ...ok, entityId: w.office, id: "?" });
  assert.deepEqual([reasonOf(nk), ("kind" in nk ? nk.kind : undefined), ("entity_kinds" in nk ? nk.entity_kinds : undefined)], ["SCHEME_NOT_FOR_KIND", "office", ["person"]]);
  const ns = w.e.addIdentifier({ ...ok, id: "P123", valid: "bad", basis: "" });
  assert.deepEqual([reasonOf(ns), ("space" in ns ? ns.space : undefined), ("forms" in ns ? ns.forms : undefined)], ["IDENTIFIER_NOT_IN_SPACE", "person", ["bar-number"]], "another scheme's form in the same space is not this scheme's");
  for (const valid of ["2026", [], { from: "2026-01-01" }, { from: null, to: null, precision: "week" },
                       { from: "2026-02-31", to: null, precision: "day", zone: "UTC" },
                       { from: { value: "2026-01-01", event: "EVT-2026-0001" }, to: null, precision: "day", zone: "UTC" },
                       { from: "2026-01-01", to: null, precision: "day", zone: "Mars/Olympus" }]) {
    const r = w.e.addIdentifier({ ...ok, valid, basis: "" });
    assert.equal(reasonOf(r), "BAD_VALIDITY", JSON.stringify(valid));
  }
  for (const basis of [undefined, null, "", "  ", 7, {}, { system: "", row: "1" }]) {
    const r = w.e.addIdentifier({ ...ok, basis });
    assert.deepEqual([reasonOf(r), ("code" in r ? r.code : undefined)], ["NO_BASIS", "NO_BASIS"], JSON.stringify(basis));
  }
  assert.equal(count(w, "entity_identifiers"), 0, "nothing written by a refusal");
  const held = w.e.addIdentifier(ok);
  assert.deepEqual([held.ok, ("scheme" in held ? held.scheme : undefined), ("id" in held ? held.id : undefined), ("normal" in held ? held.normal : undefined),
                    ("form" in held ? held.form : undefined), ("by" in held ? held.by : undefined), ("basis" in held ? held.basis : undefined)],
                   [true, "marlow_bar", "bar 12345", "BAR12345", "bar-number", "member:ann", "the bar's published roll"]);
  const rep = w.e.addIdentifier({ ...ok, id: "BAR12345", basis: "again" });
  assert.deepEqual([rep.ok, ("already" in rep ? rep.already : undefined)], [true, true], "a repeat on the same entity, by its normal form");
  const taken = w.e.addIdentifier({ ...ok, entityId: w.lee });
  assert.deepEqual([reasonOf(taken), ("holder" in taken ? taken.holder : undefined), ("normal" in taken ? taken.normal : undefined)], ["IDENTIFIER_TAKEN", w.pat, "BAR12345"]);
  assert.equal(count(w, "entity_identifiers"), 1);
});

test("R43 IDENTIFIER_TAKEN when another entity holds the scheme and normal form with a validity that overlaps or is unstated; validities apart may share it", () => {
  const w = people();
  /** @param {string | null} from @param {string | null} to */
  const day = (from, to) => ({ from, to, precision: "day", zone: "America/Los_Angeles" });
  /** @type {IdentifierArgs} */
  const base = { scheme: "ellery_person", id: "P001", basis: "the minute book's member list", by: "member:ann" };
  assert.equal(w.e.addIdentifier({ ...base, entityId: w.pat, valid: day("2020-01-01", "2022-12-31") }).ok, true);
  assert.equal(reasonOf(w.e.addIdentifier({ ...base, entityId: w.lee, valid: day("2022-06-01", null) })), "IDENTIFIER_TAKEN", "overlaps");
  assert.equal(reasonOf(w.e.addIdentifier({ ...base, entityId: w.lee })), "IDENTIFIER_TAKEN", "unstated on one side");
  assert.equal(reasonOf(w.e.addIdentifier({ ...base, entityId: w.lee, valid: day(null, "2021-01-01") })), "IDENTIFIER_TAKEN", "an open start overlaps");
  assert.equal(reasonOf(w.e.addIdentifier({ ...base, entityId: w.lee, valid: day("2022-12-31", null) })), "IDENTIFIER_TAKEN", "the same last day overlaps");
  const apart = w.e.addIdentifier({ ...base, entityId: w.lee, valid: day("2023-01-01", null) });
  assert.equal(apart.ok, true, "a number reissued after the first holder's validity ended");
  assert.deepEqual(("valid" in apart ? apart.valid : undefined), day("2023-01-01", null));
  /* a withdrawn holding takes nothing */
  const zed = idOf(w.e.createEntity({ note: NOTE, kind: "person", label: "Zed" }));
  assert.equal(w.e.addIdentifier({ ...base, id: "P777", entityId: w.pat }).ok, true);
  assert.equal(w.e.withdrawIdentifier({ entityId: w.pat, scheme: "ellery_person", id: "p777", reason: "a misreading", by: "member:ann" }).ok, true);
  assert.equal(w.e.addIdentifier({ ...base, id: "P777", entityId: zed }).ok, true);
});

test("R43 a machine holds an identifier only from a system rule: basis {system, row}, the system one that issues or lists the scheme (K1443), stamped as R4 says", () => {
  const w = people();
  /** @type {IdentifierArgs} */
  const m = { entityId: w.pat, scheme: "ellery_person", id: "P002", by: "class:daemon" };
  for (const basis of ["the minute book", { system: "ellery.ledger", row: "7" }, { system: "ellery.minutes" }, null])
    assert.equal(reasonOf(w.e.addIdentifier({ ...m, basis })), "NO_BASIS", JSON.stringify(basis));
  const noRule = w.e.addIdentifier({ ...m, basis: "x" });
  assert.match(text("detail" in noRule ? noRule.detail : undefined), /system rule/);
  const ok = w.e.addIdentifier({ ...m, basis: { system: "ellery.minutes", row: "person/2" } });
  assert.deepEqual([ok.ok, ("by" in ok ? ok.by : undefined), basisOf(ok)], [true, "class:daemon", { system: "ellery.minutes", row: "person/2" }]);
  /* a scheme listing no system admits no machine */
  assert.equal(reasonOf(w.e.addIdentifier({ ...m, scheme: "marlow_bar", id: "BAR00001", basis: { system: "ellery.minutes", row: "1" } })), "NO_BASIS");
  /* a member may cite a system's row too */
  assert.equal(w.e.addIdentifier({ entityId: w.lee, scheme: "marlow_bar", id: "BAR00001", basis: { system: "the bar", row: 9 }, by: "member:ann" }).ok, true);
});

test("R43 R44 withdrawIdentifier withdraws as R8 withdraws an alias; identifiersOf lists every identifier, withdrawn ones marked with who, when and why; readEntity carries them; neither read throws", () => {
  const w = people();
  w.e.addIdentifier({ entityId: w.pat, scheme: "marlow_bar", id: "BAR12345", basis: "the roll", by: "member:ann" });
  w.e.addIdentifier({ entityId: w.pat, scheme: "ellery_person", id: "P003", basis: "the minute book", by: "member:ann" });
  assert.equal(reasonOf(w.e.withdrawIdentifier({ scheme: "marlow_bar", id: "x", reason: "r" })), "NO_ENTITY");
  assert.equal(reasonOf(w.e.withdrawIdentifier({ entityId: w.pat, scheme: "marlow_bar", id: "BAR12345" })), "NO_REASON");
  assert.equal(reasonOf(w.e.withdrawIdentifier({ entityId: w.pat, scheme: "marlow_bar", id: "BAR99999", reason: "r" })), "NO_SUCH_IDENTIFIER");
  assert.equal(reasonOf(w.e.withdrawIdentifier({ entityId: w.lee, scheme: "marlow_bar", id: "BAR12345", reason: "r" })), "NO_SUCH_IDENTIFIER");
  const wd = w.e.withdrawIdentifier({ entityId: w.pat, scheme: "marlow_bar", id: " bar12345 ", reason: "another Pat Quill", by: "member:bo" });
  assert.deepEqual([wd.ok, withdrawalOf(wd).by, withdrawalOf(wd).reason], [true, "member:bo", "another Pat Quill"]);
  const again = w.e.withdrawIdentifier({ entityId: w.pat, scheme: "marlow_bar", id: "BAR12345", reason: "x", by: MACHINE });
  assert.deepEqual([("already" in again ? again.already : undefined), withdrawalOf(again).by], [true, "member:bo"]);
  assert.equal(count(w, "entity_identifiers"), 2, "nothing deleted");
  const list = w.e.identifiersOf(w.pat);
  assert.ok(list.ok, JSON.stringify(list));
  assert.deepEqual([list.ok, list.truncated, list.limit], [true, false, 500]);
  assert.deepEqual(list.identifiers.map((i) => [i.scheme, i.normal, i.by, !!i.at, i.withdrawn && i.withdrawn.reason]).sort(),
                   [["ellery_person", "P003", "member:ann", true, null], ["marlow_bar", "BAR12345", "member:ann", true, "another Pat Quill"]]);
  assert.deepEqual(entityIn(w.e.readEntity({ entityId: w.pat })).identifiers, list.identifiers);
  assert.equal(entityIn(w.e.readEntity({ entityId: w.pat })).identifiers_truncated, false);
  assert.equal(reasonOf(w.e.identifiersOf("")), "NO_ENTITY");
  assert.deepEqual(identifiersIn(w.e.identifiersOf("ENT-2026-0404")), []);
  for (const bad of [undefined, null, 7, {}]) assert.doesNotThrow(() => w.e.identifiersOf(bad));
  /* the withdrawn one matches nothing new (R44) */
  assert.equal(w.e.entityByIdentifier({ scheme: "marlow_bar", id: "BAR12345" }), null);
});

test("R44 entityByIdentifier answers the one entity holding the scheme identifier in its normal form, valid at `at` when given (civil-time.validAt, undetermined answered as such), or null; never throws", () => {
  const w = people();
  /** @param {string | null} from @param {string | null} to */
  const day = (from, to) => ({ from, to, precision: "day", zone: "America/Los_Angeles" });
  /** @type {IdentifierArgs} */
  const base = { scheme: "ellery_person", id: "P010", basis: "the minute book", by: "member:ann" };
  w.e.addIdentifier({ ...base, entityId: w.pat, valid: day("2020-01-01", "2022-12-31") });
  w.e.addIdentifier({ ...base, entityId: w.lee, valid: day("2023-01-01", null) });
  w.e.addIdentifier({ ...base, id: "P011", entityId: w.lee });
  /** @param {string} d */
  const at = (d) => w.e.entityByIdentifier({ scheme: "ellery_person", id: "p010", at: { value: d, precision: "day", zone: "America/Los_Angeles" } });
  const in21 = holding(at("2021-05-05"));
  assert.deepEqual([in21.entity_id, in21.kind, in21.label, in21.normal, in21.undetermined], [w.pat, "person", "Pat Quill", "P010", undefined]);
  const in25 = holding(at("2025-05-05"));
  assert.deepEqual([in25.entity_id, in25.undetermined, typeof keyOf(in25.why)], [w.lee, true, "string"], "no end is stated: undetermined, answered as such");
  const why25 = in25.why;
  assert.ok(why25 !== undefined, "undetermined says why");
  assert.match(reasonText(why25), /no end is stated/);
  assert.equal(at("2019-05-05"), null, "out for both");
  const none = present(w.e.entityByIdentifier({ scheme: "ellery_person", id: "P010" }));
  assert.deepEqual([none.undetermined, ("candidates" in none ? none.candidates : undefined)], [true, [w.pat, w.lee].sort()], "two holders and no date: not settled here");
  assert.equal(holderIdOf(w.e.entityByIdentifier({ scheme: "ellery_person", id: "P011" })), w.lee);
  for (const q of [{}, { scheme: "nope", id: "P010" }, { scheme: "ellery_person", id: "zzz" }, { scheme: "ellery_person", id: "P999" },
                   { scheme: "ellery_person", id: "P011", at: "not a date" }, null, undefined]) {
    assert.doesNotThrow(() => w.e.entityByIdentifier(q ?? undefined));
  }
  assert.equal(w.e.entityByIdentifier({ scheme: "ellery_person", id: "P999" }), null);
  assert.equal(holderIdOf(w.e.entityByIdentifier({ scheme: "ellery_person", id: "P011", at: "not a date" })), w.lee, "no validity stated: in, whatever the date");
  w.e.addIdentifier({ ...base, id: "P012", entityId: w.pat, valid: day("2020-01-01", null) });
  assert.equal(undeterminedOf(w.e.entityByIdentifier({ scheme: "ellery_person", id: "P012", at: "not a date" })), true, "a stated validity on an unreadable date");
});

test("R9 the identifier tier: a reference or its key recognised in a scheme's space equal to an identifier an entity holds, not out at the capture's retrieval instant, resolves at A, the basis naming the scheme and the method the tier; an alias fold of the reference is still A; the cascade stops there", () => {
  const w = people();
  /** @param {string | null} from @param {string | null} to */
  const day = (from, to) => ({ from, to, precision: "day", zone: "America/Los_Angeles" });
  w.e.addIdentifier({ entityId: w.pat, scheme: "marlow_bar", id: "BAR12345", basis: "the roll", by: "member:ann" });
  w.e.addIdentifier({ entityId: w.lee, scheme: "ellery_person", id: "P020", valid: day("2027-01-01", null), basis: "b", by: "member:ann" });
  w.e.addIdentifier({ entityId: w.lee, scheme: "ellery_person", id: "P021", valid: day("2026-01-01", "2026-12-31"), basis: "b", by: "member:ann" });
  w.e.addIdentifier({ entityId: w.lee, scheme: "ellery_person", id: "P022", valid: day("2025-01-01", "2025-12-31"), basis: "b", by: "member:ann" });
  w.e.addIdentifier({ entityId: w.lee, scheme: "ellery_person", id: "P023", valid: day("2026-01-01", null), basis: "b", by: "member:ann" });
  w.e.addIdentifier({ entityId: w.lee, scheme: "ellery_person", id: "P024", basis: "b", by: "member:ann" });
  w.e.withdrawIdentifier({ entityId: w.lee, scheme: "ellery_person", id: "P024", reason: "wrong", by: "member:ann" });
  const other = idOf(w.e.createEntity({ note: NOTE, kind: "office", label: "Quill" }));
  w.read("INFO-1", sha("r9id"), [
    { kind: "person", key: "bar 12345", label: "Quill" },  /* the key's normal form: A on Pat; the label's C on `other` is never minted */
    { kind: "person", key: "P020", label: "x" },           /* valid only from 2027: out at retrieval, unresolved */
    { kind: "person", key: "P021", label: "x" },           /* in */
    { kind: "person", key: "P022", label: "x" },           /* ended 2025: out */
    { kind: "person", key: "P023", label: "x" },           /* no end stated: undetermined, still matched */
    { kind: "person", key: "P024", label: "x" },           /* withdrawn: nothing */
    { kind: "person", key: "P099", label: "x" },           /* in the space, held by none */
  ]);
  w.held("INFO-1", sha("r9id"), [MIN]);
  const r = w.e.resolve({ captureSha: sha("r9id"), resolvedBy: MACHINE });
  const got = resolvedOf(r).map((m) => [m.ref, m.entity_id, m.grade]).sort();
  assert.deepEqual(got, [["person:P021", w.lee, "A"], ["person:P023", w.lee, "A"], ["person:bar 12345", w.pat, "A"]].sort());
  assert.ok(!got.some(([, id]) => id === other), "the A suppresses the C on another entity");
  const pat = present(resolvedOf(r).find((m) => m.entity_id === w.pat));
  assert.equal(basisOf(pat), "marlow_bar BAR12345", "the basis names the scheme");
  assert.match(text(methodOf(pat)), /^scheme identifier -- /);
  assert.match(text(methodOf(pat)), /marlow_bar/);
  assert.equal(pat.established, true);
  assert.match(text(methodOf(present(resolvedOf(r).find((m) => m.ref === "person:P023")))), /undetermined \(.*no end is stated/);
  assert.match(text(methodOf(present(resolvedOf(r).find((m) => m.ref === "person:P021")))), /valid when the document was retrieved/);
  assert.deepEqual(unresolvedOf(r).map((u) => ("ref" in u ? u.ref : undefined)).sort(), ["person:P020", "person:P022", "person:P024", "person:P099"]);
  /* an alias fold of the reference is A as before, and both tiers' entities resolve together */
  w.e.addAlias({ entityId: other, alias: "person:bar 12345" });
  const both = w.e.resolve({ captureSha: sha("r9id"), ref: "person:bar 12345" });
  assert.deepEqual(resolvedOf(both).map((m) => [m.entity_id, m.grade]).sort(), [[w.pat, "A"], [other, "A"]].sort());
  assert.match(text(methodOf(present(resolvedOf(both).find((m) => m.entity_id === other)))), /composite key/);
  /* with no retrieval instant held, a stated validity cannot be judged out, and the method says so */
  w.read("INFO-2", sha("r9noinst"), [{ kind: "person", key: "P020", label: "x" }]);
  const ni = w.e.resolve({ captureSha: sha("r9noinst") });
  assert.deepEqual(resolvedOf(ni).map((m) => [m.entity_id, m.grade]), [[w.lee, "A"]]);
  assert.match(text(methodOf(present(resolvedOf(ni)[0]))), /retrieval instant is not held/);
  /* the name lookup's grade_if_resolved is the recogniser's (R17) */
  const look = w.e.namingDocuments({ entityId: w.lee, viewer: MACHINE });
  assert.ok(look.ok, JSON.stringify(look));
  assert.ok(look.documents.every((d) => d.grade_if_resolved === null || typeof d.grade_if_resolved === "string"));
});

/* A forum, the test profile's proceeding kinds and its `proceeding` space. */
function courts() {
  const w = world({ profiles: PE });
  const court = idOf(w.e.createEntity({ note: NOTE, kind: "institution", label: "Marlow County Court", sector: "government" }));
  const board = idOf(w.e.createEntity({ note: NOTE, kind: "body", label: "Harbour Commission", sector: "government" }));
  return { ...w, court, board };
}

test("R45 a proceeding is created with its facet: a missing field PROCEEDING_FACET_MISSING naming it, the forum NO_SUCH_ENTITY naming forum, PROCEEDING_KIND_UNKNOWN, IDENTIFIER_NOT_IN_SPACE, a second of the same forum and number IDENTIFIER_TAKEN; each before anything is allocated", () => {
  const w = courts();
  const facet = { forum: w.court, kind: "commitment_suit", number: "MC-26-0001" };
  /** @type {CreateEntityArgs} */
  const ok = { kind: "proceeding", note: "the suit over the harbour bond", declaredBy: "member:ann", proceeding: facet };
  const seq = () => present(w.rows(`SELECT next FROM seq WHERE scope='ENT-2026'`)[0]).next;
  const before = [count(w, "entities"), count(w, "entity_identifiers"), count(w, "entity_proceedings"), seq()];
  /** @type {[unknown, string][]} */
  const missing = [[undefined, "forum"], [{}, "forum"], [{ forum: w.court }, "kind"],
                   [{ forum: w.court, kind: "commitment_suit" }, "number"], [{ forum: " ", kind: "x", number: "1" }, "forum"]];
  for (const [part, field] of missing) {
    const r = w.e.createEntity({ ...ok, proceeding: part });
    assert.deepEqual([reasonOf(r), ("field" in r ? r.field : undefined)], ["PROCEEDING_FACET_MISSING", field], JSON.stringify(part));
  }
  const nf = w.e.createEntity({ ...ok, proceeding: { ...facet, forum: "ENT-2026-0404", kind: "nope" } });
  assert.deepEqual([reasonOf(nf), ("field" in nf ? nf.field : undefined), nf.entity_id], ["NO_SUCH_ENTITY", "forum", "ENT-2026-0404"]);
  const nk = w.e.createEntity({ ...ok, proceeding: { ...facet, kind: "nope", number: "zzz" } });
  assert.deepEqual([reasonOf(nk), ("kinds" in nk ? nk.kinds : undefined)], ["PROCEEDING_KIND_UNKNOWN", ["commitment_suit", "harbour_inquiry"]]);
  const ns = w.e.createEntity({ ...ok, proceeding: { ...facet, number: "MC-2026-1" } });
  assert.deepEqual([reasonOf(ns), ("space" in ns ? ns.space : undefined), ("field" in ns ? ns.field : undefined), ("forms" in ns ? ns.forms : undefined)], ["IDENTIFIER_NOT_IN_SPACE", "proceeding", "number", ["MC-yy-####", "UB/yyyy/##", "docket-####"]]);
  assert.equal(reasonOf(w.e.createEntity({ ...ok, note: " " })), "ENTITY_NO_NOTE", "the note is still required");
  assert.deepEqual([count(w, "entities"), count(w, "entity_identifiers"), count(w, "entity_proceedings"), seq()], before, "nothing allocated or written");
  const p = w.e.createEntity({ ...ok, label: "Ellery v. Harbour Trust", aliases: ["the bond suit"] });
  assert.equal(p.ok, true);
  assert.equal(p.label, "Marlow County Court, MC-26-0001, suit on a budget commitment", "the forum's label, the number, the kind: never the caption");
  assert.deepEqual((p.ok && "proceeding" in p ? p.proceeding : undefined), { forum: w.court, forum_kind: "court", number: "MC-26-0001", kind: "commitment_suit" });
  const taken = w.e.createEntity({ ...ok, proceeding: { ...facet, number: "mc-26-0001" } });
  assert.deepEqual([reasonOf(taken), ("holder" in taken ? taken.holder : undefined)], ["IDENTIFIER_TAKEN", p.entity_id]);
  const elsewhere = w.e.createEntity({ ...ok, proceeding: { forum: w.board, kind: "harbour_inquiry", number: "MC-26-0001" } });
  assert.equal(elsewhere.ok, true, "the same number at another forum is another proceeding");
  assert.equal(facetOf(elsewhere).forum_kind, "commission");
  /* the facet is read back; the number is an alias and an identifier; the caller's label and the caption are aliases */
  const ent = entityIn(w.e.readEntity({ entityId: p.entity_id }));
  assert.deepEqual(ent.proceeding, { forum: w.court, forum_kind: "court", number: "MC-26-0001", kind: "commitment_suit", basis: null });
  assert.deepEqual(w.e.proceedingOf(p.entity_id), ent.proceeding);
  assert.deepEqual(ent.aliases.map((a) => [a.alias, a.canonical]).sort(),
    [["Ellery v. Harbour Trust", false], ["MC-26-0001", false], ["Marlow County Court, MC-26-0001, suit on a budget commitment", true], ["the bond suit", false]].sort());
  assert.deepEqual(ent.identifiers.map((i) => [i.scheme, i.forum, i.space, i.normal]), [["proceeding", w.court, "proceeding", "MC-26-0001"]]);
  assert.equal(w.e.proceedingOf(w.court), null, "null for any other kind");
  for (const x of [null, undefined, "", "ENT-2026-0404", 7]) assert.equal(w.e.proceedingOf(x), null);
  assert.equal(entityIn(w.e.readEntity({ entityId: w.court })).proceeding, null);
  /* a caption may be added as an alias after (K1452) */
  assert.equal(w.e.addAlias({ entityId: p.entity_id, alias: "In re the Harbour Bond" }).ok, true);
  /* a capture carrying the number resolves at grade A to every proceeding holding it */
  w.read("INFO-1", sha("docket"), [{ kind: "case", key: "mc-26-0001", label: "Ellery v. Harbour Trust" }]);
  const r = w.e.resolve({ captureSha: sha("docket") });
  assert.deepEqual(resolvedOf(r).map((m) => [m.entity_id, m.grade]).sort(), [[p.entity_id, "A"], [elsewhere.entity_id, "A"]].sort());
  assert.equal(undeterminedOf(w.e.entityByIdentifier({ scheme: "proceeding", id: "mc-26-0001" })), true, "two forums hold it");
});

test("R46 registerProceeding registers from a captured passage, attributed to whoever is stamped (a machine as class:<cls>) and shown for review, the passage its basis; refuses as R45 and NO_SUCH_REFERENCE for a capture not held or not visible; a forum already holding the number answers existed, adding the caption when new", () => {
  const w = courts();
  const cap = w.held("INFO-1", sha("register-row"), [MIN]);
  /** @type {RegisterArgs} */
  const base = { captureSha: cap, extent: { kind: "pdf-page", page: 2 }, forum: w.court, number: "MC-26-0042", kind: "commitment_suit",
                 caption: "Ellery v. Quill", declaredBy: "class:daemon" };
  assert.equal(reasonOf(w.e.registerProceeding({ ...base, captureSha: "" })), "NO_SHA");
  const ue = w.e.registerProceeding({ ...base, extent: { kind: "nope" } });
  assert.deepEqual([ue.ok, reasonOf(ue), ("code" in ue ? ue.code : undefined)], [false, "CONTENT_EXTENT_UNREADABLE", "CONTENT_EXTENT_UNREADABLE"], "content's extent grammar");
  assert.equal(reasonOf(w.e.registerProceeding({ ...base, extent: undefined })), "CONTENT_EXTENT_UNREADABLE");
  assert.deepEqual([reasonOf(w.e.registerProceeding({ ...base, number: "" })), fieldOf(w.e.registerProceeding({ ...base, number: "" }))], ["PROCEEDING_FACET_MISSING", "number"]);
  assert.equal(reasonOf(w.e.registerProceeding({ ...base, captureSha: sha("never") })), "NO_SUCH_REFERENCE");
  w.project("PROJ-2026-0001-x", "insider");
  const hid = w.held("PROJ-2026-0001-x", sha("hidden-row"), []);
  assert.equal(reasonOf(w.e.registerProceeding({ ...base, captureSha: hid, declaredBy: "member:outsider" })), "NO_SUCH_REFERENCE", "an invisible capture answers as an absent one");
  assert.equal(reasonOf(w.e.registerProceeding({ ...base, captureSha: hid, viewer: "member:outsider" })), "NO_SUCH_REFERENCE");
  assert.equal(reasonOf(w.e.registerProceeding({ ...base, forum: "ENT-2026-0404" })), "NO_SUCH_ENTITY");
  assert.equal(reasonOf(w.e.registerProceeding({ ...base, kind: "nope" })), "PROCEEDING_KIND_UNKNOWN");
  assert.equal(reasonOf(w.e.registerProceeding({ ...base, number: "42" })), "IDENTIFIER_NOT_IN_SPACE");
  assert.equal(count(w, "entity_proceedings"), 0);
  const r = w.e.registerProceeding(base);
  assert.deepEqual([r.ok, existedOf(r), ("kind" in r ? r.kind : undefined), ("label" in r ? r.label : undefined)],
                   [true, false, "proceeding", "Marlow County Court, MC-26-0042, suit on a budget commitment"]);
  assert.deepEqual(basisOf(r), { capture_sha: cap, extent: { kind: "pdf-page", page: 2, rect: null } });
  const ent = entityIn(w.e.readEntity({ entityId: entityIdOf(r) }));
  assert.equal(ent.declared_by, "class:daemon", "attributed to the machine, named as one (DEC-52)");
  assert.equal(ent.note, word("entities.clean_label.registered_captured_document", { sha: cap, extent: "page 3", number: "MC-26-0042" }));
  assert.deepEqual(present(ent.proceeding).basis, { capture_sha: cap, extent: { kind: "pdf-page", page: 2, rect: null } });
  assert.deepEqual(present(ent.identifiers[0]).basis, { capture_sha: cap, extent: { kind: "pdf-page", page: 2, rect: null } });
  assert.ok(ent.aliases.some((a) => a.alias === "Ellery v. Quill" && a.declared_by === "class:daemon"), "the caption is an alias");
  /* the same forum and number again: that entity, existed; a new caption added, a known one not twice */
  const again = w.e.registerProceeding({ ...base, number: "mc-26-0042", caption: "Ellery v. Quill" });
  assert.deepEqual([again.ok, existedOf(again), entityIdOf(again), captionAddedOf(again)], [true, true, entityIdOf(r), false]);
  const cap2 = w.e.registerProceeding({ ...base, caption: "Port Ellery v. P. Quill" });
  assert.deepEqual([existedOf(cap2), captionAddedOf(cap2)], [true, true]);
  assert.equal(count(w, "entity_proceedings"), 1);
  assert.ok(entityIn(w.e.readEntity({ entityId: entityIdOf(r) })).aliases.some((a) => a.alias === "Port Ellery v. P. Quill"));
  /* a member registering is attributed to the member; a visible capture in a project the member joined */
  const mine = w.e.registerProceeding({ ...base, captureSha: hid, number: "MC-26-0043", declaredBy: "member:insider" });
  assert.deepEqual([mine.ok, entityIn(w.e.readEntity({ entityId: entityIdOf(mine) })).declared_by], [true, "member:insider"]);
});

/* Relations around one subject: two live, one withdrawn. */
function related() {
  const w = world({ profiles: PE });
  /** @param {string} label */
  const mk = (label) => idOf(w.e.createEntity({ note: NOTE, kind: "body", label }));
  const a = mk("Social Services"), b = mk("Treatment Program"), c = mk("Health Board"), d = mk("Old Board");
  const r1 = relationIdOf(w.e.declareRelation({ relation: "member_of", fromEntity: b, toEntity: a, justification: "the program sits in the department", citation: "the budget book, p. 4", declaredBy: "member:ann" }));
  const r2 = relationIdOf(w.e.declareRelation({ relation: "overlaps", fromEntity: a, toEntity: c, justification: "shared staff", citation: "the org chart" }));
  const r3 = relationIdOf(w.e.declareRelation({ relation: "proxy_for", fromEntity: d, toEntity: a, justification: "j", citation: "c" }));
  w.e.withdrawRelation({ relationId: r3, reason: "mistaken", withdrawnBy: "member:ann" });
  return { ...w, a, b, c, d, r1, r2, r3 };
}
const AT = "2026-09-27T00:00:00Z";

test("R47 the module registers once at load as the connection owner of its three declared kinds, class declared, each with its word", () => {
  assert.deepEqual(OWNER_REGISTRATION, { ok: true, owner: "entities" });
  assert.deepEqual(CONNECTION_KINDS.map((k) => [k.kind, k.class]), [["proxy_for", "declared"], ["member_of", "declared"], ["overlaps", "declared"]]);
  for (const k of CONNECTION_KINDS) {
    assert.deepEqual(kindOf(k.kind), { owner: "entities", word: k.word, class: "declared" });
    assert.ok(k.word.trim(), k.kind);
  }
});

test("R47 neighbours answers the relations, not withdrawn, with the node at one end, in connection-grammar's shape: evidence the citation as declared, the lowest grade, labelled declared-not-evidenced, valid unstated and so marked undetermined; group-wide sight, a missing viewer refused; it writes nothing", () => {
  const w = related();
  const before = JSON.stringify(w.rows(`SELECT * FROM entity_relations`));
  for (const viewer of [undefined, null, ""]) assert.equal(refusedOf(w.e.neighbours({ node: w.a, at: AT, viewer })), "VIEWER_MISSING");
  const all = w.e.neighbours({ node: w.a, at: AT, viewer: "member:ann", scope: null });
  assert.deepEqual(itemsOf(all).map((i) => i.id), [w.r1, w.r2], "the withdrawn relation is not walked");
  for (const i of itemsOf(all)) {
    assert.deepEqual(checkConnection(i), { ok: true }, i.id);
    assert.equal(i.owner, "entities");
    assert.equal(i.label, DECLARED_LABEL);
    assert.deepEqual(i.grade, { assertion: LOWEST_GRADE, ends: [LOWEST_GRADE, LOWEST_GRADE] });
    assert.deepEqual([i.valid.from, i.valid.to], [null, null], "a relation holds no dates");
    assert.ok(typeof present(i.undetermined).why === "string" || typeof keyOf(present(i.undetermined).why) === "string", "a string, or a keyed reason");
    assert.equal(i.derived, null);
  }
  const m = present(itemsOf(all).find((i) => i.id === w.r1));
  assert.deepEqual([m.from, m.to, m.kind, m.evidence, m.declared_by], [w.b, w.a, "member_of",
    [{ source: "the budget book, p. 4", justification: "the program sits in the department" }], "member:ann"]);
  /* from either end */
  assert.deepEqual(itemsOf(w.e.neighbours({ node: w.b, at: AT, viewer: "member:ann" })).map((i) => i.id), [w.r1]);
  assert.deepEqual(itemsOf(w.e.neighbours({ node: w.c, at: AT, viewer: "member:ann" })).map((i) => i.id), [w.r2]);
  /* kinds */
  assert.deepEqual(itemsOf(w.e.neighbours({ node: w.a, kinds: ["overlaps"], at: AT, viewer: "member:ann" })).map((i) => i.id), [w.r2]);
  assert.deepEqual(itemsOf(w.e.neighbours({ node: w.a, kinds: ["employed_by"], at: AT, viewer: "member:ann" })), []);
  /* sight: every member viewer the same set (the registry is group-wide, C6, K1489), a machine too; an unrecognised viewer none */
  for (const viewer of ["member:bo", "member:outsider", MACHINE, "admin"])
    assert.deepEqual(itemsOf(w.e.neighbours({ node: w.a, at: AT, viewer })).map((i) => i.id), [w.r1, w.r2], viewer);
  assert.deepEqual(itemsOf(w.e.neighbours({ node: w.a, at: AT, viewer: "somebody" })), []);
  /* scope changes nothing for a declared kind (connection-grammar R8) */
  assert.deepEqual(w.e.neighbours({ node: w.a, at: AT, viewer: "member:ann", scope: "INQ-2026-0001" }), all);
  /* an unknown node, and an undated read, answer in shape */
  assert.deepEqual(itemsOf(w.e.neighbours({ node: "ENT-2026-0404", at: AT, viewer: "member:ann" })), []);
  assert.ok(itemsOf(w.e.neighbours({ node: w.a, viewer: "member:ann" })).every((i) => i.undetermined));
  assert.equal(JSON.stringify(w.rows(`SELECT * FROM entity_relations`)), before, "writes nothing");
  /* through the plane's default registry, which judges every answer at the interface (K1563 (1)): with none open and
     no host, refused; the host the registry passes through, else the isolate's one instance; two open and no host,
     refused OWNER_HOST_AMBIGUOUS, never a guess */
  /** @type {NeighboursCall} */
  const q = { owner: "entities", node: w.a, at: AT, viewer: "member:ann", scope: null };
  assert.equal(refusedOf(registryNeighbours(q)), "OWNER_HOST_AMBIGUOUS", "none open in this process yet");
  const host = { storage: w.st };
  entitiesOf(host, { record: w.record, membership: w.membership, provenance: w.prov });
  const withHost = { ...q, host };
  assert.deepEqual(registryNeighbours(withHost), all, "conforming: the registry passes the answer whole");
  assert.deepEqual(registryNeighbours(q), all, "the isolate's one instance");
  assert.equal(refusedOf(registryNeighbours({ owner: "entities", node: w.a, at: AT, scope: null })), "VIEWER_MISSING");
  const w2 = related();
  const host2 = { storage: w2.st };
  entitiesOf(host2, { record: w2.record, membership: w2.membership, provenance: w2.prov });
  const amb = registryNeighbours(q);
  assert.equal(refusedOf(amb), "OWNER_HOST_AMBIGUOUS");
  assert.match(text("why" in amb ? amb.why : undefined), new RegExp(word("entities.symbol.text")));
  assert.deepEqual(registryNeighbours(withHost), all, "a named host is answered from its own instance");
  const otherHost = { ...q, node: w2.a, host: host2 };
  const other = registryNeighbours(otherHost);
  assert.deepEqual(present("items" in other ? other.items : undefined).map((i) => i.id), [w2.r1, w2.r2]);
});

test("R47 R9 (N560, T34-16) connection-grammar's owner-conformance battery runs over this owner, which declares its kinds undated and group-wide: the answer is ok whole, no failure, the at and sight checks answered inapplicable, the missing viewer still checked", () => {
  const w = related();
  assert.deepEqual(CONNECTION_DECLARES, { undated: true, group_wide: true });
  assert.ok(Object.isFrozen(CONNECTION_DECLARES));
  const hub = idOf(w.e.createEntity({ note: NOTE, kind: "body", label: "Hub" }));
  for (let i = 0; i <= BOUNDS.hub; i++) {
    const x = idOf(w.e.createEntity({ note: NOTE, kind: "body", label: `Spoke ${i}` }));
    w.e.declareRelation({ relation: "overlaps", fromEntity: hub, toEntity: x, justification: "j", citation: "c" });
  }
  /* an undated, group-wide fixture names no in, out, undetermined or fenced item (connection-grammar R9) */
  const fixture = { node: w.a, at: AT, viewers: { sees: "member:ann", blind: "member:bo" }, expected: [w.r1, w.r2],
                    hub: { node: hub, at: AT } };
  /** @param {Declares | undefined} declares */
  const run = (declares) => ownerConformance({ owner: "entities", kinds: kindDecls(),
                                               neighbours: (a) => w.e.neighbours(a), fixture, declares });
  const r = run({ ...CONNECTION_DECLARES });
  assert.deepEqual([r.ok, r.failures], [true, []], JSON.stringify(r.failures));
  const inapplicable = present("inapplicable" in r ? r.inapplicable : undefined);
  assert.deepEqual(inapplicable.map((x) => x.check), ["at", "sight"]);
  for (const x of inapplicable) assert.match(x.why, /^entities declares/);
  /* negative controls: without the declaration the two checks fail and nothing else does; a declaration the owner's
     answers belie is caught (an undated owner's item stating a date; a group-wide owner's other viewer short an item) */
  const bare = run(undefined);
  assert.equal(bare.ok, false);
  assert.deepEqual([...new Set(bare.failures.map((f) => f.check))].sort(), ["at", "sight"], JSON.stringify(bare.failures));
  assert.equal("inapplicable" in bare, false);
  const dated = ownerConformance({ owner: "entities", kinds: kindDecls(), fixture, declares: CONNECTION_DECLARES,
    neighbours: (a) => { const n = w.e.neighbours(a); return "items" in n ? { ...n, items: n.items.map((i) => ({ ...i, valid: { ...i.valid, from: "2020-01-01" } })) } : n; } });
  assert.ok(dated.failures.some((f) => f.check === "declares" && /states a valid bound/.test(f.why)), JSON.stringify(dated.failures));
  const fenced = ownerConformance({ owner: "entities", kinds: kindDecls(), fixture, declares: CONNECTION_DECLARES,
    neighbours: (a) => { const n = w.e.neighbours(a); return a.viewer === "member:bo" && "items" in n ? { ...n, items: n.items.filter((i) => i.id !== w.r2) } : n; } });
  assert.ok(fenced.failures.some((f) => f.check === "declares" && /not the complete set/.test(f.why)), JSON.stringify(fenced.failures));
  /* R6 and R7 directly (K1563 (2)): a relation holds no dates and is marked undetermined at every date; the registry is
     the group's, every member viewer the same set; a missing viewer refused */
  for (const at of [AT, "1900-01-01T00:00:00Z", null]) {
    const got = itemsOf(w.e.neighbours({ node: w.a, at, viewer: "member:ann" }));
    assert.deepEqual(got.map((i) => i.id), [w.r1, w.r2], String(at));
    assert.ok(got.every((i) => i.valid.from === null && i.valid.to === null
      && (typeof present(i.undetermined).why === "string" || typeof keyOf(present(i.undetermined).why) === "string")), String(at));
  }
  for (const viewer of ["member:ann", "member:bo", "member:outsider"])
    assert.deepEqual(itemsOf(w.e.neighbours({ node: w.a, at: AT, viewer })).map((i) => i.id), [w.r1, w.r2], viewer);
  assert.equal(refusedOf(w.e.neighbours({ node: w.a, at: AT })), "VIEWER_MISSING");
});

test("R48 both ends are indexed: one indexed read per end, at most the fan-out per page with next continuing in relation-id order; a node over the hub bound is named hub with no items", () => {
  const w = related();
  const plan = w.rows(`EXPLAIN QUERY PLAN SELECT * FROM entity_relations WHERE to_entity=? AND withdrawn_at IS NULL AND relation_id > ? ORDER BY relation_id`, w.a, "")
    .map((r) => r.detail).join(" ");
  assert.match(plan, /entity_relations_to(_id)?/);
  const planFrom = w.rows(`EXPLAIN QUERY PLAN SELECT * FROM entity_relations WHERE from_entity=? AND withdrawn_at IS NULL AND relation_id > ? ORDER BY relation_id`, w.a, "")
    .map((r) => r.detail).join(" ");
  assert.match(planFrom, /entity_relations_from(_id)?/);
  /* a page that continues from an id answers the rest, in order */
  const rest = w.e.neighbours({ node: w.a, at: AT, viewer: "member:ann", page: { after: w.r1 } });
  assert.deepEqual(itemsOf(rest).map((i) => i.id), [w.r2]);
  assert.equal(("next" in rest ? rest.next : undefined), undefined);
  /* the hub: more than BOUNDS.hub live relations */
  const hub = idOf(w.e.createEntity({ note: NOTE, kind: "body", label: "Hub" }));
  for (let i = 0; i < BOUNDS.hub; i++) {
    const x = idOf(w.e.createEntity({ note: NOTE, kind: "body", label: `Member ${i}` }));
    w.e.declareRelation({ relation: "member_of", fromEntity: x, toEntity: hub, justification: "j", citation: "c" });
  }
  const full = w.e.neighbours({ node: hub, at: AT, viewer: "member:ann" });
  assert.equal(itemsOf(full).length, BOUNDS.hub, "exactly the bound: answered whole, on one page");
  assert.equal(("hub" in full ? full.hub : undefined), undefined);
  assert.equal(("next" in full ? full.next : undefined), undefined);
  const x = idOf(w.e.createEntity({ note: NOTE, kind: "body", label: "One More" }));
  const extra = relationIdOf(w.e.declareRelation({ relation: "overlaps", fromEntity: hub, toEntity: x, justification: "j", citation: "c" }));
  const h = w.e.neighbours({ node: hub, at: AT, viewer: "member:ann" });
  const hubbed = present("hub" in h ? h.hub : undefined);
  assert.deepEqual([("items" in h ? h.items : undefined), hubbed.set_size], [[], BOUNDS.hub + 1]);
  assert.equal(hubbed.why, word("entities.why.subject_end_declared", { size: BOUNDS.hub + 1, hub: BOUNDS.hub }));
  /* asking one kind counts that kind's set only; a withdrawal takes it back under the bound */
  assert.equal(itemsOf(w.e.neighbours({ node: hub, kinds: ["overlaps"], at: AT, viewer: "member:ann" })).length, 1);
  w.e.withdrawRelation({ relationId: extra, reason: "r" });
  assert.equal(itemsOf(w.e.neighbours({ node: hub, at: AT, viewer: "member:ann" })).length, BOUNDS.hub);
  /* an unrecognised viewer learns nothing of the hub */
  assert.deepEqual(w.e.neighbours({ node: hub, at: AT, viewer: "somebody" }), { items: [] });
});

test("R26 a declared relation is walked only as a declared hop at the lowest grade, never resolving a reference, never answering concerns, carrying no grade of its own", () => {
  const w = related();
  w.read("INFO-1", sha("r26b"), [{ kind: "x", key: "1", label: "Treatment Program" }]);
  assert.deepEqual(resolvedOf(w.e.resolve({ captureSha: sha("r26b") })).map((m) => m.entity_id), [w.b], "the program, never its department");
  const concerned = w.e.concerns({ entityId: w.a, viewer: MACHINE });
  assert.equal(("count" in concerned ? concerned.count : undefined), 0);
  const read = w.e.readRelation({ relationId: w.r1 });
  assert.equal("grade" in present(read.ok && "relation" in read ? read.relation : undefined), false);
  const hop = present(itemsOf(w.e.neighbours({ node: w.a, at: AT, viewer: "member:ann" })).find((i) => i.id === w.r1));
  assert.deepEqual([hop.label, hop.grade.assertion], [DECLARED_LABEL, LOWEST_GRADE]);
});

test("R49 every table is declared explicitly through record-core.declareTable: the registry whole-store only, sight group, export yes; resolutions and their reports keyed to their bundle with the default form's classes", () => {
  const w = world();
  const mine = w.record.declaredTables().filter((d) => d.module === "entities");
  assert.deepEqual(mine.map((d) => d.name).sort(), [...ENTITIES_TABLES].sort());
  const by = Object.fromEntries(mine.map((d) => [d.name, d]));
  for (const t of ["entities", "entity_aliases", "entity_relations", "entity_identifiers", "entity_proceedings", "entity_sectors"]) {
    const d = present(by[t]);
    assert.deepEqual([d.keys, d.purge, d.expunge, d.export, d.sight, d.derive, d.version_chain],
                     [[], "clear", "none", "yes", "group", "stored", t === "entity_sectors"], t);
  }
  for (const t of ["resolutions", "resolution_defects"]) {
    const d = present(by[t]);
    assert.deepEqual([d.keys, d.purge, d.expunge, d.export, d.sight, d.derive, d.version_chain],
                     [undefined, "clear", "none", "admin-only", "bundle", "stored", false], t);
  }
  assert.deepEqual(TABLE_DECLARATIONS.map((d) => d.name).sort(), [...ENTITIES_TABLES].sort());
  assert.deepEqual(w.e.declareTables(), { ok: true, already: true }, "once per instance");
});
