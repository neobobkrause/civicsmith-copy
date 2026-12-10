/* R14 and R15 (T36; N707, N710, DEC-169 (4), K1892, K1913, K1929): a file held after a scan, and a security tool switched
   off, over the real `file-safety` (its R15 `scanFindings`, R16 holds, R27 `securityTools`, R29 tests, R31 events,
   R38 `findingKind`), the real `provenance` (`homeOf`, R14's home) and the real `membership`, on file-safety's own test
   world: members `m1`, `m2` and the administrator `boss`, a scripted scanner, the modules' clock moved by the test. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, pdf, sha } from "../file-safety/fixture.mjs";
import { findingKind } from "../../../src/file-safety/index.mjs";
import { fresh, reader, ofKind, sentences, texts, notHintFailures, JUDGMENT, dayOn } from "./fixture.mjs";
import { HINT_MARK, NOTICE_KINDS, SCAN_FINDINGS_MAX, SCAN_FINDINGS_DAYS, TOOL_EVENTS_MAX } from "../../../src/notice-producers/index.mjs";
import { WORDS } from "../ai-use/fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { NoticeProducersDeps, NoticeFills } from "../../../src/notice-producers/index.mjs" */
/** A page of file-safety R15's read, as R14 asks it. @typedef {{since: number, after: string | null, limit: number, viewer: string | null}} ScanAsked */
/** A page of file-safety R31's read, as R15 asks it. @typedef {{after: string | null, limit: number, viewer: string | null}} EventsAsked */
/** A note a stand-in answers: its instant, and whether it is held (absent: held). @typedef {{at: string, held?: boolean | undefined}} HeldNote */

/* `words.json`'s sentence of `key`, its placeholders filled (a key the file lacks fails here) */
/** @param {string} key @param {NoticeFills} [fills] */
const say = (key, fills = {}) => {
  const sentence = WORDS[key];
  assert.ok(typeof sentence === "string", `${key} is in words.json`);
  return sentence.replace(/\{([A-Za-z_]+)\}/g, (m, /** @type {string} */ k) => (k in fills ? String(fills[k]) : m));
};

const FOUND = "found", OFF = "security-tool-off", KIND = "scan-found";
const DAY = 86_400_000, WINDOW = SCAN_FINDINGS_DAYS * DAY;
const NAMES = { bad: "Xls.Downloader.Agent-917", other: "Pdf.Unheard.Variant-1" };

/* A world whose ClamAV finds `NAMES.bad` in the file tagged "bad", and two names in the one tagged "two". */
async function files() {
  const w = world({ scan: { clamav: (/** @type {string} */ s) => (s === sha(pdf(false, "bad")) ? { result: FOUND, findings: [NAMES.bad] }
    : s === sha(pdf(false, "two")) ? { result: FOUND, findings: [NAMES.bad, NAMES.other] } : { result: "clean" }) } });
  const bad = await w.capture(pdf(false, "bad"));
  const ok = await w.capture(pdf(false, "ok"));
  await w.fs.scanBatch({});
  w.exec(`CREATE TABLE IF NOT EXISTS duties (duty_id TEXT, obligor TEXT)`);   /* duties' table, empty (R5) */
  const n = fresh(w.host, { membership: w.membership, fileSafety: w.fs, provenance: w.prov });
  const { read } = reader(n);
  const items = (/** @type {string | null} */ member, kind = KIND) => ofKind(read(member, { now: w.clock.now }), kind);
  return { w, n, bad, ok, read, items };
}

