/* entities' T35 work at its interface (T35-27): the one sector list, jurisdictions' `SECTORS` (R50), and the group's
   registered entities of one kind, `entitiesOfKind` and its op (R51). Run over the test profile (layers.md rule 3). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, sha, MACHINE } from "./fixture.mjs";
import { SECTORS, ORGANISATION_KINDS, ENTITY_KINDS, KIND_LIMIT_DEFAULT, KIND_LIMIT_MAX, entitiesOps } from "../../../src/entities/index.mjs";
import { SECTORS as JURISDICTION_SECTORS } from "../../../../jurisdictions/index.mjs";
/** @import { Entities, EntitiesOps, OpsUrl, SqlRow, NamingCandidate, CreateAnswer } from "../../../src/entities/index.mjs" */
/** @import { Refused, Unreadable, NoShaRefusal, NoEntityRefusal, NoSuchEntityRefusal } from "../../../src/entities/index.mjs" */
/** The parts of the fixture's world these helpers use. @typedef {{e: Entities, rows: (q: string, ...a: unknown[]) => SqlRow[]}} World */
/** What `namingIn` is asked, as its parameter states it. @typedef {{captureShas?: unknown, kinds?: unknown, limit?: unknown, viewer?: unknown}} NamingInAsk */

/**
 * The answer of a read or act that succeeded, for reading its members: it asserts the answer is no refusal.
 * @template {{ok: true}} T
 * @param {T | Refused | Unreadable | NoShaRefusal | NoEntityRefusal | NoSuchEntityRefusal} r
 * @returns {T}
 */
function okay(r) {
  assert.ok(r.ok, JSON.stringify(r));
  return r;
}
/** A value a list or a lookup found: it asserts there is one. @template T @param {T | undefined} x @returns {T} */
function found(x) {
  assert.ok(x !== undefined, "found");
  return x;
}
/** The id of an entity a registration made or found: it asserts the registration succeeded.
 *  @param {CreateAnswer} r @returns {string} */
const idOf = (r) => found(okay(r).entity_id);
/** The members a refusal carries, as the answer reads them (a member it lacks: undefined). @param {{ok: boolean}} r */
const refusalOf = (r) => ({ reason: "reason" in r ? r.reason : undefined, sectors: "sectors" in r ? r.sectors : undefined,
  kinds: "kinds" in r ? r.kinds : undefined, kind: "kind" in r ? r.kind : undefined, count: "count" in r ? r.count : undefined,
  max: "max" in r ? r.max : undefined });
/** A refusal's `detail`, the text it carries: it asserts there is one. @param {{ok: boolean}} r @returns {string} */
const detailOf = (r) => {
  const d = "detail" in r ? r.detail : undefined;
  assert.ok(typeof d === "string", JSON.stringify(r));
  return d;
};

const NOTE = "a subject the test registers";
/** @param {World} w @param {string} t */
const count = (w, t) => found(w.rows(`SELECT COUNT(*) AS n FROM ${t}`)[0]).n;
/** @param {World} w */
const dump = (w) => ["entities", "entity_aliases", "entity_sectors"].map((t) => w.rows(`SELECT * FROM ${t}`));

