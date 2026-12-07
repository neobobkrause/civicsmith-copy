/* people's members' ties, the protected source link and sight at its interface: R20, R21, R31. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, doc, ANN, OUT, BOSS, MACHINE } from "./fixture.mjs";
import { TIE_KINDS, ATTRIBUTION_LEVELS, peopleOps } from "../../../src/people/index.mjs";
/** @import { LinkRow } from '../../../src/people/index.mjs' */

/** A `source_person_link_history` row: a replaced link as this module keeps it (N617). @typedef {{ readonly evidence: string,
 *  readonly sight_json: string, readonly by_actor: string | null, readonly replaced_by: string | null }} LinkHistoryRow */
/** What an answer refuses with: its reason, or undefined when it refuses nothing. @param {object} r @returns {unknown} */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** An op arm's answer as an object, its members read by name: what the arm answers is an object (R27).
 *  @param {unknown} v @returns {object} */
const answered = (v) => { assert.ok(typeof v === "object" && v !== null); return v; };
/** The arm of an ops map, present (R27). @param {(() => unknown) | undefined} arm @returns {() => unknown} */
const armOf = (arm) => { assert.ok(arm); return arm; };

test("R20 a member declares only their own tie (MTI-), to a registered entity, of kind employer, relative, business or other, with a note and the attribution level they choose; by is the stamp and no field names another member; a machine is refused; seen only by its member and administrators, any other viewer answered exactly as for no tie; tiesConcerning answers the member's ties to given entities with their levels", () => {
  const w = world();
  /** @type {string} */
  const co = w.entity("institution", "Harbour Co");
  /** @type {string} */
  const aunt = w.person("Pat Lee");
  const base = { entity: co, kind: "employer", note: "I worked there 2019", attribution: "cover", by: ANN };
  assert.equal(reasonOf(w.p.declareTie({ ...base, by: MACHINE })), "MEMBER_ACT_ONLY");
  assert.equal(reasonOf(w.p.declareTie({ ...base, by: null })), "MEMBER_ACT_ONLY");
  assert.equal(reasonOf(w.p.declareTie({ ...base, entity: "" })), "NO_ENTITY");
  assert.equal(reasonOf(w.p.declareTie({ ...base, entity: "ENT-2026-9999" })), "NO_SUCH_ENTITY");
  const k = w.p.declareTie({ ...base, kind: "friend" });
  assert.ok("detail" in k);
  assert.equal(k.reason, "UNKNOWN_TIE_KIND");
  for (const t of TIE_KINDS) assert.ok(k.detail.includes(t));
  assert.equal(reasonOf(w.p.declareTie({ ...base, note: " " })), "NO_NOTE");
  assert.equal(reasonOf(w.p.declareTie({ ...base, attribution: "public" })), "UNKNOWN_ATTRIBUTION");
  /* a field naming another member, which declareTie never reads */
  const naming = { ...base, member: "out" };
  const t1 = w.p.declareTie(naming);
  assert.ok("member" in t1 && typeof t1.tie_id === "string");
  assert.match(t1.tie_id, /^MTI-2026-\d{4,}$/);
  assert.equal(t1.member, "ann", "the stamp names the member; a field naming another is never read");
  const t2 = w.p.declareTie({ ...base, entity: aunt, kind: "relative", attribution: "group" });
  assert.ok("member" in t2);
  for (const level of ATTRIBUTION_LEVELS) assert.equal(w.p.declareTie({ ...base, attribution: level, kind: "other" }).ok, true);
  assert.equal(w.p.tiesOf({ member: "ann", viewer: ANN }).count, 6);
  assert.equal(w.p.tiesOf({ viewer: ANN }).count, 6, "a member's own ties by default");
  assert.equal(w.p.tiesOf({ member: "ann", viewer: BOSS }).count, 6, "an administrator sees them");
  assert.deepEqual(w.p.tiesOf({ member: "ann", viewer: OUT }), { ok: true, member: "ann", count: 0, ties: [] }, "exactly as for no tie");
  assert.deepEqual(w.p.tiesOf({ member: "nobody", viewer: OUT }), { ok: true, member: "nobody", count: 0, ties: [] });
  assert.deepEqual(w.p.tiesOf({ member: "ann", viewer: MACHINE }).ties, []);
  const tc = w.p.tiesConcerning({ entities: [aunt, "ENT-2026-0404"], member: "ann", viewer: ANN });
  assert.deepEqual(tc.ties.map((t) => [t.tie_id, t.attribution]), [[t2.tie_id, "group"]]);
  assert.deepEqual(w.p.tiesConcerning({ entities: [aunt], member: "ann", viewer: OUT }).ties, []);
  assert.equal(reasonOf(w.p.withdrawTie({ tieId: t2.tie_id, reason: "not mine", by: OUT })), "NO_SUCH_TIE", "another's tie answers as absent");
  assert.equal(reasonOf(w.p.withdrawTie({ tieId: t2.tie_id, reason: "", by: ANN })), "NO_REASON");
  assert.equal(w.p.withdrawTie({ tieId: t2.tie_id, reason: "she moved away", by: ANN }).ok, true);
  const again = w.p.withdrawTie({ tieId: t2.tie_id, reason: "x", by: ANN });
  assert.ok("already" in again);
  assert.equal(again.already, true);
  assert.deepEqual(w.p.tiesConcerning({ entities: [aunt], member: "ann", viewer: ANN }).ties, []);
  const kept = w.p.tiesOf({ member: "ann", viewer: ANN }).ties.find((t) => t.tie_id === t2.tie_id);
  assert.ok(kept);
  assert.ok(kept.withdrawn, "kept, shown withdrawn");
});

