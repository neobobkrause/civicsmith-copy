/* R41 (T51 fix round 3; C47, C94): what the published page names. `op=publishedcase`'s per-finding answer carries, on each
   evidence entry whose leg rests on a captured document, `document: {name, place}` as the signed case states them; the
   finding's `falsifier` beside `case_words`; and wherever it names a member, her handle and never her member id. Driven at
   the module's interface: the store's read (`w.read`) and the Worker's `publishedRoutes` over this module's op map, on a
   case document the fixture's world signs with the blocks `case-grammar` R12 and R17 write. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, stubOf, bucket, sha, SIG } from "./fixture.mjs";
import { publishedGraphEdges, gradingFactsLines, passagesLines } from "../../../src/case-grammar/index.mjs";
import { bindPublishedPlane, publishedRoutes } from "../../../src/publication/worker.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { canonicalJson } from "../../../src/record-grammar/index.mjs";
import { okOf, resultOf } from "./fixture.mjs";
/** @import { Bucket, Query } from "./fixture.mjs" */
/** @import { DoorAnswer } from "../../../src/public-read/door.mjs" */
/** A test world. @typedef {ReturnType<typeof world>} World */
/** A stand-in for membership's `memberFacts`. @typedef {{memberFacts: (id: string) => unknown}} MembersStandIn */
/** An evidence entry's document, as these tests read it. @typedef {{name: unknown, place: unknown}} DocumentName */
/** One evidence entry of a finding, as these tests read it.
 *  @typedef {{target: unknown, served?: unknown, cited_edition?: unknown, document: DocumentName | null}} BasisEntry */
/** One finding of the Worker's `publishedcase` answer, as these tests read it.
 *  @typedef {{basis: BasisEntry[], falsifier?: unknown, body: {authored: {falsifier?: unknown}}}} FindingView */
/** The Worker's `publishedcase` answer, as these tests read it. @typedef {{findings: FindingView[]}} CaseAnswer */
/** A list's item at `i`; as reading a member of nothing, a TypeError where it holds none.
 *  @template T @param {T[]} list @param {number} i @returns {T} */
const at = (list, i) => { const x = list[i]; if (x === undefined) throw new TypeError(`no item at ${i}`); return x; };
/** An entry's document; as reading a member of null, a TypeError where it has none. @param {BasisEntry} entry */
const docOf = (entry) => { const d = entry.document; if (d === null) throw new TypeError("the entry names no document"); return d; };

/** @param {unknown} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
/* the plane as bound before, with a StoreSilent the plane does not read */
const plane = {
  json, StoreSilent: class extends Error {}, STORE_SILENT_REASON: "STORE_DID_NOT_ANSWER", STORE_SILENT_DETAIL: "silent",
  PUBLISHED_STORE: "bio",
  doAnswer: /** @param {Promise<Response> | Response} res @returns {Promise<DoorAnswer>} */ async (res) => {
                             /** @type {unknown} */ let out = null; try { out = await (await res).json(); } catch { out = null; }
                             return out && okOf(out) === true ? { answered: true, result: resultOf(out) } : { answered: false }; },
  storeSilent: /** @param {string} op */ (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502),
  requiredArgument: /** @param {string} op @param {string} argument @param {string} shape @param {string} [error] */
    (op, argument, shape, error) => ({ ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, error }),
};
bindPublishedPlane(plane);
/** @param {World} w @param {{PUBLISHED: Bucket}} env @param {Query} q @returns {Promise<CaseAnswer>} */
const anon = async (w, env, q) => {
  const url = new URL("https://plane/?op=publishedcase");
  for (const [k, v] of Object.entries(q)) url.searchParams.set(k, String(v));
  /* R2: the Worker's own answer, decoded */
  return /** @type {CaseAnswer} */ (await (await publishedRoutes({ op: "publishedcase", url, env, stub: stubOf(w) })).json());
};

