/* extraction, T48-18 at the module's interface (N996 §5; K3101, K3195): R72's transcriber hands the paying account's
   service as `accounts` (`ai-accounts.accountFor`, its R7, R11), as `reading-pipeline` R31 names it, and this module
   passes the transcriber's answer to `tier4Extend` as given; through T48 a `transcription` handing `credentials` in its
   place is still read. Each refusal has its control (K874). `ai-accounts` sits in no `uses` of this module (its account
   service arrives only through R72's registration), so its answers are taken from its published fixtures (K5044), never
   hand-built here (R7, R11, R25: `NO_ACCOUNT`, row C-29.20). Each test names its ids. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, bundle, hold, withEntry, i2, noText, pageUnits, payingAccount } from "./fixture.mjs";
import { WORD } from "./words.mjs";
import { accountForResult, noAccount, keptAwayGroup, keptAwayProject, keptAwayUnreadable } from "../ai-accounts/fixtures.mjs";
/** @import { FreshStore, AccountQuestion, I2Text, TestEntry } from "./fixture.mjs" */
/** @import { Transcriber, PageTranscribeCall, Fields } from "../../../src/extraction/index.mjs" */
/** @import { Refusal, ServedAccount } from "../../../src/ai-accounts/index.mjs" */

/** The value, which the test expects present: a missing one fails the test here, as reading through it would. */
/** @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => { assert.ok(v != null); return v; };
/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => v !== null && typeof v === "object";
/** The `transcription` an op=pagetranscribe answer reports, which the test expects stated. @param {{body: Fields}} a @returns {Fields} */
const transcription = (a) => { const t = a.body.transcription; assert.ok(isFields(t)); return t; };
/** The account services a transcriber hands, by name. @typedef {{accounts?: Refusal | ServedAccount, credentials?: Refusal | ServedAccount}} Services */
/** What the stand-in's `transcribe` is asked: the pages, and what else the module sends. @typedef {{pages: number[], [member: string]: unknown}} TranscribeAsk */
/**
 * What the stand-in recorded, by service.
 * @typedef {{accounts: (AccountQuestion | null | undefined)[], credentials: (AccountQuestion | null | undefined)[], transcribe: TranscribeAsk[], keptAway: unknown[]}} TranscriberCalls
 */
/** @param {string} name @returns {name is "accounts" | "credentials"} */
const isService = (name) => name === "accounts" || name === "credentials";

/** @type {PageTranscribeCall} */
const member1 = { cls: "member", session: true, caps: ["contribute"], viewer: "class:admin", by: "member:m1" };
/* ai-accounts' real answers (its published fixtures, K5044): a member with no account, and one whose own key is served */
const NO_ACCOUNT = await noAccount();
const ACCOUNT = await accountForResult({ key: "k" });

/* The composition root's transcriber (plane R36's shape), deployable, handing each account service named in `services`
   (`accounts`, `credentials` or both), each recording what it was asked. */
/**
 * @param {Services} services
 * @param {{away?: Fields | null}} [options]
 * @returns {{t: Transcriber, calls: TranscriberCalls}}
 */
function transcriber(services, { away = null } = {}) {
  /** @type {TranscriberCalls} */
  const calls = { accounts: [], credentials: [], transcribe: [], keptAway: [] };
  /** @param {"accounts" | "credentials"} name */
  const service = (name) => ({ accountFor: payingAccount({ record: calls[name], answer: services[name] ?? null }) });
  /** @type {Transcriber} */
  const t = {
    deployable: () => true,
    keptAway: (q) => { calls.keptAway.push(q); return away; },
    transcription: ({ member, project, at }) => ({ member, project, at, act: `transcribe:t48:${at}`,
      ...Object.fromEntries(Object.keys(services).filter(isService).map(/** @returns {[string, {accountFor: (q: AccountQuestion | null | undefined) => Promise<Refusal | ServedAccount>}]} */ (name) => [name, service(name)])),
      useCheck: async () => null,
      /* store-assembly's real answer (R106): agent-worker's, with the pages asked, those sent and those owed; `unread` only when a page was refused (none is here) */
      // fixtures-contract: store-assembly transcribe-answer
      transcribe: async (/** @type {TranscribeAsk} */ q) => { calls.transcribe.push(q);
        return { ok: true, engine: "claude-test", version: "2026-01", pages: q.pages.map((p) => ({ page: p, text: `AI text of page ${p}` })),
                 asked: q.pages, sent: q.pages, owed: [] }; } }),
  };
  return { t, calls };
}
/** @type {(text: I2Text) => TestEntry} */
const pdf = (text) => ({ format: "pdf",
  detect: (b) => (b && new TextDecoder().decode(b.slice(0, 5)) === "%PDF-" ? { format: "pdf", confidence: "certain", signals: /** @type {string[]} */ ([]) } : null),
  structure: async () => ({ ok: true, text: structuredClone(text), pages: 3, notes: [] }) });
