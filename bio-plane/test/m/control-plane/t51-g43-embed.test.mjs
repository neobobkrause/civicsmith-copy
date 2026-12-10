/* control-plane R58, R123, R124 (fix round 6, G43; K4649, K4651): THE PROVENANCE FILE A PROMOTION WRITES STAYS UNDER WHAT PROMOTION TAKES INLINE. A
   document the door filed with a reading too large to embed (a 1 MB sheet's cells and units run to 20 MB) is promoted without it and its reading
   follows: by the ledger when the door promotes an archive's documents (R58), and by the owed render's delivery (R124) when screens-intake's
   `promoteDocument` says it dropped the reading (`readingDropped`). Controls: a reading that fits is embedded as it was. */
import "../../sandbox.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { M, world, call, at, obj, listOf, str } from "./harness.mjs";
/** @import { HookContext, Json, Sendable, StoreCall, World } from "./harness.mjs" */
import { INLINE_MAX } from "../../../src/promotion/index.mjs";
import { archiveDocuments, promoteArchive, PROV_EMBED_MAX } from "../../../src/control-plane/archive.mjs";
import { archiveAnswer } from "../acquisition/fixtures.mjs";
const { CAPTURE_SCREEN } = await import("../../../src/screens-intake/capture.mjs");
const { deliverOwedRender } = await import("../../../src/control-plane/index.mjs");
const { captureOf } = await import("../../../src/capture/index.mjs");
const { extractionOf } = await import("../../../src/extraction/index.mjs");
const { recordOf } = await import("../../../src/record-core/index.mjs");
const { promotionOf } = await import("../../../src/promotion/index.mjs");
const { record } = await import("./record.mjs");

/** @param {Sendable} o @param {number} [status] @returns {Response} */
const reply = (o, status = 200) => new Response(JSON.stringify(o), { status });
/** @param {string} c */
const S = (c) => c.repeat(64);
/** @param {string | Uint8Array} b */
const hex = (b) => createHash("sha256").update(b).digest("hex");
/** @param {string} s */
const utf8 = (s) => new TextEncoder().encode(s).length;
/** A JSON value read as the number a test relies on it being. @param {Json | undefined} v @returns {number} */
const num = (v) => {
  assert.ok(typeof v === "number", `a number: ${JSON.stringify(v)}`);
  return v;
};
/** @param {string} sha @param {object} [extra] */
const doc = (sha, extra = {}) => ({ file: `snapshots/f-${sha.slice(0, 6)}`, locator: `https://example.org/a.zip#zip:${sha[0]}`, retrieved: "2026-10-07T00:00:00Z",
                                    capture: { sha256: sha, bytes: 3, method: "unpacked" }, ...extra });
/* a reading with `n` bytes of units: the shape a door read leaves on an acquire's document */
/** @param {number} n */
const readingOf = (n) => ({ reading: { found: true, entities: 0 }, text_units: [{ extent: { kind: "document" }, text: "x".repeat(n) }] });
/** The provenance file a promotion carries, as the door wrote it. @param {StoreCall} call @returns {Json | undefined} */
const provOf = (call) => listOf(at(call.body, "files")).find((f) => at(f, "path") === "data/provenance.json");
/** The provenance file's first document, as the door wrote it (R2, case 6: its own JSON). @param {Json | undefined} f @returns {Json | undefined} */
const firstDocumentOf = (f) => listOf(at(/** @type {Json} the door's own file, JSON as it writes it */ (JSON.parse(str(at(f, "text")))), "documents"))[0];

/* A world whose store draws ids and promotes, answers `readheldfor` as a record holding no home for the digest, and a hook answering `acquire`. */
/** @param {Sendable} answer @returns {World & {hooks: object}} */
function archiveWorld(answer) {
  let n = 0;
  const w = world({ answer: (c) => {
    if (c.route === "allocid") return reply({ ok: true, result: { id: `INFO-2026-${String(++n).padStart(4, "0")}` } });
    if (c.route === "promote") return reply({ ok: true, result: { ok: true, bundleId: at(c.body, "bundleId") } });
    if (c.route === "readheldfor") return reply({ ok: true, result: { ok: true, read: false, why: "NO_HOME" } });
    if (c.route === "pendingadd") return reply({ ok: true, result: { ok: true } });
    return null;
  } });
  const hooks = { publicOp: async () => M.json({ ok: true }), publicInstanceGroup: async () => ({ answered: true, result: {} }),
                  gatedOp: /** @param {HookContext} ctx */ async (ctx) => (ctx.op === "acquire" ? M.json(answer, 200) : undefined) };
  return { ...w, hooks };
}
/* acquisition's real answer to an archive locator (its published fixture): the archive's document and the two members its unpack filed;
   `archiveOf` lays on each the reading the door's own read would leave (`readings`: the archive's, the first member's, the second's). Names: a, b, c. */
