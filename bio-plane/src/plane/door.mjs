/* plane R6: the hooks `control-plane`'s `makeFetch` takes, composed from the arms' owners' handlers. Moved from
   `src/index.mjs` (legacy-index map §1a, "composition root"; K846) once each arm's owner had taken its handler: what is
   left is which handler answers which op, and the stamps and helpers each is handed. Every stamp is control-plane's,
   set from the authenticated caller; every answer is the handler's (R9). */
import { bootstrapOp, INSTANCE_SETUP_OPS, instanceSetupOp } from "../setup.mjs";
import { caseRatifyStatement, NS_RATIFY } from "../sshsig.mjs";
import { MACHINE_AUTHOR_PREFIX, MACHINE_CLASS_PREFIX } from "../record-grammar/actors.mjs";
import { publicReadDoorOp } from "../public-read/door.mjs";
import { publicationDoorOp } from "../publication/door.mjs";
import { affordancesOp } from "../affordances.mjs";
import { QUEUE_DOOR_OPS, queueOp } from "../queue/door.mjs";
import { registerAuditOp } from "../provenance/ops.mjs";
import { attestOp } from "../attestation/index.mjs";
import { withBiasChecks } from "../bias/index.mjs";
import { GOVERNOR_OPS, governorOpResponse } from "../host-governor/index.mjs";
/* R37 (N826; K2630): the knock is doorbell's, never capture's copy (deleted in T43, N849). */
import { doorbellPublicOp } from "../doorbell/door.mjs";
import { captureOp } from "../capture/ops.mjs";
import { monitorOp } from "../monitoring/index.mjs";
import { EXTRACTION_OPS, extractionOp, acquireReadingOp, pageTranscribeOp } from "../extraction/ops.mjs";
import { CONNECTIONS_OPS, connectionsOp } from "../connections/ops.mjs";
import { ratificationOp } from "../ratification/ops.mjs";
import { ACT_GATE } from "../op-declarations/index.mjs";
import { askOp, actionDraftOp, ACTION_DRAFT_OPS } from "../store-assembly/index.mjs";
/* K1907, K2041: the answer's envelope is answer-envelope's (its R1–R5); the reads of a case, a capture's key and the
   store's absence stay control-plane's, with the namespace names it re-exports from admission. */
import { json, doAnswer, storeSilent, storeRefusal, STORE_SILENT_REASON, STORE_SILENT_DETAIL,
         requiredArgument } from "../answer-envelope/index.mjs";
import { SCRATCH, sha256Hex, caseReader, captureKey, storageAbsent } from "../control-plane/index.mjs";
import { storeStub } from "../store-place.mjs";

/** @import { DoorHelpers as PublicReadHelpers } from "../public-read/door.mjs" */
/** @import { DoorHelpers as PublicationHelpers } from "../publication/door.mjs" */
/** @import { KnockHooks } from "../doorbell/door.mjs" */
/** @import { BootstrapOptions, BootstrapCaller, InstanceSetupOpOptions, TimingSink } from "../setup.mjs" */
/** @import { DoorStamps } from "../queue/door.mjs" */
/** @import { AuditOpHelpers } from "../provenance/ops.mjs" */
/** @import { AttestPlane } from "../attestation/ops.mjs" */
/** @import { GovernorPlane } from "../host-governor/index.mjs" */
/** @import { MonitorDoor } from "../monitoring/index.mjs" */
/** @import { ExtractionStamps, AcquireReadingStamps } from "../extraction/ops.mjs" */
/** @import { OpStamps } from "../connections/ops.mjs" */
/** @import { RatifyCtx } from "../ratification/ops.mjs" */
/** @import { AffordancesDoor } from "../affordances.mjs" */
/** @import { Handlers as CaptureHandlers } from "../capture/ops.mjs" */
/** @import { AiPresented, PresentedCredential } from "../admission/index.mjs" */

/** The Worker's bindings and the store's stub as control-plane's door hands them to the hooks, which hand them on to the
 *  arms. Left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"): no kind of this module's
 *  joins what the arms state they take, for store-assembly states its ask's and draft's bindings and stub (`DoorEnv`,
 *  `BioStub`) outside its interface files, ratification its bindings and stub (`RatifyEnv`, `DoStub`) outside its
 *  interface, and public-read, affordances, capture and control-plane state none; it waits on store-assembly,
 *  ratification, public-read, affordances, capture and control-plane. @typedef {*} PlaneEnv */
