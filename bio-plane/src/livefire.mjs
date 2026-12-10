/* Live-fire battery.
 *
 * Runs entirely server-side and returns JSON, so the whole thing is one GET.
 * That matters because the only channel available for reaching a deployment
 * may be a plain fetch of a URL.
 *
 * Confined to the scratch namespace and a scratch/ prefix in R2. It cannot
 * touch live state: the op registry refuses a probe-class mutation outside
 * scratch before this code is reached.
 *
 * Discipline borrowed from livefire-store-audit.mjs: a battery that can only
 * pass proves nothing. Two guards here. A NONCE canary is written and read
 * back, so a store that silently did nothing cannot report success. And the
 * negative controls are load-bearing rather than decorative: the stale-base
 * refusal and the oversize refusal are the assertions the plane decision rests
 * on, and both require a specific failure rather than an absence of error.
 */

import { PUBLISHED_TOKEN_HASHES } from "./tokens.mjs";
import { localize } from "./setup-words/index.mjs";
/* R102 (runtime-limits R28): the room is obtained through the one helper. */
import { storeStub } from "./store-place.mjs";
/** @import { StoreEnv } from "./store-place.mjs" */

/** The team's room as the battery calls it, through `storeStub`: the module's own channel to the store, one request
 *  answered by one response.
 * @typedef {{fetch(request: Request): Promise<Response>}} StoreChannel */
/** An object the battery reads back from an R2 bucket, as it calls it.
 * @typedef {Object} BucketObject
 * @property {() => Promise<string>} text
 * @property {() => Promise<ArrayBuffer>} arrayBuffer */
/** An object's head as the battery reads it: the checksum R2 computed, when it returns one.
 * @typedef {{checksums?: {sha256?: ArrayBuffer}}} BucketHead */
/** An R2 bucket binding as the battery calls it, on keys it has itself just written under `scratch/`. A `get` of a key
 *  that is not there answers nothing readable, and the arm that read it fails by its throw, caught and named.
 * @typedef {Object} Bucket
 * @property {(key: string, options?: {range: {offset: number, length: number}}) => Promise<BucketObject>} get
 * @property {(key: string, value: Uint8Array, options?: {sha256: ArrayBuffer}) => Promise<unknown>} put
 * @property {(key: string) => Promise<BucketHead | null>} head
 * @property {(key: string) => Promise<unknown>} delete */
/** The part of the Worker's environment the battery reads by name: the instance clock, the two R2 buckets (either
 *  absent), and the record-object binding the room is obtained through. The three credentials it vets are read by a name
 *  from its list and are left unstated: stated, the reads after the list's filter are refused, the filter's check not
 *  being carried to them.
 * @typedef {{readonly BIO_NOW_MS?: unknown, readonly CAPTURES?: Bucket, readonly PUBLISHED?: Bucket}} BatteryEnv */
/** @template Id @typedef {BatteryEnv & StoreEnv<Id, StoreChannel>} LivefireEnv */
/** One assertion of the battery: its name and whether it held; a failing one carries what was wanted and what was got.
 * @typedef {Object} Assertion
 * @property {string} name
 * @property {boolean} ok
 * @property {unknown} [want]
 * @property {unknown} [got]
 * @property {string} [note] */
/** One size of the R2 throughput pass: its timings, or the length mismatch that reported no number.
 * @typedef {{sizeMB: number, error: string}
 *   | {sizeMB: number, putMs: number, getMs: number, putMBps: number, getMBps: number}} R2Size */
/** The R2 arm's report: `configured` whether both buckets are bound, and each round trip's result when they are.
 * @typedef {Object} R2Report
 * @property {boolean} ok
 * @property {R2Size[]} sizes
 * @property {boolean} [configured]
 * @property {boolean} [roundTrip]
 * @property {boolean | "not returned"} [serverSideChecksum]
 * @property {boolean} [rangeRead]
 * @property {string} [error] */