const fetched = (await archiveAnswer({ memberBytes: [64, 64] })).body;
const [A, B, C] = [fetched.document.capture.sha256, ...fetched.unpack.documents.map((d) => d.capture.sha256)];
/** @param {[object, object, object]} readings */
const archiveOf = ([onArchive, onFirst, onSecond]) => ({ ...fetched, document: { ...fetched.document, ...onArchive },
  unpack: { ...fetched.unpack, documents: [{ ...fetched.unpack.documents[0], ...onFirst }, { ...fetched.unpack.documents[1], ...onSecond }] } });

test("R58 (G43; K4651): an archive's document or a member the door promotes carrying a reading too large to embed is filed without it, so `data/provenance.json` is under promotion's inline bound; the digests are followed (asked of `readHeld`) and the answer's shape is as it was (control: a reading that fits is embedded, indented as before)", async () => {
  const big = readingOf(INLINE_MAX + 500000);
  const w = archiveWorld(archiveOf([big, readingOf(2 * INLINE_MAX), {}]));
  const r = await call(w.env, { op: "acquire", token: w.S.ann, method: "POST", hooks: w.hooks, body: { address: "https://example.org/a.zip", project: "PROJ-2026-0001" } });
  assert.equal(r.status, 200, r.text.slice(0, 300));
  const promotes = w.env.calls.filter((c) => c.route === "promote");
  /** @param {StoreCall} c */
  const registered = (c) => at(listOf(at(c.body, "register"))[0], "sha256");
  assert.deepEqual(promotes.map(registered), [A, B, C]);
  for (const p of promotes) {
    const f = provOf(p);
    assert.ok(num(at(f, "bytes")) <= PROV_EMBED_MAX, `${at(f, "bytes")} bytes embedded`);
    assert.ok(utf8(str(at(f, "text"))) <= INLINE_MAX, "under what promotion takes inline");
    assert.equal(at(f, "bytes"), utf8(str(at(f, "text"))), "the file states its own length");
    const d = firstDocumentOf(f);
    assert.deepEqual([at(d, "reading"), at(d, "text_units"), at(at(d, "capture"), "sha256")], [undefined, undefined, registered(p)], "no reading embedded");
  }
  assert.deepEqual(listOf(at(r.json, "promoted")).map((x) => at(x, "sha256")), [A, B, C]);
  assert.deepEqual(Object.keys(obj(listOf(at(r.json, "promoted"))[0])).sort(), ["bundleId", "sha256"]);
  assert.deepEqual(at(r.json, "not_promoted"), []);
  /* the readings that were left out follow: the archive's own and the first member's, each asked of `readHeld` (its digest has no home yet) and written down as owed;
     the second member carried none, and since G162 (R134, K4980) every member the door filed is followed, so it is followed too */
  const follows = /** @param {string} route */ (route) => w.env.calls.filter((c) => c.route === route).map((c) => c.params.sha256 ?? c.params.sha);
  assert.deepEqual(follows("readheldfor").sort(), [A, B, C].sort());
  assert.deepEqual(follows("pendingadd").sort(), [A, B, C].sort());
  /* control: a reading that fits stays in the file, the indent unchanged */
  const small = archiveWorld(archiveOf([readingOf(2000), readingOf(2000), {}]));
  const s = await call(small.env, { op: "acquire", token: small.S.ann, method: "POST", hooks: small.hooks, body: {} });
  assert.equal(s.status, 200, s.text.slice(0, 300));
  const kept = small.env.calls.filter((c) => c.route === "promote")
    .map((p) => /** @type {[StoreCall, Json | undefined]} */ ([p, firstDocumentOf(provOf(p))])).filter(([, d]) => at(d, "text_units"));
  assert.equal(kept.length, 2, "the archive's and the first member's readings are embedded");
  for (const [p, d] of kept) {
    assert.equal(str(at(listOf(at(d, "text_units"))[0], "text")).length, 2000, "the reading that fits is embedded");
    assert.equal(at(provOf(p), "text"), JSON.stringify({ documents: [d] }, null, 2));
  }
  /* G162 (R134, K4980): every member filed is followed, so the two members are, though their readings were embedded; the archive's own document, whose reading was not dropped, is not */
  const followed = small.env.calls.filter((c) => c.route === "readheldfor" || c.route === "pendingadd").map((c) => c.params.sha256 ?? c.params.sha);
  assert.deepEqual([...new Set(followed)].sort(), [B, C].sort(), "the members are followed, the archive's own document is not");
});

