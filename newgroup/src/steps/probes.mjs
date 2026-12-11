/* R7, R8, R9, R43, R44: what the install asks the account before it creates anything: whether a script is there, the plan,
 * whether storage is on, the buckets and the workers.dev address. */
import { cf, special } from "./api.mjs";
import { uploadForm } from "./bytes.mjs";
/** @import { Failure, JsonValue, Session } from "./api.mjs" */

/* A failure this module's own code caught, read for its marks (R2). */
/** @param {unknown} e @returns {Failure} */
const failed = (e) => /** @type {Failure} */ (e);
/* A member of an answer, read as a property read reads it: none for a value that is not an object. */
/** @param {JsonValue | undefined} v @param {string} key @returns {JsonValue | undefined} */
const fieldOf = (v, key) => (typeof v === "object" && v !== null && !Array.isArray(v) ? v[key] : undefined);

/**
 * R8: true when the script's settings answer, false only on a 404.
 * @param {Session} token
 * @param {string} acct
 * @param {string} slug
 * @returns {Promise<boolean>}
 * @throws {Error} any other failure: a lookup that fails is not a lookup that found nothing
 */
async function scriptExists(token, acct, slug) {
  try { await cf(token, `/accounts/${acct}/workers/scripts/${slug}/settings`); return true; }
  catch (e) { if (failed(e).status === 404) return false; throw e; }
}

/* DIST-3 / DEC-42: Workers Paid IS a requirement, and the plan is established
   by PROVOKING the platform, never by reading a plan field — a field is a
   claim, a refusal is a measurement (the 2026-07-31 BOB session measured the
   provocation and free-tier-fleet-probe.mjs reproduces it). A PUT carrying
   `limits.cpu_ms` is refused on Free with code 100328 and accepted on Paid.
   The probe script is a throwaway with a fixed recognisable name, deleted on
   the spot; a fixed name means a re-run converges on any leftover instead of
   accumulating strays. Three honest answers and no fourth: "free", "paid",
   or "unknown" with the reason — an unverified plan is not a verified one. */
/** @type {string} */
const PLAN_PROBE = "bio-plan-probe";
/**
 * R7: the plan the platform answered: Free; unknown, with the platform's message where it gave one; or Paid, `leftover` true
 * when the probe could not be deleted.
 * @typedef {{ plan: "free" } | { plan: "unknown", detail: string | undefined } | { plan: "paid", leftover: boolean }} Plan
 */
/**
 * R7: the plan, found by provoking the platform.
 * @param {Session} token
 * @param {string} acct
 * @returns {Promise<Plan>}
 */
async function establishPlan(token, acct) {
  const meta = { main_module: "index.mjs", compatibility_date: "2026-07-01",
                 limits: { cpu_ms: 50000 } };
  const src = 'export default { async fetch() { return new Response("bio plan probe"); } };';
  try {
    await cf(token, `/accounts/${acct}/workers/scripts/${PLAN_PROBE}`,
      { method: "PUT", body: uploadForm(meta, src) });
  } catch (e) {
    const f = failed(e);
    if (f.code === 100328) return { plan: "free" };
    return { plan: "unknown", detail: f.message };
  }
  let leftover = false;
  try { await cf(token, `/accounts/${acct}/workers/scripts/${PLAN_PROBE}?force=true`,
    { method: "DELETE" }); }
  catch { leftover = true; /* stated to the operator, not swallowed */ }
  return { plan: "paid", leftover };
}

/* R43: whether the account may use R2 at all, asked by a read that creates nothing. Cloudflare's R2 error table gives 10042 for an
   account not entitled to the feature (403; measured on the rehearsal account, K4970) and 10073 for a bucket that already
   exists. Codes are matched, never words. */
const R2_NOT_ENTITLED = 10042, R2_BUCKET_CONFLICT = 10073;
/**
 * @param {Session} token
 * @param {string} acct
 * @returns {Promise<{ state: "on" } | { state: "not_entitled" } | { state: "permission" } | { state: "unknown", said: string | undefined }>}
 */
async function storageEntitlement(token, acct) {
  try { await cf(token, `/accounts/${acct}/r2/buckets`); return { state: "on" }; }
  catch (e) {
    if (special(e)) throw e;
    const f = failed(e);
    if (f.code === R2_NOT_ENTITLED) return { state: "not_entitled" };
    if (f.status === 403) return { state: "permission" };
    return { state: "unknown", said: f.message };
  }
}