test("R14: one FINDING scan-found per found note scanFindings answers, keyed by capture and note, to each active member who may see the capture and to nobody else", async () => {
  const { w, bad, items } = await files();
  const note = w.fs.scanFindings({ viewer: "member:m1" }).findings[0];
  assert.equal(note.captureSha, bad);
  for (const m of ["m1", "m2", "boss"]) {
    const got = items(m);
    assert.deepEqual(got.map((i) => i.id), [`FINDING::${KIND}::${bad}::${note.note_id}`], m);
    assert.equal(got[0]?.class, "FINDING");
    assert.equal(NOTICE_KINDS[KIND], "FINDING");
    assert.deepEqual(got[0]?.recipients, [m]);
  }
  /* a member no longer active, nobody, and a machine receive none */
  w.exec(`UPDATE members SET status='revoked' WHERE member_id='m2'`);
  assert.deepEqual(items("m2"), []);
  for (const m of [null, "nobody"]) assert.deepEqual(items(m), [], String(m));
  assert.deepEqual(ofKind(reader(fresh(w.host, { membership: w.membership, fileSafety: w.fs, provenance: w.prov }))
    .read("class:daemon", { viewer: "class:daemon", now: w.clock.now }), KIND), []);
  /* raised once per note: a later read answers the same key; a second note on another file is a second item */
  assert.deepEqual(items("m1").map((i) => i.id), items("m1").map((i) => i.id));
  const two = await w.capture(pdf(false, "two"));
  await w.fs.scanBatch({});
  assert.deepEqual(items("m1").map((i) => i.subject.capture), [bad, two]);
});

test("R14 R7: a finding on a capture the viewer may not see is no item and is not counted; its subject is the capture's home (provenance.homeOf)", async () => {
  const { w, bad, items, read } = await files();
  w.project("PROJ-1", "m1");
  w.home(bad, "INFO-P", { project: "PROJ-1" });
  assert.equal(w.prov.homeOf(bad)?.bundleId, "INFO-P");
  const mine = items("m1");
  assert.equal(mine.length, 1);
  const [it] = mine;
  assert.ok(it, "an item");
  assert.deepEqual(it.subject, { kind: "capture_home", id: "INFO-P", capture: bad, note: it.subject.note });
  assert.deepEqual(it.basis.home, "INFO-P");
  const theirs = read("m2", { now: w.clock.now });
  assert.deepEqual(ofKind(theirs, KIND), []);
  assert.deepEqual(theirs.facts.scan_found, { bound: SCAN_FINDINGS_MAX, days: SCAN_FINDINGS_DAYS, truncated: false }, "a bound and a flag, never a count");
  assert.ok(!texts(theirs).some((t) => t.includes(bad) || t.includes("INFO-P") || t.includes("PROJ-1")));
});