test("R50 the sector list is jurisdictions' SECTORS: sectors() answers it deep and in order, the export is that same list, R42 accepts exactly its members and names them in UNKNOWN_SECTOR", () => {
  const w = world({ profiles: ["test-port-ellery"] });
  assert.equal(SECTORS, JURISDICTION_SECTORS, "the same list, no copy held here");
  assert.deepEqual(w.e.sectors(), [...JURISDICTION_SECTORS]);
  assert.notEqual(w.e.sectors(), JURISDICTION_SECTORS, "a caller's array, which cannot change the list");
  for (const kind of ORGANISATION_KINDS) {
    for (const sector of JURISDICTION_SECTORS) {
      const made = w.e.createEntity({ note: NOTE, kind, label: `${kind} ${sector}`, sector });
      assert.deepEqual([made.ok, made.sector], [true, sector], `${kind} ${sector}`);
    }
  }
  const org = idOf(w.e.createEntity({ note: NOTE, kind: "institution", label: "Harbour Trust" }));
  for (const sector of JURISDICTION_SECTORS.slice().reverse()) {
    const r = w.e.setSector({ entityId: org, sector, note: "set from the list" });
    assert.equal(r.ok, true, sector);
  }
  const before = [count(w, "entities"), count(w, "entity_sectors")];
  for (const sector of ["undetermined", "Government", "club", "public", " company", 7, ""]) {
    const c = w.e.createEntity({ note: NOTE, kind: "body", label: "Club", sector });
    assert.deepEqual([c.ok, refusalOf(c).reason, refusalOf(c).sectors], [false, "UNKNOWN_SECTOR", [...JURISDICTION_SECTORS]], JSON.stringify(sector));
    for (const s of JURISDICTION_SECTORS) assert.match(detailOf(c), new RegExp(`\\b${s}\\b`));
    const u = w.e.setSector({ entityId: org, sector, note: "n" });
    assert.deepEqual([refusalOf(u).reason, refusalOf(u).sectors], ["UNKNOWN_SECTOR", [...JURISDICTION_SECTORS]], JSON.stringify(sector));
  }
  assert.deepEqual([count(w, "entities"), count(w, "entity_sectors")], before, "a refusal writes nothing");
});

/* A registry with offices a member added and one a machine registered, an institution with and without a sector, and
   a person. */
function registry() {
  const w = world({ profiles: ["test-port-ellery"] });
  const ids = {
    clerk: idOf(w.e.createEntity({ note: "the office that keeps the minutes", kind: "office", label: "Harbour Clerk", declaredBy: "member:ann" })),
    trust: idOf(w.e.createEntity({ note: NOTE, kind: "institution", label: "Harbour Trust", sector: "nonprofit" })),
    master: idOf(w.e.createEntity({ note: "registered from the profile", kind: "office", label: "Harbourmaster", declaredBy: "class:daemon" })),
    pat: idOf(w.e.createEntity({ note: NOTE, kind: "person", label: "Pat Quill" })),
    board: idOf(w.e.createEntity({ note: NOTE, kind: "institution", label: "Old Board" })),
    auditor: idOf(w.e.createEntity({ note: "the auditor's post", kind: "office", label: "Auditor", declaredBy: "member:bo" })),
  };
  return { ...w, ...ids };
}

test("R51 entitiesOfKind refuses, in order and writing nothing, NO_KIND, UNKNOWN_KIND naming the closed list, then VIEWER_MISSING", () => {
  const w = registry();
  const before = JSON.stringify(dump(w));
  for (const kind of [undefined, null, "", "  ", 7]) {
    const r = w.e.entitiesOfKind({ kind, viewer: "member:ann" });
    assert.deepEqual([r.ok, refusalOf(r).reason], [false, "NO_KIND"], JSON.stringify(kind));
  }
  for (const kind of ["offices", "court", "organisation"]) {
    const r = w.e.entitiesOfKind({ kind, viewer: undefined });
    assert.deepEqual([r.ok, refusalOf(r).reason, refusalOf(r).kinds], [false, "UNKNOWN_KIND", [...ENTITY_KINDS]], kind);
    assert.match(detailOf(r), /one of source, institution, office/);
  }
  assert.equal(refusalOf(w.e.entitiesOfKind({ viewer: undefined })).reason, "NO_KIND", "the kind before the viewer");
  for (const viewer of [undefined, null, ""]) {
    const r = w.e.entitiesOfKind({ kind: "office", viewer });
    assert.deepEqual([r.ok, refusalOf(r).reason], [false, "VIEWER_MISSING"], JSON.stringify(viewer));
  }
  assert.equal(JSON.stringify(dump(w)), before, "nothing written");
});

