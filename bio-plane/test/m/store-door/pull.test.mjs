/* store-door R7 (was control-plane R36's pull and its promotion; N364, DEC-78 item 1; DEC-88 (2), K1037): the store's
   pull, `pullAndFile` at the internal route `inboxpullfile`, pulls through the doorbell's `pullKnock` (doorbell R13; T42,
   N826: `doorbellOf(ctx)` handed as `deps.doorbell`) with `by` as stamped and promotes the pulled document as a new
   information bundle at collected in the same act; a knock already pulled whose capture no bundle holds is promoted by
   the next pull; the `pulled` resolve takes doorbell R3's reason. Driven at the
   record store's door over a real record (`record.mjs`) and through `pullAndFile` with the promotion controlled. Moved from
   control-plane's `inbox-door.test.mjs` and `doorbell.test.mjs` at the split (K1974); the Worker's routing and the `by`
   stamp stay control-plane's. */
import { test } from "node:test";
import assert from "node:assert/strict";
import "./harness.mjs";
import { staleBaseRefusal, promoteControlled } from "../promotion/fixtures.mjs";
import { homeOfWorld } from "../provenance/fixtures.mjs";
const { record: fixture } = await import("./record.mjs");
const P = await import("../../../src/store-door/pull.mjs");
const { doorbellOf, Doorbell, REASON_MAX, PULL_WITHIN_FAILED_DETAIL } = await import("../../../src/doorbell/index.mjs");
/* C-118.7 is the doorbell's alone, defined in its own table (its R21; since T43, K2609, K2726): no other module's table
   is read for it */
const { DOORBELL_CHECKS } = await import("../../../src/doorbell/checks.mjs");
const { captureOf } = await import("../../../src/capture/index.mjs");
const { provenanceOf } = await import("../../../src/provenance/index.mjs");
const { recordOf } = await import("../../../src/record-core/index.mjs");
const { extractionOf } = await import("../../../src/extraction/index.mjs");
const { promotionOf } = await import("../../../src/promotion/index.mjs");
/** @import { Json, JsonObject, JsonList, DoorReply } from "./harness.mjs" */
/** @import { TestHost } from "./record.mjs" */
/** @import { PullDeps, PullArgs, PullFileAnswer, PullFiled, PullBundle, PullPackage } from "../../../src/store-door/pull.mjs" */
/** @import { InboxItem, PullAsked, PullAnswer } from "../../../src/doorbell/index.mjs" */
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { InlineFile, BlobFile } from "../../../src/record-core/index.mjs" */
/** @import { HeldReading } from "../../../src/extraction/index.mjs" */
/** @import { DatabaseSync } from "node:sqlite" */

/* Readers of what the tests read back, each checking the shape the test already relies on: the door's answers (this
   module's own, parsed JSON), record-core's files, the pull's answers and the files this module's pull wrote. */
/** A JSON value the test reads member by member. @param {Json | undefined} v @returns {JsonObject} */
function obj(v) {
  assert.ok(v !== null && typeof v === "object" && !Array.isArray(v), `an object: ${JSON.stringify(v)}`);
  return v;
}
/** A JSON value the test reads as a list. @param {Json | undefined} v @returns {JsonList} */
function list(v) {
  assert.ok(Array.isArray(v), `a list: ${JSON.stringify(v)}`);
  return v;
}
/** A value the test reads as text. @param {unknown} v @returns {string} */
function str(v) {
  assert.ok(typeof v === "string", `a string: ${String(v)}`);
  return v;
}
/** The door's `result`. @param {DoorReply} reply @returns {JsonObject} */
const result = (reply) => obj(reply.json.result);
/** A knock the doorbell's route accepted, as the door answers it: its id, digest and size beside the rest.
 *  @typedef {JsonObject & {knockId: string, sha256: string, bytes: number}} Knocked */
/** @param {Json | undefined} v @returns {Knocked} */
function knocked(v) {
  const o = obj(v);
  const { knockId, sha256, bytes } = o;
  assert.ok(typeof knockId === "string" && typeof sha256 === "string" && typeof bytes === "number", `a knock: ${JSON.stringify(o).slice(0, 300)}`);
  return { ...o, knockId, sha256, bytes };
}
/** The bundle a door's pull answer names, its id the text the test reads.
 *  @typedef {JsonObject & {bundleId: string}} NamedBundle */
/** @param {JsonObject} answer @returns {NamedBundle} */
function bundleIn(answer) {
  const b = obj(answer.bundle);
  const { bundleId } = b;
  assert.ok(typeof bundleId === "string", `a bundle: ${JSON.stringify(b)}`);
  return { ...b, bundleId };
}
/** A file record-core holds inline: its text. @param {InlineFile | BlobFile | null} f @returns {string} */
function textOf(f) {
  assert.ok(f && "text" in f, "an inline file");
  return f.text;
}
/** A file record-core holds as a blob: its reference. @param {InlineFile | BlobFile | null} f @returns {string | null} */
function blobOf(f) {
  assert.ok(f && "blobSha" in f, "a blob");
  return f.blobSha;
}
/** A text file of the package the pull handed the promotion. @param {PullPackage} pkg @param {string} path @returns {string} */
function packageText(pkg, path) {
  const f = pkg.files.find((x) => x.path === path);
  assert.ok(f && "text" in f, `${path} inline`);
  return f.text;
}
/** A file this module's pull wrote (`filing`: `bundle.md`'s title, `data/provenance.json`), decoded as the JSON it wrote.
 *  @param {string} text @returns {Json} */