/** @typedef {*} PlaneStub the store's stub, as `PlaneEnv` says */
/** The `ai` credential the door admitted, as the hooks read it: its principal and token. @typedef {{principal: string,
 *  tokenId: string}} AiCredential */
/** What control-plane's door hands the public hook (control-plane R1–R25; admission R20, R21).
 *  @typedef {Object} PublicHookArgs
 *  @property {Request} req @property {URL} url @property {PlaneEnv} env @property {string} op @property {PlaneStub} stub
 *  @property {string} fp the caller's fingerprint
 *  @property {AiPresented} presentedAi the `ai` credential the caller presented, as the door read it (admission's)
 *  @property {PresentedCredential | null} [credential] the caller's presented credential (header or body, never the query)
 *  @property {string | null} [country] Cloudflare's country of the request
 *  @property {TimingSink | null} [stateTiming] the door's timing sink (R96)
 */
/** What control-plane's door hands the gated hook: the op and the stamps of the authenticated caller (control-plane R17).
 *  @typedef {Object} GatedHookArgs
 *  @property {Request} req @property {URL} url @property {PlaneEnv} env @property {string} op
 *  @property {string} cls the caller's class @property {boolean} viaSession
 *  @property {string | null} sessMember @property {string | null} sessViewer @property {string | null} sessIdentity
 *  @property {unknown} sessRights @property {readonly string[] | ReadonlySet<string> | null} sessCaps
 *  @property {AiCredential | null} aiCred the `ai` credential, for an `ai` caller
 *  @property {string} storeName @property {PlaneStub} stub @property {unknown} grantMember an ask's grant's member
 *  @property {string | null} [trace] @property {string | null} [memberRef]
 *  @property {unknown} [timings] `acquire`'s stage timings (control-plane R115), handed to capture
 *  @property {((document: unknown) => unknown) | null} [deferReading] `acquire`'s deferral (control-plane R120)
 *  @property {TimingSink | null} [stateTiming] the door's timing sink (R96)
 */
/** The door's timing sink, where a handler's context carries it (R96). @typedef {{stateTiming?: TimingSink}} Timed */

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here: answer-envelope's `doAnswer`
   and `storeRefusal` (and, for publication and provenance, its `storeSilent`), where an arm states a function of another
   kind (each waits on answer-envelope and on that arm: public-read, publication, doorbell, instance-setup, queue,
   provenance, attestation, host-governor, monitoring, extraction, connections, ratification; affordances, whose
   `StoreAnswer` states the store's result as its own `StoreResult` where answer-envelope states any JSON, and whose
   `storeRefusal` takes that answer where answer-envelope's takes one with its reply; and capture, whose `StoreSilentFn`
   takes a null correlation, whose `StoreRefusalFn` takes an answer without a reply and whose `DoAnswerFn` answers its own
   `Answered`, where answer-envelope states none of these); control-plane's
   `caseReader`, whose answer, handed to
   publication's `readerOf`, may be a silence without a viewer where publication states a viewer always present (waits on
   control-plane, admission and publication); extraction's `acquireReadingOp`, handed capture's acquired answer as the
   door reads it (waits on capture and extraction, which each state the answer in a kind of its own); bias's `withBiasChecks`, which states a gate ratification's
   `WithBiasChecks` does not take (waits on bias and ratification); and the stamps an arm states narrower than the door
   hands them: queue's `viewer` and `member`, instance-setup's `viewer`, connections' `viewer` and `identity`, always text,
   where a session's stamps may be null, ratification's `sessViewer`, always text, and capture's `sessMember`, text or
   absent, where the door hands null for no session's member (waits on queue, instance-setup, connections, ratification
   and capture); and capture's `readAcquired`, which capture states answers its `ReadResult` (a `Response` or none to
   relay), where the hook answers what extraction's `acquireReadingOp` states, a reply that may be null (waits on capture
   and extraction). */
/** @param {*} v @returns {*} */
const unstated = (v) => v;

/** The `ai` credential of an `ai` caller, which the door hands with every `ai` caller; read of no credential, it throws a
 *  `TypeError`, as reading a member of null did. @param {AiCredential | null} cred @returns {AiCredential} */
const aiCredOf = (cred) => { if (cred === null) throw new TypeError("Cannot read properties of null: the ai credential"); return cred; };

/* R96 (fix round 8, G106, G120; control-plane R128): the door's `stateTiming(name, ms)`, handed in the context the door gives these hooks, reaches
   every handler's context as `stateTiming`; absent when the door gave none (a module's call is then a no-op). Nothing is made up here. */
/** @param {Timed} io a handler's context @param {TimingSink | null} stateTiming */
const timed = (io, stateTiming) => { if (typeof stateTiming === "function") io.stateTiming = stateTiming; };