test("R51 every recognised viewer sees every entity of the kind, in entity_id order, each as {entity_id, kind, label, note, sector, declared_by, at}; an office a member added beside one a machine registered; an unrecognised viewer sees none", () => {
  const w = registry();
  w.project("PROJ-2026-0001-x", "insider");
  const want = [w.clerk, w.master, w.auditor].sort();
  for (const viewer of ["member:ann", "member:outsider", "member:insider", MACHINE, "admin"]) {
    const r = okay(w.e.entitiesOfKind({ kind: "office", viewer }));
    assert.deepEqual([r.ok, r.kind, r.count, r.limit, r.truncated, r.next], [true, "office", 3, KIND_LIMIT_DEFAULT, false, null], viewer);
    assert.deepEqual(r.entities.map((e) => e.entity_id), want, viewer);
  }
  const offices = okay(w.e.entitiesOfKind({ kind: " Office ", viewer: "member:ann" })).entities;
  for (const e of offices) assert.deepEqual(Object.keys(e), ["entity_id", "kind", "label", "note", "named_by_member", "confirmed_by", "contact", "law", "declared_by", "at"], "no sector for an office, the mark R63 gives it");
  const by = Object.fromEntries(offices.map((e) => [e.entity_id, e]));
  const clerk = found(by[w.clerk]);
  assert.deepEqual([clerk.label, clerk.note, clerk.declared_by, clerk.kind],
                   ["Harbour Clerk", "the office that keeps the minutes", "member:ann", "office"]);
  assert.equal(found(by[w.master]).declared_by, "class:daemon", "a reader tells a machine's office from a member's");
  for (const e of offices) {
    const held = w.e.readEntity({ entityId: e.entity_id });
    assert.ok(held.ok && held.found, JSON.stringify(held));
    assert.equal(e.at, held.entity.at);
  }
  const orgs = okay(w.e.entitiesOfKind({ kind: "institution", viewer: "member:ann" })).entities;
  assert.deepEqual(orgs.map((e) => [e.entity_id, e.sector]), [[w.trust, "nonprofit"], [w.board, "undetermined"]]);
  for (const e of orgs) assert.deepEqual(Object.keys(e), ["entity_id", "kind", "label", "note", "sector", "forum_kind", "declared_by", "at"], "R54: an organisation kind answers its forum_kind, null when none");
  assert.deepEqual(okay(w.e.entitiesOfKind({ kind: "person", viewer: "member:ann" })).entities.map((e) => e.entity_id), [w.pat]);
  assert.deepEqual(w.e.entitiesOfKind({ kind: "fund", viewer: "member:ann" }), { ok: true, kind: "fund", entities: [], count: 0,
    limit: KIND_LIMIT_DEFAULT, truncated: false, next: null });
  for (const viewer of ["somebody", "member:", "class:robot", 7]) {
    const r = okay(w.e.entitiesOfKind({ kind: "office", viewer }));
    assert.deepEqual([r.ok, r.count, r.entities, r.truncated, r.next], [true, 0, [], false, null], String(viewer));
  }
});