const jsonOf = (text) => /** @type {Json} this module's own file, written by its pull as JSON */ (JSON.parse(text));
/** The first provenance document of a `data/provenance.json` the pull wrote. @param {string} text @returns {JsonObject} */
const firstDocument = (text) => obj(list(obj(jsonOf(text)).documents)[0]);
/** The last of a list the test relies on being non-empty. @template T @param {T[]} xs @returns {T} */
function lastOf(xs) {
  const x = xs.at(-1);
  assert.ok(x !== undefined, "a last one");
  return x;
}
/** A pull the test relies on having been filed: the doorbell's accepted pull with the door's `bundle` beside it.
 *  @param {PullFileAnswer} a @returns {PullFiled} */
function accepted(a) {
  assert.ok(a.ok === true && "bundle" in a, JSON.stringify(a).slice(0, 300));
  return a;
}
/** The bundle a filed pull names, as the test relies on its being there. @param {PullFiled} a @returns {PullBundle} */
function bundleOf(a) {
  assert.ok(a.bundle, JSON.stringify(a).slice(0, 300));
  return a.bundle;
}
/** What a refused pull's answer is read for here: each member a refusal of the doorbell's, the promotion's or the door's
 *  may carry, as the answer holds it (absent, undefined).
 *  @typedef {{ok: boolean, reason: unknown, status: unknown, knockId: unknown, detail: unknown}} RefusalRead */
/** @param {PullFileAnswer} a @returns {RefusalRead} */
const refusalRead = (a) => ({ ok: a.ok, reason: "reason" in a ? a.reason : undefined, status: "status" in a ? a.status : undefined,
                              knockId: "knockId" in a ? a.knockId : undefined, detail: "detail" in a ? a.detail : undefined });
/** The holder an accepted pull names, as the answer holds it (absent, undefined). @param {PullFiled} a @returns {unknown} */
const holderOf = (a) => ("holder" in a ? a.holder : undefined);

const SESSION = "by=ann&identity=member:ann&viewer=member:ann";
async function record() {
  const r = await fixture();
  /** @param {string} [text] @param {{now?: number}} [extra] @returns {Promise<Knocked>} */
  const knock = async (text = "material for the group", extra = {}) =>
    knocked((await r.go("knock?source=203.0.113.9", "POST", { content: text, note: "please look", contact: "knocker@example.org", now: Date.now(), ...extra })).json.result);
  /** @param {string} knockId @returns {InboxItem} */
  const state = (knockId) => {
    const got = doorbellOf(r.ctx).inboxGet(knockId);
    assert.ok(got.ok, JSON.stringify(got));
    return got.item;
  };
  /** @param {string} knockId @param {string} sha */
  const held = (knockId, sha) => {
    const k = state(knockId);
    return { status: k.status, capture_sha: k.capture_sha ?? null, pulled_by: k.pulled_by ?? null,
             resolve_reason: k.resolve_reason ?? null, receipt: provenanceOf(r.ctx).registerHolds({ sha }).acquired,
             home: provenanceOf(r.ctx).homeOf(sha)?.bundleId ?? null, bundles: recordOf(r.ctx).listBundles().ids.length };
  };
  return { ...r, knock, state, held };
}
const UNTOUCHED = { status: "new", capture_sha: null, pulled_by: null, resolve_reason: null, receipt: false, home: null, bundles: 0 };
/* What doorbell R3 refuses: absent, not a string, blank, over REASON_MAX code points. */
const REASONLESS = [undefined, null, 7, "", "   \n\t", "x".repeat(REASON_MAX + 1)];
/** What `heldOf` reads of a record: its host, and a knock's row. @typedef {{readonly ctx: TestHost, readonly state: (knockId: string) => InboxItem}} KnockWorld */
/* What the record holds of a knock's pull: the knock's row, its receipt, and a bundle holding its capture. */
/** @param {KnockWorld} r @param {string} knockId @param {string} sha */
const heldOf = (r, knockId, sha) => {
  const k = r.state(knockId);
  return { status: k.status, capture_sha: k.capture_sha ?? null, pulled_by: k.pulled_by ?? null,
           receipt: provenanceOf(r.ctx).registerHolds({ sha }).acquired, home: provenanceOf(r.ctx).homeOf(sha) };
};

test("R7 (doorbell R3, C-118.7; DEC-88 (2), K1037): the `pulled` resolve at the record store's door refuses a reason absent, not a string, blank or over 2,000 characters RESOLVE_NO_REASON at 400 with the doorbell's row (its R21, C-118.7 defined in its own table alone; K2726), and nothing is written — the knock still new, no receipt, no capture, no bundle (negative control: 2,000 characters is a reason)", async () => {
  const r = await record();
  const k = await r.knock();
  assert.deepEqual(r.held(k.knockId, k.sha256), UNTOUCHED);
  const row = DOORBELL_CHECKS.RESOLVE_NO_REASON;
  for (const reason of REASONLESS) {
    const a = await r.go(`inboxpullfile?${SESSION}&resolve=pulled`, "POST",
                         { knockId: k.knockId, status: "pulled", ...(reason === undefined ? {} : { reason }) });
    const x = result(a);
    assert.deepEqual([a.status, a.json.ok, x.ok, x.reason, x.code, x.check, x.translation, x.status],
                     [200, true, false, "RESOLVE_NO_REASON", "RESOLVE_NO_REASON", row.check, row.translation, 400], String(reason).slice(0, 20));
    assert.equal(row.check, "C-118.7");
    assert.deepEqual(r.held(k.knockId, k.sha256), UNTOUCHED, `nothing written for ${JSON.stringify(reason)?.slice(0, 20)}`);
  }
  /* a knock no knock answers to is refused first (the doorbell's order), with nothing written */
  const none = await r.go(`inboxpullfile?${SESSION}&resolve=pulled`, "POST", { knockId: "KNOCK-none", status: "pulled" });
  assert.equal(result(none).reason, "NO_SUCH_KNOCK");
  /* negative control: exactly REASON_MAX code points is admitted */
  const max = "é".repeat(REASON_MAX);
  const ok = await r.go(`inboxpullfile?${SESSION}&resolve=pulled`, "POST", { knockId: k.knockId, status: "pulled", reason: max });
  assert.equal(result(ok).ok, true, JSON.stringify(ok.json).slice(0, 300));
  assert.equal(r.held(k.knockId, k.sha256).status, "pulled");
});