/* The public ops: each owner's handler asked in turn; the bootstrap report answers any other. */
/* K2062 (control-plane's door, admission R20, R21): the hook is handed the caller's presented `credential` (read from the
   header or body, never the query), the keyed `source` and Cloudflare's `country`. `credential` reaches the readers of a
   case (`caseReader`, admission's `readerOf`); `country` reaches doorbell's knock (doorbell R20). A JSON body's `token` is
   the caller's credential and no arm passes it on. */
/** @param {PublicHookArgs} args @returns {Promise<Response>} */
export async function publicOp({ req, url, env, op, stub, fp, presentedAi, credential = null, country = null, stateTiming = null }) {
  {
    /** @type {PublicReadHelpers & Timed} */
    const io = { json, requiredArgument, storeSilent, storeRefusal: unstated(storeRefusal), doAnswer: unstated(doAnswer) };
    timed(io, stateTiming);
    const pr = await publicReadDoorOp(op, url, env, stub, io); if (pr) return pr;
  }
  {
    /** @type {PublicationHelpers & Timed} */
    const io = { json, storeSilent: unstated(storeSilent), storeRefusal: unstated(storeRefusal), doAnswer: unstated(doAnswer), sha256Hex, NS_RATIFY,
      caseRatifyStatement, readerOf: () => unstated(caseReader(url, env, "bio", presentedAi.cred, credential)),
      /* publication R73 (F1; K2011): the request's body, read on a copy and only when its door asks for it, so the
         review copy's secret arrives in the body and the request stays readable by the arms after it. */
      body: () => req.clone().json() };
    timed(io, stateTiming);
    const pd = await publicationDoorOp(op, url, stub, io); if (pd) return pd;
  }
  /* Anyone, no token, no session: the doorbell (R37), confined to the inbox namespace. */
  {
    /** @type {KnockHooks & Timed} */
    const io = { json, requiredArgument, storeSilent, storeRefusal, doAnswer: unstated(doAnswer), country };
    timed(io, stateTiming);
    const knocked = await doorbellPublicOp(op, req, env, stub, io); if (knocked) return knocked;
  }
  /* R95 (T51; instance-setup, K4076): the bootstrap report states its seven facts only to a credentialed caller, handed as
     the control plane resolves who is asking (`caseReader`, the admission gate's `readerOf`): `{cls: "admin"}` for an
     admin-class token or an administrator's signed-in session; none for a caller that presented nothing, a stranger or a
     store silence, who is answered R132's key set only. */
  /** @type {BootstrapCaller | null} */
  let caller = null;
  try {
    const reader = await caseReader(url, env, "bio", presentedAi.cred, credential);
    if (!reader.silent) {
      /* the reader's class and viewer, absent from a silence (admission's `caseReader` answer) */
      const cls = "cls" in reader ? reader.cls : undefined;
      const seen = "viewer" in reader ? reader.viewer : undefined;
      /* instance-setup R103 (fix round 8, G114): a signed-in member's viewer, in the session's form the door stamps elsewhere (never a machine identity),
         so the report carries her `language` and `words_version`; absent without a session. */
      const viewer = (cls === "member" || cls === "admin") && typeof seen === "string" && seen !== ""
                     && !seen.startsWith(MACHINE_CLASS_PREFIX) ? seen : null;
      if (cls === "admin" && viewer) caller = { cls: "admin", viewer };
      else if (cls === "admin") caller = { cls: "admin" };
      else if (viewer) caller = { viewer };
    }
  } catch { caller = null; }
  /** @type {BootstrapOptions & Timed} */
  const io = { stub, json, storeSilent, storeRefusal: unstated(storeRefusal), doAnswer: unstated(doAnswer), caller };
  timed(io, stateTiming);
  return bootstrapOp(url, env, fp, io);
}