test("R21 a source is linked to a registered person with evidence and a non-empty sight list (NO_SIGHT_LIST); only the listed members read it; every other viewer, every other read and the export answer exactly as if no link were held; being a source is never stated by personAt or any other person read; a later link of the pair governs and the one it replaced is kept (N617)", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Quinn Roe");
  w.S.add("SRC-2026-1234abcd");
  /** sourceLinksOf's answer where it lists, as it does whenever it names a subject (R21).
   *  @param {{ source?: string, person: string, viewer: string } | { source: string, person?: string, viewer: string }} args */
  const listed = (args) => { const r = w.p.sourceLinksOf(args); assert.ok("links" in r); return r; };
  const base = { source: "SRC-2026-1234abcd", person: p, evidence: "the same handwriting", sight: ["member:ann"], by: ANN };
  assert.equal(reasonOf(w.p.linkSourceToPerson({ ...base, source: "SRC-2026-none" })), "NO_SUCH_SOURCE");
  /** @type {string} */
  const clerk = w.entity("office", "Clerk");
  assert.equal(reasonOf(w.p.linkSourceToPerson({ ...base, person: clerk })), "NOT_A_PERSON");
  assert.equal(reasonOf(w.p.linkSourceToPerson({ ...base, evidence: "" })), "NO_EVIDENCE");
  assert.equal(reasonOf(w.p.linkSourceToPerson({ ...base, sight: [] })), "NO_SIGHT_LIST");
  assert.equal(reasonOf(w.p.linkSourceToPerson({ ...base, sight: null })), "NO_SIGHT_LIST");
  assert.equal(reasonOf(w.p.linkSourceToPerson({ ...base, by: MACHINE })), "MEMBER_ACT_ONLY");
  assert.equal(w.p.linkSourceToPerson(base).ok, true);
  assert.equal(listed({ person: p, viewer: ANN }).count, 1);
  const held = listed({ source: "SRC-2026-1234abcd", viewer: ANN }).links[0];
  assert.ok(held);
  assert.equal(held.person, p);
  for (const v of [OUT, BOSS, MACHINE, null]) {
    assert.deepEqual(w.p.sourceLinksOf({ person: p, viewer: v }), { ok: true, count: 0, links: [] }, String(v));
    assert.deepEqual(w.p.sourceLinksOf({ source: "SRC-2026-1234abcd", viewer: v }), { ok: true, count: 0, links: [] });
  }
  const declared = w.record.declaredTables().find((d) => d.name === "source_person_links");
  assert.ok(declared);
  assert.equal(declared.export, "never");
  const reads = JSON.stringify([w.p.personAt({ entityId: p, at: "2020-01-01", viewer: ANN }), w.p.careerOf({ entityId: p, viewer: ANN }),
    w.p.identityOf({ entityId: p, viewer: ANN }), w.p.interestsOf({ entityId: p, viewer: ANN }), w.p.credentialsOf({ entityId: p, viewer: ANN }),
    w.p.statementsOf({ entityId: p, viewer: ANN }), w.p.samePersonCandidates({ entityId: p, viewer: ANN }),
    w.p.peopleDirectory({ viewer: ANN })]);
  assert.ok(!reads.includes("SRC-2026-1234abcd") && !/\bsource_link|is a source|as a source\b/i.test(reads), "no person read states it, even to a listed member");
  /* corrected forward: the later link governs; the one it replaced is kept with who replaced it and when */
  /** @type {LinkRow} */
  const first = w.one(`SELECT * FROM source_person_links WHERE person=?`, p);
  const again = w.p.linkSourceToPerson({ ...base, sight: ["member:out"], evidence: "a second letter", by: OUT });
  assert.ok("replaced" in again);
  assert.equal(again.ok, true);
  assert.deepEqual(again.replaced, { by: ANN, at: first.at });
  assert.equal(listed({ person: p, viewer: ANN }).count, 0, "the later sight list governs");
  const governing = listed({ person: p, viewer: OUT }).links[0];
  assert.ok(governing);
  assert.equal(governing.evidence, "a second letter");
  /** @type {LinkHistoryRow[]} */
  const kept = w.rows(`SELECT * FROM source_person_link_history WHERE person=?`, p);
  assert.equal(kept.length, 1);
  const replaced = kept[0];
  assert.ok(replaced);
  assert.deepEqual([replaced.evidence, replaced.sight_json, replaced.by_actor, replaced.replaced_by], ["the same handwriting", JSON.stringify(["ann"]), ANN, OUT]);
  const history = w.record.declaredTables().find((d) => d.name === "source_person_link_history");
  assert.ok(history);
  assert.equal(history.export, "never");
});