const CASE = "CASE-2026-4100", F = "INQ-2026-4100-case";
const DOC_A = "INFO-2026-4100-minutes", DOC_W = "INFO-2026-4100-working";
const CAP_A = sha(`the text of ${DOC_A}`);
const ORIGIN = "https://example.org/council-minutes-2024-03-12.pdf";
const T1 = "2026-09-28T01:00:00Z";
/** @param {string} t */
const ENC = (t) => new TextEncoder().encode(t);

/* One case edition (`/7`) over F, which rests on two legs of one captured document (the minutes, at two places) and on one
   leg of working material (an observation). The case document signs the blocks R12 and R17 write for them. `falsifier`
   is the sentence the finding's published bytes state, when a test gives one. */
/** @param {{members?: MembersStandIn | null, ids?: {writer?: string, publisher?: string, handles?: {[id: string]: string}},
 *    falsifier?: string | null, title?: string | null | undefined, asExtent?: (extent: {kind: string, page: number}) => unknown}} [given] */
async function evidenceWorld({ members = null, ids = {}, falsifier = null, title, asExtent = canonicalJson } = {}) {
  const w = world(members ? { members } : {});
  const writer = ids.writer ?? "olive", publisher = ids.publisher ?? "olive";
  for (const m of new Set([writer, publisher])) w.member(m, { handle: ids.handles?.[m] ?? `h_${m}` });
  const proj = w.project("Minutes", publisher);
  for (const d of [DOC_A, DOC_W]) w.doc(d);
  w.inquiry(F, { question: "Was the transfer authorised?", legs: [{ target: DOC_A }, { target: DOC_A }, { target: DOC_W }] });
  const pin = w.head(F);
  const grading = [
    { finding: F, ord: 0, target: DOC_A, kind: "document", role: "supports", captures: [CAP_A] },
    { finding: F, ord: 1, target: DOC_A, kind: "document", role: "supports", captures: [CAP_A] },
    { finding: F, ord: 2, target: DOC_W, kind: "observation", role: "supports", captures: [] }];
  const passages = [
    { finding: F, ord: 0, content_id: "a".repeat(64), capture_sha: CAP_A, extent: asExtent({ kind: "pdf-page", page: 1 }), chain: null, quoted: "the transfer was approved" },
    { finding: F, ord: 1, content_id: "b".repeat(64), capture_sha: CAP_A, extent: asExtent({ kind: "pdf-page", page: 4 }), chain: null, quoted: "from the sewer fund" }];
  const text = (await import("../publication/fixture.mjs")).caseDoc(CASE, 1, {
    format: "bio-case-document/7", project: proj, method: { grading: "bio-grading/1", checks: "1.57.0" },
    materials: [{ ref: DOC_A, kind: "document", sha: CAP_A, text_sha: null, origin: ORIGIN, archived_copy: null, included: false,
                  rests_under: "load_bearing", ...(title === undefined ? {} : { title }) }],
    roles: [{ target: F, version_sha: pin, role: "load_bearing" }],
    strength: [{ target: F, axis: "capture", grade: "B" }, { target: F, axis: "connection", grade: "C" }] });
  const lines = text.split("\n"), close = lines.indexOf("---", 1);
  const doc = [...lines.slice(0, close), ...gradingFactsLines(grading), ...passagesLines(passages), ...lines.slice(close)].join("\n");
  const stored = w.p.storeCaseDocument({ case: CASE, edition: 1, text: doc, author: `member:${publisher}`, at: T1 });
  assert.equal(stored.ok, true, "fixture: the case document stored");
  const signed = w.signCase(CASE, 1, { project: proj, roster: [{ bundle_id: F, version_sha: pin, role: "load_bearing" }],
    signer: publisher, sig: SIG(1), at: T1,
    completeness: { statement: "It leaves out the minutes of 2023.", author: publisher, statement_by: writer, at: T1,
                    acknowledgements: [] } });
  assert.equal(signed.ok, true, JSON.stringify(signed).slice(0, 300));
  const fText = w.text(F);
  const fin = w.signFinding(F, { title: "Finding F", sig: SIG(11), at: T1, signer: publisher, edges: publishedGraphEdges(w.fm(F)),
    shas: [{ sha256: pin, path: "bundle.md", kind: "bundle", bytes: Buffer.byteLength(fText) }] });
  assert.equal(fin.ok, true, "fixture: the finding ratified");
  const env = { PUBLISHED: bucket() };
  /* the finding's published bytes, with the falsifier its author stated when the test gives one */
  const published = falsifier == null ? fText : fText.replace("\n---\n", `\nfalsifier: "${falsifier}"\n---\n`);
  env.PUBLISHED.m.set(`bio/published/${pin}`, ENC(published));
  return { w, env, pin };
}