const SCAN = i2([{ page: 0, text: "Minutes of the meeting" }, { page: 1, text: "", undetermined: [noText(1)] },
                 { page: 2, text: "", undetermined: [noText(2)] }]);
/** @type {(w: FreshStore) => string} */
const writes = (w) => JSON.stringify([w.rows(`SELECT * FROM readings`), w.rows(`SELECT * FROM capture_text`),
                                      w.rows(`SELECT * FROM reading_history`), w.rows(`SELECT * FROM reading_text_source`)]);

/* A store holding a three-page scan's reading, with `services` registered as its transcriber; `run()` transcribes. */
/** @param {Services} services @param {{away?: Fields | null}} [opts] */
async function heldScan(services, opts = {}) {
  const w = fresh();
  bundle(w.s, "B-1");
  const d = await hold(w.evidence, "%PDF-1.7 " + Math.random());
  w.x.writeReading({ bundleId: "B-1", captureSha: d, reading: { content_type: "generic", reader_version: 1, found: false,
    entities: [], facts: {}, at: "2026-09-01T00:00:00Z", basis: "b", text_source: null, page_count: 3 }, textUnits: pageUnits(SCAN) });
  const tr = transcriber(services, opts);
  w.x.registerTranscriber("plane", tr.t);
  return { w, d, tr, run: () => withEntry(pdf(SCAN), () => w.x.pageTranscribe({ captureSha: d, ...member1 })) };
}
const ASKED = { member: "member:m1", act: { kind: "transcribe", member: "member:m1" } };

test("R72 R71 (T48, N996): a transcriber whose `accounts` refuses NO_ACCOUNT makes op=pagetranscribe answer that refusal as given, nothing sent or written; control: one whose `accounts` answers an account fills the asked pages", async () => {
  const { w, d, tr, run } = await heldScan({ accounts: NO_ACCOUNT });
  const before = writes(w);
  const r = await run();
  assert.equal(r.status, 403, "the door's status for a refusal that states none");
  assert.ok(!NO_ACCOUNT.ok, "ai-accounts' fixture answers its refusal");
  assert.deepEqual([r.body.ok, r.body.reason, r.body.code, r.body.check, r.body.translation, r.body.detail],
                   [false, "NO_ACCOUNT", "NO_ACCOUNT", "C-29.20", NO_ACCOUNT.translation, NO_ACCOUNT.detail]);
  assert.equal(r.body.says, WORD("transcribe.refused").replace("{reason}", NO_ACCOUNT.translation));
  assert.equal(r.body.transcription, undefined);
  assert.deepEqual(tr.calls.accounts, [ASKED], "the paying account was asked of `accounts`, for the act `transcribe`");
  assert.deepEqual(tr.calls.transcribe, [], "nothing was sent to the AI");
  assert.equal(writes(w), before, "nothing was written");

  /* control: the same transcriber whose `accounts` answers an account */
  const c = await heldScan({ accounts: ACCOUNT });
  const ok = await c.run();
  assert.equal(ok.status, 200);
  const done = transcription(ok);
  assert.deepEqual([done.performed, done.written, done.pages], [true, true, [1, 2]]);
  assert.deepEqual(c.tr.calls.accounts, [ASKED]);
  assert.deepEqual(c.tr.calls.transcribe.map((q) => [q.pages, q.capture_sha, q.account]), [[[1, 2], c.d, ACCOUNT]],
                   "the account `accounts` answered is the one handed to the AI");
  assert.equal(present(c.w.one(`SELECT text FROM capture_text WHERE capture_sha=? AND seq=2`, c.d)).text, "AI text of page 2");
});