test("R7 (doorbell R3, R13; DEC-88 (2), K1037): a reasoned `pulled` resolve is the pull with its promotion — the knock pulled by the member, its receipt, one new information bundle at collected holding the capture, the puller its author; `op=inboxpull` asked directly takes no reason, whatever its body carries", async () => {
  const r = await record();
  const k = await r.knock("the minutes they did not publish");
  const a = await r.go(`inboxpullfile?${SESSION}&resolve=pulled`, "POST",
                       { knockId: k.knockId, status: "pulled", reason: "this is the agenda packet we asked for" });
  const x = result(a);
  assert.deepEqual([x.ok, x.existed], [true, false], JSON.stringify(a.json).slice(0, 300));
  assert.match(bundleIn(x).bundleId, /^INFO-\d{4}-0001-doorbell-knock$/);
  const { resolve_reason: _recorded, ...held } = r.held(k.knockId, k.sha256);   /* the row's reason: the test below */
  assert.deepEqual(held, { status: "pulled", capture_sha: k.sha256, pulled_by: "ann", receipt: true, home: bundleIn(x).bundleId, bundles: 1 });
  const head = recordOf(r.ctx).head(bundleIn(x).bundleId);
  assert.ok(head, "the bundle is held");
  assert.deepEqual([head.type, head.currentState], ["information", "collected"]);
  assert.match(textOf(recordOf(r.ctx).readFile(bundleIn(x).bundleId, "bundle.md")), / \| Collected \| ann$/m);
  /* the direct pull: no resolve stamp, so a reason in its body is not the resolve's and is not recorded */
  const e = await r.knock("another");
  const d = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: e.knockId, status: "pulled", reason: "smuggled" });
  assert.equal(result(d).ok, true);
  assert.deepEqual([r.held(e.knockId, e.sha256).status, r.held(e.knockId, e.sha256).resolve_reason], ["pulled", null]);
  /* negative control: and the direct pull needs none — a reasonless direct pull is admitted */
  const f = await r.knock("a third");
  assert.equal(result(await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: f.knockId })).ok, true);
});

test("R7 (doorbell R3; DEC-88 (2); N499, K1117): an admitted `pulled` resolve's reason is recorded on the knock's row with the pull, through the doorbell's `inboxResolve` (negative control: a direct pull records none)", async () => {
  const r = await record();
  const k = await r.knock("the reason's row");
  const a = await r.go(`inboxpullfile?${SESSION}&resolve=pulled`, "POST", { knockId: k.knockId, status: "pulled", reason: "worth a look" });
  assert.equal(result(a).ok, true);
  assert.deepEqual([r.held(k.knockId, k.sha256).status, r.held(k.knockId, k.sha256).resolve_reason], ["pulled", "worth a look"]);
  /* the reason is the row's, written with the pull: the knock's bundle is the one filed in the same act */
  assert.equal(r.held(k.knockId, k.sha256).home, obj(result(a).bundle).bundleId);
  /* negative control: a direct pull of another knock records no reason */
  const e = await r.knock("pulled directly");
  assert.equal(result(await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: e.knockId, reason: "not taken" })).ok, true);
  assert.deepEqual([r.held(e.knockId, e.sha256).status, r.held(e.knockId, e.sha256).resolve_reason], ["pulled", null]);
});

test("R7 (doorbell R13's `within`; DEC-88 (2)): the reasoned `pulled` resolve and its promotion are one act — a promotion that refuses, or throws, leaves neither written: the knock new, no reason on its row, no receipt, no bundle", async () => {
  /** @type {Array<PromoteAnswer | "throw">} */
  const faults = [staleBaseRefusal(), "throw"];
  for (const fault of faults) {
    const r = await record();
    const k = await r.knock(`one act ${JSON.stringify(fault)}`);
    let asked = 0;
    const promotion = { promote() { asked++; if (fault === "throw") throw new Error("a store fault"); return fault; } };
    /** @type {PullDeps} */
    const deps = { doorbell: doorbellOf(r.ctx), promotion, record: recordOf(r.ctx), provenance: provenanceOf(r.ctx) };
    const out = await P.pullAndFile(deps, { knockId: k.knockId, by: "ann", identity: "member:ann", viewer: "member:ann",
                                            resolve: true, reason: "worth a look" });
    assert.equal(out.ok, false, JSON.stringify(out).slice(0, 300));
    assert.equal(asked, 1, "the promotion is asked once, inside the pull");
    assert.equal(JSON.stringify(out).includes("a store fault"), false);
    assert.deepEqual(r.held(k.knockId, k.sha256), UNTOUCHED, "the resolve was rolled back with its promotion");
  }
});