test("R34 sourceLinkSight(person) is a synchronous internal read, never an op: null when no link to the person is held (and for an unregistered or malformed id), else the members every held link to that person admits (the intersection of their sight lists); it takes no viewer, writes nothing and never throws", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Sol Tran");
  /** @type {string} */
  const q = w.person("Tia Ueda");
  for (const s of ["SRC-2026-aaaa0001", "SRC-2026-aaaa0002"]) w.S.add(s);
  assert.equal(w.p.sourceLinkSight(p), null, "no link held");
  for (const bad of [undefined, null, "", 7, {}, "ENT-2026-9999"]) assert.equal(w.p.sourceLinkSight(bad), null, String(bad));
  w.p.linkSourceToPerson({ source: "SRC-2026-aaaa0001", person: p, evidence: "e", sight: ["member:ann", "out", "boss"], by: ANN });
  const r = w.p.sourceLinkSight(p);
  assert.ok(!(r instanceof Promise), "synchronous");
  assert.deepEqual(r, ["ann", "boss", "out"]);
  w.p.linkSourceToPerson({ source: "SRC-2026-aaaa0002", person: p, evidence: "e", sight: ["boss", "ann"], by: ANN });
  assert.deepEqual(w.p.sourceLinkSight(p), ["ann", "boss"], "with several links, the members every one admits");
  w.p.linkSourceToPerson({ source: "SRC-2026-aaaa0002", person: q, evidence: "e", sight: ["boss"], by: ANN });
  assert.deepEqual(w.p.sourceLinkSight(q), ["boss"], "a link that does not admit ann: a list without her, not null");
  assert.equal(w.p.sourceLinkSight.length, 1, "takes the person only, no viewer");
  /** @param {string} t @returns {unknown[]} the table's rows */
  const rowsOf = (t) => w.rows(`SELECT * FROM ${t}`);
  const census = () => JSON.stringify(["source_person_links", "source_person_link_history"].map((t) => rowsOf(t)));
  const before = census();
  w.p.sourceLinkSight(p);
  assert.equal(census(), before, "writes nothing");
  const ops = peopleOps(w.p, new URL("https://plane.example/"), {});
  assert.ok(!Object.keys(ops).some((k) => /sight/i.test(k)), "never an op");
  /* never throws: a store it cannot read answers a link admitting no one, never "no link" (fail closed) */
  w.st.sql.exec(`ALTER TABLE source_person_links RENAME TO source_person_links_away`);
  assert.deepEqual(w.p.sourceLinkSight(p), []);
  w.st.sql.exec(`ALTER TABLE source_person_links_away RENAME TO source_person_links`);
});