test("R51 a page: limit clamped to 1-500 (default 100) and published; truncated and next the last id when one more follows, after continuing in entity_id order; it writes nothing and never throws", () => {
  const w = world({ profiles: ["test-port-ellery"] });
  /** @type {string[]} */
  const made = [];
  for (let i = 0; i < 7; i++) made.push(idOf(w.e.createEntity({ note: NOTE, kind: "office", label: `Office ${i}`, declaredBy: "member:ann" })));
  w.e.createEntity({ note: NOTE, kind: "person", label: "Not an office" });
  const before = JSON.stringify(dump(w));
  const p1 = okay(w.e.entitiesOfKind({ kind: "office", limit: 3, viewer: "member:ann" }));
  assert.deepEqual([p1.entities.map((e) => e.entity_id), p1.count, p1.limit, p1.truncated, p1.next], [made.slice(0, 3), 3, 3, true, made[2]]);
  const p2 = okay(w.e.entitiesOfKind({ kind: "office", limit: "3", after: p1.next, viewer: "member:ann" }));
  assert.deepEqual([p2.entities.map((e) => e.entity_id), p2.truncated, p2.next], [made.slice(3, 6), true, made[5]]);
  const p3 = okay(w.e.entitiesOfKind({ kind: "office", limit: 3, after: p2.next, viewer: "member:ann" }));
  assert.deepEqual([p3.entities.map((e) => e.entity_id), p3.truncated, p3.next], [made.slice(6), false, null]);
  const exact = okay(w.e.entitiesOfKind({ kind: "office", limit: 7, viewer: "member:ann" }));
  assert.deepEqual([exact.count, exact.truncated, exact.next], [7, false, null], "exactly a page: not truncated");
  for (const [limit, cap] of [[0, 1], [-5, 1], [1, 1], [500, 500], [501, KIND_LIMIT_MAX], [1e9, 500], [null, 100], [undefined, 100], ["", 100], ["x", 100], [2.7, 2]])
    assert.equal(okay(w.e.entitiesOfKind({ kind: "office", limit, viewer: "member:ann" })).limit, cap, String(limit));
  assert.equal(okay(w.e.entitiesOfKind({ kind: "office", limit: 0, viewer: "member:ann" })).entities.length, 1);
  assert.deepEqual(okay(w.e.entitiesOfKind({ kind: "office", after: "ENT-9999-9999", viewer: "member:ann" })).entities, []);
  assert.equal(okay(w.e.entitiesOfKind({ kind: "office", after: 7, viewer: "member:ann" })).count, 7, "an after that is no id starts from the first");
  for (const q of [undefined, null, { kind: {} }, { kind: "office", viewer: {} }, { kind: "office", viewer: "member:ann", limit: {} }])
    assert.doesNotThrow(() => w.e.entitiesOfKind(q ?? undefined));
  assert.equal(JSON.stringify(dump(w)), before, "writes nothing");
  /* the default page and its bound */
  for (let i = 7; i < 102; i++) w.e.createEntity({ note: NOTE, kind: "office", label: `Office ${i}` });
  const d = okay(w.e.entitiesOfKind({ kind: "office", viewer: "member:ann" }));
  assert.deepEqual([d.count, d.limit, d.truncated], [100, 100, true]);
  /* one indexed read on kind */
  const plan = w.rows(`EXPLAIN QUERY PLAN SELECT entity_id FROM entities WHERE kind=? AND entity_id > ? ORDER BY entity_id`, "office", "")
    .map((r) => r.detail).join(" ");
  assert.match(plan, /entities_kind/);
});

test("R51 R40 entitieskind joins the ops map: it answers what entitiesOfKind answers, reading kind, limit, after and the viewer stamp from the query", () => {
  const w = registry();
  /** The ops map over a request whose query is `q`, as the door runs them. @param {{[name: string]: string}} q @returns {EntitiesOps} */
  const ops = (q) => {
    const query = new URL(`https://do.invalid/?${new URLSearchParams(q)}`).searchParams;
    /** @type {OpsUrl} */
    const asked = { searchParams: { get: (name) => query.get(name) } };
    return entitiesOps(w.e, asked, {});
  };
  /** @type {{[name: string]: string}[]} */
  const asks = [{ kind: "office", viewer: "member:ann" }, { kind: "office", limit: "1", after: w.clerk, viewer: MACHINE },
                { kind: "office" }, { viewer: "member:ann" }, { kind: "nope", viewer: "member:ann" }, { kind: "office", viewer: "somebody" }];
  for (const q of asks) {
    const got = ops(q).entitieskind();
    const want = w.e.entitiesOfKind({ kind: q.kind ?? null, limit: q.limit ?? null, after: q.after ?? null, viewer: q.viewer ?? null });
    assert.deepEqual(got, want, JSON.stringify(q));
  }
  assert.equal(refusalOf(ops({ kind: "office" }).entitieskind()).reason, "VIEWER_MISSING");
});

/* R52: one registry over two worlds: `full` holds the named captures, others the viewer can see and a project's capture
   an outsider cannot; `only` holds the named captures alone. R17 in `only` is what R52 answers in `full`. */