/* The admitted ops whose handler is a module's door; undefined for control-plane's generic forward. */
/** @param {GatedHookArgs} args @returns {Promise<unknown>} the handler's answer, or undefined for control-plane's generic forward */
export async function gatedOp({ req, url, env, op, cls, viaSession, sessMember, sessViewer, sessIdentity, sessRights,
                                sessCaps, aiCred, storeName, stub, grantMember, trace = null, memberRef = null, timings = null, deferReading = null, stateTiming = null }) {
  /** @returns {PlaneStub} */
  const store = () => storeStub(env, storeName);
  /* The stamps, from the authenticated caller: a session's member, viewer and identity; an `ai` credential's principal
     as its viewer and identity, and `class:ai/<tokenId>` as its author (control-plane R17, as its generic forward stamps
     it; REC-134; N866): no arm below that takes `author` records the `token:` form for an `ai` caller; (T44; N874)
     `class:ai/<tokenId>` as its `by` too, never `class:ai` alone; a binding class as `class:<cls>`, or `token:<cls>` as
     an author (D-311). */
  const viewer = viaSession ? sessViewer : cls === "ai" ? aiCredOf(aiCred).principal : `${MACHINE_CLASS_PREFIX}${cls}`;
  const identity = viaSession ? sessIdentity : cls === "ai" ? aiCredOf(aiCred).principal : `${MACHINE_CLASS_PREFIX}${cls}`;
  const author = viaSession ? sessMember
    : cls === "ai" ? `${MACHINE_CLASS_PREFIX}ai/${aiCredOf(aiCred).tokenId}` : `${MACHINE_AUTHOR_PREFIX}${cls}`;
  const by = viaSession ? sessMember : cls === "ai" ? `${MACHINE_CLASS_PREFIX}ai/${aiCredOf(aiCred).tokenId}` : `${MACHINE_CLASS_PREFIX}${cls}`;

  /* B2 (K1674): the ask, a member's own act, carried to agent-worker with the grant and the member's account. */
  /* R55 (T48; N1015; K3103; control-plane R93): the door's `trace` and member ref, minted per request by the door and handed
     here in process, reach the ask's call to agent-worker as headers (`ask.mjs`' `doorHeaders`); none is taken from the
     caller, and none is read here. */
  if (op === "ask") {
    /** @type {{req: Request, url: URL, env: PlaneEnv, viaSession: boolean, sessMember: string | null, grantMember: unknown,
     *  trace: string | null, memberRef: string | null, stateTiming?: TimingSink}} */
    const door = { req, url, env, viaSession, sessMember, grantMember, trace, memberRef };
    timed(door, stateTiming);
    return askOp(door);
  }
  /* R41 (T45; K2824, K2881): the assistant's infraction and reply-bearing drafts, a member's own act on the `bio` object */
  if (ACTION_DRAFT_OPS.includes(op)) {
    /** @type {{req: Request, url: URL, env: PlaneEnv, op: string, viaSession: boolean, sessMember: string | null,
     *  sessViewer: string | null, trace: string | null, memberRef: string | null, stateTiming?: TimingSink}} */
    const door = { req, url, env, op, viaSession, sessMember, sessViewer, trace, memberRef };
    timed(door, stateTiming);
    return actionDraftOp(door);
  }
  if (op === "affordances") {
    /** @type {AffordancesDoor<Response | Promise<Response> | null | undefined, Response, Response, Response> & Timed} */
    const io = { json, doAnswer: unstated(doAnswer), storeSilent, storeRefusal: unstated(storeRefusal), gate: ACT_GATE, viewer, identity, author,
      by, storeName, cls };
    timed(io, stateTiming);
    return affordancesOp(url, store(), io);
  }
  if (QUEUE_DOOR_OPS.includes(op)) {
    /** @type {DoorStamps<Response> & Timed} */
    const io = { json, doAnswer: unstated(doAnswer), storeRefusal: unstated(storeRefusal), storeSilent, gate: ACT_GATE,
      storeName, cls, viewer: unstated(viewer), member: unstated(viaSession ? sessMember : "") };
    timed(io, stateTiming);
    return queueOp(op, url, store, io);
  }
  if (op === "registeraudit") {
    const st = store();
    /** @type {AuditOpHelpers<Response, Response, Response, Response> & Timed} */
    const io = { json, doAnswer: unstated(doAnswer), storeSilent: unstated(storeSilent), storeRefusal: unstated(storeRefusal), captureKey,
      storeName, cls };
    timed(io, stateTiming);
    return registerAuditOp(env, st, io);
  }
  if (INSTANCE_SETUP_OPS.includes(op)) {
    /** @type {InstanceSetupOpOptions & Timed} */
    const io = { cls, scratch: SCRATCH, json, doAnswer: unstated(doAnswer), storeSilent, storeRefusal: unstated(storeRefusal), viewer: unstated(viewer) };
    timed(io, stateTiming);
    return instanceSetupOp(op, url, env, storeName, io);
  }
  if (CONNECTIONS_OPS.includes(op)) {
    /** @type {OpStamps & Timed} */
    const io = { json, doAnswer: unstated(doAnswer), storeRefusal: unstated(storeRefusal), storeSilent,
      viewer: unstated(viewer), identity: unstated(identity) };
    timed(io, stateTiming);
    return connectionsOp(op, url, store, io);
  }
  if (GOVERNOR_OPS.includes(op)) {
    /** @type {GovernorPlane & Timed} */
    const io = { json, doAnswer: unstated(doAnswer), storeRefusal: unstated(storeRefusal), storeSilent };
    timed(io, stateTiming);
    return governorOpResponse(op, url, store, io);
  }
  {
    /* `timings` is the door's own member beside capture's `Handlers`, which states none of that name (capture reads none). */
    /** @type {CaptureHandlers & Timed & {timings: unknown}} */
    const io = { json, storeSilent: unstated(storeSilent), storeRefusal: unstated(storeRefusal), doAnswer: unstated(doAnswer), storageAbsent,
      requiredArgument, cls, member: viaSession, sessMember: unstated(sessMember), storeName, key: (/** @type {string} */ s) => captureKey(storeName, s), viewer,
      timings, trace,   /* control-plane R115: `acquire`'s stage timings; capture R99: the door's `trace`, sent to the object as a header so it holds them under it (plane R73) */
      readAcquired: unstated(async (/** @type {{document?: unknown} | null | undefined} */ answer, /** @type {PlaneStub} */ st) => {
        /* R75 (K4440; control-plane R120): the door asks of the document just filed whether its reading will not fit the bound; if so the read
           step is skipped and the document answered with `reading_pending: true`, the reading following by `readHeld` and the object's alarm.
           A hook that throws defers nothing: the kept capture is read as it always was. (R76 amended, K4916) Its answer is awaited: a promise of
           `true` defers; one that rejects, like a throw, defers nothing. */
        let deferred = false;
        try { deferred = typeof deferReading === "function" && (await deferReading(answer && answer.document)) === true; } catch { deferred = false; }
        /** @type {AcquireReadingStamps} */
        const stamps = { json, storeSilent, storeRefusal: unstated(storeRefusal), doAnswer: unstated(doAnswer), storeName };
        return deferred ? { body: { ...answer, reading_pending: true } }
                        : acquireReadingOp(unstated(answer), st, stamps);
      }) };
    timed(io, stateTiming);
    const c = await captureOp(op, req, url, env, store, io);
    if (c) return c;
  }
  if (EXTRACTION_OPS.includes(op)) {
    /** @type {ExtractionStamps & Timed} */
    const io = { json, storeSilent, storeRefusal: unstated(storeRefusal), doAnswer: unstated(doAnswer),
      storageAbsent, requiredArgument, cls, session: viaSession, caps: sessCaps, viewer, author, storeName };
    timed(io, stateTiming);
    return extractionOp(op, url, env, store, io);
  }
  /* R36 (K2635, K2656; control-plane R74): a member's transcription of a stored scan's unread pages, extraction's exported
     handler, beside `pdfstructure`'s arm, with the same stamps. */
  if (op === "pagetranscribe") {
    const st = store();
    /** @type {ExtractionStamps & Timed} */
    const io = { json, storeSilent, storeRefusal: unstated(storeRefusal), doAnswer: unstated(doAnswer),
      storageAbsent, requiredArgument, cls, session: viaSession, caps: sessCaps, viewer, author, storeName, trace, memberRef };
    timed(io, stateTiming);
    return pageTranscribeOp(url, env, st, io);
  }
  if (op === "attest") {
    const st = store();
    /** @type {AttestPlane<Response, Response> & Timed} */
    const io = { json, doAnswer: unstated(doAnswer), storageAbsent, captureKey, storeName, cls };
    timed(io, stateTiming);
    return attestOp(req, env, st, io);
  }
  if (op === "monitor") {
    const st = store();
    /** @type {MonitorDoor<Response, Promise<Response>> & Timed} */
    const io = { json, storeSilent, storeRefusal: unstated(storeRefusal), requiredArgument, doAnswer: unstated(doAnswer),
      viaSession, sessViewer, storeName, cls };
    timed(io, stateTiming);
    return monitorOp(req, st, io);
  }
  /** @type {RatifyCtx & Timed} */
  const io = { env, json, doAnswer: unstated(doAnswer), storeSilent, storeRefusal: (out) => storeRefusal(out), storeName, cls, aiCred, viaSession,
    sessViewer: unstated(sessViewer), sessRights, withBiasChecks: unstated(withBiasChecks), STORE_SILENT_REASON, STORE_SILENT_DETAIL };
  timed(io, stateTiming);
  return ratificationOp(op, req, stub, io);
}