/** A file of the canary's package as the battery sends it.
 * @typedef {{path: string, text: string, bytes: number, sha256: string}} CanaryFile */
/** The canary's package, as the battery sends it to op=promote with its `base`.
 * @typedef {Object} CanaryPackage
 * @property {string} bundleId
 * @property {string} snapKey
 * @property {string} author
 * @property {{object_type: string, title: string, current_state: string, created: string, last_updated: string}} meta
 * @property {CanaryFile[]} files
 * @property {never[]} register */
/** The battery's answer (D-506): `ok` is the op answering, `verdict` the canary's result, `failing` each failing
 *  assertion's name.
 * @typedef {Object} LivefireReport
 * @property {true} ok
 * @property {"pass" | "fail"} verdict
 * @property {string[]} failing
 * @property {string} ranAt
 * @property {string} store
 * @property {string} nonce
 * @property {number} totalMs
 * @property {string} summary
 * @property {Assertion[]} assertions
 * @property {R2Report} r2
 * @property {{readonly [key: string]: unknown}} storeState the store's stats, with the dangling count and the pass's time
 * @property {string} note */
/* What the battery reads of the store's answers (each the `result` of the store's JSON answer, over the module's own
   channel to it): each value is compared whole by an assertion, or read as named here. */
/** op=promote's answer, each field compared whole.
 * @typedef {{readonly ok?: unknown, readonly reason?: unknown, readonly bundleSha?: unknown, readonly rowVersion?: unknown}} PromoteAnswer */
/** op=image's answer: the bundle's files by path, the text of each (a bundle never written answers null, read as `{}`).
 * @typedef {{readonly [path: string]: string}} ImageAnswer */
/** op=allocid's answer: the id allocated, `<prefix>-<year>-<n>`.
 * @typedef {{readonly id: string}} AllocAnswer */
/** op=lease's answer, each field compared whole.
 * @typedef {{readonly ok?: unknown, readonly base?: unknown}} LeaseAnswer */
/** op=stats' answer, spread whole into the report.
 * @typedef {{readonly [key: string]: unknown}} StatsAnswer */
/** op=dangling's answer: the dangling references, counted.
 * @typedef {{readonly dangling: readonly unknown[]}} DanglingAnswer */

/** @param {string | Uint8Array} s @returns {Promise<string>} the SHA-256 of `s` (a string as UTF-8), in hex */
const sha256 = async (s) => {
  const b = await crypto.subtle.digest("SHA-256", typeof s === "string" ? new TextEncoder().encode(s) : s);
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
};
/* The instance clock (K5132): `env.BIO_NOW_MS` when pinned, else the wall. Recorded instants read it; durations stay on Date.now(). */
/** @param {{readonly BIO_NOW_MS?: unknown}} env @returns {string} an ISO instant */
const instantOf = (env) => {
  const raw = env.BIO_NOW_MS;
  if (raw !== undefined && raw !== null && raw !== "") { const v = Number(raw); if (Number.isFinite(v) && v >= 0) return new Date(v).toISOString(); }
  return new Date().toISOString();
};

/**
 * The battery, run against the store named `storeName` (the scratch namespace, the door's gate).
 * @template Id
 * @param {LivefireEnv<Id>} env
 * @param {string} storeName
 * @param {{capacity?: boolean, viewer?: string | null}} [options] `capacity` asks the store's byte count (the admin class);
 *   `viewer` is the door's viewer stamp for the caller
 * @returns {Promise<LivefireReport>}
 */