test("R7, R1 (N364, N381): the pull is a route of the record store's door, beside the doorbell's own — refused by the doorbell (no puller, no such knock, a discarded knock), nothing is written; admitted, it files the knock end to end with the real doorbell, provenance and promotion: one new information bundle at collected, the puller its author, holding the capture, no contact in it", async () => {
  const r = await record();
  const k = await r.knock();
  assert.equal(k.ok, true);
  const before = heldOf(r, k.knockId, k.sha256);
  assert.deepEqual(before, { status: "new", capture_sha: null, pulled_by: null, receipt: false, home: null });
  const bundles = () => recordOf(r.ctx).listBundles().ids;
  /* the doorbell's refusals: its own words, nothing written */
  /** @type {Array<[string, {knockId: string}, string]>} */
  const refusals = [[`inboxpullfile?identity=member:ann&viewer=member:ann`, { knockId: k.knockId }, "NO_PULLER"],
                    [`inboxpullfile?${SESSION}`, { knockId: "KNOCK-none" }, "NO_SUCH_KNOCK"]];
  for (const [path, body, reason] of refusals) {
    const a = await r.go(path, "POST", body);
    assert.deepEqual([a.status, a.json.ok, result(a).ok, result(a).reason], [200, true, false, reason]);
    assert.deepEqual(heldOf(r, k.knockId, k.sha256), before);
  }
  const d = await r.knock("another");
  /* doorbell R3 (DEC-88 (2)): every resolve takes the member's reason */
  const discarded = doorbellOf(r.ctx).inboxResolve({ knockId: d.knockId, status: "discarded", by: "ann", reason: "not for us" });
  assert.ok("ok" in discarded, "a resolve to discarded answers at once");
  assert.equal(discarded.ok, true);
  const da = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: d.knockId });
  assert.equal(result(da).reason, "KNOCK_DISCARDED");
  assert.equal(heldOf(r, d.knockId, d.sha256).receipt, false);
  assert.deepEqual(bundles(), []);
  /* N381: the real promotion admits doorbell R13's own document, so one pull files the knock */
  const p = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: k.knockId });
  assert.equal(result(p).ok, true, JSON.stringify(p.json).slice(0, 400));
  const bundle = bundleIn(result(p));
  assert.match(bundle.bundleId, /^INFO-\d{4}-0001-doorbell-knock$/);
  assert.match(str(bundle.bundleSha), /^[0-9a-f]{64}$/);
  assert.equal("within" in result(p), false, "the seam's answer is carried as `bundle`, not beside it");
  assert.deepEqual(bundles(), [bundle.bundleId]);
  const held = heldOf(r, k.knockId, k.sha256);
  assert.deepEqual([held.status, held.capture_sha, held.pulled_by, held.receipt, held.home?.bundleId],
                   ["pulled", k.sha256, "ann", true, bundle.bundleId]);
  const head = recordOf(r.ctx).head(bundle.bundleId);
  assert.ok(head, "the bundle is held");
  assert.deepEqual([head.type, head.currentState, head.bundleSha], ["information", "collected", bundle.bundleSha]);
  const md = textOf(recordOf(r.ctx).readFile(bundle.bundleId, "bundle.md"));
  assert.match(md, /^current_state: collected$/m);
  assert.match(md, / \| Collected \| ann$/m, "the puller is the bundle's author");
  const pulledDoc = firstDocument(textOf(recordOf(r.ctx).readFile(bundle.bundleId, "data/provenance.json")));
  assert.deepEqual([obj(pulledDoc.capture).actor, obj(pulledDoc.origin).kind, obj(pulledDoc.capture).sha256],
                   ["ann", "doorbell", k.sha256]);
  assert.deepEqual(blobOf(recordOf(r.ctx).readFile(bundle.bundleId, str(pulledDoc.file))), k.sha256);
  for (const f of ["bundle.md", "data/provenance.json"])
    assert.equal(textOf(recordOf(r.ctx).readFile(bundle.bundleId, f)).includes("knocker@example.org"), false, `no contact in ${f}`);
  assert.equal(JSON.stringify(p.json).includes("knocker@example.org"), false, "no contact in the answer");
  /* a repeated pull answers the same bundle and files nothing more */
  const again = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: k.knockId });
  assert.deepEqual([result(again).ok, result(again).existed, result(again).bundle],
                   [true, true, { bundleId: bundle.bundleId, bundleSha: null, existed: true }]);
  assert.deepEqual(bundles(), [bundle.bundleId]);
  /* negative control: the doorbell's own route, called directly, pulls a knock and files no bundle; the door's next
     pull of it promotes it, because no bundle holds its capture */
  const e = await r.knock("pulled around the door");
  const c = await r.go("inboxpull?by=ann", "POST", { knockId: e.knockId });
  assert.equal(result(c).ok, true);
  assert.deepEqual([heldOf(r, e.knockId, e.sha256).status, heldOf(r, e.knockId, e.sha256).home], ["pulled", null]);
  const f = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: e.knockId });
  assert.deepEqual([result(f).ok, result(f).existed], [true, true]);
  assert.equal(heldOf(r, e.knockId, e.sha256).home?.bundleId, obj(result(f).bundle).bundleId);
  assert.equal(bundles().length, 2);
});

/* The promotion's answer controlled, the doorbell and record-core real: what reaches the promotion, and when. */
/** What the stand-in answers the promotion asked `at`-th: `true` lands it as promotion's real fixture answers, "throw"
 *  throws a store fault, and any other answer is answered as it is. @typedef {true | "throw" | PromoteAnswer} Verdict */
/** @param {{readonly db: DatabaseSync}} r @param {(at: number, pkg: PullPackage) => Verdict} decide */
function promotionStandIn(r, decide) {
  /** @type {PullPackage[]} */
  const seen = [];
  /** @type {PromoteAnswer[]} */
  const answered = [];
  /* the success answer is promotion's real one (its fixture), with the bundle id the pull asked for */
  const real = promoteControlled();
  return {
    seen, answered,
    /** @param {PullPackage} pkg @returns {PromoteAnswer} */
    promote(pkg) {
      const at = seen.length;
      seen.push(pkg);
      const verdict = decide(at, pkg);
      if (verdict === "throw") throw new Error("a store fault");
      if (verdict !== true) return verdict;
      /* a write the promotion makes, so its rollback in a dry run is seen */
      r.db.prepare("CREATE TABLE IF NOT EXISTS standin_writes (id TEXT)").run();
      r.db.prepare("INSERT INTO standin_writes VALUES (?)").run(pkg.bundleId);
      const answer = { ...real.promote(), bundleId: pkg.bundleId };
      answered.push(answer);
      return answer;
    },
  };
}
/** @param {{readonly db: DatabaseSync}} r @returns {unknown[]} */
const standinWrites = (r) => { try { return r.db.prepare("SELECT id FROM standin_writes").all().map((x) => x.id); } catch { return []; } };