test("R41 (1) each evidence entry resting on a captured document names it and the place it cites; two legs of one capture are told apart", async () => {
  const { w, env } = await evidenceWorld();
  const c = await anon(w, env, { id: F });
  const basis = at(c.findings, 0).basis;
  assert.equal(basis.length, 3);
  assert.deepEqual(basis.map((l) => l.target), [DOC_A, DOC_A, DOC_W]);
  assert.deepEqual(at(basis, 0).document, { name: ORIGIN, place: { kind: "pdf-page", page: 1 } },
    "the document's name as the signed case states it, and the place its passage cites");
  assert.deepEqual(at(basis, 1).document, { name: ORIGIN, place: { kind: "pdf-page", page: 4 } });
  assert.equal(docOf(at(basis, 0)).name, docOf(at(basis, 1)).name, "one capture: one name");
  assert.notDeepEqual(docOf(at(basis, 0)).place, docOf(at(basis, 1)).place, "two entries of one case told apart by their places");
  /* CONTROL: a leg resting on working material is named, not served, and carries no document; no leg's bytes are served. */
  assert.deepEqual([at(basis, 2).served, at(basis, 2).document, at(basis, 2).cited_edition], [false, null, null]);
  for (const l of basis) assert.equal(l.cited_edition, null, "nothing of the leg's bytes is handed over (B318 4)");
  assert.ok(!JSON.stringify(basis).includes(CAP_A), "not even the capture's fingerprint travels in an entry");
  assert.ok(basis.every((l) => "document" in l), "every entry states its document or null, never omits it");
});

test("R41 (1) a case document that states no grading facts (withheld, or before /6) leaves every entry's document null, never filled", async () => {
  const { w, env } = await evidenceWorld();
  w.st.sql.exec(`UPDATE case_documents SET text=REPLACE(text, 'grading_facts:', 'grading_facts_removed:') WHERE case_id=?`, CASE);
  const c = await anon(w, env, { id: F });
  assert.deepEqual(at(c.findings, 0).basis.map((l) => l.document), [null, null, null]);
});

test("R41 (2) the finding's falsifier is served beside case_words, from its published bytes; null when the bytes state none", async () => {
  const SENTENCE = "A later audit finding the transfer was never authorised would change it.";
  const { w, env } = await evidenceWorld({ falsifier: SENTENCE });
  const f = at((await anon(w, env, { id: F })).findings, 0);
  assert.equal(f.falsifier, SENTENCE);
  assert.equal(f.falsifier, f.body.authored.falsifier, "it is R39's authored.falsifier, as the published bytes state it");
  assert.ok("case_words" in f && "falsifier" in f, "beside case_words");
  /* CONTROL: bytes that state none answer null, and the key is there. */
  const bare = await evidenceWorld();
  const g = at((await anon(bare.w, bare.env, { id: F })).findings, 0);
  assert.equal(g.falsifier, null);
  assert.ok("falsifier" in g);
  /* CONTROL: a body that cannot be read states none, and says nothing it did not read. */
  const gone = await evidenceWorld({ falsifier: SENTENCE });
  gone.env.PUBLISHED.m.clear();
  assert.equal(at((await anon(gone.w, gone.env, { id: F })).findings, 0).falsifier, null);
});

