/* store-request R26–R29 (K5162; copies of control-plane's R41, R57, R77, R80, R90, R93, K624): the four door ops whose shaping was the
   control plane's, each a function of what the door hands it (the request, the stamps, the hooks or the object's stub it calls) answering
   the `Response` the door gives today. They read no clock (`at` is handed in), mint no trace (the door's `trace` and `memberRef` are handed
   in) and hold no sentence of their own: the refusals are the owners' as given, and the one sentence read is `setup-words` `word(key)`.
   control-plane's Wave B job deletes its copies and calls these. */
import { json, doAnswer, storeSilent, CHECK_FAMILIES } from "../answer-envelope/index.mjs";
import { tokenRefusedSeen } from "../signin-door/index.mjs";
import { word, localize } from "../setup-words/index.mjs";
import { machineFences, renderPack } from "../skillpack.mjs";
/** @import { Pack, MachineFence } from "../skillpack.mjs" */

/** (control-plane R57, R90) The two drafts the object is asked for with no owner before them. */
export const TEXT_CHECK = "textcheck";
export const READ_TRANSLATE = "readtranslate";
/** What the plane's draft answer carries for its own use and never for the member. */
const DRAFT_INTERNAL = Object.freeze(["ok", "grant", "suggestions", "read", "usage", "calls"]);

/* THE KINDS THIS MODULE STATES. A body or an answer it is handed (the request's parsed body, the hook's or the object's
   answer) is read as `Members` and shaped by this module's own guards; what it hands on of it is handed on unchanged. */
/** An object's members by name, each of no known kind until read. @typedef {{[member: string]: unknown}} Members */
/** The stamps `agentPackOp` reads of those the door holds: the store's name and the caller's class, which its answer names.
 *  @typedef {Object} PackStamps
 *  @property {string | undefined} storeName
 *  @property {string | null | undefined} cls
 */
/** What the hook is asked beside the door's stamps (R26): the untargeted `affordances` request with no body, its address and the op's name.
 *  @typedef {{req: Request, url: URL, op: string}} AffordancesAsk */
/** The arguments of `agentPackOp` (R26): the page's address and headers, the hook the plane composes, and every stamp the door holds,
 *  handed on to the hook as given.
 *  @template {PackStamps} S
 *  @typedef {Object} AgentPackArgs
 *  @property {string | URL} url
 *  @property {Headers} headers
 *  @property {((ask: AffordancesAsk & S) => Promise<Response | null | undefined>) | undefined} [gatedOp] absent is the store's silence
 *  @property {S} stamps
 */
/** What the object's `dispatchMemberRun` is asked (R27): the run the body names (none when it names no string), who asks and sees, the
 *  door's instant, its trace and the member reference.
 *  @typedef {Object} MemberRunAsk
 *  @property {string | null} run
 *  @property {string | null | undefined} by
 *  @property {string | null | undefined} viewer
 *  @property {string} at
 *  @property {string | undefined} trace
 *  @property {string | undefined} memberRef
 */
/** The store's object as `airunDispatchOp` asks it: its `dispatchMemberRun`, where it has one, answering what ai-runs answers.
 *  @typedef {{dispatchMemberRun?: ((ask: MemberRunAsk) => unknown) | undefined}} RunStub */
/** The arguments of `airunDispatchOp` (R27).
 *  @typedef {Object} AirunDispatchArgs
 *  @property {RunStub} stub
 *  @property {unknown} reqBody the request's parsed body, read for `run` alone
 *  @property {string | null | undefined} who the viewer a session's, else the actor
 *  @property {string} at the door's instant
 *  @property {string | undefined} [trace]
 *  @property {string | undefined} [memberRef]
 *  @property {string | undefined} storeName
 *  @property {string | null | undefined} cls
 */
/** What the object's `draft` is asked for `textcheck` (R28): the op, the session's member and token, the body's `text` as sent (none
 *  when absent), and the door's trace and member reference.
 *  @typedef {Object} TextCheckAsk
 *  @property {typeof TEXT_CHECK} op
 *  @property {string | null | undefined} member
 *  @property {string | null} session the presented session token, none where the caller presented none
 *  @property {{} | null} text
 *  @property {string | undefined} trace
 *  @property {string | undefined} memberRef
 */
/** What the object's `draft` is asked for `readtranslate` (R28): as `textcheck`'s, with the body's `subject` and `language` as sent
 *  (none when absent) in place of `text`.
 *  @typedef {Object} TranslateAsk
 *  @property {typeof READ_TRANSLATE} op
 *  @property {string | null | undefined} member
 *  @property {string | null} session the presented session token, none where the caller presented none
 *  @property {{} | null} subject
 *  @property {{} | null} language
 *  @property {string | undefined} trace
 *  @property {string | undefined} memberRef
 */