test("R72 (T48, N996): through T48 a `transcription` handing `credentials` in place of `accounts` is still read: its refusal answered as given, nothing written; control: its account fills the asked pages", async () => {
  const { w, tr, run } = await heldScan({ credentials: NO_ACCOUNT });
  const before = writes(w);
  const r = await run();
  assert.deepEqual([r.status, r.body.code, r.body.check], [403, "NO_ACCOUNT", "C-29.20"]);
  assert.deepEqual([tr.calls.credentials, tr.calls.transcribe], [[ASKED], []]);
  assert.equal(writes(w), before);

  const c = await heldScan({ credentials: ACCOUNT });
  const ok = await c.run();
  assert.deepEqual([ok.status, transcription(ok).written, transcription(ok).pages], [200, true, [1, 2]]);
  assert.deepEqual(c.tr.calls.credentials, [ASKED]);
});

test("R72 (T48, N996): handed both, `accounts` is the paying account's service and `credentials` is never asked; control: `accounts` refusing is answered though `credentials` would serve", async () => {
  const a = await heldScan({ accounts: ACCOUNT, credentials: NO_ACCOUNT });
  const ok = await a.run();
  assert.deepEqual([ok.status, transcription(ok).written], [200, true]);
  assert.deepEqual([a.tr.calls.accounts.length, a.tr.calls.credentials.length], [1, 0]);

  const b = await heldScan({ accounts: NO_ACCOUNT, credentials: ACCOUNT });
  const before = writes(b.w);
  const r = await b.run();
  assert.deepEqual([r.status, r.body.code], [403, "NO_ACCOUNT"]);
  assert.deepEqual([b.tr.calls.accounts.length, b.tr.calls.credentials.length, b.tr.calls.transcribe.length], [1, 0, 0]);
  assert.equal(writes(b.w), before);
});

/* ai-accounts' keep-away refusals, from its published fixtures (K5044): R7's `AI_KEPT_AWAY` when the group's limit covers the use, R22's
   `PROJECT_AI_KEPT_AWAY` when the project's does, and R34's fail-closed `AI_KEPT_AWAY` (its row, `keep_away`'s three null) when the setting cannot be read. */
const KEPT = [
  (await keptAwayGroup({ use: "transcribe" })).aiKeptAway,
  (await keptAwayProject({ use: "transcribe" })).aiKeptAway,
  (await keptAwayUnreadable({ use: "transcribe" })).aiKeptAway,
];

test("R71 (T48; ai-accounts.aiKeptAway, its R7, R22, R34): each keep-away refusal the transcriber's keptAway answers is relayed as given, before any byte is read or account asked, saying transcribe.refused; control: keptAway answering null transcribes", async () => {
  for (const k of KEPT) {
    const { w, tr, run } = await heldScan({ accounts: ACCOUNT }, { away: k });
    const before = writes(w);
    const gets = () => w.evidence.calls.filter(([op]) => op === "get").length;
    const r = await run();
    assert.equal(r.status, 403, present(k).code);
    assert.deepEqual({ ...r.body, says: undefined }, { ...k, says: undefined }, "relayed as given, every field");
    assert.equal(r.body.says, WORD("transcribe.refused").replace("{reason}", present(k).translation));
    assert.deepEqual(tr.calls.keptAway, [{ project: null, use: "transcribe" }]);
    assert.deepEqual([gets(), tr.calls.accounts.length, tr.calls.transcribe.length], [0, 0, 0], "nothing read, asked or sent");
    assert.equal(writes(w), before);
  }
  const c = await heldScan({ accounts: ACCOUNT }, { away: null });
  const ok = await c.run();
  assert.deepEqual([ok.status, transcription(ok).written, c.tr.calls.keptAway.length], [200, true, 1]);
});