test("R7 (N364, N380, N386): one pull files the capture and promotes its document as a new information bundle at collected, the puller its author — the promotion asked once, inside the pull; the instant is the second the pull was made; no contact reaches the bundle", async () => {
  const r = await record();
  const k = await r.knock("the minutes they did not publish");
  const promotion = promotionStandIn(r, () => true);
  const world = homeOfWorld({ sha: k.sha256 });
  /** @type {PullDeps} */
  const deps = { doorbell: doorbellOf(r.ctx), promotion, record: recordOf(r.ctx), provenance: world.provenance };
  const now = () => Date.parse("2026-09-30T12:34:56.789Z");
  const a = await P.pullAndFile(deps, { knockId: k.knockId, by: "ann", identity: "member:ann", viewer: "member:ann", now });
  assert.equal(a.ok, true, JSON.stringify(a).slice(0, 300));
  assert.ok("bundle" in a, JSON.stringify(a).slice(0, 300));
  assert.equal(a.existed, false);
  assert.deepEqual(a.capture, { sha256: k.sha256, bytes: k.bytes });
  /* N380: one promotion, the one inside the pull; no dry run */
  assert.equal(promotion.seen.length, 1);
  const [real] = promotion.seen;
  assert.ok(real, "the promotion was handed the package");
  assert.deepEqual(standinWrites(r), [real.bundleId]);
  const [landed] = promotion.answered;
  assert.ok(landed, "the promotion answered");
  assert.deepEqual(a.bundle, { bundleId: real.bundleId, bundleSha: "bundleSha" in landed ? landed.bundleSha : undefined });
  assert.match(str(bundleOf(a).bundleSha), /^[0-9a-f]{64}$/);
  assert.match(real.bundleId, /^INFO-2026-0001-doorbell-knock$/);
  /* N386: the pull's instant, to the second (record-core R47's "second" spelling) */
  assert.deepEqual([a.pulled_at, real.meta.created, r.state(k.knockId).pulled_at], Array.from({ length: 3 }, () => "2026-09-30T12:34:56Z"));
  /* the package: a creation, the puller its author, collected, capture's own document, the bytes as a blob, one register row */
  assert.deepEqual([real.base, real.author, real.actorMemberId, real.actorIdentity, real.actorViewer], [null, "ann", "ann", "member:ann", "member:ann"]);
  assert.deepEqual([real.meta.object_type, real.meta.current_state], ["information", "collected"]);
  const md = packageText(real, "bundle.md");
  assert.match(md, /^object_type: information$/m);
  assert.match(md, /^current_state: collected$/m);
  assert.match(md, new RegExp(`^id: ${real.bundleId}$`, "m"));
  assert.match(md, new RegExp(`^content_hash: sha256:${k.sha256}$`, "m"));
  const prov = jsonOf(packageText(real, "data/provenance.json"));
  assert.deepEqual(prov, { documents: [a.document] });
  assert.equal(a.document.capture.actor, "ann");
  assert.deepEqual(real.files.find((f) => f.path === a.document.file), { path: a.document.file, blobSha: k.sha256, sha256: k.sha256, bytes: k.bytes });
  assert.deepEqual(real.register, [{ sha256: k.sha256, path: a.document.file, encoding: "binary", bytes: k.bytes }]);
  assert.equal(JSON.stringify(promotion.seen).includes("knocker@example.org"), false, "no contact reaches the bundle (doorbell R13, R16)");
  /* the knock is pulled by the puller, with its receipt */
  assert.deepEqual([r.state(k.knockId).status, r.state(k.knockId).pulled_by], ["pulled", "ann"]);
  assert.equal(provenanceOf(r.ctx).registerHolds({ sha: k.sha256 }).acquired, true);
  assert.equal(world.calls(), 0, "a fresh pull promotes; it does not look for a home");
});

test("R7 (N380, K559; doorbell R13): the pull and its promotion are one act — a promotion that refuses, or throws, leaves neither written (the knock as it was, no receipt, no actor, no bundle, no id drawn), and the next pull files it; a fault's message is not carried", async () => {
  /** @type {Array<[PromoteAnswer | "throw", unknown, number | undefined]>} */
  const faults = [[staleBaseRefusal(), staleBaseRefusal().reason, undefined],
                  ["throw", "PULL_WITHIN_FAILED", 500]];
  for (const [fault, reason, status] of faults) {
    const r = await record();
    const k = await r.knock(`one act ${JSON.stringify(fault)}`);
    /* the first promotion fails; every later one lands */
    const promotion = promotionStandIn(r, (i) => (i === 0 ? fault : true));
    /** @type {PullDeps} */
    const deps = { doorbell: doorbellOf(r.ctx), promotion, record: recordOf(r.ctx), provenance: provenanceOf(r.ctx) };
    /** @type {PullArgs} */
    const who = { knockId: k.knockId, by: "ann", identity: "member:ann", viewer: "member:ann" };
    const first = await P.pullAndFile(deps, who);
    const refused = refusalRead(first);
    assert.deepEqual([first.ok, refused.reason, refused.status, refused.knockId], [false, reason, status, k.knockId]);
    assert.equal(JSON.stringify(first).includes("a store fault"), false, "a fault's message is not carried");
    /* N419: a fault answers the doorbell's fixed sentence (doorbell R13), never the thrown message */
    if (fault === "throw") assert.equal(refused.detail, PULL_WITHIN_FAILED_DETAIL);
    assert.deepEqual(heldOf(r, k.knockId, k.sha256), { status: "new", capture_sha: null, pulled_by: null, receipt: false, home: null },
                     "the pull was rolled back with its promotion");
    assert.deepEqual(standinWrites(r), [], "no bundle filed");
    /* a pull made again is a new pull: it files the knock, and the id the failed promotion drew was rolled back with it */
    const again = accepted(await P.pullAndFile(deps, who));
    assert.deepEqual([again.ok, again.existed], [true, false], JSON.stringify(again).slice(0, 300));
    assert.equal(bundleOf(again).bundleId, lastOf(promotion.seen).bundleId);
    assert.match(bundleOf(again).bundleId, /-0001-doorbell-knock$/);
    assert.deepEqual(standinWrites(r), [bundleOf(again).bundleId]);
    assert.deepEqual([r.state(k.knockId).status, provenanceOf(r.ctx).registerHolds({ sha: k.sha256 }).acquired], ["pulled", true]);
  }
});