/* Both buckets or neither: the fence is a pair. R2's BucketConflict (10073) counts as created, so a re-run after a mid-flight
   failure converges instead of failing on its own earlier success. The names are the copy's own (R2, `namesFor`). Returns the
   buckets that were already there (R6: what an earlier run left). */
/**
 * @param {Session} token
 * @param {string} acct
 * @param {{ captures: string, published: string }} names the copy's bucket names
 * @returns {Promise<string[]>} the buckets that were already there
 * @throws {Error} any failure but R2's BucketConflict
 */
async function ensureBuckets(token, acct, names) {
  /** @type {string[]} */
  const there = [];
  for (const name of [names.captures, names.published]) {
    try { await cf(token, `/accounts/${acct}/r2/buckets`, { method: "POST", body: JSON.stringify({ name }), idem: true }); }
    catch (e) { if (failed(e).code !== R2_BUCKET_CONFLICT) throw e; there.push(name); }
  }
  return there;
}

/* R44: the workers.dev prefix is the account's and permanent in practice, so the founder chooses it. `addressState` reads it and,
   with none, proposes the copy's slug; it registers nothing. */
/** @param {Session} token @param {string} acct @returns {Promise<JsonValue>} the prefix the account holds, null for none */
async function heldPrefix(token, acct) {
  try { return fieldOf(await cf(token, `/accounts/${acct}/workers/subdomain`), "subdomain") || null; }
  catch (e) { if (failed(e).status !== 404) throw e; return null; }
}
/**
 * @param {Session} token
 * @param {string} acct
 * @param {string} slug
 * @returns {Promise<{ sub: JsonValue, proposed: null } | { sub: null, proposed: string }>}
 */
async function addressState(token, acct, slug) {
  const sub = await heldPrefix(token, acct);
  return sub ? { sub, proposed: null } : { sub: null, proposed: slug };
}

/* Registers exactly the name the founder chose. Cloudflare offers no availability check; a taken prefix is HTTP 403 with code
   10031, measured on the rehearsal account (K4970), decided by the code and never the words. HTTP 409 stays taken too. A 403
   without that code is a refusal like any other: thrown with Cloudflare's message. */
const SUBDOMAIN_UNAVAILABLE = 10031;
/**
 * @param {Session} token
 * @param {string} acct
 * @param {string} name
 * @returns {Promise<{ ok: true } | { ok: false, taken: true }>}
 * @throws {Error} any refusal but a taken name, with Cloudflare's message
 */
async function registerSubdomain(token, acct, name) {
  try { await cf(token, `/accounts/${acct}/workers/subdomain`, { method: "PUT", body: JSON.stringify({ subdomain: name }) }); }
  catch (e) { const f = failed(e); if ((f.code === SUBDOMAIN_UNAVAILABLE || f.status === 409) && !special(e)) return { ok: false, taken: true }; throw e; }
  return { ok: true };
}

/* R9 (amended by R44): enables the copy's address on the prefix the account holds and registers nothing; with none held the
   caller has skipped its choice, which is a fault of the caller, not a sentence for the founder. */
/**
 * @param {Session} token
 * @param {string} acct
 * @param {string} slug the copy's script
 * @returns {Promise<{ sub: JsonValue, registered: null }>}
 * @throws {Error} `noPrefix` when the account holds no prefix
 */
async function ensureSubdomain(token, acct, slug) {
  const sub = await heldPrefix(token, acct);
  if (!sub) throw Object.assign(new Error("no workers.dev prefix is registered on this account"), { noPrefix: true });
  await cf(token, `/accounts/${acct}/workers/scripts/${slug}/subdomain`,
    { method: "POST", body: JSON.stringify({ enabled: true }) });
  return { sub, registered: null };
}
/* Kept only so the installer, which still imports it, loads until its job (R84) moves to `addressState`; no candidates beyond the slug. */
/**
 * @param {Session} token
 * @param {string} acct
 * @param {string} slug
 * @returns {Promise<{ sub: JsonValue, candidates: string[] }>}
 */
const offerSubdomain = async (token, acct, slug) => {
  const { sub, proposed } = await addressState(token, acct, slug);
  return { sub, candidates: proposed ? [proposed] : [] };
};
export { scriptExists, PLAN_PROBE, establishPlan, storageEntitlement, ensureBuckets, addressState, registerSubdomain, offerSubdomain, ensureSubdomain };