test("R41 (3) wherever the answer names a member it names her by her handle, never by her member id", async () => {
  const ids = { writer: "mem-7731", publisher: "mem-4821", handles: { "mem-7731": "rowan", "mem-4821": "olive" } };
  const { w, env } = await evidenceWorld({ ids });
  for (const [label, a] of [["store", w.read("publishedcase", { id: F })], ["worker", await anon(w, env, { id: F })]]) {
    assert.equal(a.completeness.author, "olive", `${label}: the publisher of the case`);
    assert.equal(a.completeness.statement_by, "rowan", `${label}: the writer of the statement`);
    assert.equal(a.findings[0].attestor.member, "olive", `${label}: the attestor`);
    assert.equal(a.findings[0].delivered_by.member, "olive", `${label}: who delivered the finding`);
    assert.equal(a.document.attestor.member, "olive", `${label}: the case document's signer`);
    assert.equal(a.document.delivered_by.member, "olive", `${label}: and who delivered it`);
    const named = JSON.stringify({ ...a, document: { ...a.document, text: null } });
    assert.ok(!named.includes("mem-4821") && !named.includes("mem-7731"), `${label}: no member id among the names`);
    /* CONTROL: the same people are named as before, no more and none fewer, and the keys beside them are untouched. */
    assert.deepEqual(Object.keys(a.findings[0].attestor).sort(), ["key_b64", "member"]);
    assert.equal(a.findings[0].attestor.key_b64.length > 0, true);
    assert.equal(a.findings[0].delivered_by.kind, "member");
  }
  /* the signed bytes are served as signed: the document's own text still says whom it says */
  assert.ok(w.read("publishedcase", { id: F }).document.text.includes("author: member:olive"));
});

test("R41 (3) the founder, who holds no handle, is named by the design's word and never by her id; a value that is no member stays as it is", async () => {
  const members = { memberFacts: /** @param {string} id */ (id) => (id === "admin" ? { cover: null, handle: null, role: "admin", status: "active" } : null) };
  const { w } = await evidenceWorld({ members, ids: { writer: "admin", publisher: "admin" } });
  const a = w.read("publishedcase", { id: F });
  assert.equal(a.completeness.author, word("member.founder.unnamed"));
  assert.equal(a.findings[0].attestor.member, word("member.founder.unnamed"));
  assert.ok(!JSON.stringify(a.findings).includes('"admin"'));
  /* CONTROL: a value the roster knows no member by is not renamed (nothing is invented); a roster that cannot be read leaves
     no id on the page either: the member is named by the design's plain word. */
  const none = await evidenceWorld({ members: { memberFacts: () => null }, ids: { writer: "olive", publisher: "olive" } });
  assert.equal(none.w.read("publishedcase", { id: F }).findings[0].attestor.member, "olive");
  const down = await evidenceWorld({ members: { memberFacts: () => { throw new Error("roster down"); } }, ids: { writer: "olive", publisher: "olive" } });
  const d = down.w.read("publishedcase", { id: F });
  assert.equal(d.findings[0].attestor.member, word("shell.card.member"));
  assert.ok(!JSON.stringify(d.findings).includes('"olive"'));
});

test("R41 (3), R38 what each published case froze for a question names its signers by handle too, never by member id", async () => {
  const ids = { writer: "mem-7731", publisher: "mem-4821", handles: { "mem-7731": "rowan", "mem-4821": "olive" } };
  const { w } = await evidenceWorld({ ids });
  const entry = w.read("publishedfrozen", { id: F }).cases[0];
  assert.equal(entry.signed_by.member, "olive", "the case document's signer");
  assert.equal(entry.finding_signed_by.member, "olive", "the finding's own signer");
  assert.deepEqual(entry.delivered_by, { kind: "member", member: "olive" }, "and who delivered the case document");
  assert.ok(entry.signed_by.key_b64 && entry.finding_signed_by.key_b64, "the keys beside the names are untouched");
  assert.ok(!JSON.stringify(entry).includes("mem-4821"), "no member id among the names");
  /* CONTROL: the founder with no handle is named by the design's word, as `publishedCase` names her. */
  const members = { memberFacts: /** @param {string} id */ (id) => (id === "admin" ? { cover: null, handle: null, role: "admin", status: "active" } : null) };
  const founder = await evidenceWorld({ members, ids: { writer: "admin", publisher: "admin" } });
  assert.equal(founder.w.read("publishedfrozen", { id: F }).cases[0].signed_by.member, word("member.founder.unnamed"));
});