test("R7 (N364, K559): a pulled knock no bundle holds (pulled through the doorbell's own route) is promoted by the door's pull — a promotion that fails then says so and leaves the knock pulled, the next pull files it; once a bundle holds the capture, a pull answers that bundle and promotes nothing", async () => {
  /** @type {Array<"throw" | PromoteAnswer>} */
  const faults = ["throw", { ok: false, reason: "PROMOTE_FAILED", detail: "raced" }];
  for (const fault of faults) {
    const r = await record();
    const k = await r.knock(`residue ${JSON.stringify(fault)}`);
    const pulledAround = await doorbellOf(r.ctx).pullKnock({ knockId: k.knockId, by: "bea" });
    assert.equal(pulledAround.ok, true);
    const promotion = promotionStandIn(r, (i) => (i === 0 ? fault : true));
    /** @type {PullDeps} */
    const deps = { doorbell: doorbellOf(r.ctx), promotion, record: recordOf(r.ctx), provenance: homeOfWorld({ sha: k.sha256 }).provenance };
    /** @type {PullArgs} */
    const who = { knockId: k.knockId, by: "ann", identity: "member:ann", viewer: "member:ann" };
    const first = await P.pullAndFile(deps, who);
    const refused = refusalRead(first);
    assert.deepEqual([first.ok, refused.reason, refused.knockId], [false, "PROMOTE_FAILED", k.knockId]);
    assert.match(str(refused.detail), /already brought in/);
    assert.equal(JSON.stringify(first).includes("a store fault"), false, "a fault's message is not carried");
    assert.deepEqual(standinWrites(r), [], "no bundle filed");
    assert.deepEqual([r.state(k.knockId).status, r.state(k.knockId).pulled_by], ["pulled", "bea"], "the earlier pull stands");
    /* a repeated pull: the doorbell answers existed with its document, no bundle holds the capture, so it is promoted */
    const again = accepted(await P.pullAndFile(deps, who));
    assert.deepEqual([again.ok, again.existed], [true, true]);
    assert.equal(bundleOf(again).bundleId, lastOf(promotion.seen).bundleId);
    assert.deepEqual(standinWrites(r), [bundleOf(again).bundleId]);
    assert.deepEqual(list(obj(jsonOf(packageText(lastOf(promotion.seen), "data/provenance.json"))).documents)[0],
                     "document" in again ? again.document : undefined);
    /* negative control: once a bundle holds the capture, a pull answers it and promotes nothing */
    deps.provenance = homeOfWorld({ sha: k.sha256, bundleId: bundleOf(again).bundleId }).provenance;
    const asked = promotion.seen.length;
    const third = accepted(await P.pullAndFile(deps, who));
    assert.deepEqual([third.ok, third.existed, third.bundle], [true, true, { bundleId: bundleOf(again).bundleId, bundleSha: null, existed: true }]);
    assert.equal(promotion.seen.length, asked);
  }
});

test("R7 (T42; N826; K2656; doorbell R13, R3): the internal route `inboxpullfile` hands `pullAndFile` `doorbellOf(ctx)` as `deps.doorbell`, never `captureOf` — the direct pull is asked of the doorbell's own instance's `pullKnock` and the `pulled` resolve of its `inboxResolve`, each with `within`, and what the doorbell answers is the route's answer; capture's instance is never asked (negative control: `pullAndFile` handed only `deps.capture` reaches no capture and answers nothing of it)", async () => {
  const r = await record();
  const k = await r.knock("which instance pulls");
  const d = doorbellOf(r.ctx), c = captureOf(r.ctx);
  assert.notEqual(d, c);
  /** What a spied method was asked with, as these assertions read it.
   *  @typedef {{knockId?: unknown, by?: unknown, at?: unknown, within?: unknown, status?: unknown, reason?: unknown}} Spied */
  /** @type {{doorbell: {name: string, args: Spied}[], capture: {name: string, args: Spied}[]}} */
  const asked = { doorbell: [], capture: [] };
  // fixtures-generic: DOORBELL_ANSWERED
  /* each instance's member is replaced by name (capture's instance has none of its own), so the instance is left unstated */
  /** @param {"doorbell" | "capture"} who @param {string} name */
  const spy = (who, inst, name) => {
    inst[name] = (/** @type {Spied} */ args) => { asked[who].push({ name, args }); return { ok: false, reason: `${who.toUpperCase()}_ANSWERED`, knockId: args.knockId }; };
  };
  for (const name of ["pullKnock", "inboxResolve"]) { spy("doorbell", d, name); spy("capture", c, name); }
  try {
    const direct = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: k.knockId });
    assert.equal(result(direct).reason, "DOORBELL_ANSWERED", JSON.stringify(direct.json).slice(0, 300));
    const resolved = await r.go(`inboxpullfile?${SESSION}&resolve=pulled`, "POST", { knockId: k.knockId, status: "pulled", reason: "worth a look" });
    // fixtures-generic: DOORBELL_ANSWERED
    assert.equal(result(resolved).reason, "DOORBELL_ANSWERED");
    assert.deepEqual(asked.doorbell.map((x) => x.name), ["pullKnock", "inboxResolve"]);
    const [p, s] = asked.doorbell.map((x) => x.args);
    assert.ok(p && s, "both were asked");
    assert.deepEqual([p.knockId, p.by, typeof p.within, typeof p.at], [k.knockId, "ann", "function", "string"]);
    assert.deepEqual([s.knockId, s.status, s.by, s.reason, typeof s.within], [k.knockId, "pulled", "ann", "worth a look", "function"]);
    assert.deepEqual(asked.capture, [], "capture's instance is never asked");
  } finally { for (const name of ["pullKnock", "inboxResolve"]) { delete d[name]; delete c[name]; } }
  /* the doorbell's own methods back, the same route files the knock through it end to end; capture still never asked */
  for (const name of ["pullKnock", "inboxResolve"]) spy("capture", c, name);
  try {
    const real = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: k.knockId });
    assert.deepEqual([result(real).ok, result(real).existed], [true, false], JSON.stringify(real.json).slice(0, 300));
    assert.equal(r.state(k.knockId).status, "pulled");
    assert.deepEqual(asked.capture, []);
    /* negative control: `pullAndFile` reads `deps.doorbell` alone — handed capture's instance under the old name, it
       does not reach it */
    const other = await r.knock("old shape");
    await assert.rejects(P.pullAndFile({ capture: c, promotion: { promote() { throw new Error("not reached"); } },
                                         record: recordOf(r.ctx), provenance: provenanceOf(r.ctx) },
                                       { knockId: other.knockId, by: "ann", identity: "member:ann", viewer: "member:ann" }), TypeError);
    assert.deepEqual(asked.capture, [], "capture's instance is not asked under the old name either");
    assert.equal(r.state(other.knockId).status, "new");
  } finally { for (const name of ["pullKnock", "inboxResolve"]) delete c[name]; }
});

