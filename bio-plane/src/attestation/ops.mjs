/* attestation's op (requirements: `build/requirements/attestation.md`, R1–R3). The `op=attest` Worker arm, moved from
 * `provenance/ops.mjs` with N512 (K1193; T25), where it had moved out of `legacy-index`' `src/index.mjs` at T18: the
 * control plane routes to it and hands in its envelope helpers (`json`, `doAnswer`, `storageAbsent`), the evidence
 * store's key for a digest (`captureKey`) and its stamps; it answers the Response the arm answered before the move,
 * byte for byte. The plane composes it (`plane/door.mjs`, since its T25 L11 job). */

import { attest, attestStatus } from "./index.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** @import { AttestAnswer, AttestBody, HoldsAnswer } from "./index.mjs" */

/** `op=attest`'s answer: `attest`'s, with the store's name and the caller's token class. @typedef {AttestAnswer & {store: string, tokenClass: string}} AttestOpAnswer */
/** `op=attest`'s refusal of a request that is not a POST. @typedef {{ok: false, error: string}} NotAPost */
/**
 * What `doAnswer` reads from the store's envelope: whether it `answered`, and its `result`, any value the store answered
 * (provenance's `registerholds` answer, which the arm reads member by member as `attest`'s `holds`); null when it read none.
 * @typedef {{readonly answered?: unknown, readonly result?: unknown} | null} StoreRead
 */
/**
 * What the control plane hands the arm: its envelope helpers, the evidence store's key for a digest, and its stamps.
 * `json` and `storageAbsent` make the reply (`R`, a Response at the door), which the arm hands back as made; `doAnswer`
 * reads the store's reply (`S`).
 * @template S, R
 * @typedef {Object} AttestPlane
 * @property {(body: AttestOpAnswer | NotAPost, status: number) => R} json
 * @property {(reply: Promise<S>) => Promise<StoreRead>} doAnswer
 * @property {(op: string, detail: string) => R} storageAbsent
 * @property {(storeName: string, sha: string) => string} captureKey
 * @property {string} storeName
 * @property {string} cls the caller's token class
 */
/**
 * The evidence bucket, as the arm asks it: `head` by key (its answer read only for whether it is truthy), and `put` of a
 * token's bytes under a key, with their digest.
 * @typedef {{head: (key: string) => Promise<unknown>, put: (key: string, bytes: Uint8Array, options: {sha256: string}) => Promise<unknown>}} AttestBucket
 */
/** The Worker's environment, as the arm reads it: the evidence bucket, where one is bound. @typedef {{readonly CAPTURES?: AttestBucket | null}} AttestEnv */
/** The store's Durable Object stub, answering `S` (a Response at the door). @template S @typedef {{fetch: (url: string) => Promise<S>}} AttestStore */
/** The request, as the arm reads it: its method, and its body parsed as JSON. @typedef {{readonly method: string, json: () => Promise<unknown>}} AttestRequest */

/* Co-attestation over a capture hash.
 *
 * The doctrine's asymmetry: a self-recorded hash proves integrity since
 * capture and nothing about origin, because it is the group attesting to
 * itself. A timestamp token is issued by somebody the group does not
 * control, so it proves the capture EXISTED at the claimed instant, which
 * is the part an attacker holding a write token cannot forge.
 *
 * Every attempt is recorded, successes and failures alike, in the shape
 * C-18.1 requires. The doctrine is explicit that a failed attempt is
 * recorded with its reason and never omitted: a provenance register showing
 * no attempt and one showing an attempt that failed are different claims,
 * and collapsing them would let an absence read as a success.
 */
/** op=attest (R1–R3): `attest` over the working bucket by digest, the network, and the store's register and receipts
 *  (D-476's `registerholds`, provenance's op, which answers whether a receipt or the register names the hash). */
/**
 * @template S, R
 * @param {AttestRequest} req
 * @param {AttestEnv} env
 * @param {AttestStore<S>} store
 * @param {AttestPlane<S, R>} plane
 * @returns {Promise<R>}
 */
export async function attestOp(req, env, store, { json, doAnswer, storageAbsent, captureKey, storeName, cls }) {
  if (req.method !== "POST") return json({ ok: false, error: "attest is a POST" }, 405);
  const captures = env.CAPTURES;
  if (!captures || typeof captures.put !== "function")
    return storageAbsent("attest", word("capture.response.group_civicsmith_evidence"));
  /** @type {unknown} */
  const body = await req.json().catch(() => null);
  const attested = await attest(isBody(body) ? body : {}, {
    head: (sha) => captures.head(captureKey(storeName, sha)),
    put: (sha, bytes) => captures.put(captureKey(storeName, sha), bytes, { sha256: sha }),
    fetch: (url, init) => fetch(url, init),
    holds: async (sha) => {
      const hOut = await doAnswer(store.fetch(`http://x/registerholds?sha256=${encodeURIComponent(sha)}`));
      return holdsRead(hOut && hOut.answered ? hOut.result : null);
    },
  });
  return json({ ...attested, store: storeName, tokenClass: cls }, attestStatus(attested));
}

/* `registerholds`' answer, as `attest` reads it (R1): its `acquired` and `registered`, each as the store answered it; a
   result that is no object but truthy is an answer naming neither, and one that is falsy is no answer. */
/** @param {unknown} r @returns {HoldsAnswer} */
function holdsRead(r) {
  if (!r) return null;
  if (typeof r !== "object") return {};
  return { acquired: "acquired" in r ? r.acquired : undefined, registered: "registered" in r ? r.registered : undefined };
}

/* What the request's body may be read as: anything but a value that does not stand for itself (`attest` reads each
   member it asks for, and refuses one that is not as it says). A body that is no such value is read as `{}`, as one
   that did not parse is. */
/** @param {unknown} v @returns {v is AttestBody} */
function isBody(v) {
  return !!v;
}

/* R11 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  attest: { classes: ["admin","member","probe"], mutating: true, weight: "attested", description: localize("attestation.declared.attest", "capture-directed: co-attestation of a capture's existence in time (metadata published in capture_acts)"),
    fields: { accepts: ["sha256","archive","locator"], requires: ["sha256"] } },
});