test("R31 sight: the registry is group-wide; a fact follows its document's visibility; identity claims, testimony and check results inside a project the viewer may not see are not answered and not counted; ties and the source link take their own narrowest sight; every withheld item answers exactly as an absent one", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Ray Sun");
  /** @type {string} */
  const q = w.person("Ray Sun");
  const open = w.capture("open"), fenced = w.capture("fenced", { fenced: true });
  const valid = { from: "2000-01-01", to: "2030-01-01", precision: "day", zone: "UTC" };
  w.p.recordPersonFact({ person: p, kind: "locality", value: "Open Town", valid, citation: doc(open), by: ANN });
  w.p.recordPersonFact({ person: p, kind: "locality", value: "Hidden Town", valid, citation: doc(fenced), by: ANN });
  w.p.claimIdentity({ a: p, b: q, kind: "same_as", basis: "testimony", note: "n", by: ANN, project: w.project() });
  const ann = w.p.personAt({ entityId: p, at: "2020-01-01", viewer: ANN }), out = w.p.personAt({ entityId: p, at: "2020-01-01", viewer: OUT });
  assert.ok("facts" in ann && "facts" in out);
  assert.deepEqual(ann.facts.map((f) => f.value).sort(), ["Hidden Town", "Open Town"]);
  assert.deepEqual(out.facts.map((f) => f.value), ["Open Town"]);
  assert.deepEqual(ann.cluster.members, [p, q].sort());
  assert.deepEqual(out.cluster.members, [p], "the fenced claim is neither shown nor counted");
  /* an outsider's answer for a person with only fenced claims equals that for a person with none */
  /** @type {string} */
  const lone = w.person("Ray Sun");
  /** @param {{ readonly members: ReadonlyArray<string>, readonly links: ReadonlyArray<unknown> }} r */
  const strip = (r) => JSON.stringify({ ...r, entity_id: null, members: r.members.length, links: r.links.length });
  const fencedOnly = w.p.identityOf({ entityId: q, viewer: OUT }), none = w.p.identityOf({ entityId: lone, viewer: OUT });
  assert.ok("members" in fencedOnly && "members" in none);
  assert.equal(strip(fencedOnly), strip(none));
  /* the registry is group-wide: every member reads the person and its names */
  assert.deepEqual(out.names.map((n) => n.name), ["Ray Sun"]);
  /* reads fail closed with no viewer */
  for (const r of [w.p.personAt({ entityId: p, at: "2020-01-01" }), w.p.careerOf({ entityId: p }), w.p.identityOf({ entityId: p })])
    assert.equal(r.ok, false);
});

test("R21 (K5148) the read by source takes source_id (source is a door stamp the door deletes from every query), reads the link to a listed member and none to another; a read naming neither source_id nor person is refused, never answered as empty", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Quinn Roe");
  w.S.add("SRC-2026-1234abcd");
  assert.equal(w.p.linkSourceToPerson({ source: "SRC-2026-1234abcd", person: p, evidence: "the same handwriting", sight: ["member:ann"], by: ANN }).ok, true);
  const read = (/** @type {string} */ query) => answered(armOf(peopleOps(w.p, new URL(`https://plane.example/?${query}`), null).sourcepersonlinks)());
  /** The count a read answers. @param {object} r @returns {unknown} */
  const countOf = (r) => ("count" in r ? r.count : undefined);
  const listed = read(`source_id=SRC-2026-1234abcd&viewer=${encodeURIComponent(ANN)}`);
  assert.ok("links" in listed);
  assert.equal(countOf(listed), 1);
  const links = answered(listed.links);
  assert.ok("0" in links);
  const link = answered(links[0]);
  assert.ok("person" in link);
  assert.equal(link.person, p);
  assert.equal(countOf(read(`source_id=SRC-2026-1234abcd&viewer=${encodeURIComponent(OUT)}`)), 0, "control: a member the sight list does not name reads none");
  assert.equal(countOf(read(`person=${p}&viewer=${encodeURIComponent(ANN)}`)), 1, "the read by person is unchanged");
  for (const q of [`viewer=${encodeURIComponent(ANN)}`, `source=SRC-2026-1234abcd&viewer=${encodeURIComponent(ANN)}`]) {
    const r = read(q);
    assert.ok("ok" in r && "reason" in r && "detail" in r);
    assert.equal(r.ok, false, q);
    assert.equal(r.reason, "NO_LINK_SUBJECT", q);
    assert.ok(typeof r.detail === "string" && r.detail.length > 0);
  }
  assert.equal(reasonOf(w.p.sourceLinksOf({ viewer: ANN })), "NO_LINK_SUBJECT");
});