test("R58 (G43): a document that carries no reading, or only a large field that is not a reading, is filed whole; `promoteArchive` hands back only the documents it filed without their reading (`onDropped`), after a promotion that stood", async () => {
  const stub = {
    /** @param {Request} req */
    async fetch(req) {
      const u = new URL(req.url);
      if (u.pathname === "/allocid") return reply({ ok: true, result: { id: `INFO-2026-${Math.floor(Math.random() * 9000 + 1000)}` } });
      /* the door's own request to its store (R2: its own channel), read as the JSON it sends */
      return reply({ ok: true, result: { ok: true, bundleId: at(/** @type {Json} the door's own request body */ (await req.json()), "bundleId") } });
    } };
  const plain = doc(S("d"), { note: "n".repeat(INLINE_MAX - 70000) });   /* large but not a reading: nothing to drop, filed as it is */
  const dropped = [];
  const done = await promoteArchive({ stub, doAnswer: M.doAnswer, docs: [plain, doc(S("e"), readingOf(INLINE_MAX))], archiveSha: S("a"), who: { author: "ann" }, onDropped: (e) => dropped.push(e) });
  assert.deepEqual(done.promoted.map((x) => x.sha256), [S("d"), S("e")]);
  assert.deepEqual(dropped.map((e) => e.sha), [S("e")]);
  assert.equal(dropped[0].document.capture.sha256, S("e"));
  assert.equal(archiveDocuments("unpack", { ok: true, documents: [plain] }).length, 1);
});

test("R58 (G43; K4651): the bound is promotion's own: promotion's inline bound is 1,048,576 B and the door embeds at most 65,536 B less, so the rest of a bundle's provenance file always fits", () => {
  assert.equal(INLINE_MAX, 1048576);
  assert.equal(PROV_EMBED_MAX, 1048576 - 65536);
});

/* ---- the owed render's delivery (R124) over a real record: screens-intake's `promoteDocument`, the real extraction read ---- */
const screen = (ctx, who = { author: "ann", actorMemberId: "ann", actorIdentity: "member:ann", actorViewer: "member:ann" }) => ({
  now: () => Date.now(), digest: async (t) => hex(t), w: (k) => k, date: (d) => d,
  call: async (op, { query = {}, body } = {}) => (op === "allocid" ? { ok: true, ...recordOf(ctx).allocId(query.prefix, query.year) } : promotionOf(ctx).promote({ ...body, ...who })) });
/** @param {Uint8Array} bytes */
const csvDoc = (bytes) => ({ file: "snapshots/BUDGET.csv", locator: "https://example.org/BUDGET.csv", retrieved: "2026-10-23T00:00:00Z", profile: { format: { format: "csv" } },
  authority_state: "undetermined", authority_basis: "fetched", origin: { kind: "named_request" },
  capture: { sha256: hex(bytes), bytes: bytes.length, content_type: "text/csv", method: "fetch", grade: "C", actor_class: "member", encoding: "binary" } });