/* R18 (fix round 4b, F6; K4487): the pull answers the pulled document's digest and whether it is still unread, so the door
   reads it (control-plane R123). A 3 MB PDF knock: the doorbell builds its document with no reading and the promotion
   projects none, so the answer is `reading_pending: true` naming the digest. */
const PDF_3MB = (() => {
  const head = new TextEncoder().encode("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n");
  const b = new Uint8Array(3 * 1024 * 1024);
  b.fill(0x20);
  b.set(head);
  return b;
})();
/** @param {Uint8Array} u8 */
const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };

test("R18 (F6): a 3 MB PDF knock pulled through the door's route answers its digest and `reading_pending: true`, and the bundle holds no reading — a direct pull and the `pulled` resolve alike; a repeated pull of a knock no reading was made for answers it still pending", async () => {
  const r = await record();
  /** @param {string} name */
  const make = async (name) => knocked((await r.go("knock?source=203.0.113.9", "POST",
    { contentB64: b64(PDF_3MB), note: name, contact: "k@example.org", fileName: `${name}.pdf`, mediaType: "application/pdf", now: Date.now() })).json.result);
  const k = await make("direct");
  assert.equal(k.ok, true, JSON.stringify(k).slice(0, 300));
  assert.equal(k.bytes, PDF_3MB.length);
  const p = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: k.knockId });
  assert.equal(result(p).ok, true, JSON.stringify(p.json).slice(0, 300));
  assert.deepEqual([result(p).sha, result(p).reading_pending], [k.sha256, true]);
  assert.equal(extractionOf(r.ctx).readingOf(k.sha256), null, "no reading exists at the pull: the door reads it (control-plane R123)");
  /* a repeated pull: the bundle exists, still no reading held, so still pending */
  const again = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: k.knockId });
  assert.deepEqual([result(again).existed, result(again).sha, result(again).reading_pending], [true, k.sha256, true]);
  /* the `pulled` resolve is the same pull */
  const e = await make("resolved");
  const s = await r.go(`inboxpullfile?${SESSION}&resolve=pulled`, "POST", { knockId: e.knockId, status: "pulled", reason: "worth a look" });
  assert.deepEqual([result(s).ok, result(s).sha, result(s).reading_pending], [true, e.sha256, true]);
  /* a knock pulled around the door and promoted by the next pull is pending too */
  const f = await make("around");
  assert.equal(result(await r.go("inboxpull?by=ann", "POST", { knockId: f.knockId })).ok, true);
  const late = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: f.knockId });
  assert.deepEqual([result(late).ok, result(late).sha, result(late).reading_pending], [true, f.sha256, true]);
});

test("R18 control: a reading already held for the digest (extraction's), or one the document carries, is not pending; a refused pull names neither digest nor pending", async () => {
  const r = await record();
  const k = await r.knock("already read");
  /** @param {{readonly readingOf: (captureSha: string) => HeldReading | null} | null} extraction @returns {PullDeps} */
  const deps = (extraction) => ({ doorbell: doorbellOf(r.ctx), promotion: promotionOf(r.ctx), record: recordOf(r.ctx), provenance: provenanceOf(r.ctx), extraction });
  /** @type {PullArgs} */
  const who = { knockId: k.knockId, by: "ann", identity: "member:ann", viewer: "member:ann" };
  /** @type {HeldReading} a reading extraction holds for the digest: found, and nothing else of it read here */
  const found = { reading: { found: true }, chain: null, pageCount: null, textContainer: null, captureFormat: null };
  const held = accepted(await P.pullAndFile(deps({ readingOf: (sha) => (sha === k.sha256 ? found : null) }), who));
  assert.deepEqual([held.ok, held.sha, held.reading_pending], [true, k.sha256, false]);
  /* a document that carries its reading: the doorbell's own pull, its accepted document handed on with a reading */
  const c = await r.knock("carries its reading");
  class Carrying extends Doorbell {
    /** @template W @param {PullAsked<W>} [a] @returns {Promise<PullAnswer<W>>} */
    async pullKnock(a) {
      const out = await doorbellOf(r.ctx).pullKnock(a);
      const document = out.ok && "document" in out && out.document ? { ...out.document, reading: { found: true } } : null;
      if (!document) return out;
      /* a document handed on with its reading (R18), which the doorbell states its own documents never carry
         (`PulledDocument.reading`), so the answer is handed back unstated */
      /** @type {any} */
      const carried = { ...out, document };
      return carried;
    }
  }
  const carrying = { ...deps(null), doorbell: new Carrying(r.ctx.storage) };
  const had = accepted(await P.pullAndFile(carrying, { ...who, knockId: c.knockId }));
  assert.deepEqual([had.ok, had.sha, had.reading_pending], [true, c.sha256, false]);
  /* refused: nothing pending is claimed */
  const none = await P.pullAndFile(deps(null), { ...who, knockId: "KNOCK-none" });
  assert.equal(none.ok, false);
  assert.equal("reading_pending" in none || "sha" in none, false);
  const noPuller = await P.pullAndFile(deps(null), { ...who, by: undefined, knockId: (await r.knock("no puller")).knockId });
  assert.equal(noPuller.ok, false);
  assert.equal("reading_pending" in noPuller, false);
});