test("R14 R20: its summary and detail are queue.scan-found.summary and .detail: {document} the file's name, {engine} the engine, {names} the finding names, {meanings} each in findingKind's words, {date} the note's local day by date.daymonth; the file held, the safe view open, the release rule; it names no member and is no hint", async () => {
  const { w, items } = await files();
  const two = await w.capture(pdf(false, "two"));
  await w.fs.scanBatch({});
  w.home(two, "INFO-T");                                      /* held in a document titled "t" (the fixture's title) */
  const it = items("m1").find((i) => i.subject.capture === two);
  assert.ok(it, "the item on the file with two names");
  const d = new Date(w.clock.now);
  const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const fills = { document: "t", engine: "clamav",
                  names: `${NAMES.bad}, ${NAMES.other}`,
                  meanings: [NAMES.bad, NAMES.other].map((n) => `${n}: ${findingKind(n).words.replace(/\.$/, "")}`).join("; "),
                  date: say("date.daymonth", { day: String(d.getUTCDate()), month: say(`date.month.${months[d.getUTCMonth()]}`) }) };
  assert.equal(it.summary_key, "queue.scan-found.summary");
  assert.equal(it.detail_key, "queue.scan-found.detail");
  assert.deepEqual(it.fills, fills);
  assert.equal(it.summary, say("queue.scan-found.summary", fills));
  assert.equal(it.detail, say("queue.scan-found.detail", fills));
  assert.ok(!/\{/.test(it.summary + it.detail), "every placeholder filled");
  assert.doesNotMatch(it.detail, /\.\./, "no meaning's own full stop doubled");
  assert.ok(it.detail.includes(word("file-safety.civicsmith_plain_description")), "a name no row explains says so");
  assert.match(it.detail, /its safe view stays open, and the original opens again only when two members each release the hold with a reason, or when a second, different scanner finds it clean\. The machine never can\.$/);
  assert.deepEqual(it.basis.findings.map((/** @type {{name: string, threat_kind: string}} */ k) => [k.name, k.threat_kind]), [[NAMES.bad, "Downloader"], [NAMES.other, "Unheard"]]);
  /* control: one name is its words alone, not named before them */
  const one = items("m1").find((i) => i.subject.capture !== two);
  const oneFills = one?.fills;
  assert.ok(one && oneFills, "the item on the file with one name, and its fills");
  assert.equal(oneFills.meanings, findingKind(NAMES.bad).words.replace(/\.$/, ""));
  assert.equal(oneFills.document, one.subject.capture, "control: a file held in no document is named by its capture");
  for (const s of [...sentences(it), ...texts(it.basis), ...texts(it.fills)]) for (const m of ["m1", "m2", "boss", "member:"]) assert.ok(!s.includes(m), `${m} in ${s}`);
  assert.deepEqual(notHintFailures(it, HINT_MARK), []);
  assert.equal("label" in it, false, "a scanner's verdict, not the machine's noticing");
  for (const s of sentences(it)) assert.doesNotMatch(s, JUDGMENT, s);
});

/* A stand-in `scanFindings` in file-safety R15's shape over `notes` (each `{at}`, oldest first): `since` keeps the notes at
   or after it, `after` is the last note answered, `cursor` the last answered while more follow and null at the end. */
/** @param {{readonly fs: object}} w @param {HeldNote[]} notes @param {ScanAsked[]} asked */
function standIn(w, notes, asked) {
  return { ...w.fs, securityToolEvents: () => ({ ok: true, events: [], cursor: null, truncated: false }),
    scanFindings: (/** @type {ScanAsked} */ { since, after, limit, viewer }) => {
      asked.push({ since, after, limit, viewer });
      const lo = typeof since === "number" ? since : Date.parse(since);
      const rows = notes.map((n, k) => ({ ...n, k })).filter((n) => n.k > (after === null || after === undefined ? -1 : Number(after)) && Date.parse(n.at) >= lo);
      const page = rows.slice(0, limit), more = rows.length > limit, last = page[page.length - 1];
      if (more && !last) throw new TypeError("a page of none while more follow");
      return { ok: true, findings: page.map((n) => ({ captureSha: "a".repeat(64), note_id: `FSN-${n.k}`, tool: "clamav", engine: "clamav",
        findings: [NAMES.bad], at: n.at, held: n.held ?? true })), cursor: more && last ? String(last.k) : null, truncated: more };
    } };
}

test("R14 (T37): scanFindings is read with since the instant 90 days before the call, from the first page, following cursor while truncated, to at most 1,000 findings in pages of at most 200, as the viewer; facts name the bound and truncated", async () => {
  const { w } = await files();
  const now = w.clock.now, inside = new Date(now - DAY).toISOString();
  const over = (/** @type {number} */ total) => {
    /** @type {ScanAsked[]} */
    const asked = [];
    const notes = Array.from({ length: total }, () => ({ at: inside }));
    const r = reader(fresh(w.host, { membership: w.membership, fileSafety: standIn(w, notes, asked), provenance: w.prov })).read("m1", { now });
    return { r, asked };
  };
  const at = over(SCAN_FINDINGS_MAX);
  assert.equal(ofKind(at.r, KIND).length, SCAN_FINDINGS_MAX);
  assert.deepEqual(at.r.facts.scan_found, { bound: SCAN_FINDINGS_MAX, days: SCAN_FINDINGS_DAYS, truncated: false });
  const past = over(SCAN_FINDINGS_MAX + 1);
  assert.equal(ofKind(past.r, KIND).length, SCAN_FINDINGS_MAX);
  assert.deepEqual(past.r.facts.scan_found, { bound: SCAN_FINDINGS_MAX, days: SCAN_FINDINGS_DAYS, truncated: true });
  for (const { asked } of [at, past]) {
    assert.ok(asked.every((a) => a.limit <= 200 && a.viewer === "member:m1" && a.since === now - WINDOW), "since, the window's start, on every page");
    assert.equal(asked[0]?.after, null, "from the first page");
    for (let k = 1; k < asked.length; k++) assert.equal(asked[k]?.after, String(200 * k - 1), "following cursor");
    assert.equal(asked.reduce((n, a) => n + a.limit, 0), SCAN_FINDINGS_MAX);
  }
  /* a short window: one page, cursor null at its end (file-safety R15), and nothing more asked */
  const one = over(3);
  assert.equal(one.asked.length, 1);
  assert.deepEqual(one.r.facts.scan_found, { bound: SCAN_FINDINGS_MAX, days: SCAN_FINDINGS_DAYS, truncated: false });
});

test("R14 (T37): every read starts again from since, never from a cursor kept between reads, so a finding older than the window is never read and never uses up the bound", async () => {
  const { w } = await files();
  const now = w.clock.now;
  const old = Array.from({ length: SCAN_FINDINGS_MAX + 500 }, (_, k) => ({ at: new Date(now - WINDOW - (k + 1) * 1000).toISOString() }))
    .reverse();
  const recent = Array.from({ length: 5 }, (_, k) => ({ at: new Date(now - WINDOW + (k + 1) * 1000).toISOString() }));
  /** @type {ScanAsked[]} */
  const asked = [];
  const n = fresh(w.host, { membership: w.membership, fileSafety: standIn(w, [...old, ...recent], asked), provenance: w.prov });
  const first = reader(n).read("m1", { now });
  assert.deepEqual(ofKind(first, KIND).map((i) => i.subject.note), recent.map((_, k) => `FSN-${old.length + k}`));
  assert.equal(first.facts.scan_found.truncated, false, "1,500 older findings use none of the bound");
  /* a second read asks again from the first page with the same window, not from the first read's cursor */
  asked.length = 0;
  const second = reader(n).read("m1", { now });
  assert.deepEqual(asked.map((a) => [a.after, a.since]), [[null, now - WINDOW]]);
  assert.deepEqual(ofKind(second, KIND).map((i) => i.id), ofKind(first, KIND).map((i) => i.id));
  /* over the real file-safety: the note found at T0 is answered until it leaves the window, then not read at all */
  const items = (/** @type {number} */ at) => ofKind(reader(fresh(w.host, { membership: w.membership, fileSafety: w.fs, provenance: w.prov })).read("m1", { now: at }), KIND);
  assert.equal(items(now + WINDOW).length, 1, "at the window's edge, still read");
  assert.deepEqual(items(now + WINDOW + 1000), [], "past the window: never read");
});

test("R14 R1: a scanFindings or homeOf that throws or refuses contributes no item and is named in facts.failed; the read writes nothing", async () => {
  const { w } = await files();
  const boom = () => { throw new Error("down"); };
  const run = (/** @type {NoticeProducersDeps} */ deps) => reader(fresh(w.host, { membership: w.membership, fileSafety: w.fs, provenance: w.prov, ...deps })).read("m1", { now: w.clock.now });
  /** @type {[NoticeProducersDeps, string][]} */
  const failing = [[{ fileSafety: { ...w.fs, scanFindings: boom, securityToolEvents: w.fs.securityToolEvents.bind(w.fs) } }, "file-safety"],
                   [{ fileSafety: { scanFindings: () => ({ ok: false, code: "X" }), securityToolEvents: () => ({ ok: true, events: [], truncated: false }) } }, "file-safety"],
                   [{ fileSafety: { scanFindings: () => ({ ok: true, findings: [], cursor: null, truncated: false, since_invalid: true }), securityToolEvents: () => ({ ok: true, events: [], truncated: false }) } }, "file-safety"],
                   [{ provenance: { homeOf: boom } }, "provenance"]];
  for (const [deps, name] of failing) {
    const r = run(deps);
    assert.deepEqual(ofKind(r, KIND), [], name);
    assert.ok(r.facts.failed.includes(name), name);
  }
  const before = w.tables(), rows = w.exec(`SELECT * FROM members`);
  assert.equal(ofKind(run({}), KIND).length, 1);
  assert.deepEqual(w.tables(), before);
  assert.deepEqual(w.exec(`SELECT * FROM members`), rows);
});

/* ------------------------------------------------------------------ R15 */

/* A tool on routine use that answers PRIVATE_MODE_NOT_HONOURED on the next scan (switched off, file-safety R31). */
async function tools() {
  let honour = false;
  const w = world({ scan: { provider: { "metadefender-core": () => (honour ? [{ engine: "avira", result: "clean" }] : { code: "PRIVATE_MODE_NOT_HONOURED" }) } } });
  const id = await w.tool("metadefender-core", { use: "routine", config: { host: "md.example.org" } });
  const file = await w.capture(pdf(false, "pm"));
  w.tick(1000);
  await w.fs.scanBatch({});
  w.exec(`CREATE TABLE IF NOT EXISTS duties (duty_id TEXT, obligor TEXT)`);   /* duties' table, empty (R5) */
  const n = fresh(w.host, { membership: w.membership, fileSafety: w.fs, provenance: w.prov });
  const { read } = reader(n);
  const items = (/** @type {string | null} */ member) => ofKind(read(member, { now: w.clock.now }), OFF);
  return { w, id, file, read, items, honour: (/** @type {boolean} */ v) => { honour = v; } };
}

test("R15: one FINDING security-tool-off per event that switched a tool off, keyed by tool and instant, to each active administrator and to nobody else", async () => {
  const { w, id, items } = await tools();
  const ev = w.fs.securityToolEvents({ viewer: "member:boss" }).events.find((/** @type {{event: string}} */ e) => e.event === "switched_off");
  const got = items("boss");
  assert.deepEqual(got.map((i) => i.id), [`FINDING::${OFF}::${id}::${ev.at}`]);
  assert.equal(got[0]?.class, "FINDING");
  assert.equal(NOTICE_KINDS[OFF], "FINDING");
  assert.deepEqual(got[0]?.recipients, ["boss"]);
  assert.deepEqual(got[0]?.subject, { kind: "civicsmith", id: null, tool: id, provider: "metadefender-core" });
  assert.deepEqual(got[0]?.case.ancestors, [], "the team's Civicsmith, no bundle");
  for (const m of ["m1", "m2", null]) assert.deepEqual(items(m), [], String(m));
  w.exec(`UPDATE members SET status='revoked' WHERE member_id='boss'`);
  assert.deepEqual(items("boss"), [], "an administrator no longer active");
});

test("R15 R20: its summary and detail are queue.security-tool-off.summary and .detail, {tool} the tool named: that it was switched off for not confirming its private mode, and that it stays off until an administrator tests it again; no file and no member", async () => {
  const { id, file, items } = await tools();
  const [it] = items("boss");
  assert.ok(it, "an item");
  const fills = { tool: `metadefender-core (${id})` };
  assert.equal(it.summary_key, "queue.security-tool-off.summary");
  assert.equal(it.detail_key, "queue.security-tool-off.detail");
  assert.deepEqual(it.fills, fills);
  assert.equal(it.summary, say("queue.security-tool-off.summary", fills));
  assert.equal(it.detail, say("queue.security-tool-off.detail", fills));
  for (const t of [...sentences(it), ...texts(it.subject), ...texts(it.basis), ...texts(it.fills)]) {
    assert.ok(!t.includes(file.slice(0, 12)), `a file in ${t}`);
    for (const m of ["m1", "m2", "boss", "member:"]) assert.ok(!t.includes(m), `${m} in ${t}`);
  }
  assert.deepEqual(notHintFailures(it, HINT_MARK), []);
});

test("R15: raised once per event; it leaves when the tool is on again, and a later switch raises a fresh one", async () => {
  const { w, id, items, honour } = await tools();
  const first = items("boss").map((i) => i.id);
  assert.deepEqual(items("boss").map((i) => i.id), first, "the same key on every read");
  w.tick(60_000);
  assert.equal((await w.fs.securityToolTest({ toolId: id, by: "boss" })).state, "on");
  assert.deepEqual(items("boss"), [], "on again: it leaves");
  /* off once more: the earlier event stays covered by the test that passed after it; the new one is a fresh item */
  w.tick(60_000);
  await w.capture(pdf(false, "pm2"));
  await w.fs.scanBatch({});
  const again = items("boss");
  assert.equal(again.length, 1);
  assert.notDeepEqual(again.map((i) => i.id), first);
  /* a tool tested on whose events the read did not reach is on in securityTools: no item */
  honour(true);
  const n = fresh(w.host, { membership: w.membership, provenance: w.prov, fileSafety: { scanFindings: w.fs.scanFindings.bind(w.fs),
    securityToolEvents: (/** @type {EventsAsked} */ a) => w.fs.securityToolEvents(a),
    securityTools: (/** @type {{viewer: string | null}} */ a) => { const t = w.fs.securityTools(a); return { ...t, tools: t.tools.map((/** @type {object} */ x) => ({ ...x, state: "on" })) }; } } });
  assert.deepEqual(ofKind(reader(n).read("boss", { now: w.clock.now }), OFF), []);
});

test("R15: securityToolEvents is followed by its cursor to at most 1,000 events under the administrator's own viewer, facts naming the bound and truncated", async () => {
  const { w, id } = await tools();
  const over = (/** @type {number} */ total) => {
    /** @type {EventsAsked[]} */
    const asked = [];
    const fileSafety = { scanFindings: () => ({ ok: true, findings: [], cursor: null, truncated: false }),
      securityTools: (/** @type {{viewer: string | null}} */ a) => w.fs.securityTools(a),
      securityToolEvents: (/** @type {EventsAsked} */ { after, limit, viewer }) => {
        asked.push({ after, limit, viewer });
        const from = after === null ? 0 : Number(after);
        const page = Array.from({ length: Math.max(0, Math.min(limit, total - from)) }, (_, k) => ({ tool_id: id, event: "switched_off",
          at: new Date(Date.parse("2026-10-08T00:00:00Z") + (from + k) * 1000).toISOString() }));
        return { ok: true, events: page, cursor: String(from + page.length), truncated: from + page.length < total };
      } };
    const r = reader(fresh(w.host, { membership: w.membership, fileSafety, provenance: w.prov })).read("boss", { now: w.clock.now });
    return { r, asked };
  };
  const at = over(TOOL_EVENTS_MAX);
  assert.equal(ofKind(at.r, OFF).length, TOOL_EVENTS_MAX);
  assert.deepEqual(at.r.facts.security_tool_off, { bound: TOOL_EVENTS_MAX, truncated: false });
  const past = over(TOOL_EVENTS_MAX + 1);
  assert.equal(ofKind(past.r, OFF).length, TOOL_EVENTS_MAX);
  assert.deepEqual(past.r.facts.security_tool_off, { bound: TOOL_EVENTS_MAX, truncated: true });
  assert.ok(past.asked.every((a) => a.limit <= 200 && a.viewer === "member:boss"));
});

test("R15 R1: a read that refuses or throws contributes no item and is named in facts.failed; a member who is no administrator never asks; the read writes nothing", async () => {
  const { w, read } = await tools();
  const boom = () => { throw new Error("down"); };
  const scan = { scanFindings: () => ({ ok: true, findings: [], cursor: null, truncated: false }) };
  for (const fileSafety of [{ ...scan, securityToolEvents: boom }, { ...scan, securityToolEvents: () => ({ ok: false, code: "NOT_AN_ADMIN" }) },
                            { ...scan, securityToolEvents: (/** @type {EventsAsked} */ a) => w.fs.securityToolEvents(a), securityTools: boom }]) {
    const r = reader(fresh(w.host, { membership: w.membership, fileSafety, provenance: w.prov })).read("boss", { now: w.clock.now });
    assert.deepEqual(ofKind(r, OFF), []);
    assert.deepEqual(r.facts.failed, ["file-safety"]);
  }
  const quiet = reader(fresh(w.host, { membership: w.membership, provenance: w.prov, fileSafety: { ...scan, securityToolEvents: boom, securityTools: boom } }))
    .read("m1", { now: w.clock.now });
  assert.deepEqual(quiet.facts.failed, []);
  const before = w.tables();
  assert.equal(ofKind(read("boss", { now: w.clock.now }), OFF).length, 1);
  assert.deepEqual(w.tables(), before);
});

test("R14 (T37, N771, K2155): it leaves when its recipient disposes of it (the same key on every read while its hold is open) or when scanFindings answers held false, read in the same synchronous call; an item past the window is no longer answered: the window is the item's life (K2238)", async () => {
  const { w, bad, items } = await files();
  const before = items("m1").map((i) => i.id);
  assert.equal(before.length, 1);
  assert.equal(w.fs.scanFindings({ viewer: "member:m1" }).findings[0].held, true);
  /* one member's release leaves the hold open (pending a second): the item stays, the same key */
  assert.equal(w.fs.releaseScanHold({ captureSha: bad, by: "m1", reason: "read it" }).state, "pending_second");
  assert.deepEqual(items("m1").map((i) => i.id), before, "the hold still open: the same key, for queue's disposal");
  /* a second member's release: no open hold covers the finding, so the item leaves, for every recipient */
  assert.equal(w.fs.releaseScanHold({ captureSha: bad, by: "member:m2", reason: "a false match" }).state, "released");
  for (const m of ["m1", "m2", "boss"]) assert.deepEqual(items(m), [], m);
  /* a stand-in answering the same note held true, then false, inside the window: present, then gone */
  const now = w.clock.now;
  /** @type {[boolean | undefined, number][]} */
  const heldCases = [[true, 1], [false, 0], [undefined, 1]];
  for (const [held, n] of heldCases) {
    const r = reader(fresh(w.host, { membership: w.membership, provenance: w.prov,
      fileSafety: standIn(w, [{ at: new Date(now - DAY).toISOString(), held }], []) })).read("m1", { now });
    assert.equal(ofKind(r, KIND).length, n, `held ${held}`);
  }
});

test("R14 R20: {date} is the note's local day in the profile's zone, never the UTC day, and names its year when not in the current local year (date.daymonthyear); control: this year's names none", async () => {
  const { w } = await files();
  /** @type {ScanAsked[]} */
  const asked = [];
  const notes = [{ at: "2026-01-01T02:00:00Z" }, { at: "2025-12-31T12:00:00Z" }];
  const read = (/** @type {string} */ zone, /** @type {number} */ now) => ofKind(reader(fresh(w.host, { membership: w.membership, fileSafety: standIn(w, notes, asked), provenance: w.prov,
    view: () => ({ time_zone: { value: zone } }) })).read("m1", { now }), KIND).map((i) => i.fills?.date);
  const now = Date.parse("2026-02-01T12:00:00Z");
  assert.deepEqual(read("America/Halifax", now), [dayOn(31, "december", 2025), dayOn(31, "december", 2025)], "2 a.m. UTC on 1 January is 31 December in Halifax");
  assert.deepEqual(read("UTC", now), [dayOn(1, "january"), dayOn(31, "december", 2025)], "control: in UTC, the 1st, this year, no year named");
});

test("R26 (T51; N889; DEC-340) R14 and R15 write no day as ISO text: a note's day names its month and day by date.daymonth, and a tool's switch-off names no day at all", async () => {
  const { w } = await files();
  /** @type {ScanAsked[]} */
  const asked = [];
  const notes = [{ at: "2026-01-01T02:00:00Z" }];
  const [note] = ofKind(reader(fresh(w.host, { membership: w.membership, fileSafety: standIn(w, notes, asked), provenance: w.prov,
    view: () => ({ time_zone: { value: "UTC" } }) })).read("m1", { now: Date.parse("2026-02-01T12:00:00Z") }), KIND);
  assert.ok(note, "an item");
  assert.doesNotMatch(note.summary + note.detail, /\d{4}-\d{2}-\d{2}/, "no ISO day");
  assert.ok(note.detail.includes(dayOn(1, "january")), "the day by date.daymonth");
  const { items } = await tools();
  for (const it of items("boss")) assert.doesNotMatch(it.summary + it.detail, /\d{4}-\d{2}-\d{2}/, "no ISO day");
});