/** What the object's `draft` is asked (R28). @typedef {TextCheckAsk | TranslateAsk} DraftAsk */
/** The store's object as `draftCheckOp` asks it: its `draft`, where it has one, and its `fetch`, which counts the draft.
 *  @typedef {Object} DraftStub
 *  @property {((ask: DraftAsk) => Promise<Response>) | undefined} [draft]
 *  @property {(req: Request) => Promise<Response>} fetch
 */
/** The store's answered call, as signin-door asks it (`doAnswer` over the object).
 *  @typedef {(path: string, init: {method?: string, body?: string}) => Promise<unknown>} StoreCall */
/** The arguments of `draftCheckOp` (R28).
 *  @typedef {Object} DraftCheckArgs
 *  @property {typeof TEXT_CHECK | typeof READ_TRANSLATE} op
 *  @property {DraftStub} stub
 *  @property {boolean | undefined} viaSession
 *  @property {string | null | undefined} sessMember
 *  @property {string | null} session the presented session token (admission's presented credential's `token`), none where the caller presented none
 *  @property {unknown} reqBody the request's parsed body, read for `text`, `subject` and `language` alone
 *  @property {string | undefined} [trace]
 *  @property {string | undefined} [memberRef]
 *  @property {string | null | undefined} by the stamp `tokenRefusedSeen` names
 *  @property {string | null | undefined} viewer the session's viewer, the day the draft is counted to
 *  @property {StoreCall} store
 *  @property {string | undefined} storeName
 *  @property {string | null | undefined} cls
 */
/** The pack's part of the `agentpack` answer: the fences, and the rendered pack or, where it could not be rendered, why.
 *  @typedef {{fences: MachineFence[], pack: Pack | null, pack_absent?: string | null}} PackServed */

/* Handed on as it is, its kind left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"; ARCH #77 to store-request #6):
   `draftCheckOp`'s `store`, stated `StoreCall` (any answer), handed to signin-door's `tokenRefusedSeen`, which states `AskStore` (an answer of its own
   `StoreAnswer`). The two wait on signin-door and answer-envelope stating one kind for a store's answer. */
const unstated = (v) => v;
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => !!v && typeof v === "object";
/** @param {unknown} v @returns {v is Members} */
const isRecord = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** A thrown value's `message`, read as `e && e.message` reads it. @param {unknown} e @returns {unknown} */
const messageOf = (e) => e && (typeof e === "object" || typeof e === "function") && "message" in e ? e.message : undefined;

/** @param {string | undefined} storeName @param {string | null | undefined} cls @returns {Response} */
const unboundRun = (storeName, cls) => json({ ok: false, reason: "AGENT_WORKER_UNBOUND", store: storeName, tokenClass: cls,
  detail: word("refusal.AGENT_WORKER_UNBOUND") }, 503);

/* R41: `fences` and the rendered `pack`, off the untargeted affordances answer; null for an answer that is not `ok: true` with a result */
/** @param {Response} res @returns {Promise<PackServed | null>} */
async function packOf(res) {
  /** @type {unknown} */
  let body;
  try { body = await res.clone().json(); } catch { return null; }
  if (!isMembers(body) || body.ok !== true) return null;
  const result = body.result;
  if (!result || typeof result !== "object" || Array.isArray(result)) return null;
  const fences = machineFences(CHECK_FAMILIES);
  /** @type {Pack | null} */
  let pack = null;
  /** @type {string | null} */
  let absent = null;
  try { pack = renderPack({ ...result, fences }); }
  catch (e) { absent = String(messageOf(e) || localize("store-request.door_ops.the_pack_could_not_be_rendered", "the pack could not be rendered")).slice(0, 500); }
  return { fences, pack, ...(pack ? {} : { pack_absent: absent }) };
}

/** R26 (was `control-plane` R41): `op=agentpack`. `gatedOp` is the hook the plane composes (asked untargeted, with no body, for `affordances`
 *  and every stamp the door holds: `stamps` = `{env, cls, viaSession, sessMember, sessViewer, sessIdentity, sessRights, sessCaps, aiCred,
 *  aiViewer, storeName, stub, grantMember}`); a refusal or a silence is answered as that handler gives it.
 *  @template {PackStamps} S
 *  @param {AgentPackArgs<S>} args
 *  @returns {Promise<Response>} */
export async function agentPackOp({ url, headers, gatedOp, stamps }) {
  const { storeName, cls } = stamps;
  const u = new URL(String(url));
  u.searchParams.set("op", "affordances");
  u.searchParams.delete("target");
  const res = gatedOp ? await gatedOp({ req: new Request(u, { method: "GET", headers }), url: u, op: "affordances", ...stamps }) : undefined;
  if (!res) return storeSilent("agentpack");
  const served = await packOf(res);
  if (!served) return res;
  return json({ ok: true, ...served, store: storeName, tokenClass: cls }, 200);
}