/* the 1 MiB CSV of the walker's case: a header and many two-column rows, the last holding LASTROWMARK */
const oneMegCsv = () => {
  const rows = ["id,amount"];
  for (let i = 0; rows.join("\n").length < 1048576 - 40; i++) rows.push(`${i},${(i * 7919) % 100003}`);
  rows.push("9999999,LASTROWMARK");
  return new TextEncoder().encode(rows.join("\n"));
};
async function owingCsv() {
  const r = await record();
  const shellBytes = new TextEncoder().encode(`<html><body>the shell ${Math.random()}</body></html>`);
  r.objects.set(`bio/captures/${hex(shellBytes)}`, shellBytes);
  const shell = { ...csvDoc(shellBytes), file: "shell.html", locator: "https://example.org/shell.html", profile: { format: { format: "html" } } };
  shell.capture.content_type = "text/html";
  const made = await CAPTURE_SCREEN.parts.promoteDocument(screen(r.ctx), { doc: shell, title: "The shell", locator: shell.locator, project: "" });
  assert.equal(made.refused, undefined, JSON.stringify(made).slice(0, 300));
  const session = `sess-${Math.random().toString(16).slice(2)}`;
  captureOf(r.ctx).saveCaptureSession({ session, locator: shell.locator, primarySha: shell.capture.sha256, primaryFile: shell.file, base: shell.locator,
    state: { opened_by: "ann", queue: [], render_pending: { body: {} } } });
  /** @type {URL[]} */
  const added = [];
  const env = { ...r.env, STORE: { idFromName: /** @param {string} n */ (n) => n, get: () => ({ fetch: /** @param {Request | string} req */ async (req) => { added.push(new URL(typeof req === "string" ? req : req.url)); return new Response(JSON.stringify({ ok: true, result: { ok: true } })); } }) } };
  return { ...r, session, env, added };
}

test("R124 (G43; K4651): an owed render of a 1 MiB CSV whose door reading is too large to embed is filed (not refused for its size), and its reading is made or owed, never left unread with no ledger row; the provenance file is under promotion's inline bound", async () => {
  const r = await owingCsv();
  const bytes = oneMegCsv();
  r.objects.set(`bio/captures/${hex(bytes)}`, bytes);
  const document = csvDoc(bytes);
  /* the door's read of it, as `readUploaded` makes it: the real extraction read, its reading and units on the document */
  const read = await extractionOf(r.ctx).read(document, { storeName: "bio", env: r.env });
  const withReading = { ...document, reading: read.reading, ...(read.text_units ? { text_units: read.text_units } : {}),
                        ...(read.text_units_over_bound ? { text_units_over_bound: read.text_units_over_bound } : {}) };
  const out = await deliverOwedRender({ ctx: r.ctx, env: r.env, storeName: "bio", answer: { ok: true, document: withReading }, session: r.session });
  assert.equal(out.ok, true, JSON.stringify(out).slice(0, 300));
  const prov = recordOf(r.ctx).readFile(str(out.bundleId), "data/provenance.json");
  assert.ok(prov && "text" in prov && typeof prov.text === "string", "the provenance file is stored inline");
  assert.ok(utf8(prov.text) <= INLINE_MAX, `provenance file ${utf8(prov.text)} B`);
  const reading = extractionOf(r.ctx).readingFor(document.capture.sha256, "class:admin");
  const found = "found" in reading && reading.found === true;
  const owed = r.added.some((u) => u.pathname === "/pendingadd" && u.searchParams.get("sha") === document.capture.sha256) || out.reading_pending === true;
  assert.ok(found || owed, "read now or owed to the ledger, never unread with no row");
});

test("R124 (G43 control): an owed render whose reading fits is filed with it embedded and followed by nothing", async () => {
  const r = await owingCsv();
  const bytes = new TextEncoder().encode("id,amount\n1,2\n3,LASTROWMARK\n");
  r.objects.set(`bio/captures/${hex(bytes)}`, bytes);
  const document = csvDoc(bytes);
  const read = await extractionOf(r.ctx).read(document, { storeName: "bio", env: r.env });
  const withReading = { ...document, reading: read.reading, ...(read.text_units ? { text_units: read.text_units } : {}) };
  const out = await deliverOwedRender({ ctx: r.ctx, env: r.env, storeName: "bio", answer: { ok: true, document: withReading }, session: r.session });
  assert.equal(out.ok, true, JSON.stringify(out).slice(0, 300));
  assert.equal(out.reading_pending, undefined);
  assert.equal(r.added.length, 0);
});