/** @param {boolean} withOthers */
function naming(withOthers) {
  const w = world({ profiles: ["test-port-ellery"] });
  /** @param {string} kind @param {string} label @param {string[]} [aliases] */
  const reg = (kind, label, aliases = []) => idOf(w.e.createEntity({ note: NOTE, kind, label, aliases }));
  const ids = {
    master: reg("office", "Harbour Master", ["hm:7", "!!!"]),
    clerk: reg("office", "Harbour Clerk", ["clerk"]),
    pat: reg("person", "Pat Quill", ["P. Quill"]),
    lee: reg("person", "Lee Quill"),
    board: reg("body", "Harbour Board"),
  };
  w.read("INFO-1", sha("n-a"), [
    { ref: "hm:7", kind: "hm", key: "7", label: "Harbour Master" },
    { kind: "q", key: "1", label: "Report of the Harbour Master" },
    { kind: "q", key: "2", label: "Harbour Clerk" },
    { kind: "p", key: "3", label: "Pat Quill" },
    { kind: "p", key: "4", label: "Quill, Pat and Lee Quill" },
  ]);
  w.read("INFO-2", sha("n-b"), [
    { kind: "p", key: "P. Quill", label: "the clerk" },
    { kind: "q", key: "5", label: "Harbour Board minutes" },
    { kind: "q", key: "6", label: "harbour" },
  ]);
  if (withOthers) {
    w.read("INFO-3", sha("n-c"), [{ kind: "q", key: "8", label: "Harbour Master" }, { kind: "p", key: "9", label: "Lee Quill" }]);
    w.project("PROJ-2026-0001-x", "insider");
    w.read("PROJ-2026-0001-x", sha("n-hid"), [{ kind: "q", key: "1", label: "Harbour Master" }, { kind: "p", key: "2", label: "Pat Quill" }]);
  }
  return { ...w, ...ids };
}
const NAMED = [sha("n-a"), sha("n-b")];

test("R52 namingIn answers exactly what R17 answers per entity were the named captures the whole corpus: entities of the kinds in id order, each candidate with its entity_id in R17's order, the same names_uninformative and names_unusable; a capture the viewer cannot see is in no figure; it writes nothing", () => {
  const full = naming(true), only = naming(false);
  {
    /* the outsider names the project's capture too, which they cannot see */
    const before = JSON.stringify(dump(full)) + JSON.stringify(full.rows(`SELECT * FROM resolutions`));
    const inSight = okay(full.e.namingIn({ captureShas: [...NAMED, sha("n-hid")], kinds: ["office", "person"], limit: 500, viewer: "member:outsider" }));
    assert.equal(JSON.stringify(dump(full)) + JSON.stringify(full.rows(`SELECT * FROM resolutions`)), before, "writes nothing");
    assert.deepEqual([inSight.ok, inSight.kinds, inSight.truncated, inSight.limit], [true, ["office", "person"], false, 500]);
    const offices = [full.master, full.clerk], persons = [full.pat, full.lee];
    assert.deepEqual(inSight.entities.map((e) => e.entity_id), [...offices, ...persons].sort(), "entities of the kinds, in id order; the body is not asked");
    /** @type {(NamingCandidate & {entity_id: string})[]} */
    const want = [];
    for (const id of [...offices, ...persons].sort()) {
      const r = okay(only.e.namingDocuments({ entityId: id, limit: 500, viewer: "member:outsider" }));
      const mine = found(inSight.entities.find((e) => e.entity_id === id));
      assert.deepEqual([mine.entity_label, mine.entity_kind, mine.names_used, mine.names_unusable, mine.names_uninformative, mine.count],
                       [r.entity_label, r.entity_kind, r.names_used, r.names_unusable, r.names_uninformative, r.count], id);
      want.push(...r.documents.map((d) => ({ entity_id: id, ...d })));
    }
    assert.deepEqual(inSight.candidates, want, "R17's candidates, entity by entity, in R17's order");
    assert.ok(want.length > 6, "the fixture offers candidates of every correspondence");
    assert.ok(want.some((d) => d.selectivity && d.selectivity.value != null), "a partial match with its selectivity");
    assert.deepEqual(found(inSight.entities.find((e) => e.entity_id === full.master)).names_unusable, ["!!!"]);
    assert.ok(!inSight.candidates.some((c) => c.capture_sha === sha("n-hid") || c.capture_sha === sha("n-c")), "only the named captures the viewer can see");
  }
  /* the machine sees the project capture: it is then one of the named captures, and R17 over the three agrees */
  const three = naming(true);
  const m = okay(three.e.namingIn({ captureShas: [...NAMED, sha("n-hid")], kinds: ["person"], viewer: MACHINE }));
  assert.ok(m.candidates.some((c) => c.capture_sha === sha("n-hid")), "a capture the viewer can see is looked in");
  /* an uninformative partial: a name every reference at a source carries */
  const w = world();
  const h = idOf(w.e.createEntity({ note: NOTE, kind: "office", label: "Harbour" }));
  w.read("INFO-1", sha("u"), [{ kind: "q", key: "1", label: "Harbour one" }, { kind: "q", key: "2", label: "Harbour two" }]);
  const u = okay(w.e.namingIn({ captureShas: [sha("u")], kinds: ["office"], viewer: MACHINE }));
  assert.deepEqual(found(u.entities[0]).names_uninformative, [{ alias: "Harbour", source: "label", reaches: 2, corpus: 2 }]);
  assert.deepEqual(u.candidates, []);
  assert.deepEqual(found(u.entities[0]).names_uninformative, okay(w.e.namingDocuments({ entityId: h, viewer: MACHINE })).names_uninformative);
});