test("R7 (K5129; WALK-FINAL-04B row R39): bytes the record already holds are pulled `existed: true` and the doorbell's `holder` is the holding bundle to a viewer who may see it — the pull and the `pulled` resolve alike — and null to a viewer who may not (negative control: no viewer stamped)", async () => {
  const r = await record();
  /* each knock from its own sender, so the doorbell's per-sender limit does not meet the repetition */
  let n = 10;
  const again = async () =>
    knocked((await r.go(`knock?source=203.0.113.${n++}`, "POST", { content: "the same bytes twice", now: Date.now() })).json.result);
  const first = await again();
  const filed = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: first.knockId });
  assert.equal(result(filed).ok, true, JSON.stringify(filed.json).slice(0, 300));
  const home = obj(result(filed).bundle).bundleId;
  /** @returns {PullDeps} */
  const deps = () => ({ doorbell: doorbellOf(r.ctx), promotion: promotionOf(r.ctx), record: recordOf(r.ctx), provenance: provenanceOf(r.ctx) });
  /** @type {PullArgs} */
  const who = { by: "ann", identity: "member:ann" };
  /** @type {Array<[string, PullArgs]>} */
  const arms = [["pull", {}], ["resolve", { resolve: true, reason: "already in the record" }]];
  for (const [name, extra] of arms) {
    const seen = await again();
    const a = await P.pullAndFile(deps(), { ...who, knockId: seen.knockId, viewer: "member:ann", ...extra });
    assert.equal(a.ok, true, `${name}: ${JSON.stringify(a).slice(0, 300)}`);
    assert.ok("bundle" in a, `${name}: ${JSON.stringify(a).slice(0, 300)}`);
    assert.deepEqual([a.existed, holderOf(a)], [true, home], `${name}: the viewer may see the holding bundle`);
    assert.equal(bundleOf(a).bundleId, home);
    const blind = await again();
    const b = accepted(await P.pullAndFile(deps(), { ...who, knockId: blind.knockId, viewer: "visitor", ...extra }));
    assert.deepEqual([b.ok, b.existed, holderOf(b)], [true, true, null], `${name}: a viewer who may not see it is told no holder ${JSON.stringify(b).slice(0, 300)}`);
    const none = await again();
    const c = accepted(await P.pullAndFile(deps(), { ...who, knockId: none.knockId, ...extra }));
    assert.deepEqual([c.ok, c.existed, holderOf(c)], [true, true, null], `${name}: no viewer, no holder`);
  }
});

test("R7 (K5129; screens-intake R32 (3)): the pulled bundle's title names the knock's instant as a date a member reads and no knock id — in the pulled document, the bundle's meta and its bundle.md — and the door's list draws that title", async () => {
  const r = await record();
  const k = await r.knock("the minutes they did not publish", { now: Date.parse("2026-09-30T12:34:56.789Z") });
  const promotion = promotionStandIn(r, () => true);
  const world = homeOfWorld({ sha: k.sha256 });
  /** @type {PullDeps} */
  const deps = { doorbell: doorbellOf(r.ctx), promotion, record: recordOf(r.ctx), provenance: world.provenance };
  const a = await P.pullAndFile(deps, { knockId: k.knockId, by: "ann", identity: "member:ann", viewer: "member:ann", now: () => Date.parse("2026-10-02T08:00:00Z") });
  assert.equal(a.ok, true, JSON.stringify(a).slice(0, 300));
  const [real] = promotion.seen;
  assert.ok(real, "the promotion was handed the package");
  const md = packageText(real, "bundle.md");
  const titleLine = /^title: (.*)$/m.exec(md);
  assert.ok(titleLine && titleLine[1] !== undefined, "bundle.md names its title");
  for (const title of [real.meta.title, str(jsonOf(titleLine[1]))]) {
    assert.equal(title, "Material handed in at the doorbell on 30 September 2026");
    assert.equal(/KNOCK-/i.test(title), false);
    assert.equal(title.includes(k.knockId), false);
  }
  /* through the real promotion and the record's own list */
  const k2 = await r.knock("a second batch of minutes");
  const p = await r.go(`inboxpullfile?${SESSION}`, "POST", { knockId: k2.knockId });
  assert.equal(result(p).ok, true, JSON.stringify(p.json).slice(0, 300));
  const head = recordOf(r.ctx).head(bundleIn(result(p)).bundleId);
  assert.ok(head, "the bundle is held");
  assert.match(str(head.title), /^Material handed in at the doorbell on \d{1,2} [A-Z][a-z]+ \d{4}$/);
  assert.equal(str(head.title).includes(k2.knockId), false);
});