export async function livefire(env, storeName, { capacity = false, viewer = null } = {}) {
  const t0 = Date.now();
  const stub = storeStub(env, storeName);
  /** @param {string} op @param {unknown} body @returns {Promise<PromoteAnswer>} the store's `result` */
  const post = async (op, body) => {
    const r = await stub.fetch(new Request("http://x/" + op, { method: "POST", body: JSON.stringify(body) }));
    return /** @type {{result: PromoteAnswer}} the store's answer on the module's own channel */ (await r.json()).result;
  };
  /** @template T the answer's kind, as the reading binding states it @param {string} path @returns {Promise<T>} the store's `result` */
  const get = async (path) => {
    const r = await stub.fetch(new Request("http://x/" + path));
    return /** @type {{result: T}} the store's answer on the module's own channel */ (await r.json()).result;
  };

  /** @type {Assertion[]} */
  const A = [];
  /** @param {string} name @param {unknown} got @param {unknown} want @param {string} [note] @returns {boolean} */
  const assert = (name, got, want, note) => {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    /** @type {Assertion} */
    const a = { name, ok };
    if (!ok) { a.want = want; a.got = got; }
    if (note) a.note = note;
    A.push(a);
    return ok;
  };

  const NONCE = crypto.randomUUID();
  const id = `INFO-2026-9001-livefire-${NONCE.slice(0, 8)}`;
  /** @param {string} state @param {number} rev @returns {string} */
  const md = (state, rev) =>
    `---\nid: ${id}\nobject_type: information\ncurrent_state: ${state}\nnonce: ${NONCE}\n---\n\n## Summary\n\nrev ${rev}\n`;
  /** @param {string} state @param {number} rev @param {CanaryFile[]} [extra] @returns {Promise<CanaryPackage>} */
  const pkgFor = async (state, rev, extra = []) => {
    const body = md(state, rev);
    return {
      /* REC-176: ONE SNAP KEY PER PROMOTION. This was the one literal "20260723T190000Z_livefire" for every call, so
         the canary's revision REPLACED its own creation's manifest row on every run and answered ok — the overwrite
         op=promote now refuses (SNAP_KEY_TAKEN, C-67.1). `rev` is distinct at every call below. */
      bundleId: id, snapKey: `20260723T190000Z_livefire_r${rev}`, author: "livefire",
      /* D-436: no `group`, which was a literal. The canary is a CREATION, so the store it lands in stamps its own
         recorded producing group into the bytes — and a store recording none refuses it by name (C-64.1), which
         this battery then reports as the first assertion failing: a true finding about that store. */
      meta: { object_type: "information", title: "livefire", current_state: state, created: "2026-01-01T00:00:00Z", last_updated: instantOf(env) },
      files: [{ path: "bundle.md", text: body, bytes: new TextEncoder().encode(body).length, sha256: await sha256(body) }, ...extra],
      register: [],
    };
  };

  /* ---- creation, CAS ladder, and the refusals that carry the design ---- */
  const c1 = await post("promote", { ...(await pkgFor("collected", 1)), base: null });
  assert("creation with base null succeeds", c1.ok, true);
  const sha1 = c1.bundleSha;

  assert("second creation refused", (await post("promote", { ...(await pkgFor("collected", 2)), base: null })).reason, "EXISTS");

  const c3 = await post("promote", { ...(await pkgFor("verified", 3)), base: sha1 });
  assert("update with correct base succeeds", c3.ok, true);
  assert("row_version advanced", c3.rowVersion, 2);
  const sha2 = c3.bundleSha;

  assert("STALE base refused", (await post("promote", { ...(await pkgFor("ratified", 4)), base: sha1 })).reason, "CAS_STALE",
    "the lost-update floor, on real storage");
  assert("garbage base refused", (await post("promote", { ...(await pkgFor("ratified", 5)), base: "deadbeef" })).reason, "CAS_STALE");

  /* REC-25: the image read fails closed without a viewer. The battery is a
     first-party machine probe reading its own scratch canary, so it reads at
     machine scope — the scope D-15 deliberately leaves unfiltered. */
  /* D-436: `|| {}` — a store recording no producing group REFUSES the canary's creation (C-64.1), and the image of a
     bundle that was never written is null. Read bare, the next line threw a TypeError and this battery answered a
     500 with no JSON at all; now the refusal is REPORTED, as the assertions it fails, by name. */
  /** @type {ImageAnswer} */
  const live = (await get(`image?id=${id}&viewer=class:probe`)) || {};
  assert("live state is the winning revision", /rev 3/.test(String(live["bundle.md"])), true);
  /* REC-176: the revision (rev 3) snapshots what it superseded under ITS OWN key, `_r3`; the creation's own record is
     `_r1`. Both used to be the one shared key, which is how the creation's row was being replaced. */
  assert("history holds the superseded revision", /rev 1/.test(live["_history/bundle_20260723T190000Z_livefire_r3.md"] || ""), true);
  assert("the verbatim promotion record is projected",
    ["_history/promotion_20260723T190000Z_livefire_r1.json", "_history/promotion_20260723T190000Z_livefire_r3.json"]
      .every((k) => k in live), true,
    "classifyDivergence and C-20.1 both read these records; without them the checks are unreachable, not passing");
  assert("manifest projected", "_history/manifest.json" in live, true);

  const big = "x".repeat(1024 * 1024 + 1);
  const overPkg = await pkgFor("verified", 6, [{ path: "big.md", text: big, bytes: new TextEncoder().encode(big).length, sha256: await sha256(big) }]);
  assert("oversize inline refused at the write", (await post("promote", { ...overPkg, base: sha2 })).reason, "OVERSIZE_INLINE");

  /* ---- the canary: a store that did nothing cannot pass this ---- */
  assert("canary nonce survived the round trip", new RegExp(NONCE).test(String(live["bundle.md"])), true,
    "proves the battery actually wrote and read real storage");

  /* ---- coordination ---- */
  const y = "9001";
  /** @type {AllocAnswer} */
  const a1 = await get(`allocid?prefix=LFIRE&year=${y}`);
  /** @type {AllocAnswer} */
  const a2 = await get(`allocid?prefix=LFIRE&year=${y}`);
  assert("allocid increments without gaps",
    Number(a2.id.split("-").pop()) - Number(a1.id.split("-").pop()), 1);
  /** @type {LeaseAnswer} */
  const l1 = await get(`lease?id=${id}&actor=probe-a`);
  assert("lease returns live sha as edit base", l1.base, sha2);
  /** @type {LeaseAnswer} */
  const l2 = await get(`lease?id=${id}&actor=probe-b`);
  assert("second actor denied while lease holds", l2.ok, false);

  /* ---- token hygiene: the two bootstrap hardenings, as livefire asserts ----
     An instance must never run on an empty credential or on any credential
     value that has ever been published in this repository. classify() already
     enforces both at request time; these assertions make a violation loud on
     the deployment itself. Unset tokens are legitimate only in the local
     credential-free suite, so each assertion is over configured tokens. */
  {
    /* PUBLIC_TOKEN is absent: there is no public token class. A value left in
       that binding authenticates nothing, so there is no credential to vet. */
    /* REC-33: DAEMON_TOKEN joins the list. The filter below is over CONFIGURED
       tokens, so an instance running monitoring on the ADMIN_TOKEN fallback is
       unaffected — and an instance that HAS bound the daemon credential gets the
       same two hardenings applied to it, which is the point: the credential that
       sits unattended longest is the one a published or stub value would hurt
       most. */
    /* R19 (T36; N711): the shared member key is retired. This battery never acts as a member; a run that did would
       act under a member's session or an `aik-` agent credential, never a shared member bearer. */
    const names = ["ADMIN_TOKEN", "PROBE_TOKEN", "DAEMON_TOKEN"];
    const configured = names.filter((n) => typeof env[n] === "string" && env[n].length > 0);
    /** @type {string[]} */
    const published = [];
    for (const n of configured) {
      if (PUBLISHED_TOKEN_HASHES.has(await sha256(env[n]))) published.push(n);
    }
    assert("no configured token is a published repository value", published, []);
    assert("no configured token is shorter than 16 characters",
      configured.filter((n) => env[n].length < 16), []);
  }

  /* ---- R2 through the binding: no access key exists anywhere ----
     Absence is a first-class state, declared rather than silent: a group can
     run with no card and no buckets. Half a fence is still a defect. */
  /** @type {R2Report} */
  const r2 = { ok: true, sizes: [] };
  const capturesBound = typeof env.CAPTURES?.get === "function";
  const publishedBound = typeof env.PUBLISHED?.get === "function";
  r2.configured = capturesBound && publishedBound;
  if (!(capturesBound && publishedBound)) {
    assert("R2 absence is symmetric: both buckets or neither", capturesBound, publishedBound,
      "one bucket bound without the other breaks the fence");
    assert("R2 not configured is declared, not silent", r2.configured, false);
  } else try {
    const key = `scratch/livefire-${NONCE}`;
    const payload = new TextEncoder().encode("capture bytes " + NONCE);
    await env.CAPTURES.put(key, payload, { sha256: await crypto.subtle.digest("SHA-256", payload) });
    const back = await env.CAPTURES.get(key);
    r2.roundTrip = (await back.text()).endsWith(NONCE);
    const h = await env.CAPTURES.head(key);
    r2.serverSideChecksum = h?.checksums?.sha256
      ? [...new Uint8Array(h.checksums.sha256)].map((x) => x.toString(16).padStart(2, "0")).join("") === (await sha256(payload))
      : "not returned";
    const ranged = await env.CAPTURES.get(key, { range: { offset: 0, length: 7 } });
    r2.rangeRead = (await ranged.text()) === "capture";
    await env.CAPTURES.delete(key);

    /* Throughput at BIO capture sizes. Every call asserted, and no number is
       reported for a call that did not verify byte-for-byte length. */
    for (const mb of [0.1, 1, 8, 25]) {
      const buf = new Uint8Array(Math.round(mb * 1024 * 1024)).fill(65);
      const k = `scratch/t-${mb}-${NONCE}`;
      const tp = Date.now(); await env.CAPTURES.put(k, buf); const putMs = Date.now() - tp;
      const tg = Date.now(); const g = await env.CAPTURES.get(k); const bytes = (await g.arrayBuffer()).byteLength; const getMs = Date.now() - tg;
      await env.CAPTURES.delete(k);
      /* D-506: the mismatch records an ASSERTION as well as flipping `r2.ok`. Before this item it flipped
         `r2.ok` alone, and `r2.ok` alone flipped the answer's `ok` — so the one arm here that can find a
         real R2 defect was the one arm whose failure NOTHING NAMED. It is the item's own subject, found
         in its own subject: the record staying silent where it must speak. The assert fires only on the
         failing branch, so a green run's assertion count is unmoved. */
      if (bytes !== buf.length) {
        r2.sizes.push({ sizeMB: mb, error: "length mismatch, NO NUMBER REPORTED" }); r2.ok = false;
        assert(localize("instance-setup.livefire.r2_mb_mb_round_trip", "R2 {mb}MB round trip read back its own length", { mb: String(mb) }), bytes, buf.length);
        continue;
      }
      r2.sizes.push({ sizeMB: mb, putMs, getMs, putMBps: +(mb / (putMs / 1000)).toFixed(1), getMBps: +(mb / (getMs / 1000)).toFixed(1) });
    }
    assert("R2 capture round trip through binding", r2.roundTrip, true);
    assert("R2 range read", r2.rangeRead, true);
  } catch (e) { r2.ok = false; r2.error = String(e && /** @type {{message?: unknown}} the value caught */ (e).message || e); assert("R2 exercised without error", false, true); }

  /* ---- whole-store pass on real storage ---- */
  const tw = Date.now();
  /* REC-131 / IC-148: the store's stats under op=stats' one stamp — `dbBytes` for the admin class only
     (`instanceSetupOp` decides `capacity` from the class the door authenticated). D-464: and under its VIEWER
     stamp too, which the door sets from the same class — the store counts through it and fails closed on an absent one. */
  /** @type {StatsAnswer} */
  const stats = await get(`stats?capacity=${capacity ? "1" : "0"}&viewer=${encodeURIComponent(viewer ?? "")}`);
  /** @type {DanglingAnswer} */
  const dang = await get("dangling");
  const wholeMs = Date.now() - tw;

  const passed = A.filter((a) => a.ok).length;
  /* ---- the verdict, and what `ok` means (D-506, IC-265) ----
     RULED by BOB #32 on 2026-09-24 at 06:07Z, on the finding D-495 raised and did not settle:
     **`ok` says THE OP ANSWERED; the canary's result is `verdict`, and `failing` NAMES it.**

     Until this item `ok` was `A.every((a) => a.ok) && r2.ok` — a VERDICT over the canary's own
     assertions — and `index.mjs` dispatched it as `json(out, out.ok ? 200 : 500)`. So a canary that
     found a real defect answered `ok:false` with no `reason`, no `code` and no `error` sentence of any
     kind: one layer further out than D-270's bare-sentence residue, which at least carried words.
     Every consumer that reads `ok:false` as a refusal — `refusal-wire.test.mjs` §6c, which pinned it
     by name, and the agent worker, which deliberately holds no catalogue and passes a plane refusal
     through UNCHANGED — received from this op something it could neither translate nor name.

     `ok:false` is now reserved for a CATALOGUED REFUSAL, and this op's refusals are all raised before
     this function is reached (the class gate, the session gate's `MACHINE_CREDENTIAL_REQUIRED` — it
     read `SESSION_ROUTE_NOT_RECORDED` until REC-155 recorded §4.10's decision — the namespace gate). So
     REACHING HERE IS THE OP ANSWERING, and `ok` is true — never a verdict.

     The HTTP STATUS is deliberately NOT moved: `instanceSetupOp` (setup.mjs) keys it to `verdict` and every outcome
     answers the status it answered before, so a caller reading the status alone is not silenced by
     this change. See that site's comment. */
  const failing = A.filter((a) => !a.ok).map((a) => a.name);
  /* Every way `r2.ok` goes false records an assertion above — the catch arm and the length-mismatch
     arm each do — so `failing` names every reason the verdict is `fail`. This line is the guard for a
     future arm that forgets: a `fail` naming nothing is the silence this item closed, so it says so
     rather than answering an unexplained verdict. */
  if (!r2.ok && failing.length === 0) failing.push("R2 measurement failed, naming no assertion");
  /* DERIVED FROM `A` AND `r2.ok` DIRECTLY — the same expression `ok` carried before this item — and
     NOT from `failing.length`, deliberately. The two agree by construction, but they are computed from
     the source independently so that THE ROW'S NEGATIVE CONTROL MOVES ONE VARIABLE: drop a failing
     assertion's name from `failing` and the verdict still reads `fail`, so the arm that fails is the
     one asserting `failing` NAMES it, and no second variable moves to confuse the reading. A verdict
     chained off `failing.length` would flip to `pass` under that arm and refute nothing. */
  const verdict = A.every((a) => a.ok) && r2.ok ? "pass" : "fail";
  /** @type {{[key: string]: unknown}} */
  const storeState = { ...stats };
  storeState.danglingRefs = dang.dangling.length;
  storeState.wholeStorePassMs = wholeMs;
  return {
    ok: true,
    verdict,
    failing,
    ranAt: instantOf(env),
    store: storeName, nonce: NONCE, totalMs: Date.now() - t0,
    summary: `${passed}/${A.length} assertions passed`,
    assertions: A,
    r2,
    storeState,
    note: localize("instance-setup.livefire.confined_to_the_scratch_namespace", "Confined to the scratch namespace. Live state is unreachable from this token class."),
  };
}