test("R41 (3) the public list and a finding's editions name signer and deliverer by handle, never by member id", async () => {
  const ids = { writer: "mem-7731", publisher: "mem-4821", handles: { "mem-7731": "rowan", "mem-4821": "olive" } };
  const { w } = await evidenceWorld({ ids });
  const row = w.read("publishedlist").bundles[0];
  const ed = w.read("publishededitions", { id: F }).editions[0];
  for (const [label, r] of [["list", row], ["editions", ed]]) {
    assert.equal(r.attestor_member, "olive", `${label}: the signer`);
    assert.deepEqual(r.delivered_by, { kind: "member", member: "olive" }, `${label}: who delivered`);
  }
  assert.equal(ed.completeness.author, "olive");
  assert.equal(ed.completeness.statement_by, "rowan");
  assert.ok(!JSON.stringify([row, ed]).includes("mem-"), "no member id among the names");
  /* CONTROL: the same people, no more: key sets and the key beside the name are as before; the founder with no handle gets the word. */
  assert.deepEqual(Object.keys(ed.delivered_by).sort(), ["kind", "member"]);
  const members = { memberFacts: /** @param {string} id */ (id) => (id === "admin" ? { cover: null, handle: null, role: "admin", status: "active" } : null) };
  const f = await evidenceWorld({ members, ids: { writer: "admin", publisher: "admin" } });
  assert.equal(f.w.read("publishedlist").bundles[0].attestor_member, word("member.founder.unnamed"));
});

test("R41 (1), C47 an evidence entry is named by the document's title as the signed row states it, else its address; the place stays the passage's", async () => {
  const TITLE = "Freedom of Information Act: frequently asked questions";
  const { w, env } = await evidenceWorld({ title: TITLE });
  const basis = at((await anon(w, env, { id: F })).findings, 0).basis;
  assert.deepEqual(at(basis, 0).document, { name: TITLE, place: { kind: "pdf-page", page: 1 } }, "the title, not the address");
  assert.deepEqual(at(basis, 1).document, { name: TITLE, place: { kind: "pdf-page", page: 4 } }, "two legs of one capture: one title, two places");
  assert.ok(!JSON.stringify(basis).includes(ORIGIN), "the address is not the name when a title is signed");
  /* CONTROL: a row with a null title, and an older row with none, are named by their address as before. */
  for (const title of [null, undefined, "   "]) {
    const o = await evidenceWorld({ title });
    assert.equal(docOf(at(at((await anon(o.w, o.env, { id: F })).findings, 0).basis, 0)).name, ORIGIN, `title ${JSON.stringify(title)}`);
  }
});

test("R43 a signed extent is read as the canonical text the chain signs, as an object, and as no place when the text is no extent; never a throw", async () => {
  /** @param {(extent: {kind: string, page: number}) => unknown} asExtent */
  const placesOf = async (asExtent) => {
    const { w, env } = await evidenceWorld({ asExtent });
    return at((await anon(w, env, { id: F })).findings, 0).basis.slice(0, 2).map((b) => b.document && b.document.place);
  };
  const want = [{ kind: "pdf-page", page: 1 }, { kind: "pdf-page", page: 4 }];
  assert.deepEqual(await placesOf(canonicalJson), want, "the canonical text, as case-grammar R17 signs it");
  assert.deepEqual(await placesOf((e) => e), want, "the object");
  for (const bad of ["not json {", "", "\"pdf-page\"", "[1,2]", "null"]) {
    assert.deepEqual(await placesOf(() => bad), [null, null], `text ${JSON.stringify(bad)} is no extent: place null`);
  }
});