/** R27 (was `control-plane` R77, R80, R93): `op=airundispatch`. `who` is the viewer a session's, else the actor; `at` the door's instant;
 *  `trace` and `memberRef` the door's. A store without `dispatchMemberRun` answers `AGENT_WORKER_UNBOUND`.
 *  @param {AirunDispatchArgs} args
 *  @returns {Promise<Response>} */
export async function airunDispatchOp({ stub, reqBody, who, at, trace, memberRef, storeName, cls }) {
  const op = "airundispatch";
  if (typeof stub.dispatchMemberRun !== "function") return unboundRun(storeName, cls);
  const run = isRecord(reqBody) && typeof reqBody.run === "string" ? reqBody.run : null;
  /** @type {unknown} */
  let out;
  try { out = await stub.dispatchMemberRun({ run, by: who, viewer: who, at, trace, memberRef }); } catch { return storeSilent(op); }
  if (!isRecord(out)) return storeSilent(op);
  const code = out.code;
  if (typeof code === "string")
    return json({ ok: true, result: { ok: false, reason: code, ...out }, store: storeName, tokenClass: cls },
                code === "AI_RUN_NOT_PRINCIPAL" || code === "MEMBER_RUN_MODE_NOT_ADMITTED" ? 403 : 400);
  return json({ ok: true, result: out, store: storeName, tokenClass: cls }, 200);
}

/* (T46; N897 (2)) `{untested}` when the plane's draft answer carries the label, else nothing */
/** @param {Members} drafted */
const untestedOf = (drafted) => {
  const u = drafted && typeof drafted === "object" ? drafted.untested : undefined;
  return u && typeof u === "object" && !Array.isArray(u) ? { untested: u } : {};
};

/* R28: the plane's draft answer as the door answers it: a refusal at its status (under 400 is 502) less its grant; a translation less
   what is internal; a checked draft as its draft, label and `untested` */
/** @param {typeof TEXT_CHECK | typeof READ_TRANSLATE} op @param {Members} drafted @param {number} status */
function shapedOf(op, drafted, status) {
  if (drafted.ok !== true) {
    const { grant: _g, ...given } = drafted;
    return { status: status >= 400 ? status : 502, body: { ok: false, ...given } };
  } else if (op === READ_TRANSLATE) {
    return { status: 200, body: { ok: true, ...Object.fromEntries(Object.entries(drafted).filter(([k]) => !DRAFT_INTERNAL.includes(k))) } };
  } else {
    return { status: 200, body: { ok: true, draft: drafted.draft ?? null, label: drafted.label ?? null, ...untestedOf(drafted) } };
  }
}

/** R28 (was `control-plane` R57, R90, R93; `draft.mjs` `checkedDraft`'s two arms): `op=textcheck` and `op=readtranslate`, a draft with no owner
 *  before it. Only a member's session asks (`viaSession`); the object's `draft` is asked with the body's `text`, or `subject` and `language`
 *  alone. `session` is the presented session token (none where none was presented, handed on as it is), `by` the stamp `tokenRefusedSeen` names, `viewer` the session's viewer (the day the
 *  draft is counted to), `store(path, init)` the store's answered call (`doAnswer` over the object).
 *  @param {DraftCheckArgs} args
 *  @returns {Promise<Response>} */
export async function draftCheckOp({ op, stub, viaSession, sessMember, session, reqBody, trace, memberRef, by, viewer, store, storeName, cls }) {
  if (!viaSession || typeof stub.draft !== "function") return unboundRun(storeName, cls);
  /** @type {Members} */
  const asked = isRecord(reqBody) ? reqBody : {};
  const ask = op === TEXT_CHECK
    ? { op, member: sessMember, session, text: asked.text ?? null, trace, memberRef }
    : { op, member: sessMember, session, subject: asked.subject ?? null, language: asked.language ?? null, trace, memberRef };
  const res = await stub.draft(ask);
  /** @type {unknown} */
  let drafted = null;
  try { drafted = await res.json(); } catch { drafted = null; }
  if (!isMembers(drafted)) return storeSilent(op);
  await tokenRefusedSeen({ member: by, answer: drafted, store: unstated(store) });
  if (drafted.ok === true)
    await doAnswer(stub.fetch(new Request(`http://do/askusage?viewer=${encodeURIComponent(String(viewer))}`, { method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "draft", usage: drafted.usage ?? null, calls: drafted.calls }) })));
  const shaped = shapedOf(op, drafted, res.status);
  return shaped.body.ok === true ? json({ ok: true, result: shaped.body, store: storeName, tokenClass: cls }, 200)
    : json({ ...shaped.body, store: storeName, tokenClass: cls }, shaped.status);
}