test("R52 namingIn refuses each kind as R51 does, no capture NO_SHA, more than 200 captures TOO_MANY_CAPTURES; a page of 1-500 candidates (default 200) truncated by reading one past; an unrecognised viewer sees none", () => {
  const w = naming(true);
  /** @type {NamingInAsk} */
  const ok = { captureShas: NAMED, kinds: ["office"], viewer: MACHINE };
  for (const kinds of [undefined, null, [], [""], ["office", " "], [7]]) assert.equal(refusalOf(w.e.namingIn({ ...ok, kinds })).reason, "NO_KIND", JSON.stringify(kinds));
  const uk = w.e.namingIn({ ...ok, kinds: ["office", "court"] });
  assert.deepEqual([refusalOf(uk).reason, refusalOf(uk).kind, refusalOf(uk).kinds], ["UNKNOWN_KIND", "court", [...ENTITY_KINDS]]);
  for (const captureShas of [undefined, [], [""], "x"]) assert.equal(refusalOf(w.e.namingIn({ ...ok, captureShas })).reason, "NO_SHA", JSON.stringify(captureShas));
  const many = Array.from({ length: 201 }, (_, i) => sha(`c${i}`));
  const tm = w.e.namingIn({ ...ok, captureShas: many });
  assert.deepEqual([tm.ok, refusalOf(tm).reason, refusalOf(tm).count, refusalOf(tm).max], [false, "TOO_MANY_CAPTURES", 201, 200]);
  assert.equal(w.e.namingIn({ ...ok, captureShas: many.slice(0, 200) }).ok, true, "200 are looked in");
  assert.equal(w.e.namingIn({ ...ok, captureShas: [...many.slice(0, 200), found(many[0]).toUpperCase()] }).ok, true, "the same capture named twice is one");
  const all = okay(w.e.namingIn({ ...ok, kinds: ["office", "person"] }));
  assert.deepEqual([all.limit, all.truncated], [200, false]);
  assert.ok(all.count >= 4);
  const page = okay(w.e.namingIn({ ...ok, kinds: ["office", "person"], limit: 3 }));
  assert.deepEqual([page.count, page.limit, page.truncated, page.candidates], [3, 3, true, all.candidates.slice(0, 3)]);
  const exact = okay(w.e.namingIn({ ...ok, kinds: ["office", "person"], limit: all.count }));
  assert.deepEqual([exact.count, exact.truncated], [all.count, false], "exactly a page: not truncated");
  for (const [limit, cap] of [[0, 1], [-1, 1], [501, 500], ["x", 200], [null, 200]])
    assert.equal(okay(w.e.namingIn({ ...ok, limit })).limit, cap, String(limit));
  for (const viewer of [null, undefined, "somebody"]) {
    const r = okay(w.e.namingIn({ ...ok, kinds: ["office", "person"], viewer }));
    assert.deepEqual([r.ok, r.candidates], [true, []], String(viewer));
    assert.ok(r.entities.every((e) => e.count === 0 && e.names_uninformative.length === 0));
  }
});
