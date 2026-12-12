/* instance-setup: what a team's Civicsmith is and whose it is (R1–R19, R26–R31, R33–R43, R47, R50–R55, R60, R62–R66, R76–R86,
 * R88–R101; R67–R75 and R87 are `translations`', R94).
 *
 * `/` answers the interface (R83, R86; N1002, K3171), so this module composes and serves no page and exports none. What it
 * keeps is R47's one holder of the words on who controls the team's Civicsmith (`HOSTING_CONTROL`, in `setup-fleet.mjs`,
 * re-exported here), which `screens-entry` and the installer read. Every sentence it answers that a member or an
 * administrator reads is read by key (R96): `word(key, vars)` for a row of the design's list, `localize(id, en, vars)`
 * for one written first here.
 */

/* The Civicsmith agent's one composer is acquisition's (its R24), read there and never copied. */
import { civicsmithUserAgent } from "./acquisition/index.mjs";
/* R64 (N700): a language tag is read by jurisdictions' `isLocale` (its R37), never by a reading of this module's own. */
import { list as heldProfiles, get as heldProfile, combine as combineProfiles, governingZone, isLocale } from "../../jurisdictions/index.mjs";
import { recordOf, stampInstant } from "./record-core/index.mjs";
import { membershipOf, notAnAdmin } from "./membership/index.mjs";
import { credentialsOf } from "./credentials/index.mjs";
/* N996 §5 (T48; ai-accounts R7, R21): whether the group keeps its material away from AI, and the disclosure read's
   registration, are `ai-accounts`', read there and never copied; `credentials` stays for `recoveryCodesState` (R66). */
import { aiAccountsOf } from "./ai-accounts/index.mjs";
/* R88 (T48; signatures R45, R48): the release notice is verified with the one list of release keys. */
import { verifyReleaseNotice, RELEASE_KEYS } from "./sshsig.mjs";
/* R90 (T48): the start of the next local day, for a security release set aside. */
import { localDay, bounds as dayBounds } from "./civil-time/index.mjs";
import { promotionOf } from "./promotion/index.mjs";
import { governorOf } from "./host-governor/index.mjs";
import { schedulerOf } from "./scheduler/index.mjs";
import { captureOf } from "./capture/index.mjs";
import { entitiesOf } from "./entities/index.mjs";
import { linesOf, CAPACITIES as LINE_CAPACITIES } from "./lines/index.mjs";
import { provenanceOf } from "./provenance/index.mjs";
import { normAlias as termFold, extractionOf } from "./extraction/index.mjs";
import { parse as legistarParse, readPages as legistarPages, readBodyName as legistarBodyName, KEY as LEGISTAR_KEY,
         BASIS as LEGISTAR_BASIS } from "../../legistar-reader/index.mjs";
/* R65 (K1837): the no-added-fact check and the one row both assistant drafts answer until the model turn lands are
   wizard-scripts' (its R25, its rows), read there and never copied. */
import { checkDraft, WIZARD_SCRIPTS_CHECKS } from "./wizard-scripts/index.mjs";
/* R63 (T50; N1116, K3366): each row's sentence is read by its key from setup-words, never held here. */
import { word, localize } from "./setup-words/index.mjs";
import { cpuProbe } from "./cpu.mjs";
import { liveToken } from "./tokens.mjs";
/* R102 (fix round 7 G83; runtime-limits R27, R28): the team's room is obtained only through the one helper, which passes the
   configured location hint and names the room by its generation. */
import { storeStub, storeHint, storeGeneration } from "./store-place.mjs";
import { livefire } from "./livefire.mjs";
import { GROUP_SLUG_RE, FLEET_BINDINGS, HOSTING_CONTROL, hostingControlBlock } from "./setup-fleet.mjs";
/* A machine is told apart by record-grammar's one predicate, never by a reading of this module's own. */
import { isMachineIdentity } from "./record-grammar/index.mjs";
/* R94 (T50; N1084; CR-12; R99): the translation workspace is `translations'`; this module keeps the registration of the member's
   language (R64) and, for `store-door`'s test until it re-points, a re-export of the word list. */
import { translationsOf } from "./translations/index.mjs";
import { TRANSLATIONS_CHECKS } from "./translations/checks.mjs";
/* R76 (T45; grammar doubt 11): whether a records law's stages are stages of a records request is action-grammar's check
   (its R25), read there and never copied. */
import { lawStagesFindings } from "./action-grammar/index.mjs";
/* R78 (T45; K2832): the group's public identity is registered at start with public-read (its R34). */
import { publicReadOf, DECLARED_STAKE_SETTING } from "./public-read/index.mjs";
/* R80 (T46; ai-runs R78): whether this is a test instance is ai-runs' one computation, asked of its own method. */
import { AiRuns } from "./ai-runs/index.mjs";
/** @import { CheckRow } from "./membership/checks.mjs" */
/** @import { DoorAnswer, DoorRefused } from "./public-read/door.mjs" */
/** @import { TableEntry } from "./record-core/index.mjs" */
/** @import { Profile } from "../../jurisdictions/types.mjs" */
/** @import { StoreChannel, Bucket as BatteryBucket } from "./livefire.mjs" */

/* R47, R83: the words on who controls the group's Civicsmith, held once in the leaf the installer imports, re-exported for
   the screens that show them (`screens-entry`). */
export { HOSTING_CONTROL, hostingControlBlock };
export { interfaceWords } from "./translations/index.mjs";

/* ============================================================================================================
 * THE INSTANCE: WHAT A GROUP'S CIVICSMITH IS AND WHOSE IT IS (instance-setup R1–R42). The module's own store-side and
 * Worker-side code, moved in from `legacy-store` and `legacy-index` at its extraction (K69, N38).
 * ============================================================================================================ */

/* The slug grammar and the fleet's binding names live in the import-free leaf the installer imports (N234, K405). */
export { GROUP_SLUG_RE, FLEET_BINDINGS };

/* D-116 — EACH FLEET MEMBER'S BUILD, READ BACK THROUGH THE BINDING THIS PLANE ACTUALLY HOLDS.
 *
 * A member versions and rolls out on its own (`BIO_Distribution_v0_1.md` §4 rule 1), and an installer that uploaded
 * one has only Cloudflare's word that it landed — never the member's, and never the PLANE's view of it, which is the
 * one that decides whether a group's PDFs, OCR and assistant do what every description of them says (D-115). So the
 * question is asked where it matters: over `env.<BINDING>`, `GET /version`, the route every member has served since
 * CPDF-9 / FL-2 / CPDF-10. Each answer is the MEMBER'S OWN reply — its `name` and `version` fields, copied — and never
 * this isolate's env.VERSION: a plane that filled these in from its own env would make every member agree for free.
 *
 * States, per member, each a first-class statement rather than a missing key:
 *   SERVING   the member answered through the binding, under its own name, with `version`.
 *   UNBOUND   this plane holds no binding by that name — the member is unreachable FROM HERE whatever the account holds.
 *   SILENT    bound, and it did not answer a readable version within the bound (`why` says what happened).
 *   MISNAMED  something answered through the binding, but under another name — the binding points at the wrong worker.
 * Read whole only on `op=bootstrap&members=1`, so the anonymous answer a browser polls does not fan out to every member;
 * since T46 (R81, R82) that answer asks the two members whose parts the screens show before sign-in (agent-worker for the
 * sign-in's runner, file-scanner for scanning and the safe view), each within the same bound. */
const MEMBER_VERSION_WAIT_MS = 4000;
/** A fleet member's Worker binding as this module calls it, the module's own channel to the member: `GET /version`.
 * @typedef {{fetch(input: string, init: {method: string}): Promise<Response>}} MemberBinding */
/** The Worker's environment as the fleet's reads see it: each member's binding under the name `FLEET_BINDINGS` gives it,
 *  any of them absent or not a binding.
 * @typedef {{readonly [binding: string]: unknown}} FleetEnv */
/** A member's own answer to `GET /version`, as the member sent it (agent-worker's also says `runner`, its R30).
 * @typedef {{readonly name?: unknown, readonly version?: unknown, readonly runner?: unknown}} MemberVersionAnswer */
/** One member's state as read through its binding (the states above), with the binding's name; a field a state does not
 *  carry is absent.
 * @typedef {{binding: string | undefined, state: "UNBOUND", why?: undefined, name?: undefined, version?: undefined}
 *   | {binding: string | undefined, state: "SILENT", why: string, name?: undefined, version?: undefined}
 *   | {binding: string | undefined, state: "MISNAMED", name: string | null, version: string, why?: undefined}
 *   | {binding: string | undefined, state: "SERVING", version: string, why?: undefined, name?: undefined}} MemberReport */
/** R17: the runner's state, read from the member that binds it, which `via` names.
 * @typedef {MemberReport & {via: string}} RunnerReport */
/** One member's ask: its state, and its own answer when it served.
 * @typedef {{report: MemberReport, body: MemberVersionAnswer | null}} MemberAsk */
/** Each fleet member's state, by the member's name; the runner's names the member it was read through (`via`).
 * @typedef {{[member: string]: MemberReport & {via?: string}}} FleetVersions */
/** What a caught value says of itself: its `message` where it has one that is truthy, else the value as caught.
 * @param {unknown} e the value caught @returns {unknown} */
const caughtReason = (e) => e && /** @type {{message?: unknown}} the value caught */ (e).message || e;
/** Whether a binding is one this module can ask: a value with a `fetch` to call.
 * @param {unknown} b @returns {b is MemberBinding} */
const isMemberBinding = (b) => !!b && (typeof b === "object" || typeof b === "function") && "fetch" in b && typeof b.fetch === "function";
/* One member's own `/version`, asked through its binding within the bound: `{report, body}`, `report` its state as
   above and `body` the member's answer when it served (agent-worker's carries `runner`, R17). */
/** @param {FleetEnv} env @param {string} member @param {string | undefined} binding @returns {Promise<MemberAsk>} */
async function askMemberVersion(env, member, binding) {
  const b = env[String(binding)];
  if (!isMemberBinding(b)) return { report: { binding, state: "UNBOUND" }, body: null };
  /** @type {NodeTimer | undefined} */
  let timer;
  try {
    const asked = b.fetch(`https://${member}/version`, { method: "GET" });
    /** @type {Promise<never>} */
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`no answer within ${MEMBER_VERSION_WAIT_MS} ms`)),
                                                             MEMBER_VERSION_WAIT_MS); });
    const r = await Promise.race([asked, late]);
    const j = /** @type {MemberVersionAnswer | null} the member's own answer, on the module's own channel */ (await r.json().catch(() => null));
    if (!r.ok || !j || typeof j.version !== "string" || !j.version)
      return { report: { binding, state: "SILENT", why: localize("instance-setup.setup.answered_http_status_without_a", "answered HTTP {status} without a version", { status: String(r.status) }) }, body: null };
    if (j.name !== member)
      return { report: { binding, state: "MISNAMED", name: typeof j.name === "string" ? j.name : null, version: j.version }, body: null };
    return { report: { binding, state: "SERVING", version: j.version }, body: j };
  } catch (e) {
    return { report: { binding, state: "SILENT", why: String(caughtReason(e)).slice(0, 200) }, body: null };
  } finally { clearTimeout(timer); }
}

/* R17 (T46; N897 (4); agent-worker R30): `agent-runner` is a Container the plane does not bind; agent-worker does, and
   says so in its `/version` as `runner`. So the runner's state is read from agent-worker's answer: `SERVING` with
   agent-worker's version on `runner: true`, `UNBOUND` on `runner: false`, and agent-worker's own state when it did not
   serve. An agent-worker that served but said neither (a build before R30) leaves the runner unread: `SILENT`, said so,
   never `SERVING`. */
const RUNNER_MEMBER = "agent-runner";
const RUNNER_HOST = "agent-worker";
/* `host` is agent-worker's `MemberAsk`, or null where `askParts` found no agent-worker in `FLEET_BINDINGS` (it names one):
   a null throws the TypeError the read of its `report` threw. */
/** @param {MemberAsk | null} host agent-worker's ask @returns {RunnerReport} */
function runnerReport(host) {
  if (host === null) throw new TypeError("Cannot read properties of null (reading 'report')");
  const via = { binding: host.report.binding, via: RUNNER_HOST };
  if (host.report.state !== "SERVING") return { ...host.report, ...via };
  const runner = host.body ? host.body.runner : undefined;
  if (runner === true) return { ...via, state: "SERVING", version: host.report.version };
  if (runner === false) return { ...via, state: "UNBOUND" };
  return { ...via, state: "SILENT", why: localize("instance-setup.setup.runner_host_answered_its_version", "{RUNNER_HOST} answered its version without saying whether the runner is bound", { RUNNER_HOST: String(RUNNER_HOST) }) };
}

/** D-116, R17: each fleet member's build, read back through this plane's binding for it.
 * @param {FleetEnv} env @returns {Promise<FleetVersions>} */
export async function memberVersions(env) {
  /** @type {FleetVersions} */
  const out = {};
  /** @type {Map<string, Promise<MemberAsk>>} */
  const asked = new Map();
  /** @param {string} member @param {string | undefined} binding @returns {Promise<MemberAsk>} */
  const ask = (member, binding) => {
    const held = asked.get(member);
    if (held) return held;
    const made = askMemberVersion(env, member, binding);
    asked.set(member, made);
    return made;
  };
  const hostBinding = (FLEET_BINDINGS.find(([m]) => m === RUNNER_HOST) || [])[1];
  await Promise.all(FLEET_BINDINGS.map(async ([member, binding]) => {
    out[member] = member === RUNNER_MEMBER ? runnerReport(await ask(RUNNER_HOST, hostBinding))
      : (await ask(member, binding)).report;
  }));
  return out;
}

/* R81, R82 (T47; N989, N982; K3027): which optional parts this Civicsmith has installed, answered as three flat scalar
   keys, `part_signin`, `part_scanner` and `part_safe_view`, each `true`, `false` or `null` (could not be read), and no
   nested value, so membership R132's pre-auth invariants hold whole. `part_signin` follows R17's `agent-runner`
   answer; `part_scanner` and `part_safe_view` are one part today (`file-scanner` both scans and renders the safe view,
   and its `/version` names no separate renderer), so both follow `FILE_SCANNER`'s answer and are always alike. Each:
   `SERVING` true, `UNBOUND` false, otherwise null. No reason beyond the part. */
/** @typedef {"part_signin" | "part_scanner" | "part_safe_view"} PartKey */
/** The parts, each `true`, `false` or `null` by its key: the three keys of `PART_KEYS`.
 * @typedef {{[key: string]: boolean | null}} Parts */
/** @type {readonly [key: PartKey, member: string][]} */
export const PARTS = Object.freeze([["part_signin", RUNNER_MEMBER], ["part_scanner", "file-scanner"], ["part_safe_view", "file-scanner"]]);
/** @param {MemberReport | null | undefined} report @returns {boolean | null} */
const presentOf = (report) => (report && report.state === "SERVING" ? true : report && report.state === "UNBOUND" ? false : null);
/* R104 (fix round 8, G118; fix round 9, G118b; K4817, K4853: 60 s, BOB's figure): the fleet's versions are asked at most once a minute
   for the whole copy. `op=bootstrap` is every screen's frame, and its two asks of the fleet (agent-worker and file-scanner, each
   bounded at 4 s) were awaited on every call. A Worker is served from many isolates, so an isolate's memory alone could keep them
   only once a minute per isolate: the answer is also kept in the team's object, which every isolate visits, as a value with the
   object's own time (the object answers its age, so no two isolates' clocks are compared). The isolate's `WeakMap` stays as the
   first look; a call that finds neither asks the fleet itself, and then tells the object, once. A call that finds the ask still
   running shares it, never starts a second. The first after a cold object waits as before. A read given its `versions`
   (`members=1`, which asks the whole fleet itself) is not kept: it asks nothing here. */
/** @type {number} */
export const PARTS_KEPT_MS = 60_000;
/** This isolate's look at the parts for one environment: since when (`at`), the parts once known, the ask while it runs,
 *  how they were had, and what the ask cost.
 * @typedef {Object} PartsEntry
 * @property {number} at
 * @property {Parts | null} parts
 * @property {Promise<Parts> | null} asking
 * @property {"shared" | "asked" | null} how
 * @property {number} askMs */
/** @typedef {{entry: PartsEntry, owner: boolean}} PartsClaim */
/** The parts the object keeps for every isolate, as its read answers them: the parts and their age by the object's own clock.
 * @typedef {{parts: Parts, age_ms: number}} KeptParts */
/** @type {WeakMap<FleetEnv, PartsEntry>} */
const keptParts = new WeakMap();
/** @type {readonly PartKey[]} */
const PART_KEYS = Object.freeze(PARTS.map(([key]) => key));
/** @type {Readonly<{[key: string]: null}>} */
const NO_PARTS = Object.freeze(Object.fromEntries(PART_KEYS.map((k) => [k, null])));
/** @param {FleetEnv} env @param {{[member: string]: MemberReport | RunnerReport | null}} v the members already read, filled
 *  in place @returns {Promise<Parts>} */
const askParts = async (env, v) => {
  const need = [...new Set(PARTS.map(([, m]) => m))].filter((m) => !v[m]);
  if (need.length) {
    const host = need.includes(RUNNER_MEMBER) ? FLEET_BINDINGS.find(([m]) => m === RUNNER_HOST) : null;
    const hostAsked = host ? askMemberVersion(env, host[0], host[1]) : null;
    await Promise.all(need.map(async (m) => {
      if (m === RUNNER_MEMBER) { v[m] = runnerReport(await hostAsked); return; }
      const pair = FLEET_BINDINGS.find(([x]) => x === m);
      v[m] = pair ? (await askMemberVersion(env, pair[0], pair[1])).report : null;
    }));
  }
  return Object.fromEntries(PARTS.map(([key, m]) => [key, presentOf(v[m])]));
};
/* The parts as the object keeps them: exactly the three flat keys, each `true`, `false` or `null`; anything else is no parts. */
/** @param {unknown} v the parts as the object answered them @returns {Parts | null} */
const flatParts = (v) => {
  if (!(v && typeof v === "object" && !Array.isArray(v))) return null;
  const kept = /** @type {{readonly [key: string]: unknown}} the object's own keep, read back */ (v);
  return PART_KEYS.every((k) => kept[k] === true || kept[k] === false || kept[k] === null)
    ? /** @type {Parts} each value checked just above */ (Object.fromEntries(PART_KEYS.map((k) => [k, kept[k]]))) : null;
};
/* Whether asking the fleet cost anything here: with neither member bound the ask is answered at once, `UNBOUND`, and the object is not told. */
/** @param {FleetEnv} env @returns {boolean} */
const fleetBound = (env) => !!env && [RUNNER_HOST, "file-scanner"].some((m) => {
  const b = env[String((FLEET_BINDINGS.find(([x]) => x === m) || [])[1])];
  return isMemberBinding(b);
});
/* The first look: this isolate's entry for `env` when it is live (`owner` false), else a new entry this call owns (`owner` true). */
/** @param {FleetEnv} env @param {() => number} now @returns {PartsClaim} */
function claimParts(env, now) {
  const at = now();
  const held = keptParts.get(env);
  if (held && at - held.at < PARTS_KEPT_MS && at >= held.at) return { entry: held, owner: false };
  const entry = { at, parts: null, asking: null, how: null, askMs: 0 };
  keptParts.set(env, entry);
  return { entry, owner: true };
}
/* The owner's work: the object's kept parts first (`readKept` answers `{parts, age_ms}` or null), else the fleet, told to the
   object afterwards (`writeKept`). It never rejects: a failure leaves no entry and answers every part `null`. */
/**
 * @param {PartsEntry} entry @param {FleetEnv} env @param {() => number} now
 * @param {{readKept: () => Promise<KeptParts | null>, writeKept: (parts: Parts) => Promise<void>}} io
 * @returns {void}
 */
function runOwner(entry, env, now, { readKept, writeKept }) {
  entry.asking = (async () => {
    try {
      /** @type {KeptParts | null} */
      let kept = null;
      try { kept = await readKept(); } catch { kept = null; }
      const shared = kept ? flatParts(kept.parts) : null;
      if (shared && kept && Number.isFinite(kept.age_ms) && kept.age_ms >= 0 && kept.age_ms < PARTS_KEPT_MS) {
        entry.at -= kept.age_ms; entry.how = "shared"; entry.parts = shared;
        return shared;
      }
      const t = now();
      const parts = await askParts(env, {});
      entry.askMs = Math.max(0, now() - t); entry.how = "asked"; entry.parts = parts;
      if (fleetBound(env)) { try { await writeKept(parts); } catch { /* the object not told is only a later isolate asking again */ } }
      return parts;
    } catch {
      if (keptParts.get(env) === entry) keptParts.delete(env);
      return { ...NO_PARTS };
    }
  })();
}
/* `{parts, kept, ms}`: `kept` is true when no ask of the fleet was made or awaited by this call (the answer was already held, here or in the
   object); `ms` the time this call spent on the fleet. */
/** @typedef {{parts: Parts, kept: boolean, ms: number}} PartsAnswer */
/** @param {PartsClaim | null} claim @param {FleetEnv} env @param {FleetVersions | null} versions @param {() => number} now
 *  @param {number} since @returns {Promise<PartsAnswer>} */
async function partsResult(claim, env, versions, now, since) {
  if (!claim) return { parts: await askParts(env, versions ? { ...versions } : {}), kept: false, ms: Math.max(0, now() - since) };
  const e = claim.entry;
  if (claim.owner) { const parts = await e.asking; return { parts: { ...parts }, kept: e.how === "shared", ms: e.how === "asked" ? e.askMs : 0 }; }
  if (e.parts) return { parts: { ...e.parts }, kept: true, ms: 0 };
  const parts = await e.asking;
  return { parts: { ...parts }, kept: false, ms: Math.max(0, now() - since) };
}
/** @param {FleetEnv | null | undefined} env @param {FleetVersions | null} versions @returns {boolean} */
const claimable = (env, versions) => !versions && !!env && typeof env === "object";
/* `partsReport(env, versions, {now, stub, doAnswer})`: the parts alone. With the object (`stub`, `doAnswer`) the keep is shared with every
   isolate as `bootstrap` shares it; without, it is this isolate's. */
/**
 * @param {FleetEnv} env
 * @param {FleetVersions | null} [versions] the fleet already read (`members=1`), which asks nothing here
 * @param {{now?: () => number, stub?: StoreChannel | null, doAnswer?: ((reply: Promise<Response>) => Promise<DoorAnswer>) | null}} [options]
 * @returns {Promise<Parts>}
 */
export async function partsReport(env, versions = null, { now = () => Date.now(), stub = null, doAnswer = null } = {}) {
  const since = now();
  const claim = claimable(env, versions) ? claimParts(env, now) : null;
  if (claim && claim.owner) {
    const shared = stub && typeof doAnswer === "function";
    runOwner(claim.entry, env, now, {
      readKept: async () => (shared ? (await bootstrapFactsOf(stub, doAnswer, { facts: false, viewer: null, parts: true })).kept : null),
      writeKept: async (parts) => { if (shared) await keepPartsOf(stub, doAnswer, parts); },
    });
  }
  return (await partsResult(claim, env, versions, now, since)).parts;
}
/* G118b (R-LOG): which isolate answered. The id is made once per isolate, at its first use; the age is its own. */
/** @typedef {{id: string, at: number}} IsolateMark */
/** @type {IsolateMark | null} */
let isolateMark = null;
/** @param {() => number} now @returns {IsolateMark} */
const isolateOf = (now) => {
  if (!isolateMark) isolateMark = { id: Array.from(globalThis.crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, "0")).join(""), at: now() };
  return isolateMark;
};

/* R80 (T46; N897 (2); ai-runs R78): whether this is a test instance, asked of `ai-runs`' own `testInstance` over this
   isolate's environment (the one computation, never a copy of its condition); a read that throws is `false`. */
/** @param {unknown} env the Worker's environment @returns {boolean} */
export function testInstanceOf(env) {
  try { return AiRuns.prototype.testInstance.call({ env: env || {} }) === true; } catch { return false; }
}

/* ============================================================================================================
 * THE CHECKS THIS MODULE HOLDS (R30, K6). C-64.2, C-64.3 and C-64.5–C-64.7 moved here from the catalogue's
 * `INSTANCE_GROUP_CHECKS`, code, condition and translation unmoved, their `where`s now this file's. C-64.1
 * (GROUP_UNDETERMINED, raised at the write) stays with the catalogue's family for `promotion`; C-64.4 (a bearer on
 * the two sets) is `control-plane`'s. C-119 is the jurisdiction profiles' (R14), a family of its own.
 * ============================================================================================================ */
/**
 * The codes this module refuses with, each with its row in `INSTANCE_SETUP_CHECKS`.
 * @typedef {"GROUP_SLUG_MALFORMED" | "GROUP_ALREADY_RECORDED" | "GROUP_IDENTITY_NOT_ADMIN" | "GROUP_DISPLAY_NAME_MALFORMED"
 *   | "GROUP_DOMAIN_MALFORMED" | "PROFILES_NOT_ADMIN" | "NOT_A_LIST" | "UNKNOWN_PROFILE" | "PROFILE_IS_TEST"
 *   | "DISCLOSURE_NOT_THE_MEMBERS" | "SEED_CAPTURE_UNREADABLE" | "SEED_CAPTURE_NOT_LEGISTAR" | "DISCLOSURE_MALFORMED"
 *   | "PLACE_NAME_MALFORMED" | "GROUP_DRAFT_NO_ANSWERS" | "GROUP_DRAFT_ANSWERS_MALFORMED" | "MACHINE_CANNOT_SET_LANGUAGE"
 *   | "MACHINE_CANNOT_SET_INFO_LEVEL" | "INFO_LEVEL_UNKNOWN" | "LOGO_REFUSED" | "UPDATE_NOT_READY" | "UPDATE_SKIP_NO_REASON"
 *   | "STAKE_MALFORMED"} InstanceSetupCode
 */
/**
 * The rows of this module's refusals (DEC-49), one for each code.
 * @typedef {Readonly<{GROUP_SLUG_MALFORMED: CheckRow, GROUP_ALREADY_RECORDED: CheckRow, GROUP_IDENTITY_NOT_ADMIN: CheckRow,
 *   GROUP_DISPLAY_NAME_MALFORMED: CheckRow, GROUP_DOMAIN_MALFORMED: CheckRow, PROFILES_NOT_ADMIN: CheckRow,
 *   NOT_A_LIST: CheckRow, UNKNOWN_PROFILE: CheckRow, PROFILE_IS_TEST: CheckRow, DISCLOSURE_NOT_THE_MEMBERS: CheckRow,
 *   SEED_CAPTURE_UNREADABLE: CheckRow, SEED_CAPTURE_NOT_LEGISTAR: CheckRow, DISCLOSURE_MALFORMED: CheckRow,
 *   PLACE_NAME_MALFORMED: CheckRow, GROUP_DRAFT_NO_ANSWERS: CheckRow, GROUP_DRAFT_ANSWERS_MALFORMED: CheckRow,
 *   MACHINE_CANNOT_SET_LANGUAGE: CheckRow, MACHINE_CANNOT_SET_INFO_LEVEL: CheckRow, INFO_LEVEL_UNKNOWN: CheckRow,
 *   LOGO_REFUSED: CheckRow, UPDATE_NOT_READY: CheckRow, UPDATE_SKIP_NO_REASON: CheckRow, STAKE_MALFORMED: CheckRow}>} InstanceSetupChecks
 */
/** @type {InstanceSetupChecks} */
export const INSTANCE_SETUP_CHECKS = Object.freeze({
  GROUP_SLUG_MALFORMED: {
    check: 'C-64.2',
    where: 'src/setup.mjs instanceGroupSeed > is-instance-group-seed',
    translation: word('refusal.GROUP_SLUG_MALFORMED'),
  },
  GROUP_ALREADY_RECORDED: {
    check: 'C-64.3',
    where: 'src/setup.mjs instanceGroupSeed > is-instance-group-seed',
    translation: word('refusal.GROUP_ALREADY_RECORDED'),
  },
  GROUP_IDENTITY_NOT_ADMIN: {
    check: 'C-64.5',
    where: 'src/setup.mjs #groupIdentityGate > is-group-identity-admin',
    translation: word('refusal.GROUP_IDENTITY_NOT_ADMIN'),
  },
  GROUP_DISPLAY_NAME_MALFORMED: {
    check: 'C-64.6',
    where: 'src/setup.mjs groupNameSet > is-group-display-name',
    translation: word('refusal.GROUP_DISPLAY_NAME_MALFORMED'),
  },
  GROUP_DOMAIN_MALFORMED: {
    check: 'C-64.7',
    where: 'src/setup.mjs groupDomainSet > is-group-domain',
    translation: word('refusal.GROUP_DOMAIN_MALFORMED'),
  },
  /* R14 (N10, K102): the list of jurisdiction profiles this copy reads its local facts from. */
  PROFILES_NOT_ADMIN: {
    check: 'C-119.1',
    where: 'src/setup.mjs profilesSet > is-profiles-admin',
    translation: word('refusal.PROFILES_NOT_ADMIN'),
  },
  NOT_A_LIST: {
    check: 'C-119.2',
    where: 'src/setup.mjs profilesSet > is-profiles-list',
    translation: word('refusal.NOT_A_LIST'),
  },
  UNKNOWN_PROFILE: {
    check: 'C-119.3',
    where: 'src/setup.mjs profilesSet > is-profiles-list',
    translation: word('refusal.UNKNOWN_PROFILE'),
  },
  PROFILE_IS_TEST: {
    check: 'C-119.4',
    where: 'src/setup.mjs profilesSet > is-profiles-list',
    translation: word('refusal.PROFILE_IS_TEST'),
  },
  /* R53–R55 (DEC-172; K1957, K2093; D311): the assistant, read from whether the group keeps its material away from AI
     (credentials R52), and each member's disclosure. C-119.6 (`ASSISTANT_SWITCH_MALFORMED`) retired with the switch
     (T36-34); C-119.5 (`ASSISTANT_OFF`) retired in T37 (N765, K231): the gate answers credentials' `AI_KEPT_AWAY` (its
     R35), the one site. Neither number is reused. */
  DISCLOSURE_NOT_THE_MEMBERS: {
    check: 'C-119.7',
    where: 'src/setup.mjs disclosureShown > is-disclosure-shown',
    translation: word('refusal.DISCLOSURE_NOT_THE_MEMBERS'),
  },
  /* R51, R52: the captures a seeding reads. */
  SEED_CAPTURE_UNREADABLE: {
    check: 'C-119.9',
    where: 'src/setup.mjs seatsSeed > is-seed-capture',
    translation: word('refusal.SEED_CAPTURE_UNREADABLE'),
  },
  SEED_CAPTURE_NOT_LEGISTAR: {
    check: 'C-119.10',
    where: 'src/setup.mjs seatsSeed > is-seed-capture',
    translation: word('refusal.SEED_CAPTURE_NOT_LEGISTAR'),
  },
  DISCLOSURE_MALFORMED: {
    check: 'C-119.8',
    where: 'src/setup.mjs disclosureShown > is-disclosure-shown',
    translation: word('refusal.DISCLOSURE_MALFORMED'),
  },
  /* R60 (DEC-150 (1)): the name of a place the group works in that no held profile covers. */
  PLACE_NAME_MALFORMED: {
    check: 'C-64.8',
    where: 'src/setup.mjs placeWantedSet > is-place-name',
    translation: word('refusal.PLACE_NAME_MALFORMED'),
  },
  /* R65 (DEC-152): the assistant's draft of the group's focus and purpose, from the administrator's answers. */
  GROUP_DRAFT_NO_ANSWERS: {
    check: 'C-64.9',
    where: 'src/setup.mjs groupDescriptionDraft > is-group-draft-answers',
    translation: word('refusal.GROUP_DRAFT_NO_ANSWERS'),
  },
  GROUP_DRAFT_ANSWERS_MALFORMED: {
    check: 'C-64.10',
    where: 'src/setup.mjs groupDescriptionDraft > is-group-draft-answers',
    translation: word('refusal.GROUP_DRAFT_ANSWERS_MALFORMED'),
  },
  /* R64 (DEC-127 (1)): the language a member chooses for the screens, the member's own act. */
  MACHINE_CANNOT_SET_LANGUAGE: {
    check: 'C-119.11',
    where: 'src/setup.mjs memberLanguageSet > is-member-language',
    translation: word('refusal.MACHINE_CANNOT_SET_LANGUAGE'),
  },
  /* R79 (T46; DEC-162, DEC-175): how quickly explanations open for a member, the member's own act; the next free C-64
     numbers, awaiting T47's stamp. */
  MACHINE_CANNOT_SET_INFO_LEVEL: {
    check: 'C-64.28',
    where: 'src/setup.mjs infoLevelSet > is-info-level',
    translation: word('refusal.MACHINE_CANNOT_SET_INFO_LEVEL'),
  },
  INFO_LEVEL_UNKNOWN: {
    check: 'C-64.29',
    where: 'src/setup.mjs infoLevelSet > is-info-level',
    translation: word('refusal.INFO_LEVEL_UNKNOWN'),
  },
  /* R84 (T47; DEC-205 (2), DEC-201 (8)): the group's logo, a PNG or a JPEG of at most 200 KB; the next free C-64 number,
     awaiting T48's stamp. */
  LOGO_REFUSED: {
    check: 'C-64.30',
    where: 'src/setup.mjs groupLogoSet > is-group-logo',
    translation: word('refusal.LOGO_REFUSED'),
  },
  /* R90 (T48; N1047; DEC-226): the update acts, BOB's drafts, re-wordable by the design stream, awaiting T49's stamp. */
  UPDATE_NOT_READY: {
    check: 'C-64.32',
    where: 'src/setup.mjs #updateReady > is-update-ready',
    translation: word('refusal.UPDATE_NOT_READY'),
  },
  UPDATE_SKIP_NO_REASON: {
    check: 'C-64.33',
    where: 'src/setup.mjs updateSkip > is-update-skip',
    translation: word('refusal.UPDATE_SKIP_NO_REASON'),
  },
  /* R77 (T45; N892 (d); Actions D28d; v0.2 rule 21): the group's declared stake, the next free C-64 number, awaiting
     T46's stamp. */
  STAKE_MALFORMED: {
    check: 'C-64.27',
    where: 'src/setup.mjs declaredStakeSet > is-declared-stake',
    translation: word('refusal.STAKE_MALFORMED'),
  },
});

/** A refusal in `translations`' row `LANGUAGE_MALFORMED`.
 * @typedef {{ok: false, reason: "LANGUAGE_MALFORMED", code: "LANGUAGE_MALFORMED", check: string, translation: string, detail: string}} LanguageRefusal */
/** A refusal in one of wizard-scripts' rows, its check and translation null when that module holds no row for the code.
 * @typedef {{ok: false, reason: string, code: string, check: string | null, translation: string | null, detail: string}} ScriptRefusal */
/* The answer is left unstated (and `extra` with it): stated, it turns the reads of every act's answer in this module's tests
   into refusals until those acts state their own answers. */
/** @param {InstanceSetupCode} code @param {string} detail @param [extra] the fields the site adds */
const refusal = (code, detail, extra) => {
  const row = INSTANCE_SETUP_CHECKS[code];
  return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail, ...(extra || {}) };
};
/* R64, R85 (T50; K3674, K3696): `LANGUAGE_MALFORMED` (C-119.12) is `translations`' row, built from its export, never a row of
   this module's own. */
/** @param {string} detail @returns {LanguageRefusal} */
const languageMalformed = (detail) => {
  const row = TRANSLATIONS_CHECKS.LANGUAGE_MALFORMED;
  return { ok: false, reason: "LANGUAGE_MALFORMED", code: "LANGUAGE_MALFORMED", check: row.check, translation: row.translation, detail };
};
/* R65: a refusal in one of wizard-scripts' rows (its R25's codes, and `ASSISTANT_DRAFT_UNAVAILABLE`), with its check and
   translation as that module holds them. */
/** @param {string} code @param {string} detail @returns {ScriptRefusal} */
const scriptRefusal = (code, detail) => {
  const row = WIZARD_SCRIPTS_CHECKS[code] || {};
  return { ok: false, reason: code, code, check: row.check ?? null, translation: row.translation ?? null, detail };
};
/** @param {string} detail @returns {ScriptRefusal} */
const draftUnavailable = (detail) => scriptRefusal("ASSISTANT_DRAFT_UNAVAILABLE", detail);
/** @param checked wizard-scripts' `checkDraft` answer @returns {ScriptRefusal} */
const draftRefused = (checked) => (checked && typeof checked.code === "string"
  ? scriptRefusal(checked.code, localize("instance-setup.setup.the_draft_did_not_pass", "the draft did not pass the check that it adds no fact, so nothing is offered."))
  : draftUnavailable(localize("instance-setup.setup.the_draft_could_not_be", "the draft could not be checked, so nothing is offered.")));
/* R65, R67 (T40: N812, K2373): a draft carries no project. The door resolves the account for a draft with no project
   (`credentials` R56, `store-door` R10), so an account it hands in that is a project's (`level: "project"`, or naming a
   `project`) serves no draft here: `{project: true}`, and nothing is drafted. Otherwise the account handed on is the
   door's `{kind, level}` as given, never carrying a project. */
/** The account the door resolved for a draft, as the op is handed it: `{kind, level}`, a project's naming its `project`.
 * @typedef {{readonly level?: unknown, readonly project?: unknown, readonly [field: string]: unknown}} DoorAccount */
/** @typedef {{account: {readonly [field: string]: unknown} | null, project?: undefined} | {project: true, account?: undefined}} DraftServed */
/** @param {unknown} assistant the door's `{on, account}` for this request @returns {DraftServed} */
const draftAccount = (assistant) => {
  const a = assistant && typeof assistant === "object"
    ? /** @type {{readonly account?: DoorAccount | null}} the door's own resolution, handed to the op */ (assistant).account ?? null : null;
  if (!a || typeof a !== "object") return { account: null };
  if (a.level === "project" || (a.project !== undefined && a.project !== null)) return { project: true };
  const { project: _none, ...account } = a;
  return { account };
};
/** @param {string} what @returns {ScriptRefusal} */
const projectAccount = (what) => draftUnavailable(localize("instance-setup.setup.a_draft_carries_no_project", "a draft carries no project, and the account resolved for this one is a project's, so nothing was drafted and {what}.", { what: String(what) }));

/* R60: the longest name a place is given, in characters. R65: the answers' bounds, and membership R109's limits on
   the focus and the purpose a draft must fit. */
/** @type {number} */
export const PLACE_NAME_MAX = 200;
/** @type {number} */
export const GROUP_DRAFT_ANSWERS_MAX = 20;
/** @type {number} */
export const GROUP_DRAFT_ANSWER_MAX = 1000;
/** @type {number} */
export const GROUP_FOCUS_MAX = 1000;
/** @type {number} */
export const GROUP_PURPOSE_MAX = 4000;
/* R77: the longest declared stake, in characters. The setting it is recorded under is public-read's name for it (its
   R34, the reader), one binding, re-exported. */
/** @type {number} */
export const DECLARED_STAKE_MAX = 1000;
/* R79 (DEC-162, DEC-175): the two explanation levels, and where a new member starts. */
/** @typedef {"prompt" | "pause"} InfoLevel */
/** @type {readonly InfoLevel[]} */
export const INFO_LEVELS = Object.freeze(["prompt", "pause"]);
/** @type {InfoLevel} */
export const INFO_LEVEL_DEFAULT = "prompt";
export { DECLARED_STAKE_SETTING };
/* R84 (DEC-205 (2)): the logo's bound in bytes (200 KB read as 200,000, the stricter reading), and the two pictures it may
   be, each known by its magic bytes alone, never by what the sender says it is. */
/** @type {number} */
export const GROUP_LOGO_MAX_BYTES = 200_000;
/** @type {readonly Readonly<{type: "image/png" | "image/jpeg", magic: readonly number[]}>[]} */
export const GROUP_LOGO_TYPES = Object.freeze([
  Object.freeze({ type: "image/png", magic: Object.freeze([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) }),
  Object.freeze({ type: "image/jpeg", magic: Object.freeze([0xff, 0xd8, 0xff]) }),
]);
/* R85 (DEC-205 (1)): the languages a group's members use, record-core's setting of that name, 1 to 20 tags. */
/** @type {string} */
export const GROUP_LANGUAGES_SETTING = "group_languages";
/** @type {number} */
export const GROUP_LANGUAGES_MAX = 20;

/* R88 (T48; N1047; DEC-226 (2)): the one public address of Civicsmith's release notice (the file `bundler` R32 writes
   beside a release's assets, in the release directory the installer reads its releases from), and the daily check's bounds.
   The address names no group, member or setting, and is fetched whole by the check, never with anything added to it. */
/** @type {string} */
export const RELEASE_NOTICE_ADDRESS = "https://raw.githubusercontent.com/believeinoakland/bio/main/release/NOTICE.json";
/** @type {number} */
export const RELEASE_NOTICE_MAX_BYTES = 65536;
/* The check sends this and an `accept` header, and nothing else: no cookie, no `Authorization`, and not the user agent
   `acquisition` composes, which names the group (R88). */
/** @type {string} */
export const UPDATE_CHECK_USER_AGENT = "Civicsmith-update-check/1";
/** @type {number} */
export const UPDATE_CHECK_EVERY_MS = 86_400_000;
/* R90 (T48): the installer's update page; `updatestart` answers it with `?version=<version>` and nothing else. A release
   set aside by "Not now" returns after this many days, or at the start of the next local day for a security release. */
/** @type {string} */
export const INSTALLER_UPDATE_ADDRESS = "https://newgroup.believeinoakland.workers.dev/update";
/** @type {number} */
export const UPDATE_LATER_DAYS = 14;
/* R89: the earlier releases an answer lists, at most. */
/** @type {number} */
export const UPDATE_EARLIER_MAX = 50;
/* R90: a skip's reason, in characters. */
/** @type {number} */
export const UPDATE_SKIP_REASON_MAX = 1000;
/** @type {readonly ("start" | "later" | "skip")[]} */
export const UPDATE_DECISION_KINDS = Object.freeze(["start", "later", "skip"]);

/* ============================================================================================================
 * THE TABLES (K4, `build/layers.md` ruling 3: each module owns its tables), created by `migrate` at start. Every one
 * is declared to record-core exempt from purge, in both forms (R28, R41): the instance's identity and its
 * measurements of the runtime are not derived from the corpus, in the family of `seq` and the settings.
 * ============================================================================================================ */
/**
 * @typedef {"instance_group" | "group_identity_history" | "group_domain_checks" | "runtime_observations" | "cpu_probe_runs"
 *   | "cpu_probe_steps" | "assistant_switch" | "assistant_disclosures" | "place_wanted" | "place_seen" | "place_arrivals"
 *   | "member_languages" | "member_info_levels" | "declared_stake_history" | "group_logos" | "update_check_slot"
 *   | "release_notices" | "update_checks" | "running_releases" | "update_decisions"} InstanceSetupTable
 */
/** @type {readonly InstanceSetupTable[]} */
export const INSTANCE_SETUP_TABLES = Object.freeze(["instance_group", "group_identity_history", "group_domain_checks",
  "runtime_observations", "cpu_probe_runs", "cpu_probe_steps", "assistant_switch", "assistant_disclosures",
  "place_wanted", "place_seen", "place_arrivals", "member_languages",
  /* R79 (T46): each member's explanation level, appended. */
  "member_info_levels",
  /* R77, R11 (T45): who set the declared stake and when, each act appended beside record-core's setting. */
  "declared_stake_history",
  /* R84 (T47): the group's logo, each set or clear appended. */
  "group_logos",
  /* R88–R91 (T48; N1047): the daily update check's slot, the release notices it stored, each check, the releases that
     ran, and each administrator's decision, append-only. */
  "update_check_slot", "release_notices", "update_checks", "running_releases", "update_decisions"]);
/* Each table's classes, declared explicitly through record-core's `declareTable` (its R21; plan T33, Rules (6)). Every
   one is exempt from purge (R28, R41); none is a cache of anything; the append-only ones keep every version (R26, R53,
   R54). A member's disclosure record is theirs and the group's, never exported (it names who connected an account). */
/** A table's own classes beside the ones every table of this module shares. @typedef {{export: "admin-only" | "never", version_chain: boolean}} TableClass */
/**
 * @typedef {Readonly<{instance_group: TableClass, group_identity_history: TableClass, group_domain_checks: TableClass,
 *   runtime_observations: TableClass, cpu_probe_runs: TableClass, cpu_probe_steps: TableClass, assistant_switch: TableClass,
 *   assistant_disclosures: TableClass, place_wanted: TableClass, place_seen: TableClass, place_arrivals: TableClass,
 *   member_languages: TableClass, member_info_levels: TableClass, declared_stake_history: TableClass, group_logos: TableClass,
 *   update_check_slot: TableClass, release_notices: TableClass, update_checks: TableClass, running_releases: TableClass,
 *   update_decisions: TableClass}>} TableClasses
 */
/** @type {TableClasses} */
const TABLE_CLASSES = Object.freeze({
  instance_group: { export: "admin-only", version_chain: false },
  group_identity_history: { export: "admin-only", version_chain: true },
  group_domain_checks: { export: "admin-only", version_chain: true },
  runtime_observations: { export: "admin-only", version_chain: false },
  cpu_probe_runs: { export: "admin-only", version_chain: false },
  cpu_probe_steps: { export: "admin-only", version_chain: false },
  /* R53 (T36): the retired switch's rows, kept and no longer read. */
  assistant_switch: { export: "admin-only", version_chain: true },
  assistant_disclosures: { export: "never", version_chain: true },
  /* R60, R62 (DEC-150): the place the group named, held only in its own Civicsmith, never exported (R60). */
  place_wanted: { export: "never", version_chain: true },
  place_seen: { export: "never", version_chain: false },
  place_arrivals: { export: "never", version_chain: true },
  /* R64 (DEC-127 (1)): each member's own choice of language, appended. */
  member_languages: { export: "admin-only", version_chain: true },
  /* R79 (DEC-162, DEC-175): each member's own explanation level, appended, R64's class. */
  member_info_levels: { export: "admin-only", version_chain: true },
  /* R77: the group's settings' class, exempt from purge; the stake is public, who set it is the administrators'. */
  declared_stake_history: { export: "admin-only", version_chain: true },
  /* R84: the group's settings' class, exempt from purge; the logo is public once set, who set it the administrators'. */
  group_logos: { export: "admin-only", version_chain: true },
  /* R91: the group's own running, exempt from purge as R28's are; the slot is a random value never exported. */
  update_check_slot: { export: "never", version_chain: false },
  release_notices: { export: "admin-only", version_chain: true },
  update_checks: { export: "admin-only", version_chain: true },
  running_releases: { export: "admin-only", version_chain: true },
  update_decisions: { export: "admin-only", version_chain: true },
});
/* R50–R52: the seeding ledgers name entities and lines of the registry (`entities`, `lines`), which a whole-store purge
   clears, so a whole-store purge clears them with it and a later seeding starts afresh; a bundle's purge touches none. */
/** @typedef {"seed_entities" | "seed_lines" | "seed_offices" | "seed_bodies"} SeedTable */
/** @type {readonly SeedTable[]} */
export const INSTANCE_SETUP_SEED_TABLES = Object.freeze(["seed_entities", "seed_lines", "seed_offices", "seed_bodies"]);
/** One table's declaration to record-core, in its `TableEntry` form, with this module's values.
 * @typedef {Readonly<TableEntry & {name: InstanceSetupTable | SeedTable, purge: "exempt" | "clear", expunge: "none",
 *   export: "admin-only" | "never", sight: "group", derive: "stored", version_chain: boolean}>} SetupTableDeclaration */
/** @type {readonly SetupTableDeclaration[]} */
export const INSTANCE_SETUP_TABLE_DECLARATIONS = Object.freeze([
  ...INSTANCE_SETUP_TABLES.map((name) => Object.freeze({
    name, purge: "exempt", expunge: "none", sight: "group", derive: "stored", ...TABLE_CLASSES[name] })),
  ...INSTANCE_SETUP_SEED_TABLES.map((name) => Object.freeze({
    name, purge: "clear", expunge: "none", export: "admin-only", sight: "group", derive: "stored",
    version_chain: false })),
]);
/** @type {string} */
export const INSTANCE_SETUP_SCHEMA = `
-- D-436 (State Rules v1.5 section 3.1, the core field group): THE PRODUCING GROUP'S SLUG, ONE VALUE FOR THE WHOLE
-- INSTANCE. Every bundle this instance writes names it as its team, in the bytes that get signed, and nothing else may
-- supply that name: not a literal in the code, and not a deploy-time variable, which a redeploy could move silently.
-- One row, id=1, WRITTEN ONCE: every writer is an INSERT that does nothing on conflict, and no statement anywhere
-- updates or deletes it (R26).
--   source  'bootstrap'  recorded at the store's FIRST BOOT (record-core's isFirstBoot, its R54), from the slug the
--                        installer bound as INSTANCE_NAME, read at that moment only (R2)
--           'seed'       recorded once by op=instancegroupseed, the root of trust's act, on a store that already held
--                        the schema when this table arrived (R4)
--   recorded_by  NULL for bootstrap, the server-stamped credential for a seed
CREATE TABLE IF NOT EXISTS instance_group (
  id           INTEGER PRIMARY KEY CHECK (id = 1),
  slug         TEXT NOT NULL,
  recorded_at  TEXT NOT NULL,
  source       TEXT NOT NULL,
  recorded_by  TEXT
);
-- REC-164: THE PUBLISHING GROUP'S DISPLAY NAME AND ITS DOMAIN (BIO_Publication_v0_1.md section 7 points 2 and 3). Two
-- durable values, each with a dated history: a value is the LATEST row for its field, and no statement updates or
-- deletes a row (R26), so every revision stays readable with its date and the administrator who made it.
--   field             'display_name' or 'domain'
--   set_by            the member the control plane stamped from the signed-in session, never a caller's statement
--   instance_address  a domain row only: the origin the administrator's session reached, stamped by the control
--                     plane, which the well-known file must name
CREATE TABLE IF NOT EXISTS group_identity_history (
  seq               INTEGER PRIMARY KEY AUTOINCREMENT,
  field             TEXT NOT NULL CHECK (field IN ('display_name','domain')),
  value             TEXT NOT NULL,
  set_at            TEXT NOT NULL,
  set_by            TEXT NOT NULL,
  instance_address  TEXT
);
-- Every verdict on a claimed domain, dated (R8). 'undetermined' is recorded as what it is and never as 'absent'.
--   trigger  'set' (the administrator's act) or 'alarm' (the reconciling re-check, R9)
CREATE TABLE IF NOT EXISTS group_domain_checks (
  seq         INTEGER PRIMARY KEY AUTOINCREMENT,
  domain      TEXT NOT NULL,
  verdict     TEXT NOT NULL CHECK (verdict IN ('verified','absent','mismatched','undetermined')),
  checked_at  TEXT NOT NULL,
  trigger     TEXT NOT NULL,
  status      INTEGER,
  detail      TEXT
);
-- What the runtime was observed to COST (R33, R34), measured rather than assumed. capture_limits (capture's) holds
-- ceilings found by being refused; this holds consumption found by measuring. The columns are named *_ms for the
-- metric that first wrote them; each metric carries its own UNIT, and a count of work is never read as a time.
CREATE TABLE IF NOT EXISTS runtime_observations (
  metric     TEXT PRIMARY KEY,
  peak_ms    REAL NOT NULL,
  peak_at    TEXT NOT NULL,
  peak_detail TEXT,
  last_ms    REAL NOT NULL,
  last_at    TEXT NOT NULL,
  samples    INTEGER NOT NULL DEFAULT 1,
  total_ms   REAL NOT NULL DEFAULT 0,
  unit       TEXT
);
-- The stepped CPU probe's durable trail (R35–R40), ONE RUN APART FROM ANOTHER. Exceeding the CPU limit TERMINATES the
-- isolate, so no run can record its own death: a run is started, each step it completes is written before the next
-- begins, and its end is written when it returns. A run with no end is one the isolate did not survive, and the
-- ceiling lies between its last completed step and the next, each timed from that run's own start.
CREATE TABLE IF NOT EXISTS cpu_probe_runs (
  run         TEXT PRIMARY KEY,
  started_at  TEXT NOT NULL,
  iterations  INTEGER,
  budget_ms   REAL,
  ended_at    TEXT,
  reason      TEXT,
  completed   INTEGER,
  elapsed_ms  REAL
);
CREATE TABLE IF NOT EXISTS cpu_probe_steps (
  run         TEXT NOT NULL,
  step        INTEGER NOT NULL,
  elapsed_ms  REAL NOT NULL,
  iterations  INTEGER NOT NULL,
  at          TEXT NOT NULL,
  PRIMARY KEY (run, step)
);
-- R53 (K1502; retired in T36, DEC-172): the switch that recorded whether the assistant was enabled, each set appended
-- with who and when. Its rows are kept and no longer read; nothing writes it. No row updates or deletes another.
CREATE TABLE IF NOT EXISTS assistant_switch (
  seq     INTEGER PRIMARY KEY AUTOINCREMENT,
  on_     INTEGER NOT NULL CHECK (on_ IN (0, 1)),
  set_by  TEXT NOT NULL,
  set_at  TEXT NOT NULL
);
-- R50–R52: what this module seeded, so a repeat is answered already and the offices it seeded can be named (K1683).
-- seed_entities: one row per scheme identifier this module seeded an entity under (or found one holding).
CREATE TABLE IF NOT EXISTS seed_entities (
  scheme     TEXT NOT NULL,
  id         TEXT NOT NULL,
  entity_id  TEXT NOT NULL,
  kind       TEXT NOT NULL,
  label      TEXT NOT NULL,
  source     TEXT NOT NULL,
  seeded_at  TEXT NOT NULL,
  PRIMARY KEY (scheme, id)
);
-- seed_lines: one row per line this module recorded, keyed by its kind, its ends and the source row it rests on.
CREATE TABLE IF NOT EXISTS seed_lines (
  key          TEXT PRIMARY KEY,
  kind         TEXT NOT NULL,
  from_entity  TEXT NOT NULL,
  to_entity    TEXT NOT NULL,
  line_id      TEXT NOT NULL,
  seeded_at    TEXT NOT NULL
);
-- seed_offices: each profile office (jurisdictions R24's counterparty) seeded, by its profile, role and body.
CREATE TABLE IF NOT EXISTS seed_offices (
  profile        TEXT NOT NULL,
  role           TEXT NOT NULL,
  body           TEXT NOT NULL,
  entry          TEXT NOT NULL,
  office_entity  TEXT NOT NULL,
  body_entity    TEXT NOT NULL,
  seeded_at      TEXT NOT NULL,
  PRIMARY KEY (profile, role, body)
);
-- R50, R51: each profile body seeded under the profile's own identifier for it (ids.body), with or without its office,
-- so R51 finds the body a Legistar body is matched to even where the profile gives its office no identifier.
CREATE TABLE IF NOT EXISTS seed_bodies (
  profile      TEXT NOT NULL,
  role         TEXT NOT NULL,
  body         TEXT NOT NULL,
  entry        TEXT NOT NULL,
  body_entity  TEXT NOT NULL,
  seeded_at    TEXT NOT NULL,
  PRIMARY KEY (profile, role, body)
);
-- R60 (DEC-150 (1)): the place the team works in that no held profile covers, named by an administrator; the latest row
-- is the name, and a row with name NULL clears it. Held only here: nothing reads it outward. Append-only.
CREATE TABLE IF NOT EXISTS place_wanted (
  seq     INTEGER PRIMARY KEY AUTOINCREMENT,
  name    TEXT,
  set_by  TEXT NOT NULL,
  set_at  TEXT NOT NULL
);
-- R62 (DEC-150 (3)): the held profiles as last compared (at the set of a name, then at each start), one row.
CREATE TABLE IF NOT EXISTS place_seen (
  id        INTEGER PRIMARY KEY CHECK (id = 1),
  profiles  TEXT NOT NULL,
  seen_at   TEXT NOT NULL
);
-- R62: each held profile found matching the named place that was not held before, recorded once per name (place_seq,
-- the place_wanted row it matched); it leaves when the profile is made active or the name is cleared or changed.
CREATE TABLE IF NOT EXISTS place_arrivals (
  seq        INTEGER PRIMARY KEY AUTOINCREMENT,
  place_seq  INTEGER NOT NULL,
  name       TEXT NOT NULL,
  profile    TEXT NOT NULL,
  found_at   TEXT NOT NULL,
  left_at    TEXT,
  left_why   TEXT,
  UNIQUE (place_seq, profile)
);
-- R64 (DEC-127 (1)): the language each member chose for the screens, by their own act; the latest row per member is the
-- choice, and a row with language NULL clears it. Append-only.
CREATE TABLE IF NOT EXISTS member_languages (
  seq       INTEGER PRIMARY KEY AUTOINCREMENT,
  member    TEXT NOT NULL,
  language  TEXT,
  set_at    TEXT NOT NULL
);
-- R79 (T46; DEC-162, DEC-175): how quickly explanations open for each member, by their own act; the latest row per
-- member is the level. asked_at is the instant the one first-month question was answered (DEC-162 (2)), carried
-- forward on every later row once recorded, so the latest row answers it. Append-only.
CREATE TABLE IF NOT EXISTS member_info_levels (
  seq       INTEGER PRIMARY KEY AUTOINCREMENT,
  member    TEXT NOT NULL,
  level     TEXT NOT NULL CHECK (level IN ('prompt','pause')),
  asked_at  TEXT,
  set_at    TEXT NOT NULL
);
-- R77, R11 (T45; N892 (d)): each set or clear of the team's declared stake, with who and when, appended after
-- record-core's setting 'declared_stake' recorded it (the value public-read reads). stake NULL is a clear. Append-only.
CREATE TABLE IF NOT EXISTS declared_stake_history (
  seq     INTEGER PRIMARY KEY AUTOINCREMENT,
  stake   TEXT,
  set_by  TEXT NOT NULL,
  set_at  TEXT NOT NULL
);
-- R84 (T47; DEC-205 (2)): the team's logo, each set or clear by an administrator appended; the latest row is the logo,
-- and a row with data NULL clears it. 'data' is the picture's bytes in base64, 'type' read from its magic bytes.
CREATE TABLE IF NOT EXISTS group_logos (
  seq     INTEGER PRIMARY KEY AUTOINCREMENT,
  data    TEXT,
  type    TEXT,
  bytes   INTEGER,
  sha256  TEXT,
  set_by  TEXT NOT NULL,
  set_at  TEXT NOT NULL
);
-- R88 (T48; N1047): the minute of the day (UTC, 0 to 1439) the daily check runs at, drawn at random once and kept, never
-- computed from the slug or anything sent. One row, written once and never updated.
CREATE TABLE IF NOT EXISTS update_check_slot (
  id        INTEGER PRIMARY KEY CHECK (id = 1),
  minute    INTEGER NOT NULL CHECK (minute BETWEEN 0 AND 1439),
  drawn_at  TEXT NOT NULL
);
-- R88, R91: each release notice the check verified and stored, exactly as signed (notes as the JSON text signed, never
-- interpreted). Append-only.
CREATE TABLE IF NOT EXISTS release_notices (
  seq       INTEGER PRIMARY KEY AUTOINCREMENT,
  version   TEXT NOT NULL,
  date      TEXT NOT NULL,
  manifest  TEXT NOT NULL,
  security  INTEGER NOT NULL CHECK (security IN (0, 1)),
  notes     TEXT NOT NULL,
  sig       TEXT NOT NULL,
  found_at  TEXT NOT NULL
);
-- R88: one row for every run of the check: its instant and its outcome ('found', 'none', or the refusal).
CREATE TABLE IF NOT EXISTS update_checks (
  seq      INTEGER PRIMARY KEY AUTOINCREMENT,
  at       TEXT NOT NULL,
  outcome  TEXT NOT NULL,
  version  TEXT,
  detail   TEXT
);
-- R88: each release that ran, with the instant it was first seen running.
CREATE TABLE IF NOT EXISTS running_releases (
  seq            INTEGER PRIMARY KEY AUTOINCREMENT,
  version        TEXT NOT NULL,
  first_seen_at  TEXT NOT NULL
);
-- R90: an administrator's decision on a release, with who and when (the name by value beside the id, R75's form);
-- until_at is set for 'later'; reason is set for 'skip'. Never changed, never deleted: a later decision is another row.
CREATE TABLE IF NOT EXISTS update_decisions (
  seq        INTEGER PRIMARY KEY AUTOINCREMENT,
  version    TEXT NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('start','later','skip')),
  by_member  TEXT NOT NULL,
  by_name    TEXT,
  at         TEXT NOT NULL,
  until_at   TEXT,
  reason     TEXT
);
-- R54 (D311): each time the assistant's disclosure was shown to a member before they connected their own account: who,
-- the disclosure's version, who recorded it and when. Append-only.
CREATE TABLE IF NOT EXISTS assistant_disclosures (
  seq       INTEGER PRIMARY KEY AUTOINCREMENT,
  member    TEXT NOT NULL,
  version   TEXT NOT NULL,
  shown_by  TEXT NOT NULL,
  shown_at  TEXT NOT NULL
);
`;


/* One line: no control character and no line or paragraph separator. */
/** @param {string} t @returns {boolean} */
const oneLine = (t) => !/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(t);
/* A language tag in its canonical form, so `pt-br` and `pt-BR` are one language; the tag as given when it has none. */
/** @param {string} t @returns {string} */
const canonicalTag = (t) => { try { return Intl.getCanonicalLocales(t)[0] || t; } catch { return t; } };
/* `bytes` (here and in `base64Of`) is a logo's bytes: `groupLogoSet` hands it `read.raw` once its read carries them. */
/** @param {Uint8Array} bytes the bytes @returns {Promise<string>} the SHA-256, in hex */
async function sha256OfBytes(bytes) {
  const d = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/* R84, R86: a logo as sent, read: `{raw, type, bytes}` or `{why}`. `raw` is the file's bytes (a Uint8Array, an
   ArrayBuffer, or the request's own stream, read only up to the bound), or, where the bytes reach the store inside JSON,
   their base64; `rawType` is the type the sender declared, which must agree with the magic bytes when given. The type is
   the magic bytes' alone. */
const BASE64_RE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
/** A stream of a logo's bytes as the op hands it (the request's own body): read chunk by chunk, then cancelled.
 * @typedef {{getReader(): {read(): Promise<{done: true, value?: undefined} | {done: false, value: Uint8Array | ArrayBuffer}>, cancel(): Promise<unknown>}}} LogoStream */
/** @param {unknown} raw @returns {Promise<Uint8Array | null>} */
async function bytesOfLogo(raw) {
  if (raw instanceof Uint8Array) return raw;
  if (raw instanceof ArrayBuffer) return new Uint8Array(raw);
  if (ArrayBuffer.isView(raw)) return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  if (raw && typeof /** @type {{getReader?: unknown}} the op's own input */ (raw).getReader === "function") {
    const reader = /** @type {LogoStream} the op's own input, a stream as just checked */ (raw).getReader();
    const parts = [];
    let held = 0;
    try {
      while (held <= GROUP_LOGO_MAX_BYTES) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
        parts.push(chunk);
        held += chunk.length;
      }
    } finally { try { await reader.cancel(); } catch { /* already closed */ } }
    const all = new Uint8Array(held);
    let at = 0;
    for (const p of parts) { all.set(p, at); at += p.length; }
    return all;
  }
  if (typeof raw === "string") {
    const b64 = raw.replace(/\s+/g, "");
    if (b64.length > Math.ceil((GROUP_LOGO_MAX_BYTES + 1) / 3) * 4 + 4) return new Uint8Array(GROUP_LOGO_MAX_BYTES + 1);
    if (!BASE64_RE.test(b64)) return null;
    try { return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); } catch { return null; }
  }
  return null;
}
/** A logo as read: its bytes, its type by its magic bytes and its size, or why it is no logo.
 * @typedef {{raw: Uint8Array, type: "image/png" | "image/jpeg", bytes: number, why?: undefined}
 *   | {why: string, raw?: undefined, type?: undefined, bytes?: undefined}} LogoRead */
/** @param {unknown} raw @param {unknown} rawType @returns {Promise<LogoRead>} */
async function readLogo(raw, rawType) {
  if (raw === undefined) return { why: word("setup.why.logo_sent_file") };
  const bytes = await bytesOfLogo(raw);
  if (!bytes) return { why: word("setup.why.logo_sent_file_bytes") };
  if (!bytes.length) return { why: word("setup.why.logo_sent_empty") };
  if (bytes.length > GROUP_LOGO_MAX_BYTES) return { why: word("setup.why.logo_over_bytes", { group_logo_max_bytes: String(GROUP_LOGO_MAX_BYTES) }) };
  const kind = GROUP_LOGO_TYPES.find((t) => bytes.length > t.magic.length && t.magic.every((b, i) => bytes[i] === b));
  if (!kind) return { why: word("setup.why.logo_neither_png") };
  const said = typeof rawType === "string" ? String(rawType.split(";")[0]).trim().toLowerCase() : rawType == null ? "" : null;
  if (said === null || (said && said !== kind.type))
    return { why: word("setup.why.logo_picture_sent", { jpeg: String(kind.type === "image/png" ? "PNG" : "JPEG"), raw_type: String(String(rawType).slice(0, 40)) }) };
  return { raw: bytes, type: kind.type, bytes: bytes.length };
}
/** @param {Uint8Array} bytes the bytes @returns {string} */
const base64Of = (bytes) => { let t = ""; for (let i = 0; i < bytes.length; i += 0x8000) t += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(t); };

/* R54 (D311): the assistant's disclosure. Its words are the design stream's (NOTICE to UX-DESIGN) and are shown by the
   surface; this module holds the version a shown disclosure is recorded against, and the meaning the words carry. A new
   version of the words is a new `version`, and a member shown only an earlier one reads `shown: false` until shown again. */
/** @type {Readonly<{version: "D311-1", meaning: string}>} */
export const ASSISTANT_DISCLOSURE = Object.freeze({
  version: "D311-1",
  meaning: word("setup.meaning.questions_material_read"),
});

/* R50–R52: the machine's stamp on what it seeds (DEC-52), and the Legistar schemes the profiles declare for a body's
   `BodyId`, a person's `PersonId` and a seat's `OfficeRecordId` (jurisdictions R52; K1682's reading 2). */
/** @type {string} */
export const SEED_MACHINE = "class:admin";
/* A profile's zone (jurisdictions R41: `time_zone`, its `value` an IANA name), or null when it states none. */
/** @param {Profile | null | undefined} p @returns {string | null} */
const zoneOf = (p) => {
  const z = p && p.time_zone;
  const v = z && typeof z === "object" ? z.value : z;
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
/** @type {Readonly<{body: "legistar_body_id", person: "legistar_person_id", seat: "legistar_office_record_id"}>} */
export const LEGISTAR_SCHEMES = Object.freeze({ body: "legistar_body_id", person: "legistar_person_id", seat: "legistar_office_record_id" });

/* The probe run the trail held before runs were kept apart (R40): its rows, keyed on the step alone, become one run. */
/** @type {string} */
export const LEGACY_PROBE_RUN = "legacy";

/* A metric's unit, for the metrics that predate the unit column (R34): a `_bytes` metric counts bytes. */
/** @param {unknown} metric @returns {"bytes" | "ms"} */
const unitOfMetric = (metric) => (/_bytes$/.test(String(metric)) ? "bytes" : "ms");

/* =====================================================================
 * D-436 / IC-172 — THE PRODUCING GROUP, ONE RECORDED VALUE FOR THE WHOLE INSTANCE (R1–R4).
 *
 * State Rules v1.5 §3.1: every bundle.md carries `group`, the producing group's slug, and it travels with every
 * distributed copy — so it is in the SIGNED bytes. There is ONE value, the `instance_group` row, and every default and
 * every stamp reads it through `producingGroup()`, which this module registers with promotion as the fact
 * `producingGroup` (promotion R40, R1 here). Nothing in the plane names a group of its own.
 *
 * DECISION (a), WHERE IT COMES FROM (K102). It is written ONCE, at the store's FIRST BOOT (record-core's `isFirstBoot`,
 * its R54): on that boot and on no other, the slug the installer bound as INSTANCE_NAME is recorded, the worker name
 * the group chose (D-102), which `newgroup` binds in the SAME upload that creates the worker. It is checked against the
 * installer's own slug grammar first, and a missing or malformed name records NOTHING — the store then says so.
 *   NEVER A DEPLOY-TIME VARIABLE AS ITS SOURCE. INSTANCE_NAME is the channel the slug ARRIVES by, read at one moment;
 *   every later boot ignores it. So a redeploy that moves the binding moves nothing already recorded.
 *   WHY THE FIRST BOOT AND NOT op=claim. The scratch namespace is a Durable Object of its own that no claim ever
 *   reaches; the root of trust can write before anyone claims; and a claim is RE-ARMED by rotating ADMIN_TOKEN, so
 *   "the first claim" would need a witness of its own. The store's birth is witnessed by the schema itself.
 *
 * DECISION (b), A STORE THAT PREDATES THE VALUE. A store that already held the schema when this table arrived records
 * NOTHING at boot, even with INSTANCE_NAME bound: the binding and the record can disagree, and choosing between them is
 * a person's act, not a boot's. It is recorded ONCE by the root of trust (`instanceGroupSeed`), and refused a second
 * time. The documents already written are not rewritten: their bytes are signed.
 *
 * DECISION (c), NOTHING RECORDED. A write that must name the producing group is never given a default (C-64.1,
 * promotion's): the fact answers null, and the writer refuses by name.
 * ===================================================================== */

/* What a store recording no group SAYS, in ONE copy: the credentialed read and the public reads both answer with it. */
/** @type {string} */
export const NO_GROUP_RECORDED = localize("instance-setup.setup.no_producing_team_is_recorded", "no producing team is recorded for this store. A store records it once: at its first boot, from the slug its installer bound, or — on a store that already held documents when the value arrived — by one act of the root of trust (op=instancegroupseed). Until then a write that must name its producing team is given no default: a caller's own statement of its team is kept as the caller's, and a write stating none is refused.");

/* REC-164 — THE DISPLAY NAME AND THE DOMAIN (R5–R11): the bounds and the file. */
/** @type {number} */
export const GROUP_DISPLAY_NAME_MAX = 120;
/* A bare lowercase host name with at least one dot, labels of 1-63 letters, digits and hyphens: no scheme, path, port
   or IP literal. The last label must begin with a letter, which is what excludes a dotted-quad. */
/** @type {RegExp} */
export const GROUP_DOMAIN_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
/* R8 (DEC-124; K1365 (5)): the file a group publishes, and the one it published before T31, read only when the first is
   `absent` so a group that already published it stays verified. The second answer decides. */
/** @type {string} */
export const GROUP_WELL_KNOWN_PATH = "/.well-known/civicsmith-group.json";
/** @type {string} */
export const GROUP_WELL_KNOWN_PATH_BEFORE_T31 = "/.well-known/civicos-group.json";
/** @type {number} */
export const GROUP_WELL_KNOWN_MAX_BYTES = 16384;
/** @type {number} */
export const GROUP_DOMAIN_RECHECK_MS = 86_400_000;   // chosen, not measured: once a day
/* IC-246: the check log answered newest first, cut at a NAMED bound and the cut PUBLISHED (R11). */
/** @type {number} */
export const GROUP_DOMAIN_CHECKS_MAX = 20;

/* The instance's own address as the control plane stamped it: an origin, lowercased, no trailing slash. */
/** @param {unknown} origin @returns {string | null} */
function instanceAddress(origin) {
  try {
    const u = new URL(String(origin ?? ""));
    return (u.protocol === "https:" || u.protocol === "http:") ? `${u.protocol}//${u.host}`.toLowerCase() : null;
  } catch { return null; }
}

/* R100 (C11, DEC-374; K4164): the one website file the verifier accepts for a claim, `{path, body: {instance, group}}`, from the
   address the claim was made from and the producing slug; null when either is missing. The verifier's comparison (R8) and the
   answers of `groupdomainset` and `groupidentity` (R7, R11) all read it here, so the file shown and the file accepted cannot
   drift. The path is the current file's; the file from before T31 (R8) is read with the same body. */
/** @typedef {{path: string, body: {instance: string, group: string}}} WellKnownFile */
/** @param {unknown} address @param {unknown} slug @returns {WellKnownFile | null} */
function groupWellKnownFile(address, slug) {
  if (typeof address !== "string" || !address || typeof slug !== "string" || !slug) return null;
  return { path: GROUP_WELL_KNOWN_PATH, body: { instance: address, group: slug } };
}
/* R8, R100: why a claim has no file to look for, the verdict's own reason by key: no producing slug, else no recorded address. */
/** @param {unknown} slug @returns {string} */
const wellKnownWhy = (slug) => (!slug ? word("instance-setup.domain.detail.no_team_name") : word("instance-setup.domain.detail.no_address"));
/* R100: the answers' `well_known`: the file, or null with `well_known_detail`, the reason. */
/** @param {unknown} address @param {unknown} slug
 *  @returns {{well_known: WellKnownFile} | {well_known: null, well_known_detail: string}} */
function wellKnownOf(address, slug) {
  const file = groupWellKnownFile(address, slug);
  return file ? { well_known: file } : { well_known: null, well_known_detail: wellKnownWhy(slug) };
}

/* At most `max` bytes of a response body, decoded as UTF-8; the rest is never read (R8: at most 16 KiB). */
/** @param {Response} res @param {number} max @returns {Promise<string>} */
async function boundedText(res, max) {
  const body = res && res.body;
  if (!body || typeof body.getReader !== "function")
    return String(await res.text().catch(() => "")).slice(0, max);
  const reader = body.getReader();
  const parts = [];
  let held = 0;
  try {
    while (held < max) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
      parts.push(chunk.subarray(0, Math.min(chunk.length, max - held)));
      held += Math.min(chunk.length, max - held);
    }
  } catch { /* what was read stands */ }
  try { await reader.cancel(); } catch { /* already closed */ }
  const all = new Uint8Array(held);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return new TextDecoder().decode(all);
}

/* R88: at most `max` bytes of a response body, read as bytes: `{bytes, over}`, `over` true when the body held more than
   `max` (one more byte is read to know, and the rest never is). */
/** @param {Response} res @param {number} max @returns {Promise<{bytes: Uint8Array, over: boolean}>} */
async function boundedBytes(res, max) {
  const body = res && res.body;
  /** @type {Uint8Array} */
  let all;
  if (!body || typeof body.getReader !== "function") {
    all = new Uint8Array(await res.arrayBuffer().catch(() => new ArrayBuffer(0)));
  } else {
    const reader = body.getReader();
    const parts = [];
    let held = 0;
    try {
      while (held <= max) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
        parts.push(chunk);
        held += chunk.length;
      }
    } catch { /* what was read stands */ }
    try { await reader.cancel(); } catch { /* already closed */ }
    all = new Uint8Array(held);
    let at = 0;
    for (const p of parts) { all.set(p, at); at += p.length; }
  }
  return { bytes: all.subarray(0, max), over: all.length > max };
}

/* R88–R90: two versions of the form `<n>.<n>.<n>` compared part by part as numbers: -1, 0 or 1 (a part that is not a
   number counts as 0; `signatures` R47 holds the form, so a stored version is always one). */
/** @param {unknown} a @param {unknown} b @returns {-1 | 0 | 1} */
function cmpVersion(a, b) {
  const x = String(a).split(".").map((n) => Number(n) || 0), y = String(b).split(".").map((n) => Number(n) || 0);
  for (let i = 0; i < Math.max(x.length, y.length, 3); i += 1) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d < 0 ? -1 : 1;
  }
  return 0;
}

/* =====================================================================
 * THE MODULE ON ONE DURABLE OBJECT'S STORAGE (K61): `instanceSetupOf(ctx, env, deps)`.
 * `deps` lets a test hand its own record-core, membership, promotion, governor, scheduler, capture, `fetch` and
 * `sleep`; each defaults to the module's own factory on the same `ctx`.
 * ===================================================================== */

/* The kinds the class states (S4). Its SQL's are its own; each provider's is that provider's, imported, never copied. */

/** @import { RecordCore, RecordContext, RecordStorage } from "./record-core/index.mjs" */
/** @import { Membership, StoreContext as MembershipContext } from "./membership/index.mjs" */
/** @import { Credentials, MovedServices, StoreContext as CredentialsContext } from "./credentials/index.mjs" */
/** @import { AiAccounts, StoreContext as AiAccountsContext } from "./ai-accounts/index.mjs" */
/** @import { HostGovernor, GovernorContext } from "./host-governor/index.mjs" */
/** @import { PublicRead, PublicReadHost } from "./public-read/index.mjs" */
/** @import { Entities, EntitiesHost } from "./entities/index.mjs" */
/** @import { Lines, Ctx as LinesContext } from "./lines/index.mjs" */
/** @import { ProvenanceService, Storage as ProvenanceStorage } from "./provenance/index.mjs" */
/** @import { Finding } from "./record-grammar/frontmatter.mjs" */
/** @import { Promotion } from "./promotion/index.mjs" */
/** @import { Scheduler } from "./scheduler/index.mjs" */
/** @import { Capture } from "./capture/index.mjs" */
/** @import { Translations, RegistrationRefused as LanguageReadRefused } from "./translations/index.mjs" */

/**
 * A value in a row this module's statements read: its own columns, and the ones it reads of `PRAGMA table_info`, are
 * text and integers (a `node:sqlite` store may answer an integer as a bigint), or null.
 * @typedef {string | number | bigint | null} SqlValue
 */

/**
 * A value this module binds to a statement's `?`: a value of its own columns, or none (a value a caller left out arrives
 * as `undefined`).
 * @typedef {SqlValue | undefined} SqlBinding
 */

/**
 * One row this module's own SQL reads, column name to value.
 * @typedef {Readonly<Record<string, SqlValue>>} SqlRow
 */

/**
 * The store's SQL handle as this module uses it (a Durable Object's `ctx.storage.sql`, or a test's stand-in): `exec`
 * runs one statement with its bound values and answers the rows it reads (none for a write).
 * @typedef {{exec(query: string, ...bindings: unknown[]): Iterable<SqlRow, undefined, undefined>}} SqlHandle
 */

/**
 * The store's SQL handle as the host hands it, before this module reads its own tables through it: a Durable Object's
 * `ctx.storage.sql` as the providers on the same `ctx` state it (rows of any column value), or a `sql` the context
 * carries itself. The module's own statements read it as its `SqlHandle` (`#db`).
 * @typedef {{exec(query: string, ...bindings: unknown[]): Iterable<Readonly<Record<string, unknown>>, unknown, undefined>}} HostSqlHandle
 */

/**
 * What the module is built on (K61): a Durable Object's state, whose `storage` holds the SQL handle, as each provider the
 * module reaches on the same `ctx` states what it is handed (record-core, membership, credentials, ai-accounts,
 * host-governor, public-read, entities, lines and provenance; promotion takes any object, and scheduler, capture and
 * translations state none yet). Where it carries a `sql` of its own beside `storage`, the module's constructor reads that
 * one only when `storage` is absent, as its own `SqlHandle`.
 * @typedef {RecordContext & MembershipContext & CredentialsContext & AiAccountsContext & GovernorContext & PublicReadHost
 *           & EntitiesHost & LinesContext & {storage: ProvenanceStorage} & {readonly sql?: SqlHandle}} SetupContext
 */

/**
 * The Worker's bindings, each read by its name: `BIO_NOW_MS` (the instance clock's pin, K5132), `GROUP_DOMAIN_RECHECK_MS`,
 * `INSTANCE_NAME` (the team the installer bound), `JURISDICTION_PROFILES` (the installer's comma-separated profiles) and
 * `VERSION` (the running build); each is judged where it is read. The whole is handed on to scheduler and capture.
 * @typedef {{readonly [binding: string]: unknown}} SetupEnv
 */

/**
 * A held capture as the seeds read it (R51): its text, the address it was taken from, and when it was first retrieved.
 * @typedef {{readonly text: string, readonly locator: string, readonly at: string | null}} HeldCapture
 */

/**
 * R65: the door's call to agent-worker's `/draft`: the answers, the account the door resolved (`{kind, level}`, never a
 * project's) and whether the account takes suggestions, answering what the draft service sent (`{focus, purpose,
 * readLog}`), judged where it is read.
 * @typedef {(ask: {answers: {question: string, text: string}[], account: unknown, holdings: boolean}) => unknown} GroupDraftTurn
 */

/**
 * The jurisdictions reads the module makes (R12, R13), as `jurisdictions` states them; a test may hand its own.
 * @typedef {{readonly list: typeof heldProfiles, readonly get: typeof heldProfile, readonly combine: typeof combineProfiles}} JurisdictionReads
 */

/**
 * `queue-producers`' instance as this module uses it (R62): the one door its `placeArrivals` read is registered through.
 * `queue-producers` is a later module, so its class is not named here: this is what the module calls of whatever it is
 * handed, the read it hands over, and an answer it only passes on in its start's report.
 * @typedef {{readonly registerPlaceArrivals: (read: (args?: {viewer?: unknown}) => {ok: true, arrivals: PlaceArrival[]}) => unknown}} PlaceArrivalsDoor
 */

/**
 * What a test may hand in place of each provider or host facility; each absent one defaults to the module's own factory
 * on the same `ctx` (or the host's facility). Each provider's is that provider's own class; `queue-producers` is a later
 * module, so its instance is stated as the one door this module calls of it (`PlaceArrivalsDoor`).
 * @typedef {Object} SetupDeps
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {Credentials & MovedServices} [credentials]
 * @property {AiAccounts} [aiAccounts]
 * @property {Promotion} [promotion]
 * @property {HostGovernor} [governor]
 * @property {Scheduler} [scheduler]
 * @property {Capture} [capture]
 * @property {Translations} [translations]
 * @property {PlaceArrivalsDoor | null} [queueProducers] `queue-producers`' instance, with which `placeArrivals` is registered (R62)
 * @property {PublicRead | null} [publicRead] null: no public-read to register with
 * @property {typeof lawStagesFindings} [lawStagesFindings]
 * @property {typeof fetch} [fetch]
 * @property {(ms: number) => Promise<unknown>} [sleep]
 * @property {() => number} [now] the instance clock, ms since the epoch
 * @property {JurisdictionReads} [jurisdictions]
 * @property {Entities} [entities]
 * @property {Lines} [lines]
 * @property {ProvenanceService} [provenance]
 * @property {(sha: string) => Promise<HeldCapture | null>} [readCapture]
 * @property {GroupDraftTurn} [groupDraftTurn]
 * @property {() => number} [drawMinute] R88: the minute of the day, drawn
 * @property {readonly string[]} [releaseKeys] R88: the keys a release notice is verified against, else `RELEASE_KEYS`
 */

/**
 * R54: what `disclosureOf` answers: whether the member was shown the assistant disclosure of the version, and when.
 * @typedef {{ok: true, member: string, version: string, shown: true, shown_at: string}
 *         | {ok: true, member: string | null, version: string, shown: false, shown_at: null, detail: string}} DisclosureState
 */

/**
 * R54: the read `ai-accounts` asks before a member's own account is connected (its R23), as `disclosureReadOf` answers it.
 * @typedef {(args?: {member?: string | null}) => DisclosureState} DisclosureRead
 */

/* A value handed on as it is, its kind left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
const unstatedHost = (v) => v;

export class InstanceSetup {
  /** @type {SetupContext} */ #ctx;
  /** @type {SetupEnv} */ #env;
  /** @type {SetupDeps} */ #deps;
  /* the store's SQL handle as the constructor read it from `ctx` (the stated context may carry none where it is the storage itself) */
  /** @type {HostSqlHandle | undefined} */ #sql;
  #started = false;
  /* what translations' registration answered (its `registerMemberLanguageRead`), kept once it is asked */
  /** @type {{ok: true} | LanguageReadRefused | null} */ #languageRegistered = null;
  /** @type {{at: number, parts: Readonly<Record<string, boolean | null>>} | null} */ #fleetKept = null;

  /**
   * @param {SetupContext} ctx
   * @param {SetupEnv | null} [env]
   * @param {SetupDeps | null} [deps]
   */
  constructor(ctx, env = {}, deps = {}) {
    this.#ctx = ctx;
    this.#env = env || {};
    this.#deps = deps || {};
    this.#sql = (ctx && ctx.storage ? ctx.storage : ctx).sql;
  }

  /** The store's SQL handle, read where `this.#sql.exec` read it: with none it throws the TypeError that read threw,
   *  before the call's arguments are worked out, as before.
   *  @returns {SqlHandle} */
  #db() {
    const s = this.#sql;
    if (s === null || s === undefined) throw new TypeError(`Cannot read properties of ${s} (reading 'exec')`);
    /* the module's own channel (R2): every statement it runs reads its own tables, or `PRAGMA table_info` of them, whose
       columns are text and integers, so the host's rows are read as its `SqlRow`s here, the one place */
    return /** @type {SqlHandle} */ (s);
  }
  /** @returns {RecordCore} */
  #record() { return this.#deps.record ?? recordOf(this.#ctx); }
  /** @returns {Membership} */
  #membership() { return this.#deps.membership ?? membershipOf(this.#ctx); }
  /** @returns {Credentials & MovedServices} */
  #credentials() { return this.#deps.credentials ?? credentialsOf(this.#ctx, { record: this.#record(), membership: this.#membership() }); }
  /** N996 §5 (T48): the keep-away reads and the account reference's disclosure order are `ai-accounts`'.
   *  @returns {AiAccounts} */
  #aiAccounts() { return this.#deps.aiAccounts ?? aiAccountsOf(this.#ctx, { record: this.#record(), membership: this.#membership() }); }
  /** promotion's instance on this storage.
   *  @returns {Promotion} */
  #promotion() { return this.#deps.promotion ?? promotionOf(this.#ctx); }
  /** @returns {HostGovernor} */
  #governor() { return this.#deps.governor ?? governorOf(this.#ctx); }
  /* scheduler's and capture's instances on this storage. The state is handed to scheduler as it is, its kind left unstated
     there (ARCH, "A conversion leaves unstated what a provider cannot yet take"): scheduler's host is the whole plane's, a
     union the reader cannot put together with this module's own context. */
  /** @returns {Scheduler} */
  #scheduler() { return this.#deps.scheduler ?? schedulerOf(unstatedHost(this.#ctx), this.#env); }
  /** @returns {Capture} */
  #capture() { return this.#deps.capture ?? captureOf(this.#ctx, { env: this.#env }); }
  /** `queue-producers`' instance (a later module, so unnamed here), or null when none was handed.
   *  @returns {PlaceArrivalsDoor | null} */
  #queueProducers() { return this.#deps.queueProducers ?? null; }
  /** R78: public-read's one instance on this storage (the plane builds it first); a test hands its own, or null.
   *  @returns {PublicRead | null} */
  #publicRead() { return this.#deps.publicRead !== undefined ? this.#deps.publicRead : publicReadOf(this.#ctx); }
  /** R76: action-grammar's check, as imported; a test may hand its own.
   *  @param {unknown} stages @returns {Finding[]} */
  #lawStagesFindings(stages) { return (this.#deps.lawStagesFindings ?? lawStagesFindings)(stages); }
  /** The module's two requests out (R31's well-known read, R88's release notice): an address and how it is asked.
   *  @param {[url: string, init: {method?: string, redirect: string, headers: Record<string, string>}]} a
   *  @returns {Promise<Response>} */
  #fetch(...a) { return (this.#deps.fetch ?? globalThis.fetch)(...a); }
  /** @param {number} ms @returns {Promise<unknown>} */
  #sleep(ms) { return this.#deps.sleep ? this.#deps.sleep(ms) : new Promise((s) => setTimeout(s, ms)); }
  /** @returns {number} */
  #now() { return this.#deps.now ? this.#deps.now() : Date.now(); }
  /** The instance clock (K5132): an injected clock, then `env.BIO_NOW_MS`, then the wall. Every instant the module records
   *  reads it; a measured duration reads `#now()`, which stays on the wall. An absent value falls through, never the epoch.
   *  @returns {number} */
  #instant() {
    if (this.#deps.now) return this.#deps.now();
    const raw = this.#env.BIO_NOW_MS;
    if (raw !== undefined && raw !== null && raw !== "") { const v = Number(raw); if (Number.isFinite(v) && v >= 0) return v; }
    return Date.now();
  }
  /** @returns {string} */
  #iso() { return new Date(this.#instant()).toISOString(); }

  /** @param {string} q @param {...SqlBinding} a @returns {SqlRow[]} */
  #rows(q, ...a) { return [...this.#db().exec(q, ...a)]; }
  /** @param {string} q @param {...SqlBinding} a @returns {SqlRow | null} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r.length ? /** @type {SqlRow} */ (r[0]) : null; }

  /* ---- start (the Suggestions' "Factory and start") ---- */

  /* The kinds the acts below answer (S4): a provider's are that provider's, imported; the rows of this module's own tables
     are its own, each read through a cast at `#one`/`#rows` (its own channel). */
  /** @import { Refusal as CoreRefusal } from "./record-core/index.mjs" */
  /** @import { NotAnAdmin as RosterNotAnAdmin } from "./member-roster/index.mjs" */
  /** @import { EntityByIdentifierAnswer as EntitiesHolderAnswer, CreateEntityArgs } from "./entities/index.mjs" */
  /** @import { AdmitAnswer as GovernorAdmitAnswer } from "./host-governor/index.mjs" */
  /** @import { Parse as LegistarParse, LegistarRow as LegistarReadRow } from "../../legistar-reader/index.mjs" */
  /** @import { SchemeId as JurisSchemeId, IdentifierScheme as JurisScheme,
   *            Combination as JurisCombination, Conflict as JurisConflict, CombineError as JurisCombineError,
   *            Vocabulary as JurisVocabulary, VocabularyEntry as JurisVocabularyEntry } from "../../jurisdictions/types.mjs" */
  /**
   * A refusal in one of this module's rows (DEC-49): its code as `reason` and `code`, the row's check and translation, and
   * one sentence of what happened; the fields a site adds sit beside these.
   * @template {InstanceSetupCode} C
   * @typedef {{ok: false, reason: C, code: C, check: string, translation: string, detail: string}} SetupRefusal
   */

  /** This module's tables, and the migrations of the two that predate a column (R34) or a key (R40). Idempotent.
   *  @returns {void} */
  migrate() {
    const bare = INSTANCE_SETUP_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    for (const stmt of bare.split(";").map((x) => x.trim()).filter(Boolean)) this.#db().exec(stmt);
    /* R34: a store written before the unit column holds its rows unit-less; each takes its metric's unit. */
    const cols = this.#rows(`PRAGMA table_info(runtime_observations)`).map((r) => r.name);
    if (!cols.includes("unit")) this.#db().exec(`ALTER TABLE runtime_observations ADD COLUMN unit TEXT`);
    for (const r of this.#rows(`SELECT metric FROM runtime_observations WHERE unit IS NULL`))
      this.#db().exec(`UPDATE runtime_observations SET unit = ? WHERE metric = ?`, unitOfMetric(r.metric), r.metric);
    /* R50: a body seeded with its office before the body ledger existed is held there too, so R51 finds it. */
    this.#db().exec(`INSERT OR IGNORE INTO seed_bodies (profile, role, body, entry, body_entity, seeded_at)
                    SELECT profile, role, body, entry, body_entity, seeded_at FROM seed_offices`);
    /* R40: the trail that predates runs, keyed on the step alone, becomes one run of its own, and its table goes. */
    if (this.#rows(`PRAGMA table_info(cpu_probe)`).length) {
      const old = this.#rows(`SELECT step, elapsed_ms, iterations, at FROM cpu_probe ORDER BY step`);
      /* a row is an object, so the first row is there exactly when the trail holds one */
      const first = old[0];
      if (first && !this.#one(`SELECT run FROM cpu_probe_runs WHERE run = ?`, LEGACY_PROBE_RUN)) {
        this.#db().exec(`INSERT INTO cpu_probe_runs (run, started_at, iterations, reason) VALUES (?, ?, ?, 'unrecorded')`,
                       LEGACY_PROBE_RUN, first.at, first.iterations);
        for (const r of old)
          this.#db().exec(`INSERT OR IGNORE INTO cpu_probe_steps (run, step, elapsed_ms, iterations, at) VALUES (?, ?, ?, ?, ?)`,
                         LEGACY_PROBE_RUN, r.step, r.elapsed_ms, r.iterations, r.at);
      }
      this.#db().exec(`DROP TABLE cpu_probe`);
    }
  }

  /**
   * What `start` answers the first time on a storage: each registration's and each act's own answer under its name, a key
   * absent where its act did not run (`group`, `profiles` and `offices` at the first boot only). `fact` is promotion's
   * answer; `consumer`, `updateCheck` and `armed` the scheduler's (`armed` null when its start threw); `compute` capture's;
   * `arrivals` queue-producers' (or this module's `{ok: false, detail}`); `language` translations'. None of those states a
   * kind yet, so those keys are stated as no kind (`unknown`) until they do.
   * @typedef {Object} StartReport
   * @property {true} ok
   * @property {true} started
   * @property {{ok: true} | CoreRefusal} [purge] record-core's `declareTable`
   * @property {unknown} [fact]
   * @property {unknown} [consumer]
   * @property {unknown} [updateCheck]
   * @property {{minute: SqlValue} | {drawn: false, detail: string}} [slot] the group's minute of the day (R88)
   * @property {RunningRecord | {recorded: false, detail: string}} [running] R88
   * @property {unknown} [compute]
   * @property {GroupAtBoot} [group] R2
   * @property {ProfilesAtBoot} [profiles] R13
   * @property {OfficesSeedResult | {ok: false, detail: string}} [offices] R50
   * @property {PlacesCompared | {compared: false, detail: string}} [places] R62
   * @property {unknown} [arrivals]
   * @property {IdentityRegistration} [identity] R78
   * @property {unknown} [language]
   * @property {unknown} [armed]
   */
  /** `start`'s answer: on a storage it has already started on, that it had; else its report.
   *  @typedef {{ok: true, started: false, detail: string} | StartReport} StartAnswer */

  /** At start, once: the tables; the purge exemptions (R28, R41); the fact `producingGroup` (R1); the scheduler
   *  consumers `group-domain-recheck` (R9) and `update-check` (R88), scheduler R8; the release now running (R88); capture's compute listener (R42); at the first boot, R2 and R13;
   *  and last the scheduler's own `start` (its R11), so the reconcile sees this consumer and starts no probe.
   *  @param {{firstBoot?: unknown}} [args] `firstBoot` exactly true or false says whether this is the first boot; absent,
   *    record-core's `isFirstBoot` says
   *  @returns {Promise<StartAnswer>} */
  async start({ firstBoot } = {}) {
    if (this.#started) return { ok: true, started: false, detail: "this module had already started on this storage" };
    this.#started = true;
    this.migrate();
    /** @type {StartReport} */
    const out = { ok: true, started: true };
    out.purge = this.#record().declareTable("instance-setup", INSTANCE_SETUP_TABLE_DECLARATIONS.map(/** @returns {string | TableEntry} */ (t) => ({ ...t })));
    out.fact = this.#promotion().registerFact("producingGroup", "instance-setup", () => this.producingGroup());
    out.consumer = this.#scheduler().register("instance-setup", { name: "group-domain-recheck", key: "groupdomain",
      due: () => this.groupDomainWake(), wake: () => this.groupDomainWake(), tick: () => this.groupDomainTick() });
    /* R88 (T48): the daily update check, one consumer, due at the group's own minute of the day (scheduler R8). */
    out.updateCheck = this.#scheduler().register("instance-setup", { name: "update-check", key: "updatecheck",
      due: () => this.updateCheckWake(), wake: () => this.updateCheckWake(), tick: (now) => this.updateCheckTick(now) });
    try { out.slot = { minute: this.#checkMinute() }; }   /* the group's minute of the day is drawn at its first start and kept */
    catch (e) { out.slot = { drawn: false, detail: localize("instance-setup.setup.the_minute_of_the_day", "the minute of the day could not be drawn: {reason}", { reason: String(String(caughtReason(e)).slice(0, 200)) }) }; }
    try { out.running = this.#recordRunning(); }
    catch (e) { out.running = { recorded: false, detail: localize("instance-setup.setup.the_running_release_could_not", "the running release could not be recorded: {reason}", { reason: String(String(caughtReason(e)).slice(0, 200)) }) }; }
    out.compute = this.#capture().on("compute", "instance-setup",
      (m) => {
        /* capture hands each listener one of its events; a walk's compute measurement is the one that carries a metric */
        const c = m && "metric" in m ? m : undefined;
        return this.recordRuntimeObservation({ metric: c && c.metric, ms: c && c.value, detail: c && c.detail,
                                               unit: unitOfMetric(c && c.metric) });
      });
    const first = firstBoot === undefined ? this.#record().isFirstBoot() : firstBoot === true;
    if (first) {
      out.group = this.#recordGroupAtFirstBoot();
      out.profiles = this.#recordProfilesAtFirstBoot();
      /* R50: at setup, the offices the profiles just recorded name are seeded (the machine's act, DEC-52). */
      if (out.profiles && out.profiles.recorded === true) {
        try { out.offices = this.officesSeed({ boot: true }); }
        catch (e) { out.offices = { ok: false, detail: localize("instance-setup.setup.the_offices_could_not_be", "the offices could not be seeded at setup: {reason}", { reason: String(String(caughtReason(e)).slice(0, 200)) }) }; }
      }
    }
    /* R62: at each start, with a place named, the profiles that arrived for it; and once, the read `queue-producers`
       raises the administrators' one Status item from (its R38), read as the plane. */
    try { out.places = this.#comparePlaces(); }
    catch (e) { out.places = { compared: false, detail: localize("instance-setup.setup.the_place_could_not_be", "the place could not be compared: {reason}", { reason: String(String(caughtReason(e)).slice(0, 200)) }) }; }
    out.arrivals = this.#registerArrivals();
    out.identity = this.#registerIdentity();
    out.language = this.#registerLanguage();
    /* The instance's start reconciles (scheduler R11), now that this consumer is registered: never `arm`, the producers'
       door, which would start the test seam's probe at every boot (K419). */
    try { out.armed = await this.#scheduler().start(); } catch { out.armed = null; /* the next arm reconciles */ }
    return out;
  }

  /* ---- R1–R4: the producing group ---- */

  /* R62: `placeArrivals` registered once with `queue-producers` (its R38; K31's pattern), read as the plane. It answers
     what `queue-producers` answers (that module states no kind yet), or `{ok: false, detail}`. */
  /** @returns the registration's answer */
  #registerArrivals() {
    const qp = this.#queueProducers();
    if (!qp || typeof qp.registerPlaceArrivals !== "function") return { ok: false, detail: "no producers to register with" };
    try { return qp.registerPlaceArrivals(({ viewer = null } = {}) => this.placeArrivals({ viewer })); }
    catch (e) { return { ok: false, detail: String(caughtReason(e)).slice(0, 200) }; }
  }

  /* R78 (T45; K2832; public-read R34): registered once at start as public-read's group-identity source, its door
     answering R10's `groupIdentityPublic`. A refusal or a throw is answered in the start's report, never thrown. */
  /** What `#registerIdentity` answers: public-read's own answer (`{ok: true}`, or its refusal with `reason` and
   *  `detail`), or `{ok: false, detail}` when there was none to ask or it threw.
   *  @typedef {{ok: true} | {ok: false, reason: string, detail: string} | {ok: false, detail: string, reason?: undefined}} IdentityRegistration */
  /** @returns {IdentityRegistration} */
  #registerIdentity() {
    /** @type {PublicRead | null} */
    let pr = null;
    try { pr = this.#publicRead(); } catch (e) { return { ok: false, detail: localize("instance-setup.setup.public_read_could_not_be", "public-read could not be reached: {reason}", { reason: String(String(caughtReason(e)).slice(0, 200)) }) }; }
    if (!pr || typeof pr.registerGroupIdentity !== "function") return { ok: false, detail: "no public-read to register with" };
    try { return pr.registerGroupIdentity({ identity: () => this.groupIdentityPublic() }); }
    catch (e) { return { ok: false, detail: String(caughtReason(e)).slice(0, 200) }; }
  }

  /** R1: THE ONE READER — the recorded slug, or null. It reads the store and nothing else, never `env`.
   *  @returns {string | null} */
  producingGroup() {
    const r = this.#one(`SELECT slug FROM instance_group WHERE id=1`);
    return r && typeof r.slug === "string" && r.slug ? r.slug : null;
  }

  /* R2: DECISION (a)'s write, at the first boot only. */
  /** R2's answer: the slug recorded, or nothing recorded (no slug in the grammar was bound).
   *  @typedef {{recorded: false, group?: undefined} | {recorded: true, group: string}} GroupAtBoot */
  /** @returns {GroupAtBoot} */
  #recordGroupAtFirstBoot() {
    const slug = String(this.#env.INSTANCE_NAME ?? "").trim();
    if (!GROUP_SLUG_RE.test(slug)) return { recorded: false };
    this.#db().exec(`INSERT INTO instance_group (id, slug, recorded_at, source, recorded_by)
                    VALUES (1, ?, ?, 'bootstrap', NULL) ON CONFLICT(id) DO NOTHING`, slug, this.#iso());
    return { recorded: true, group: slug };
  }

  /** A row of `instance_group`, the one recorded producing group, as this module wrote it.
   *  @typedef {{slug: string, recorded_at: string, source: string, recorded_by: string | null}} InstanceGroupRow */
  /** R3's answer: the recorded group, with when, how and by whom; or that none is recorded.
   *  @typedef {{ok: true, group: string, recorded_at: string, source: string, recorded_by: string | null, detail?: undefined}
   *          | {ok: true, group: null, recorded_at: null, source: null, recorded_by: null, detail: string}} InstanceGroupAnswer */
  /** R3, op=instancegroup: what this store records — and when it records nothing, that it records nothing.
   *  @returns {InstanceGroupAnswer} */
  instanceGroup() {
    const r = /** @type {InstanceGroupRow | null} this module's own row */ (
      this.#one(`SELECT slug, recorded_at, source, recorded_by FROM instance_group WHERE id=1`));
    if (r) return { ok: true, group: r.slug, recorded_at: r.recorded_at, source: r.source, recorded_by: r.recorded_by ?? null };
    return { ok: true, group: null, recorded_at: null, source: null, recorded_by: null, detail: NO_GROUP_RECORDED };
  }

  /** R3's public answer: the slug alone, or that none is recorded.
   *  @typedef {{ok: true, group: string, detail?: undefined} | {ok: true, group: null, detail: string}} InstanceGroupPublic */
  /** R3, REC-163 / IC-174: the PUBLIC projection (Publication §7 point 1: the slug is public, and nothing else in the
   *  row is). It reads through the one reader and selects nothing else.
   *  @returns {InstanceGroupPublic} */
  instanceGroupPublic() {
    const slug = this.producingGroup();
    if (slug) return { ok: true, group: slug };
    return { ok: true, group: null, detail: NO_GROUP_RECORDED };
  }

  /** R4's answer: the group recorded by the seed, or its refusal (`GROUP_ALREADY_RECORDED` names what is held).
   *  @typedef {{ok: true, group: string, recorded_at: string, source: "seed", recorded_by: string | null, note: string}
   *          | SetupRefusal<"GROUP_SLUG_MALFORMED">
   *          | (SetupRefusal<"GROUP_ALREADY_RECORDED"> & {group: string, recorded_at: string, source: string})} InstanceGroupSeedAnswer */
  /** `instanceGroupSeed`'s argument: the slug asked, and the stamped author. @typedef {{slug?: unknown, author?: unknown}} GroupSeedArgs */
  /** R4, op=instancegroupseed: DECISION (b), the root of trust's one act. The control plane stamps `author`.
   *  @param {GroupSeedArgs} [args] the slug asked, and the stamped author
   *  @returns {InstanceGroupSeedAnswer} */
  instanceGroupSeed({ slug = null, author = null } = {}) {
    const s = typeof slug === "string" ? slug.trim() : "";
    /* DEC-49 REGION is-instance-group-seed */
    if (!GROUP_SLUG_RE.test(s))
      return refusal("GROUP_SLUG_MALFORMED", s
        ? localize("instance-setup.setup.slug_not_in_grammar", "'{slug}' is not a slug in the installer's grammar (3 to 40 of a-z, 0-9 and '-', beginning and ending with a letter or digit). Nothing was recorded.", { slug: s.slice(0, 60) })
        : localize("instance-setup.setup.slug_none_given", "The request names no slug. A team is recorded under a slug in the installer's grammar (3 to 40 of a-z, 0-9 and '-', beginning and ending with a letter or digit). Nothing was recorded."));
    const held = /** @type {{slug: string, recorded_at: string, source: string} | null} this module's own row */ (
      this.#one(`SELECT slug, recorded_at, source FROM instance_group WHERE id=1`));
    if (held)
      return refusal("GROUP_ALREADY_RECORDED",
        localize("instance-setup.setup.this_store_has_recorded_its", "this store has recorded its producing team since {recorded_at} ({source}), and it is recorded once. Nothing was changed.", { recorded_at: String(held.recorded_at), source: String(held.source) }), { group: held.slug, recorded_at: held.recorded_at, source: held.source });
    /* END DEC-49 REGION is-instance-group-seed */
    const at = this.#iso();
    const who = typeof author === "string" && author.trim() ? author.trim() : null;
    this.#db().exec(`INSERT INTO instance_group (id, slug, recorded_at, source, recorded_by)
                    VALUES (1, ?, ?, 'seed', ?) ON CONFLICT(id) DO NOTHING`, s, at, who);
    return { ok: true, group: s, recorded_at: at, source: "seed", recorded_by: who,
             note: word("setup.note.document_store_writes") };
  }

  /* =====================================================================
   * REC-164 — THE PUBLISHING GROUP'S DISPLAY NAME AND ITS VERIFIED DOMAIN (R5–R11). `BIO_Publication_v0_1.md` §7
   * points 2 and 3, resting on point 1's public slug.
   *
   * TWO DURABLE VALUES, EACH WITH A DATED HISTORY: the value is the latest row for its field, and nothing updates or
   * deletes a row. Each is set by an ADMINISTRATOR'S SESSION ACT, and `by` is the control plane's stamp (R29), asked of
   * membership's `isAdministrator` (its R64) — a bearer is refused before this (C-64.4, control-plane's).
   *
   * THE DISPLAY NAME is presentation only (R27): it is written into no signed bytes, and the public read shows it WITH
   * the slug and never without one. THE DOMAIN is a CLAIM, shown publicly only while the latest verdict on the current
   * claim is `verified`. The verifier fetches the well-known file through the per-host governor at the set act and on
   * the reconciling alarm, because a check made once certifies a file the domain can change the next minute. Its
   * verdicts: `verified`, `absent`, `mismatched` and a FOURTH, `undetermined`, which says nothing about the domain and
   * is never recorded as `absent`.
   * ===================================================================== */

  /** R9: the re-check interval, `env.GROUP_DOMAIN_RECHECK_MS` when it is a positive number, else the default.
   *  @returns {number} */
  #groupDomainRecheckMs() {
    const v = Number(this.#env.GROUP_DOMAIN_RECHECK_MS);
    return Number.isFinite(v) && v > 0 ? v : GROUP_DOMAIN_RECHECK_MS;
  }

  /** A verdict on a claimed domain (R8).
   *  @typedef {"verified" | "absent" | "mismatched" | "undetermined"} DomainVerdict */
  /** One dated verdict on a domain, a row of `group_domain_checks` as this module wrote it (R8); `status` the HTTP status
   *  read, null when none was.
   *  @typedef {{domain: string, verdict: DomainVerdict, checked_at: string, trigger: string, status: number | null, detail: string | null}} DomainCheck */
  /** The current value of one identity field, a row of `group_identity_history` (`instance_address` a domain claim's).
   *  @typedef {{value: string, set_at: string, set_by: string, instance_address: string | null}} IdentityRow */
  /** One value of an identity field's dated history, oldest first.
   *  @typedef {{value: string, set_at: string, set_by: string}} IdentityEntry */
  /** R100: the well-known file a claim's verdict compares against, or null with why.
   *  @typedef {{well_known: WellKnownFile, well_known_detail?: undefined} | {well_known: null, well_known_detail: string}} WellKnownAnswer */
  /** R5's refusal: the caller is not one of the active administrators; `by` as stamped.
   *  @typedef {SetupRefusal<"GROUP_IDENTITY_NOT_ADMIN"> & {by: string | null}} GroupIdentityRefusal */

  /* R5: WHO MAY SET EITHER VALUE — an administrator, named by the control plane's stamp, asked before anything is
     read or validated, so a caller with no standing learns nothing about what is recorded. */
  /** @param {string | null} by the control plane's stamp @returns {GroupIdentityRefusal | null} */
  #groupIdentityGate(by) {
    /* DEC-49 REGION is-group-identity-admin */
    if (!by || !this.#membership().isAdministrator(by))
      return refusal("GROUP_IDENTITY_NOT_ADMIN",
        localize("instance-setup.setup.setting_the_teams_display_name", "setting the team's display name or claiming its domain is an administrator's act (Publication §7), and your team's Civicsmith stamps who is asking from the signed-in session rather than taking it from the caller. This caller is not one of the active administrators."), { by: by ?? null });
    /* END DEC-49 REGION is-group-identity-admin */
    return null;
  }

  /** @param {"display_name" | "domain"} field @returns {IdentityRow | null} the field's latest row, or null when never set */
  #identityCurrent(field) {
    return /** @type {IdentityRow | null} this module's own row */ (
      this.#one(`SELECT value, set_at, set_by, instance_address FROM group_identity_history
                      WHERE field=? ORDER BY seq DESC LIMIT 1`, field) || null);
  }
  /** @param {"display_name" | "domain"} field @returns {IdentityEntry[]} the field's history, oldest first */
  #identityHistory(field) {
    return /** @type {IdentityEntry[]} this module's own rows */ (
      this.#rows(`SELECT value, set_at, set_by FROM group_identity_history WHERE field=? ORDER BY seq`, field))
      .map((r) => ({ value: r.value, set_at: r.set_at, set_by: r.set_by }));
  }
  /** @param {string} domain @returns {DomainCheck | null} the latest verdict on the domain, or null when none */
  #domainLatestCheck(domain) {
    const r = /** @type {DomainCheck | null} this module's own row */ (
      this.#one(`SELECT domain, verdict, checked_at, trigger, status, detail FROM group_domain_checks
                         WHERE domain=? ORDER BY seq DESC LIMIT 1`, domain));
    return r ? { ...r } : null;
  }

  /** R6's answer: the display name set, with its history; or the gate's refusal, or `GROUP_DISPLAY_NAME_MALFORMED`.
   *  @typedef {{ok: true, display_name: string, set_at: string, set_by: string | null, history: IdentityEntry[], note: string}
   *          | GroupIdentityRefusal | SetupRefusal<"GROUP_DISPLAY_NAME_MALFORMED">} GroupNameSetAnswer */
  /** `groupNameSet`'s argument: the name asked, and the stamp. @typedef {{name?: unknown, by?: string | null}} GroupNameSetArgs */
  /** R6, op=groupnameset — §7 point 2. `by` is the control plane's stamp.
   *  @param {GroupNameSetArgs} [args] @returns {GroupNameSetAnswer} */
  groupNameSet({ name = null, by = null } = {}) {
    const gate = this.#groupIdentityGate(by);
    if (gate) return gate;
    const s = typeof name === "string" ? name.trim() : "";
    const chars = [...s].length;
    /* DEC-49 REGION is-group-display-name */
    if (!s || chars > GROUP_DISPLAY_NAME_MAX || /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(s))
      return refusal("GROUP_DISPLAY_NAME_MALFORMED", s
        ? localize("instance-setup.setup.name_not_one_line", "A name of {chars} characters is not one line of 1 to {max} characters with no control characters. Nothing was set.", { chars, max: GROUP_DISPLAY_NAME_MAX })
        : localize("instance-setup.setup.name_none_given", "The request names no display name. A display name is one line of 1 to {max} characters with no control characters. Nothing was set.", { max: GROUP_DISPLAY_NAME_MAX }));
    /* END DEC-49 REGION is-group-display-name */
    const at = this.#iso();
    this.#db().exec(`INSERT INTO group_identity_history (field, value, set_at, set_by) VALUES ('display_name', ?, ?, ?)`,
                   s, at, by);
    return { ok: true, display_name: s, set_at: at, set_by: by, history: this.#identityHistory("display_name"),
             note: word("setup.note.presentation_signed_bytes") };
  }

  /** R7's answer: the claim recorded, its first verdict (`check`, null only when no claim is held) and whether it is shown
   *  publicly, its history and the file the domain must publish; or the gate's refusal, or `GROUP_DOMAIN_MALFORMED`.
   *  @typedef {({ok: true, domain: string, set_at: string, set_by: string | null, instance_address: string | null,
   *             check: DomainCheck | null, shown_publicly: boolean, history: IdentityEntry[]} & WellKnownAnswer)
   *          | GroupIdentityRefusal | SetupRefusal<"GROUP_DOMAIN_MALFORMED">} GroupDomainSetAnswer */
  /** `groupDomainSet`'s argument: the domain asked, the stamp, and the request's origin. @typedef {{domain?: unknown, by?: string | null, origin?: unknown}} GroupDomainSetArgs */
  /** R7, op=groupdomainset — §7 point 3. `by` and `origin` are the control plane's stamps: `origin` is the address the
   *  administrator's session reached, which the domain's well-known file must name. Recorded, checked at once (R8),
   *  and the scheduler armed for the re-check (R9; scheduler R9: a later producer arms itself).
   *  @param {GroupDomainSetArgs} [args] @returns {Promise<GroupDomainSetAnswer>} */
  async groupDomainSet({ domain = null, by = null, origin = null } = {}) {
    const gate = this.#groupIdentityGate(by);
    if (gate) return gate;
    const d = typeof domain === "string" ? domain.trim().toLowerCase().replace(/\.$/, "") : "";
    /* DEC-49 REGION is-group-domain */
    if (!GROUP_DOMAIN_RE.test(d))
      return refusal("GROUP_DOMAIN_MALFORMED", d
        ? localize("instance-setup.setup.domain_not_bare_host", "'{domain}' is not a bare host name (letters, digits, hyphens and dots, with no scheme, path, port or IP address). Nothing was recorded.", { domain: d.slice(0, 80) })
        : localize("instance-setup.setup.domain_none_given", "The request names no domain. A domain is claimed as a bare host name (letters, digits, hyphens and dots, with no scheme, path, port or IP address). Nothing was recorded."));
    /* END DEC-49 REGION is-group-domain */
    const address = instanceAddress(origin);
    const at = this.#iso();
    this.#db().exec(`INSERT INTO group_identity_history (field, value, set_at, set_by, instance_address)
                    VALUES ('domain', ?, ?, ?, ?)`, d, at, by, address);
    const check = await this.#checkGroupDomain("set");
    try { await this.#scheduler().arm(); } catch { /* the check above stands; the next arm reconciles */ }
    return { ok: true, domain: d, set_at: at, set_by: by, instance_address: address, check,
             shown_publicly: !!check && check.verdict === "verified", history: this.#identityHistory("domain"),
             ...wellKnownOf(address, this.producingGroup()) };
  }

  /** R8, THE VERIFIER: a governed fetch of the current claim's well-known file, the file from before T31 fetched the
   *  same way only when the first answer is `absent` (the second answer then decides), and one dated verdict.
   *  @param {"set" | "alarm"} trigger what asked @returns {Promise<DomainCheck | null>} the verdict recorded, or null when no
   *    domain is claimed */
  async #checkGroupDomain(trigger) {
    const cur = this.#identityCurrent("domain");
    if (!cur) return null;
    const domain = cur.value;
    const slug = this.producingGroup();
    const address = cur.instance_address || null;
    /** @type {DomainVerdict} */
    let verdict = "undetermined";
    /** @type {number | null} */
    let status = null;
    /** @type {string} */
    let detail;
    if (!slug || !address) {
      detail = wellKnownWhy(slug);
    } else {
      const first = await this.#readWellKnown(domain, GROUP_WELL_KNOWN_PATH, address, slug);
      let answer = first;
      if (first.verdict === "absent") {
        const before = await this.#readWellKnown(domain, GROUP_WELL_KNOWN_PATH_BEFORE_T31, address, slug);
        answer = { ...before, detail: word("instance-setup.domain.detail.both_paths", { first: first.detail, second: before.detail }) };
      }
      ({ verdict, status, detail } = answer);
    }
    const at = this.#iso();
    this.#db().exec(`INSERT INTO group_domain_checks (domain, verdict, checked_at, trigger, status, detail)
                    VALUES (?, ?, ?, ?, ?, ?)`, domain, verdict, at, trigger, status, detail);
    return { domain, verdict, checked_at: at, trigger, status, detail };
  }

  /* R8: ONE governed read of one well-known file on the claimed domain (admit, then report the status), following no
     redirect and reading at most 16 KiB, answered as `{verdict, status, detail}`. */
  /** One well-known read's verdict, the status read (null when none was) and why.
   *  @typedef {{verdict: DomainVerdict, status: number | null, detail: string}} WellKnownRead */
  /** @param {string} domain @param {string} path @param {string} address the claim's instance address, a non-empty text
   *  @param {string} slug the producing slug, a non-empty text @returns {Promise<WellKnownRead>} */
  async #readWellKnown(domain, path, address, slug) {
    /** @type {GovernorAdmitAnswer | {admitted: false, reason: string}} */
    let g;
    try { g = this.#governor().governorAdmit({ host: domain }); }
    catch (e) { g = { admitted: false, reason: localize("instance-setup.setup.the_governor_did_not_answer", "the governor did not answer ({reason})", { reason: String(String(caughtReason(e)).slice(0, 120)) }) }; }
    if (!g || !g.admitted)
      return { verdict: "undetermined", status: null,
               detail: word("instance-setup.domain.detail.held", { domain, reason: String(g && g.reason) }) };
    if (g.wait_ms) await this.#sleep(g.wait_ms);
    /** @type {Response | null} */
    let res = null;
    try {
      res = await this.#fetch(`https://${domain}${path}`, { redirect: "manual",
        headers: { "user-agent": civicsmithUserAgent(this.#env.VERSION, this.#env.INSTANCE_NAME, "group-domain") } });
    } catch { res = null; }
    if (!res)
      return { verdict: "undetermined", status: null,
               detail: word("instance-setup.domain.detail.not_finished", { path }) };
    const status = res.status;
    try { this.#governor().governorReport({ host: domain, status }); } catch { /* an unrecorded outcome is not a verdict */ }
    if (status === 404 || status === 410 || (status >= 300 && status < 400))
      return { verdict: "absent", status,
               detail: status < 400 ? word("instance-setup.domain.detail.redirected", { path, status })
                                    : word("instance-setup.domain.detail.no_file", { path, status }) };
    if (!(status >= 200 && status < 300))
      return { verdict: "undetermined", status,
               detail: word("instance-setup.domain.detail.other_answer", { path, status }) };
    const text = await boundedText(res, GROUP_WELL_KNOWN_MAX_BYTES);
    /** @type {unknown} */
    let f = null;
    try { f = JSON.parse(text); } catch { f = null; }
    const isObject = !!f && typeof f === "object" && !Array.isArray(f);
    /* the file as the domain served it, fetched from outside the product: read only where `isObject` holds */
    const file = /** @type {{readonly instance?: unknown, readonly group?: unknown}} a file fetched from outside the product */ (f);
    const inst = isObject && typeof file.instance === "string" ? instanceAddress(file.instance) : null;
    const grp = isObject && typeof file.group === "string" ? file.group.trim() : null;
    const wantFile = groupWellKnownFile(address, slug);
    /* `address` and `slug` are non-empty texts here (the verifier asks only then), so the file is always there */
    if (!wantFile) throw new TypeError("Cannot read properties of null (reading 'body')");
    const want = wantFile.body;
    if (inst === want.instance && grp === want.group)
      return { verdict: "verified", status, detail: word("instance-setup.domain.detail.verified", { path, address, slug }) };
    return { verdict: "mismatched", status,
             detail: !isObject
               ? word("instance-setup.domain.detail.not_json", { path })
               : word("instance-setup.domain.detail.mismatch", { path, found_address: JSON.stringify(inst ?? file.instance ?? null).slice(0, 120),
                                                                  found_team: JSON.stringify(grp).slice(0, 60), address, slug }) };
  }

  /** R9, the alarm consumer's two halves: the next re-check is due one interval after the current claim's latest
   *  verdict, and an instance claiming no domain holds no wake.
   *  @returns {number | null} the instant (ms since the epoch) the re-check is due, or null when no domain is claimed */
  groupDomainWake() {
    const cur = this.#identityCurrent("domain");
    if (!cur) return null;
    const last = this.#domainLatestCheck(cur.value);
    const from = Date.parse((last && last.checked_at) || cur.set_at);
    return (Number.isFinite(from) ? from : 0) + this.#groupDomainRecheckMs();
  }
  /** R9, the consumer's `tick`: the re-check, its verdict under the consumer's key (null when no domain is claimed).
   *  @returns {Promise<{groupdomain: DomainCheck | null}>} */
  async groupDomainTick() {
    return { groupdomain: await this.#checkGroupDomain("alarm") };
  }

  /** R10's answer: the slug, the display name (only beside a slug), the domain and when it was verified (only while
   *  verified), whether a logo is set, and, with no slug recorded, why.
   *  @typedef {{ok: true, group: string | null, display_name: string | null, domain: string | null,
   *             domain_verified_at: string | null, logo: boolean, detail?: string}} GroupIdentityPublic */
  /** R10, op=groupidentity's PUBLIC projection: the slug, the display name only beside a slug, and the domain only
   *  while the latest verdict on the current claim is `verified`.
   *  @returns {GroupIdentityPublic} */
  groupIdentityPublic() {
    const slug = this.producingGroup();
    const name = this.#identityCurrent("display_name");
    const dom = this.#identityCurrent("domain");
    const last = dom ? this.#domainLatestCheck(dom.value) : null;
    /* THE VERDICT GATE: the one line that decides whether a claimed domain reaches a stranger. */
    const verified = !!(slug && dom && last && last.verdict === "verified");
    /** @type {GroupIdentityPublic} */
    const out = { ok: true, group: slug,
                  display_name: slug && name ? name.value : null,
                  domain: verified ? dom.value : null,
                  domain_verified_at: verified ? last.checked_at : null,
                  /* R84: whether the group has a logo set; its bytes are served at /app/assets/group-logo. */
                  logo: this.#logoCurrent() !== null };
    if (!slug) out.detail = NO_GROUP_RECORDED;
    return out;
  }

  /** R11's answer: R10's, the display name recorded and its history, the domain claim (with its latest verdict and the
   *  file it must publish) or null, the claims' history, the newest verdicts (at most `domain_checks_limit`, and whether
   *  more are held), and the declared stake (R77).
   *  @typedef {GroupIdentityPublic & DeclaredStakeView & {display_name_recorded: string | null,
   *             display_name_history: IdentityEntry[], domain_claim: DomainClaim | null, domain_history: IdentityEntry[],
   *             domain_checks: DomainCheck[], domain_checks_limit: number, domain_checks_truncated: boolean}} GroupIdentity */
  /** R11: the current domain claim, its latest verdict and the file it must publish.
   *  @typedef {{domain: string, set_at: string, set_by: string, instance_address: string | null,
   *             latest: DomainCheck | null} & WellKnownAnswer} DomainClaim */
  /** R11, op=groupidentity for a credentialed reader: R10, and the claim, its state and both histories.
   *  @returns {GroupIdentity} */
  groupIdentity() {
    const pub = this.groupIdentityPublic();
    /* Read at `max + 1` so `truncated` is measured, never inferred from the count equalling the bound. */
    const max = GROUP_DOMAIN_CHECKS_MAX;
    const checks = /** @type {DomainCheck[]} this module's own rows */ (
      this.#rows(`SELECT domain, verdict, checked_at, trigger, status, detail
                                 FROM group_domain_checks ORDER BY seq DESC LIMIT ?`, max + 1));
    const dom = this.#identityCurrent("domain");
    return { ...pub,
             display_name_recorded: this.#identityCurrent("display_name")?.value ?? null,
             display_name_history: this.#identityHistory("display_name"),
             domain_claim: dom ? { domain: dom.value, set_at: dom.set_at, set_by: dom.set_by,
                                   instance_address: dom.instance_address ?? null,
                                   latest: this.#domainLatestCheck(dom.value),
                                   ...wellKnownOf(dom.instance_address ?? null, this.producingGroup()) } : null,
             domain_history: this.#identityHistory("domain"),
             domain_checks: checks.slice(0, max).map((r) => ({ ...r })),
             domain_checks_limit: max, domain_checks_truncated: checks.length > max,
             ...this.#declaredStake() };
  }

  /* =====================================================================
   * THE GROUP'S DECLARED STAKE (R77, R11; T45; N892 (d); Actions D28d; v0.2 rule 21). What the group itself has at stake
   * in the matters it works on, in its own words, set by an administrator and carried beside its public identity on
   * everything it sends or publishes (`public-read` R34 reads the setting). The value is record-core's setting
   * `declared_stake` (its R25), the one value its readers read; who set it and when, and every earlier value, are this
   * module's append-only history beside it. A change applies to what is sent or published after it; nothing already
   * signed, sent or published changes. Never set, it is `null`, never a default or an empty text.
   * ===================================================================== */

  /* R11: `declared_stake: {stake, set_by, set_at}` (the three null when none is set) and its history, oldest first. */
  /** One value of the declared stake's history (null: cleared), a row of `declared_stake_history`.
   *  @typedef {{stake: string | null, set_by: string, set_at: string}} StakeEntry */
  /** R11: the declared stake now, who set it and when (the three null when none is set), and its history, oldest first.
   *  @typedef {{declared_stake: {stake: string | null, set_by: string | null, set_at: string | null},
   *             declared_stake_history: StakeEntry[]}} DeclaredStakeView */
  /** @returns {DeclaredStakeView} */
  #declaredStake() {
    const value = this.#record().getSetting(DECLARED_STAKE_SETTING);
    const stake = typeof value === "string" ? value : null;
    const history = /** @type {StakeEntry[]} this module's own rows */ (
      this.#rows(`SELECT stake, set_by, set_at FROM declared_stake_history ORDER BY seq`))
      .map((r) => ({ stake: r.stake ?? null, set_by: r.set_by, set_at: r.set_at }));
    const last = history.length ? history[history.length - 1] : null;
    return { declared_stake: { stake, set_by: last ? last.set_by : null, set_at: last ? last.set_at : null },
             declared_stake_history: history };
  }

  /** R77's answer: the stake recorded (null: cleared), by whom and when, and its history; or a refusal.
   *  @typedef {{ok: true, stake: string | null, set_by: string, set_at: string, history: StakeEntry[], note: string}
   *          | RosterNotAnAdmin | SetupRefusal<"STAKE_MALFORMED"> | CoreRefusal} DeclaredStakeSetAnswer */
  /** `declaredStakeSet`'s argument: the stake asked, and the stamp. @typedef {{stake?: unknown, by?: unknown}} DeclaredStakeSetArgs */
  /** R77, op=declaredstakeset: an administrator records the group's declared stake, or clears it with `stake: null`.
   *  `by` is the control plane's stamp (R29). Refusals, each writing nothing: `NOT_AN_ADMIN` (a machine included);
   *  `STAKE_MALFORMED`. Recorded through record-core's `setSetting` with `by`, then appended with who and when; a refusal
   *  of `setSetting`'s is answered as it gave it.
   *  @param {DeclaredStakeSetArgs} [args] @returns {DeclaredStakeSetAnswer} */
  declaredStakeSet({ stake = undefined, by = null } = {}) {
    const who = typeof by === "string" ? by.trim() : "";
    if (!who || isMachineIdentity(who) || !this.#isAdmin(who))
      return notAnAdmin(by ?? null, localize("instance-setup.setup.what_declaring_stake", "declaring what your team has at stake"));
    /** @type {string | null} */
    let value = null;
    if (stake !== null) {
      const s = typeof stake === "string" ? stake.trim() : "";
      const chars = [...s].length;
      /* DEC-49 REGION is-declared-stake */
      if (!s || chars > DECLARED_STAKE_MAX || !oneLine(s))
        return refusal("STAKE_MALFORMED", typeof stake !== "string"
          ? localize("instance-setup.setup.stake_none_given", "The request names no stake. A stake is one line of 1 to {max} characters with no control characters; null clears it. Nothing was changed.", { max: DECLARED_STAKE_MAX })
          : !s ? localize("instance-setup.setup.stake_empty", "An empty stake is not a stake. A stake is one line of 1 to {max} characters with no control characters; null clears it. Nothing was changed.", { max: DECLARED_STAKE_MAX })
          : oneLine(s) ? localize("instance-setup.setup.stake_too_long", "A stake of {chars} characters is not one line of 1 to {max} characters with no control characters; null clears it. Nothing was changed.", { chars, max: DECLARED_STAKE_MAX })
          : localize("instance-setup.setup.stake_many_lines", "A stake of {chars} characters over more than one line is not one line of 1 to {max} characters with no control characters; null clears it. Nothing was changed.", { chars, max: DECLARED_STAKE_MAX }));
      /* END DEC-49 REGION is-declared-stake */
      value = s;
    }
    const set = this.#record().setSetting(DECLARED_STAKE_SETTING, value, who);
    if (!set || set.ok !== true) return set;
    const at = this.#iso();
    this.#db().exec(`INSERT INTO declared_stake_history (stake, set_by, set_at) VALUES (?, ?, ?)`, value, who, at);
    return { ok: true, stake: value, set_by: who, set_at: at, history: this.#declaredStake().declared_stake_history,
             note: value === null
               ? word("setup.note.stake_declared_now")
               : word("setup.note.carried_beside_group") };
  }

  /* =====================================================================
   * THE GROUP'S LOGO (R84; T47; DEC-205 (2), DEC-201 (8)). Shown beside the group's name on its page, its masthead and
   * its published cases; optional, and with none the name stands alone. An administrator sets it (a PNG or a JPEG, known
   * by its magic bytes, at most 200 KB) or clears it with `image: null`; each act is appended with who and when, and
   * the latest is the logo. `groupidentity` answers `logo: true|false` (R10, R11), and control-plane serves the bytes in
   * public at `/app/assets/group-logo` (its R84) through `groupLogo()`.
   * ===================================================================== */

  /** A row of `group_logos` as this module wrote it: the logo's base64, type, size and digest, all null for a clearing.
   *  @typedef {{data: string | null, type: string | null, bytes: number | null, sha256: string | null, set_by: string, set_at: string}} GroupLogoRow */
  /** A `group_logos` row that sets a logo: its data, type, size and digest are written together.
   *  @typedef {{data: string, type: string, bytes: number, sha256: string, set_by: string, set_at: string}} HeldLogoRow */
  /** R84: the latest row when it sets a logo, else null. @returns {HeldLogoRow | null} */
  #logoCurrent() {
    const r = /** @type {GroupLogoRow | null} this module's own row */ (
      this.#one(`SELECT data, type, bytes, sha256, set_by, set_at FROM group_logos ORDER BY seq DESC LIMIT 1`));
    return r && typeof r.data === "string" && r.data
      ? /** @type {HeldLogoRow} this module's own row, setting a logo as its data says */ (r) : null;
  }

  /** R84's answer: whether a logo is now set (with its type, size and digest when it is), by whom and when; or a refusal.
   *  @typedef {{ok: true, logo: boolean, type?: "image/png" | "image/jpeg", bytes?: number, sha256?: string, set_by: string,
   *             set_at: string, note: string} | RosterNotAnAdmin | SetupRefusal<"LOGO_REFUSED">} GroupLogoSetAnswer */
  /** R84, R86, op=grouplogoset: an administrator sets the group's logo, `raw` the file's bytes as the request body and
   *  `rawType` its declared type, or clears it with `raw: null`. `by` is the control plane's stamp (R29). Refusals, each
   *  writing nothing: `NOT_AN_ADMIN` (a machine included); `LOGO_REFUSED` for anything that is not a PNG or a JPEG of at
   *  most `GROUP_LOGO_MAX_BYTES`, or whose declared type is not what its magic bytes say.
   *  @param {{raw?: unknown, rawType?: unknown, by?: unknown}} [args] @returns {Promise<GroupLogoSetAnswer>} */
  async groupLogoSet({ raw = undefined, rawType = null, by = null } = {}) {
    const who = typeof by === "string" ? by.trim() : "";
    if (!who || isMachineIdentity(who) || !this.#isAdmin(who))
      return notAnAdmin(by ?? null, localize("instance-setup.setup.what_setting_logo", "setting your team's logo"));
    /** @type {{raw: Uint8Array, type: "image/png" | "image/jpeg", bytes: number, why?: undefined, data: string, sha256: string} | null} */
    let logo = null;
    if (raw !== null) {
      const read = await readLogo(raw, rawType);
      /* DEC-49 REGION is-group-logo */
      /* a read with a `why` is no logo, and only a read without one carries the bytes (`readLogo`'s two answers) */
      if (read.why || read.raw === undefined) return refusal("LOGO_REFUSED", localize("instance-setup.setup.why_nothing_was_changed", "{why}. Nothing was changed.", { why: String(read.why) }));
      /* END DEC-49 REGION is-group-logo */
      logo = { ...read, data: base64Of(read.raw), sha256: await sha256OfBytes(read.raw) };
    }
    const at = this.#iso();
    this.#db().exec(`INSERT INTO group_logos (data, type, bytes, sha256, set_by, set_at) VALUES (?, ?, ?, ?, ?, ?)`,
                   logo ? logo.data : null, logo ? logo.type : null, logo ? logo.bytes : null, logo ? logo.sha256 : null, who, at);
    return { ok: true, logo: !!logo, ...(logo ? { type: logo.type, bytes: logo.bytes, sha256: logo.sha256 } : {}),
             set_by: who, set_at: at,
             note: logo ? word("setup.note.shown_beside_group")
                        : word("setup.note.logo_now_group") };
  }

  /** R84, in-process: `{ok: true, logo: {type, bytes, sha256, data, set_at}}` with the picture in base64, or `logo: null`
   *  when none is set. Writes nothing.
   *  @returns {{ok: true, logo: {type: string, bytes: number, sha256: string, data: string, set_at: string} | null}} */
  groupLogo() {
    const r = this.#logoCurrent();
    return { ok: true, logo: r ? { type: r.type, bytes: r.bytes, sha256: r.sha256, data: r.data, set_at: r.set_at } : null };
  }

  /** R86, the store-internal route `grouplogo` (no spec): the logo's bytes with their `content-type`, `no-store` and
   *  `nosniff`, or 404 with no body when none is set; `control-plane` R84 serves it at `/app/assets/group-logo`.
   *  @returns {Response} */
  groupLogoResponse() {
    const r = this.#logoCurrent();
    if (!r) return new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
    return new Response(Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0)), { status: 200,
      headers: { "content-type": r.type, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  }

  /* =====================================================================
   * THE LANGUAGES THE GROUP'S MEMBERS USE (R85; T47; DEC-205 (1)). Civicsmith's own words are shown in each, and members
   * choose among them when they join. The places whose rules apply (the profiles, R12–R14) are not changed. The list is
   * record-core's setting `group_languages`, set by an administrator; while none is set, the active profiles' languages
   * (each profile's `locale`, jurisdictions R37) are answered.
   * ===================================================================== */

  /** R85's answer: the languages now answered, by whom, and a note; or a refusal (`setSetting`'s as it gave it).
   *  @typedef {(GroupLanguagesAnswer & {set_by: string, note: string}) | RosterNotAnAdmin | LanguageRefusal | CoreRefusal} GroupLanguagesSetAnswer */
  /** `groupLanguagesSet`'s argument: the languages asked, and the stamp. @typedef {{languages?: unknown, by?: unknown}} GroupLanguagesSetArgs */
  /** R85, op=grouplanguagesset: an administrator sets the languages, 1 to 20 tags `jurisdictions.isLocale` accepts, kept
   *  in their canonical form, in order, each once. `by` is the control plane's stamp (R29). Refusals, each writing
   *  nothing: `NOT_AN_ADMIN` (a machine included); `LANGUAGE_MALFORMED`. Recorded through `setSetting` with `by`; a
   *  refusal of `setSetting`'s is answered as it gave it.
   *  @param {GroupLanguagesSetArgs} [args] @returns {GroupLanguagesSetAnswer} */
  groupLanguagesSet({ languages = undefined, by = null } = {}) {
    const who = typeof by === "string" ? by.trim() : "";
    if (!who || isMachineIdentity(who) || !this.#isAdmin(who))
      return notAnAdmin(by ?? null, localize("instance-setup.setup.what_setting_languages", "setting the languages your team's members use"));
    const tags = Array.isArray(languages) ? languages.map(/** @param {unknown} t */ (t) => (typeof t === "string" ? t.trim() : t)) : null;
    const bad = tags ? tags.find((t) => typeof t !== "string" || !isLocale(t)) : undefined;
    if (!tags || tags.length < 1 || tags.length > GROUP_LANGUAGES_MAX || bad !== undefined)
      return languageMalformed(!tags
        ? localize("instance-setup.setup.languages_not_a_list", "The languages are sent as a list of 1 to {max} well-formed BCP 47 language tags (en, es, zh-Hant). Nothing was changed.", { max: GROUP_LANGUAGES_MAX })
        : tags.length < 1
        ? localize("instance-setup.setup.languages_empty_list", "An empty list names no language. The languages are 1 to {max} well-formed BCP 47 language tags (en, es, zh-Hant). Nothing was changed.", { max: GROUP_LANGUAGES_MAX })
        : tags.length > GROUP_LANGUAGES_MAX
        ? localize("instance-setup.setup.languages_too_many", "A list of {count} names is too many. The languages are 1 to {max} well-formed BCP 47 language tags (en, es, zh-Hant). Nothing was changed.", { count: tags.length, max: GROUP_LANGUAGES_MAX })
        : localize("instance-setup.setup.languages_bad_tag", "'{tag}' is not a well-formed BCP 47 language tag (en, es, zh-Hant). The languages are 1 to {max} of them. Nothing was changed.", { tag: String(bad).slice(0, 40), max: GROUP_LANGUAGES_MAX }));
    const list = [...new Set(/** @type {string[]} its own op's body: each tag a string, as `find` just found (an `undefined` tag passes it, as it always has) */ (tags).map(canonicalTag))];
    const set = this.#record().setSetting(GROUP_LANGUAGES_SETTING, list, who);
    if (!set || set.ok !== true) return set;
    return { ...this.groupLanguages(), set_by: who,
             note: word("setup.note.civicsmith_words_shown") };
  }

  /** R85's read: the languages, or that the store did not answer.
   *  @typedef {{ok: true, languages: string[]}
   *          | {ok: false, reason: "STORE_DID_NOT_ANSWER", code: "STORE_DID_NOT_ANSWER", detail: string}} GroupLanguagesAnswer */
  /** R85, R86, op=grouplanguages (public): `{ok: true, languages: [tags]}`, the list an administrator set, or, while none
   *  is set, the active profiles' languages in their order, each once (`[]` when no profile states one). Writes nothing;
   *  never throws.
   *  @returns {GroupLanguagesAnswer} */
  groupLanguages() {
    try {
      const held = this.#record().getSetting(GROUP_LANGUAGES_SETTING);
      if (Array.isArray(held) && held.length && held.every((t) => typeof t === "string"))
        return { ok: true, languages: [...held] };
      /** @type {string[]} */
      const out = [];
      for (const { p } of this.#activeProfiles()) {
        const l = p && p.locale;
        const v = l && typeof l === "object" ? l.value : l;
        if (typeof v === "string" && isLocale(v.trim())) {
          const tag = canonicalTag(v.trim());
          if (!out.includes(tag)) out.push(tag);
        }
      }
      return { ok: true, languages: out };
    } catch (e) {
      return { ok: false, reason: "STORE_DID_NOT_ANSWER", code: "STORE_DID_NOT_ANSWER",
               detail: localize("instance-setup.setup.the_languages_could_not_be", "the languages could not be read ({reason}).", { reason: String(String(caughtReason(e)).slice(0, 160)) }) };
    }
  }

  /* =====================================================================
   * N10 — THE JURISDICTION PROFILES THIS COPY READS ITS LOCAL FACTS FROM (R12–R16). `build/layers.md`, "No
   * jurisdiction in the product", rule 2: an instance setting chosen at install. The list is record-core's setting
   * `jurisdiction_profiles` (its R26), which `extraction`, `monitoring`, `actions` and `standards` read; this module is
   * its one writer: at the first boot from the installer's binding (R13), and by an administrator's act (R14).
   * No profile is ever chosen for a group: an empty list is valid, and every consumer then answers undetermined.
   * ===================================================================== */

  /* The note R13 leaves when the installer's binding could not be recorded, so R12 can say why. */
  /** @type {string} */
  static PROFILES_BOOT_NOTE = "jurisdiction_profiles_boot";

  /** A list of profile ids judged: each trimmed, the ones not held (or not an id), and the held test profiles.
   *  @template T
   *  @param {readonly T[]} list @returns {{ids: (T | string)[], unknown: (T | string)[], tests: (T | string)[]}} */
  #checkProfileList(list) {
    const ids = list.map((v) => (typeof v === "string" ? v.trim() : v));
    const J = this.#juris();
    const unknown = ids.filter((id) => typeof id !== "string" || !id || !J.get(id));
    /* the second read is of the profile the first found (a read of held profiles answers alike each time) */
    const tests = ids.filter((id) => typeof id === "string" && J.get(id) && J.get(id)?.test === true);
    return { ids, unknown, tests };
  }

  /* R13: at the first boot, the installer's comma-separated binding, recorded when every id is held and none is a
     test profile; otherwise nothing is recorded, and the note says why. */
  /** R13's answer: the profiles recorded; or nothing recorded, with whether a binding was there and why not.
   *  @typedef {{recorded: false, bound: false, why?: undefined, profiles?: undefined}
   *          | {recorded: false, bound: true, why: string, profiles?: undefined}
   *          | {recorded: true, profiles: string[], bound?: undefined, why?: undefined}} ProfilesAtBoot */
  /** @returns {ProfilesAtBoot} */
  #recordProfilesAtFirstBoot() {
    const raw = this.#env.JURISDICTION_PROFILES;
    if (typeof raw !== "string" || !raw.trim()) return { recorded: false, bound: false };
    const { ids, unknown, tests } = this.#checkProfileList(raw.split(",").map((s) => s.trim()).filter(Boolean));
    const unique = [...new Set(ids)];
    /** @type {string | null} */
    let why = null;
    if (unknown.length) why = word("setup.why.installer_bound_group", { x: String(unknown.map((x) => JSON.stringify(x)).join(", ")) });
    else if (tests.length) why = word("setup.why.installer_bound_profile", { tests: String(tests.join(", ")) });
    const core = this.#record();
    if (why) {
      core.setSetting(InstanceSetup.PROFILES_BOOT_NOTE, { bound: raw, recorded: false, why, at: this.#iso() }, "bootstrap");
      return { recorded: false, bound: true, why };
    }
    const set = core.setSetting("jurisdiction_profiles", unique, "bootstrap");
    if (set && set.ok) return { recorded: true, profiles: unique };
    return { recorded: false, bound: true, why: set && set.reason };
  }

  /** R12: an active profile with its name and what it covers, or, for an id no longer held, `held: false`.
   *  @typedef {{id: string, name: string, covers: string[], held?: undefined}
   *          | {id: string, name: null, covers: null, held: false}} ActiveProfile */
  /** R76: a stage of a records law that action-grammar's check does not know.
   *  @typedef {{law: string | null, check: "LAW_STAGE_UNKNOWN", stage: string | null}} StageFinding */
  /** R76: the stage findings over the combined view, or null with why when the check threw.
   *  @typedef {{stage_findings: StageFinding[], stage_findings_detail?: undefined}
   *          | {stage_findings: null, stage_findings_detail: string}} StageFindings */
  /** R12's answer: the active profiles, the conflicts `combine` reports (and its errors when it refuses), the combined
   *  view's facts, the held profiles an administrator may choose among and the stage findings; with none active, why
   *  (`detail`) and, where the installer's binding could not be recorded, the boot's note (`boot`).
   *  @typedef {{ok: true, profiles: ActiveProfile[], conflicts: JurisConflict[] | undefined, errors?: JurisCombineError[] | undefined,
   *             view: ProfileView, choices: {id: string, name: string, covers: string[]}[], detail?: string,
   *             boot?: {recorded: false, why: string, bound: unknown}} & StageFindings} ProfilesAnswer */
  /** R12, R16: the active profiles, each with its name and what it covers, the conflicts `jurisdictions.combine`
   *  reports over them, the facts of their combined view `agent-worker` reads (`view`, N420), and the held profiles an
   *  administrator may choose among (R15), from the namespace addressed.
   *  @returns {ProfilesAnswer} */
  profiles() {
    const core = this.#record();
    const set = core.getSetting("jurisdiction_profiles");
    const ids = Array.isArray(set) ? set.filter((x) => typeof x === "string") : [];
    const J = this.#juris();
    const choices = J.list().filter((p) => p.test !== true).map((p) => ({ id: p.id, name: p.name, covers: p.covers }));
    /** @type {ActiveProfile[]} */
    const active = ids.map((id) => {
      const p = J.get(id);
      if (p) return { id, name: p.name, covers: p.covers };
      return { id, name: null, covers: null, held: false };
    });
    /** @type {JurisCombination | NothingCombined} */
    const combined = ids.length ? J.combine(ids) : { ok: true, conflicts: [] };
    /** @type {ProfilesAnswer} */
    const out = { ok: true, profiles: active, conflicts: combined.ok ? combined.conflicts : [],
                  ...(combined.ok ? {} : { errors: combined.errors }), view: profileView(combined), choices,
                  ...this.#stageFindings(combined) };
    if (!ids.length) {
      out.detail = word("instance-setup.profiles.detail.none_active");
      const note = core.getSetting(InstanceSetup.PROFILES_BOOT_NOTE);
      /* the note is the record's own setting as R13 wrote it: each member read only where it is (a read of one absent
         is undefined, as before) */
      if (note && typeof note === "object" && "recorded" in note && note.recorded === false
          && "why" in note && typeof note.why === "string")
        out.boot = { recorded: false, why: note.why, bound: ("bound" in note ? note.bound : undefined) ?? null };
    }
    return out;
  }

  /* R76 (T45; N858; v0.2 §5, rule 11; grammar doubt 11): for each records law of the combined view that carries
     `stages` (jurisdictions R76), each finding action-grammar's `lawStagesFindings` answers, as `{law, check:
     "LAW_STAGE_UNKNOWN", stage}`; `[]` when every law's stages are known or none carries any. It reports and refuses
     nothing, writes nothing and never throws: a check that throws is `stage_findings: null` with why, never `[]`. */
  /** @param {JurisCombination | NothingCombined} combined @returns {StageFindings} */
  #stageFindings(combined) {
    const v = combined && combined.ok === true && combined.view && typeof combined.view === "object" ? combined.view : null;
    const laws = v && Array.isArray(v.records_laws) ? v.records_laws : [];
    /** @type {StageFinding[]} */
    const out = [];
    try {
      for (const law of laws) {
        if (!law || typeof law !== "object" || !Array.isArray(law.stages)) continue;
        /* Each stage is checked on its own, so each finding names the stage it is about. */
        for (const item of law.stages) {
          const findings = this.#lawStagesFindings([item]);
          if (!Array.isArray(findings)) throw new Error("the check answered no list");
          if (findings.some((f) => f && f.code === "LAW_STAGE_UNKNOWN"))
            out.push({ law: law.name ?? null, check: "LAW_STAGE_UNKNOWN",
                       stage: item && typeof item === "object" ? item.stage ?? null : item ?? null });
        }
      }
    } catch (e) {
      return { stage_findings: null, stage_findings_detail: word("instance-setup.profiles.detail.stages_unchecked", { why: String(caughtReason(e)).slice(0, 160) }) };
    }
    return { stage_findings: out };
  }

  /** R14's answer: R12's answer after the change, by whom, whether repeats were collapsed, and a note; or a refusal
   *  (`setSetting`'s as it gave it).
   *  @typedef {(ProfilesAnswer & {set_by: string, collapsed?: true, note: string})
   *          | (SetupRefusal<"PROFILES_NOT_ADMIN"> & {by: unknown}) | SetupRefusal<"NOT_A_LIST">
   *          | (SetupRefusal<"UNKNOWN_PROFILE"> & {profiles: unknown[]}) | (SetupRefusal<"PROFILE_IS_TEST"> & {profiles: unknown[]})
   *          | CoreRefusal} ProfilesSetAnswer */
  /** `profilesSet`'s argument: the profiles asked, and the stamp. @typedef {{profiles?: unknown, by?: unknown}} ProfilesSetArgs */
  /** R14, op=profilesset: replaces the list. `by` is the control plane's stamp of an administrator's own session.
   *  @param {ProfilesSetArgs} [args] @returns {ProfilesSetAnswer} */
  profilesSet({ profiles = undefined, by = null } = {}) {
    /* DEC-49 REGION is-profiles-admin */
    if (typeof by !== "string" || !by || !this.#membership().isAdministrator(by))
      return refusal("PROFILES_NOT_ADMIN",
        localize("instance-setup.setup.choosing_the_jurisdiction_profiles_is", "choosing the jurisdiction profiles is an administrator's act, and your team's Civicsmith stamps who is asking from the signed-in session. This caller is not one of the active administrators."), { by: by ?? null });
    /* END DEC-49 REGION is-profiles-admin */
    /* DEC-49 REGION is-profiles-list */
    if (!Array.isArray(profiles))
      return refusal("NOT_A_LIST", localize("instance-setup.setup.the_profiles_are_sent_as", "the profiles are sent as a list of profile ids, in the order they are read; an empty list chooses none. Nothing was changed."));
    /** @type {readonly unknown[]} */
    const listed = profiles;
    const { ids, unknown, tests } = this.#checkProfileList(listed);
    if (unknown.length)
      return refusal("UNKNOWN_PROFILE", localize("instance-setup.setup.your_teams_civicsmith_holds_no", "your team's Civicsmith holds no profile {map}. Nothing was changed.", { map: String(unknown.map((x) => JSON.stringify(x)).join(", ")) }), { profiles: unknown });
    if (tests.length)
      return refusal("PROFILE_IS_TEST", tests.length > 1
        ? localize("instance-setup.setup.profiles_made_up_for_testing", "{tests} are profiles made up for testing. Nothing was changed.", { tests: tests.join(", ") })
        : localize("instance-setup.setup.profile_made_up_for_testing", "{tests} is a profile made up for testing. Nothing was changed.", { tests: tests.join(", ") }), { profiles: tests });
    /* END DEC-49 REGION is-profiles-list */
    /* with no unknown id every id is a held profile's id, a string, so this keeps each, in order */
    const held = ids.filter((id) => typeof id === "string");
    const unique = [...new Set(held)];
    const set = this.#record().setSetting("jurisdiction_profiles", unique, by);
    if (!set || set.ok !== true) return set;
    /* R62: an arrival leaves when an administrator makes that profile active. */
    this.#leaveArrivals(word("setup.leave_arrivals.profile_made_active"), this.#iso(), unique);
    return { ...this.profiles(), set_by: by, ...(unique.length < ids.length ? { collapsed: true } : {}),
             note: unique.length
               ? word("setup.note.local_facts_read")
               : word("setup.note.profile_active_now") };
  }

  /* =====================================================================
   * THE BRIDGE AND THE SEATS (R50–R52; A ORG 1a and 1b; K1443, K1468, K1485; K1682's readings 1–4).
   *
   * What the active profiles name is seeded into the registry as identified entities and dated lines, by the machine
   * (DEC-52: `class:admin`) from a system rule, never from a name match (lines R4): the profile's offices and bodies
   * (R50), the Legistar bodies matched to them after normalisation (R51), and the Council's and committees' seats and
   * holders from Legistar's own records (R52). Every entity is found or seeded under a scheme identifier the profile
   * declares (`identifier_schemes`), so a repeat is answered `already` and nothing is seeded twice; nothing is deleted,
   * and an office a profile stops naming keeps its lines as they stand. What cannot be seeded is said, with why: an
   * entry with no identifier seeds nothing, and a `MemberType` the profile does not map records no holder.
   * ===================================================================== */

  /** @returns {JurisdictionReads} */
  #juris() { return this.#deps.jurisdictions ?? { list: heldProfiles, get: heldProfile, combine: combineProfiles }; }
  /** @returns {Entities} */
  #entities() { return this.#deps.entities ?? entitiesOf(this.#ctx); }
  /** @returns {Lines} */
  #lines() { return this.#deps.lines ?? linesOf(this.#ctx); }

  /** An active profile: its id and its held definition.
   *  @typedef {{id: string, p: Profile}} HeldActive */
  /* The active profiles, in order, each with its held definition (none for an id no longer held). */
  /** @returns {HeldActive[]} */
  #activeProfiles() {
    const set = this.#record().getSetting("jurisdiction_profiles");
    /* each callback answers what the old one did, as `filter` reads it (a non-empty text, a held profile) */
    const ids = Array.isArray(set) ? set.filter(/** @returns {x is string} */ (x) => typeof x === "string" && !!x) : [];
    return ids.map((id) => ({ id, p: this.#juris().get(id) || null }))
      .filter(/** @returns {x is HeldActive} */ (x) => !!x.p);
  }

  /* A profile's scheme by name (jurisdictions R52), or null. */
  /** @param {Profile} p @param {string} name @returns {JurisScheme | null} */
  static #scheme(p, name) {
    return (Array.isArray(p.identifier_schemes) ? p.identifier_schemes : [])
      .find((x) => x && typeof x === "object" && x.scheme === name) || null;
  }
  /* `{scheme, id}` as a profile states it, or null when it is not one. */
  /** @param {unknown} x @returns {JurisSchemeId | null} */
  static #ident(x) {
    /* each member read only where it is (a read of one absent is undefined, which fails the same test) */
    return x && typeof x === "object" && "scheme" in x && typeof x.scheme === "string" && x.scheme.trim()
      && "id" in x && (typeof x.id === "string" ? x.id.trim() : Number.isFinite(x.id))
      ? { scheme: x.scheme.trim(), id: String(x.id).trim() } : null;
  }

  /* Why an identifier cannot hold an entity of `kind` under profile `p`, or null when it can (checked before anything is
     created, so a refusal leaves no entity behind it): the scheme is declared, it identifies that kind, and it names the
     system a machine's identifier rests on (entities R43, K1443). */
  /** @param {Profile} p @param {JurisSchemeId} ident @param {string} kind @returns {string | null} */
  static #identWhy(p, ident, kind) {
    const sch = InstanceSetup.#scheme(p, ident.scheme);
    if (!sch) return word("setup.text.profile_declares_identifier", { scheme: String(ident.scheme) });
    if (!(Array.isArray(sch.entity_kinds) && sch.entity_kinds.includes(kind)))
      return word("setup.text.scheme_identifies", { scheme: String(ident.scheme), kind: String((sch.entity_kinds || []).join(", ") || "no kind"), kind3: String(kind) });
    if (!(Array.isArray(sch.systems) && sch.systems.length))
      return word("setup.text.scheme_names_system", { scheme: String(ident.scheme) });
    return null;
  }

  /* One entity found or seeded under one identifier: the entity already holding it (a member's, or this module's from
     an earlier run) is `already`; else it is created, machine-declared, and the identifier held on it with the
     system's row as its basis. Answers `{state: seeded | already | unseeded, entity_id?, why?}`. */
  /** What one seeding answers (an entity's or a line's): its state, the entity or line held, why it could not be seeded,
   *  and, where the registry cannot tell which entity an identifier names, the candidates it answered.
   *  @typedef {{readonly state: "seeded" | "already" | "unseeded", readonly entity_id?: string | undefined,
   *             readonly line_id?: string | undefined, readonly why?: string, readonly candidates?: unknown}} SeedOutcome */
  /** One entity to find or seed: the profile whose scheme the identifier is in, the identifier, the entity's kind, label
   *  and note, the source row the identifier rests on (`row`, and `source`, kept in the ledger as JSON), and an
   *  organisation's sector and forum kind.
   *  @typedef {{p: Profile, ident: JurisSchemeId, kind: string, label: unknown, note: string, row: string,
   *             source: object, sector?: string, forumKind?: string}} SeedEntityAsk */
  /** @param {SeedEntityAsk} ask @returns {SeedOutcome} */
  #seedEntity({ p, ident, kind, label, note, row, source, sector, forumKind }) {
    const why = InstanceSetup.#identWhy(p, ident, kind);
    if (why) return { state: "unseeded", why };
    const E = this.#entities();
    const mine = /** @type {{entity_id: string} | null} this module's own row */ (
      this.#one(`SELECT entity_id FROM seed_entities WHERE scheme = ? AND id = ?`, ident.scheme, ident.id));
    /** @type {EntitiesHolderAnswer} */
    let held = null;
    try { held = E.entityByIdentifier({ scheme: ident.scheme, id: ident.id }); } catch { held = null; }
    if (held && held.undetermined)
      return { state: "unseeded", why: word("setup.why.entity_holds_meant", { scheme: String(ident.scheme), id: String(ident.id) }),
               candidates: ("candidates" in held ? held.candidates : undefined) ?? [] };
    if (held && typeof held.entity_id === "string") {
      if (!mine) this.#ledgerEntity(ident, held.entity_id, kind, label, source);
      return { state: "already", entity_id: held.entity_id };
    }
    /** @type {string | null | undefined} */
    let entityId = mine ? mine.entity_id : null;
    if (!entityId) {
      /** @type {CreateEntityArgs} */
      const ask = { kind, label, note, declaredBy: SEED_MACHINE };
      if (sector) ask.sector = sector;
      if (forumKind) ask.forum_kind = forumKind;
      const made = E.createEntity(ask);
      if (!made || made.ok !== true) return { state: "unseeded", why: word("setup.why.registry_refused_entity", { made: String(made && (made.reason || made.detail)) }) };
      entityId = made.entity_id;
      this.#ledgerEntity(ident, entityId, kind, label, source);
    }
    const sch = InstanceSetup.#scheme(p, ident.scheme);
    /* `#identWhy` above found the scheme and its systems, so neither read below meets none */
    const id = E.addIdentifier({ entityId, scheme: ident.scheme, id: ident.id, by: SEED_MACHINE,
                                 basis: { system: sch?.systems?.[0], row } });
    if (!id || id.ok !== true)
      return { state: "unseeded", entity_id: entityId,
               why: word("setup.why.registry_refused_identifier", { scheme: String(ident.scheme), id: String(ident.id), id3: String(id && (id.reason || id.detail)) }) };
    return { state: "already" in id && id.already ? "already" : "seeded", entity_id: entityId };
  }
  /** @param {JurisSchemeId} ident @param {string | undefined} entityId @param {string} kind @param {unknown} label
   *  @param {object} source @returns {void} */
  #ledgerEntity(ident, entityId, kind, label, source) {
    this.#db().exec(`INSERT INTO seed_entities (scheme, id, entity_id, kind, label, source, seeded_at) VALUES (?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(scheme, id) DO NOTHING`, ident.scheme, ident.id, entityId, kind, label, JSON.stringify(source), this.#iso());
  }

  /* One line recorded once, keyed by its kind, its ends and the source row it rests on (`lines.recordLine`, machine
     from a system rule whose two ends the identifiers name, lines R4). Answers like `#seedEntity`. */
  /** One line to record once: its key, kind and ends, a holder's capacity, its validity and its basis.
   *  @typedef {{key: string, kind: string, from: string | undefined, to: string | undefined, capacity?: string | null,
   *             valid?: object | null, basis: object}} SeedLineAsk */
  /** @param {SeedLineAsk} ask @returns {SeedOutcome} */
  #seedLine({ key, kind, from, to, capacity, valid, basis }) {
    const held = /** @type {{line_id: string} | null} this module's own row */ (
      this.#one(`SELECT line_id FROM seed_lines WHERE key = ?`, key));
    if (held) return { state: "already", line_id: held.line_id };
    const ask = { kind, from, to, ...(capacity ? { capacity } : {}), ...(valid ? { valid } : {}), basis, by: SEED_MACHINE };
    const r = this.#lines().recordLine(ask);
    /* lines states no answer of its own yet: each member is read only where it is (a read of one absent is undefined) */
    if (!r || !("ok" in r) || r.ok !== true)
      return { state: "unseeded", why: word("setup.why.lines_refused", { r: String(r && (("reason" in r ? r.reason : undefined) || ("detail" in r ? r.detail : undefined))) }) };
    this.#db().exec(`INSERT INTO seed_lines (key, kind, from_entity, to_entity, line_id, seeded_at) VALUES (?, ?, ?, ?, ?, ?)`,
                   key, kind, from, to, r.line_id, this.#iso());
    return { state: "seeded", line_id: r.line_id };
  }

  /** What a seeding is about: what was seeded (`body`, `office`, `post_in`, `part_of`, `organisation`, `forum`, `seat`,
   *  `seat_on`, `person`, `holds`, `body_identifier`) and where it comes from (the profile entry, the forum, the Legistar
   *  row, the identifier).
   *  @typedef {{readonly what: string, readonly [field: string]: unknown}} SeedWhere */
  /** One item of a seeding's answer: what it is about, with the entity or line held, why it could not be seeded, and an
   *  undetermined identifier's candidates, each present only when there is one.
   *  @typedef {SeedWhere & {readonly entity_id?: string, readonly line_id?: string, readonly why?: string, readonly candidates?: unknown}} SeedItem */
  /** R93: a forum as listed beside the offices: its label and kind, its state, and the entity held or why not.
   *  @typedef {{what: string, label: string, forum_kind: string, state: SeedState, entity_id?: string, why?: string | undefined}} ForumListed */
  /** @typedef {"seeded" | "already" | "unseeded"} SeedState */
  /** R50's answer: each item seeded, already held, and not seeded; who seeded them; with no profile active, why
   *  (`detail`); the forums (R93) and the counts (each always present once the act has run).
   *  @typedef {{ok: true, seeded: SeedItem[], already: SeedItem[], unseeded: SeedItem[], by: string | null, detail?: string,
   *             forums?: ForumListed[], counts?: {seeded: number, already: number, unseeded: number}}} OfficesSeeded */
  /** @typedef {OfficesSeeded | RosterNotAnAdmin} OfficesSeedResult */
  /** `officesSeed`'s argument: the stamp, and whether it is the machine's act at setup. @typedef {{by?: string | null, boot?: boolean}} OfficesSeedArgs */
  /** R50, op=officesseed: each office the active profiles name (jurisdictions R24) seeded as an `office`, its body as a
   *  `body`, each under the profile's identifier for it, with `post_in` from the office to its body and `part_of` from
   *  the body to the organisation the profile names it within. An administrator's act (`by`, the control plane's stamp);
   *  at setup the boot runs it once after R13 (`boot: true`). Answers what was seeded, already held, and could not be.
   *  @param {OfficesSeedArgs} [args] `by` the control plane's stamp; `boot` true at setup, the machine's act
   *  @returns {OfficesSeedResult} */
  officesSeed({ by = null, boot = false } = {}) {
    if (!boot && (typeof by !== "string" || !by || !this.#membership().isAdministrator(by)))
      return notAnAdmin(by ?? null, localize("instance-setup.setup.what_seeding_offices", "seeding the offices the jurisdiction profiles name"));
    /** @type {OfficesSeeded} */
    const out = { ok: true, seeded: [], already: [], unseeded: [], by: boot ? SEED_MACHINE : by };
    /** @param {SeedOutcome} r @param {SeedWhere} item */
    const put = (r, item) => { out[r.state === "seeded" ? "seeded" : r.state === "already" ? "already" : "unseeded"].push(
      { ...item, ...(r.entity_id ? { entity_id: r.entity_id } : {}), ...(r.line_id ? { line_id: r.line_id } : {}),
        ...(r.why ? { why: r.why } : {}), ...(r.candidates ? { candidates: r.candidates } : {}) }); };
    const active = this.#activeProfiles();
    if (!active.length) out.detail = word("instance-setup.offices.detail.no_profile");
    for (const { id: profile, p } of active) {
      const cps = Array.isArray(p.counterparties) ? p.counterparties : [];
      cps.forEach((cp, i) => {
        const entry = `counterparties[${i}]`;
        const role = cp && typeof cp.role === "string" ? cp.role.trim() : "";
        const body = cp && typeof cp.body === "string" ? cp.body.trim() : "";
        const where = { profile, entry, role, body };
        /** @type {{readonly office?: unknown, readonly body?: unknown}} */
        const ids = cp && cp.ids && typeof cp.ids === "object" ? cp.ids : {};
        const officeId = InstanceSetup.#ident(ids.office), bodyId = InstanceSetup.#ident(ids.body);
        const source = { profile, entry };
        const cite = cp.basis
          ? localize("instance-setup.setup.cite_office_basis", "jurisdiction profile {profile}, {entry} (basis: {basis})", { profile, entry, basis: String(cp.basis) })
          : localize("instance-setup.setup.cite_office", "jurisdiction profile {profile}, {entry}", { profile, entry });
        /* Each entity is seeded when, and only when, the profile gives its own identifier for it: the body under
           `ids.body` whether or not the office has one, the office under `ids.office` (K1682's reading 1; N613). */
        /** @param {string} what @param {string} field @returns {SeedOutcome} */
        const noIdent = (what, field) => ({ state: "unseeded", why: word("setup.why.profile_names_identifier", { what: String(what), field: String(field) }) });
        const b = bodyId ? this.#seedEntity({ p, ident: bodyId, kind: "body", label: body, sector: "government", source,
          row: `${profile}/${entry}/body`, note: word("setup.note.body_office_belongs", { role: String(role), cite: String(cite) }) })
          : noIdent("body", "ids.body");
        put(b, { what: "body", ...where, ...(bodyId ? { ident: bodyId } : {}) });
        const bodyHeld = !!b.entity_id && b.state !== "unseeded";
        if (bodyHeld)
          this.#db().exec(`INSERT INTO seed_bodies (profile, role, body, entry, body_entity, seeded_at)
                          VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(profile, role, body) DO NOTHING`,
                         profile, role, body, entry, b.entity_id, this.#iso());
        const o = officeId ? this.#seedEntity({ p, ident: officeId, kind: "office", label: `${role}, ${body}`, source,
          row: `${profile}/${entry}/office`, note: word("setup.note.office_action_addressed", { cite: String(cite) }) })
          : noIdent("office", "ids.office");
        put(o, { what: "office", ...where, ...(officeId ? { ident: officeId } : {}) });
        const officeHeld = !!o.entity_id && o.state !== "unseeded";
        /* K1683: the office's row names its body's entity, or '' when the body is not held under an identifier. */
        if (officeHeld)
          this.#db().exec(`INSERT INTO seed_offices (profile, role, body, entry, office_entity, body_entity, seeded_at)
                          VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(profile, role, body) DO NOTHING`,
                         profile, role, body, entry, o.entity_id, bodyHeld ? b.entity_id : "", this.#iso());
        const zone = zoneOf(p) ? { zone: zoneOf(p) } : null;
        /** @param {{from: JurisSchemeId | null, to: JurisSchemeId | null}} ids2 */
        const rule = (ids2) => ({ rule: "a jurisdiction profile's office entry, seeded at setup", source, ids: ids2 });
        /* A line needs both its ends held under identifiers. Neither held: the two entities' answers say why, and no
           line is named; one held: the line is answered could-not-be-seeded, naming the end that is missing. */
        if (officeHeld && bodyHeld)
          put(this.#seedLine({ key: `post_in|${o.entity_id}|${b.entity_id}|${profile}`, kind: "post_in",
                               from: o.entity_id, to: b.entity_id, valid: zone, basis: rule({ from: officeId, to: bodyId }) }),
              { what: "post_in", ...where });
        else if (officeHeld || bodyHeld)
          put({ state: "unseeded", why: word("setup.why.held_under_identifier", { office: String(officeHeld ? "body" : "office") }) }, { what: "post_in", ...where });
        if (!bodyHeld) return;
        const within = cp.within && typeof cp.within === "object" ? cp.within : null;
        const withinId = within ? InstanceSetup.#ident(within.ids) : null;
        if (!within) {
          put({ state: "unseeded", why: word("setup.why.profile_names_organization") },
              { what: "part_of", ...where });
          return;
        }
        const wLabel = typeof within.label === "string" && within.label.trim() ? within.label.trim() : null;
        const wKind = ["institution", "body", "movement"].includes(within.kind) ? within.kind : "institution";
        if (!withinId || !wLabel) {
          put({ state: "unseeded", why: word("setup.why.profile_names_organization_body", { ids: !wLabel ? "label" : "identifier (within.ids)" }) }, { what: "part_of", ...where });
          return;
        }
        const w = this.#seedEntity({ p, ident: withinId, kind: wKind, label: wLabel, sector: "government", source,
          row: `${profile}/${entry}/within`, note: word("setup.note.organization_body_part", { body, cite }) });
        put(w, { what: "organisation", ...where, label: wLabel, ident: withinId });
        if (!w.entity_id || w.state === "unseeded") {
          put({ state: "unseeded", why: word("setup.why.organization_held_under") },
              { what: "part_of", ...where });
          return;
        }
        put(this.#seedLine({ key: `part_of|${b.entity_id}|${w.entity_id}|${profile}`, kind: "part_of",
                             from: b.entity_id, to: w.entity_id, valid: zone, basis: rule({ from: bodyId, to: withinId }) }),
            { what: "part_of", ...where });
      });
    }
    out.forums = this.#seedForums(active, put);
    out.counts = { seeded: out.seeded.length, already: out.already.length, unseeded: out.unseeded.length };
    return out;
  }

  /* R93 (T50; N1190; jurisdictions R94; entities R54): each forum the active profiles' combined view holds
     (`{label, forum_kind, ids?, basis}`) is seeded as a `body` entity carrying `forum_kind`, under its first identifier
     (a scheme of the profile that declares it, the profile entry as basis) with any further identifiers held on it,
     machine-attributed as R50's are. A forum already held under the identifier is `already` and writes nothing; one with
     no identifier, or that the registry refuses, is `unseeded` with why. Answers the forums as listed beside offices. */
  /** @param {HeldActive[]} active @param {(r: SeedOutcome, item: SeedWhere) => void} put @returns {ForumListed[]} */
  #seedForums(active, put) {
    /** @type {ForumListed[]} */
    const listed = [];
    /* an active profile is an object, so the first is there exactly when one is active */
    const lead = active[0];
    if (!lead) return listed;
    /** @type {JurisCombination | null} */
    let combined = null;
    try { combined = this.#juris().combine(active.map((a) => a.id)); } catch { combined = null; }
    const forums = combined && combined.ok === true && combined.view && Array.isArray(combined.view.forums) ? combined.view.forums : [];
    for (const f of forums) {
      if (!f || typeof f.label !== "string" || !f.label.trim() || typeof f.forum_kind !== "string") continue;
      const label = f.label.trim();
      const where = { what: "forum", label, forum_kind: f.forum_kind };
      const idents = (Array.isArray(f.ids) ? f.ids : []).map((x) => InstanceSetup.#ident(x))
        .filter(/** @returns {x is JurisSchemeId} */ (x) => Boolean(x));
      /* an identifier is an object, so the first is there exactly when one is */
      const firstIdent = idents[0];
      if (!firstIdent) {
        /** @type {SeedOutcome} */
        const r = { state: "unseeded", why: word("setup.why.profile_names_identifier", { what: "forum", field: "ids" }) };
        put(r, where); listed.push({ what: where.what, label: where.label, forum_kind: where.forum_kind, state: r.state, why: r.why });
        continue;
      }
      /** @param {JurisSchemeId} id @returns {HeldActive} */
      const owner = (id) => active.find((a) => InstanceSetup.#scheme(a.p, id.scheme)) ?? lead;
      const first = owner(firstIdent);
      const source = { profile: first.id, forum: label };
      const row = `${first.id}/forums/${f.forum_kind}/${label}`;
      const cite = f.basis
        ? localize("instance-setup.setup.cite_forum_basis", "jurisdiction profile {id}, forum {label} (basis: {basis})", { id: first.id, label, basis: String(f.basis) })
        : localize("instance-setup.setup.cite_forum", "jurisdiction profile {id}, forum {label}", { id: first.id, label });
      let r = this.#seedEntity({ p: first.p, ident: firstIdent, kind: "body", label, sector: "government", source, row, forumKind: f.forum_kind,
        note: localize("instance-setup.setup.the_forum_kind_label_a", "The {forum_kind} {label}, a forum as the active {cite} names it; seeded at setup.", { forum_kind: String(f.forum_kind), label: String(label), cite: String(cite) }) });
      for (const more of idents.slice(1)) {
        if (!r.entity_id || r.state === "unseeded") break;
        const o = owner(more);
        const why = InstanceSetup.#identWhy(o.p, more, "body");
        if (why) { r = { state: "unseeded", entity_id: r.entity_id, why }; break; }
        const sch = InstanceSetup.#scheme(o.p, more.scheme);
        /* `#identWhy` above found the scheme and its systems, so neither read below meets none */
        const got = this.#entities().addIdentifier({ entityId: r.entity_id, scheme: more.scheme, id: more.id, by: SEED_MACHINE,
                                                     basis: { system: sch?.systems?.[0], row } });
        if (!got || got.ok !== true) r = { state: "unseeded", entity_id: r.entity_id, why: word("setup.why.registry_refused_identifier", { scheme: more.scheme, id: more.id, id3: String(got && (got.reason || got.detail)) }) };
        else if (!("already" in got && got.already) && r.state === "already") r = { state: "seeded", entity_id: r.entity_id };
      }
      put(r, { ...where, ident: firstIdent });
      /** @type {ForumListed} */
      const item = { what: where.what, label: where.label, forum_kind: where.forum_kind, state: r.state };
      if (r.entity_id) item.entity_id = r.entity_id;
      if (r.why) item.why = r.why;
      listed.push(item);
    }
    return listed;
  }

  /** K1683: a profile office this module seeded, a row of `seed_offices`: its role and body, and the profile naming it.
   *  @typedef {{role: string, body: string, profile: string}} SeededOffice */
  /** K1683: the office a seeded office entity is, as `{role, body}` (with its profile), or null for an entity this
   *  module did not seed from a profile office (`profile` given: from that profile only). Writes nothing; never throws.
   *  @param {unknown} entityId @param {unknown} [profile] @returns {SeededOffice | null} */
  officeOf(entityId, profile = null) {
    try {
      if (typeof entityId !== "string" || !entityId) return null;
      const rows = /** @type {SeededOffice[]} this module's own rows */ (
        this.#rows(`SELECT profile, role, body FROM seed_offices WHERE office_entity = ? ORDER BY profile, role, body`, entityId))
        .filter((r) => profile == null || r.profile === profile);
      /* a row is an object, so the first is there exactly when one is */
      const first = rows[0];
      return first ? { role: first.role, body: first.body, profile: first.profile } : null;
    } catch { return null; }
  }

  /** K1683: the office entity seeded for a profile office `{role, body}`, or null: none seeded, or more than one
   *  entity seeded under that role and body (two profiles naming it with different identifiers), which is not
   *  settled here. Writes nothing; never throws.
   *  @param {{role?: unknown, body?: unknown}} [args] @returns {string | null} */
  officeEntityOf({ role = null, body = null } = {}) {
    try {
      const r = typeof role === "string" ? role.trim() : "", b = typeof body === "string" ? body.trim() : "";
      if (!r || !b) return null;
      const ids = [...new Set(/** @type {{office_entity: string}[]} this module's own rows */ (
        this.#rows(`SELECT office_entity FROM seed_offices WHERE role = ? AND body = ?`, r, b)).map((x) => x.office_entity))];
      /* `office_entity` is never null, so the one id is there whenever there is one */
      return ids.length === 1 ? ids[0] ?? null : null;
    } catch { return null; }
  }

  /* A held capture's text, locator and instant (`deps.readCapture`, else the record's evidence store and the receipt
     provenance holds for it), or null. */
  /** @param {string} sha @returns {Promise<HeldCapture | null>} */
  async #readCapture(sha) {
    if (typeof this.#deps.readCapture === "function") return this.#deps.readCapture(sha);
    const store = this.#record().evidenceStore ? this.#record().evidenceStore() : null;
    const obj = store ? await store.get(sha) : null;
    if (!obj) return null;
    const text = new TextDecoder().decode(new Uint8Array(await obj.arrayBuffer()));
    /* N756 (K2101): the one capture's receipts (provenance R60), never every receipt. */
    const got = (this.#deps.provenance ?? provenanceOf(this.#ctx)).receiptsOfCapture({ captureSha: sha });
    const first = (got && Array.isArray(got.rows) ? got.rows : []).filter((r) => r && r.capture_sha === sha)
      .sort((a, b) => Date.parse(a.first_retrieved) - Date.parse(b.first_retrieved))[0];
    return first ? { text, locator: first.address, at: first.first_retrieved } : null;
  }

  /* R51: the profile bodies (the active profiles' counterparty bodies) matched to the Legistar bodies of one parsed
     `bodies` capture, by exact equality of normalised forms: a Legistar body's form is the organisation the
     body-variant map names for it, else its marker-stripped base name folded; a profile body's forms are its own name
     folded and, where its entry names one, its `organisation` key. One form's several `BodyId`s are one match. */
  /** A Legistar body of the `bodies` capture as its row gives it: its `BodyId`, its name, and the row's index.
   *  @typedef {{BodyId: unknown, name: unknown, source: number}} LegistarBody */
  /** R51: a profile body matched to the Legistar bodies of one normalised form (`organisation`, the organisation its
   *  `MemberType`s are read under), or not matched, with the nearest bodies and why.
   *  @typedef {{profile: string, entry: string, role: string, body: string, matched: true, form: string,
   *             organisation: string | null, bodies: LegistarBody[]}
   *          | {profile: string, entry: string, role: string, body: string, matched: false,
   *             candidates: {BodyId: unknown, name: unknown}[], why: string}} BodyMatch */
  /** @param {LegistarParse} parsed @param {HeldActive[]} active @returns {BodyMatch[]} */
  #matchBodies(parsed, active) {
    /** @type {Map<string, LegistarBody[]>} */
    const groups = new Map();
    for (const r of parsed.rows) {
      const f = r.facts || {};
      const form = typeof f.organisation === "string" && f.organisation ? `organisation:${f.organisation}`
        : `name:${termFold(f.base ?? f.name ?? "")}`;
      if (form === "name:") continue;
      /* a group is a list, so the one held is there exactly when the form has one */
      let group = groups.get(form);
      if (!group) { group = []; groups.set(form, group); }
      group.push({ BodyId: f.BodyId, name: f.name, source: r.source });
    }
    /* a form among `hits` is one `groups` holds (they are filtered by it), so its bodies are always there */
    /** @param {string} form @returns {LegistarBody[]} */
    const bodiesOf = (form) => groups.get(form) ?? [];
    /** @type {BodyMatch[]} */
    const out = [];
    for (const { id: profile, p } of active) {
      const view = { vocabulary: p.vocabulary || {} };
      (Array.isArray(p.counterparties) ? p.counterparties : []).forEach((cp, i) => {
        const body = cp && typeof cp.body === "string" ? cp.body.trim() : "";
        if (!body) return;
        const read = legistarBodyName(body, { view });
        const forms = new Set([`name:${termFold(read.base)}`, `name:${termFold(body)}`]);
        for (const o of [cp.organisation, read.organisation]) if (typeof o === "string" && o) forms.add(`organisation:${o}`);
        const hits = [...forms].filter((f) => groups.has(f));
        /* the one hit, when there is exactly one (a form is a text, so it is there whenever the count is one) */
        const hit = hits.length === 1 ? hits[0] : undefined;
        const entry = `counterparties[${i}]`;
        const role = typeof cp.role === "string" ? cp.role.trim() : "";
        /* R52: the body's organisation, for the MemberType map: the counterparty's own key, else the one its name reads as.
           (`find` reads each callback's answer as true or false, so a test answering a boolean finds the same one.) */
        const organisation = [cp.organisation, read.organisation, hit !== undefined && hit.startsWith("organisation:")
          ? hit.slice("organisation:".length) : null].find(/** @returns {o is string} */ (o) => typeof o === "string" && !!o) ?? null;
        if (hit !== undefined) { out.push({ profile, entry, role, body, matched: true, form: hit, organisation, bodies: bodiesOf(hit) }); return; }
        const terms = termFold(body).split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 2);
        const near = hits.length > 1 ? hits.flatMap((h) => bodiesOf(h))
          : [...groups.values()].flat().filter((g) => terms.length && terms.every((t) => termFold(g.name).includes(t)));
        out.push({ profile, entry, role, body, matched: false, candidates: near.slice(0, 20).map((g) => ({ BodyId: g.BodyId, name: g.name })),
          why: hits.length > 1 ? word("setup.why.normalized_forms_equal") : word("setup.why.legistar_body_normalized") });
      });
    }
    return out;
  }

  /** One parsed page of a held capture, with the capture's sha and its instant.
   *  @typedef {LegistarParse & {sha: string, at: string | null}} SeedPage */
  /** R51: a matched body whose `BodyId`s are held on its seeded body entity: the entity, the profile and its name, the
   *  body's label, the identifier, and the organisation its `MemberType`s are read under.
   *  @typedef {{entity: string, p: Profile, profile: string, label: string, ident: JurisSchemeId, organisation: string | null}} SeatBody */
  /** R51: a match as answered: the profile body, its form and the Legistar bodies matched, and why nothing was held on it.
   *  @typedef {{profile: string, entry: string, role: string, body: string, form: string,
   *             bodies: {BodyId: unknown, name: unknown}[], why?: string}} SeatMatch */
  /** R52: a seat whose holder is not recorded, and why (`person` and `seat` the entities, where they were seeded).
   *  @typedef {{readonly OfficeRecordId: unknown, readonly BodyId: unknown, readonly PersonId: unknown, readonly why: string,
   *             readonly person?: string, readonly seat?: string}} HolderUndetermined */
  /** R51, R52's answer: the matches and the profile bodies not matched; each item seeded, already held and not seeded;
   *  the seats whose holders are not recorded; the matched bodies Legistar holds no office record for; the persons
   *  Legistar lists under more than one id; who seeded them; with no profile active, why (`detail`); the office records'
   *  pages as joined (`records`) and the counts (each always present once the act has run with a profile active).
   *  @typedef {{ok: true, matches: SeatMatch[], unmatched: BodyMatch[], seeded: SeedItem[], already: SeedItem[],
   *             unseeded: SeedItem[], holders_undetermined: HolderUndetermined[],
   *             bodies_without_records: {BodyId: unknown, body: string, why: string}[],
   *             same_names: {PersonId: unknown, name: unknown, same_name_as: readonly unknown[]}[], by: string, detail?: string,
   *             records?: {pages: number, complete: boolean, conflicts: readonly unknown[], refused: readonly unknown[], why?: string},
   *             counts?: {matched: number, unmatched: number, seeded: number, already: number, unseeded: number,
   *                       holders_undetermined: number}}} SeatsSeeded */
  /** R51, R52's answer, or a refusal.
   *  @typedef {SeatsSeeded | RosterNotAnAdmin | (SetupRefusal<"SEED_CAPTURE_UNREADABLE"> & {endpoint: string, capture?: string})
   *          | (SetupRefusal<"SEED_CAPTURE_NOT_LEGISTAR"> & {endpoint: string, capture: string})} SeatsSeedResult */
  /** `seatsSeed`'s argument: each capture's sha, and the stamp. @typedef {{bodies?: unknown, persons?: unknown, officerecords?: unknown, by?: unknown}} SeatsSeedArgs */
  /** R51, R52, op=seatsseed: from held captures of the client's `bodies`, `persons` and `officerecords` (each a sha, the
   *  office records one or more pages), the profile bodies matched to Legistar bodies (R51), each match's `BodyId`s held
   *  on the body entity, and each seat on a matched body seeded with its holder (R52). An administrator's act.
   *  @param {SeatsSeedArgs} [args] each capture's sha (the
   *    office records' one or a list), and `by`, the control plane's stamp
   *  @returns {Promise<SeatsSeedResult>} */
  async seatsSeed({ bodies = null, persons = null, officerecords = null, by = null } = {}) {
    if (typeof by !== "string" || !by || !this.#membership().isAdministrator(by))
      return notAnAdmin(by ?? null, localize("instance-setup.setup.what_seeding_seats", "seeding the seats Legistar records"));
    const active = this.#activeProfiles();
    /** @type {{[endpoint: string]: unknown[]}} */
    const want = { bodies: [bodies], persons: [persons], officerecords: Array.isArray(officerecords) ? officerecords : [officerecords] };
    /** @type {{[endpoint: string]: SeedPage[]}} */
    const parsed = {};
    for (const [endpoint, shas] of Object.entries(want)) {
      const list = shas.filter((x) => x !== null && x !== undefined);
      /* DEC-49 REGION is-seed-capture */
      if (!list.length || list.some((x) => typeof x !== "string" || !x.trim()))
        return refusal("SEED_CAPTURE_UNREADABLE", localize("instance-setup.setup.the_request_names_no_capture", "the request names no capture of Legistar's {endpoint}. Nothing was seeded.", { endpoint: String(endpoint) }), { endpoint });
      /** @type {SeedPage[]} */
      const pages = [];
      for (const sha of /** @type {string[]} its own op's body: each a text, as just checked */ (list)) {
        /** @type {HeldCapture | null} */
        let cap = null;
        try { cap = await this.#readCapture(sha.trim().toLowerCase()); } catch { cap = null; }
        if (!cap || typeof cap.text !== "string")
          return refusal("SEED_CAPTURE_UNREADABLE", localize("instance-setup.setup.the_record_holds_no_readable", "the record holds no readable capture {sha}. Nothing was seeded.", { sha: String(sha.slice(0, 64)) }),
                         { endpoint, capture: sha });
        /** @type {LegistarParse | {why: string} | null} */
        let one = null;
        try {
          /* the active profiles' vocabularies merged into one (read first: the three reads of `cap` before it read a plain
             object's members) */
          /** @type {JurisVocabulary} */
          const vocabulary = Object.assign({}, ...active.map(({ p }) => p.vocabulary || {}));
          one = legistarParse({ locator: cap.locator, text: cap.text, at: cap.at ?? null, view: { vocabulary } });
        } catch (e) { one = { why: String(caughtReason(e)) }; }
        /* a parse carries no `why` and the caught one no `endpoint`: each is read only where it is (a read of one absent
           is undefined, which fails the same test) */
        if (!one || ("why" in one && one.why) || !("endpoint" in one) || one.endpoint !== endpoint)
          return refusal("SEED_CAPTURE_NOT_LEGISTAR", one && "why" in one && one.why
            ? localize("instance-setup.setup.capture_not_legistar_why", "capture {sha} is not a Legistar {endpoint} list ({why}). Nothing was seeded.", { sha: sha.slice(0, 64), endpoint, why: one.why.slice(0, 200) })
            : one && "endpoint" in one && one.endpoint
            ? localize("instance-setup.setup.capture_not_legistar_other", "capture {sha} is not a Legistar {endpoint} list (it is {found}). Nothing was seeded.", { sha: sha.slice(0, 64), endpoint, found: one.endpoint })
            : localize("instance-setup.setup.capture_not_legistar", "capture {sha} is not a Legistar {endpoint} list. Nothing was seeded.", { sha: sha.slice(0, 64), endpoint }),
            { endpoint, capture: sha });
        /* END DEC-49 REGION is-seed-capture */
        pages.push({ ...one, sha: sha.trim().toLowerCase(), at: cap.at ?? null });
      }
      parsed[endpoint] = pages;
    }
    /** @type {SeatsSeeded} */
    const out = { ok: true, matches: [], unmatched: [], seeded: [], already: [], unseeded: [], holders_undetermined: [],
                  bodies_without_records: [], same_names: [], by };
    /** @param {SeedOutcome} r @param {SeedWhere} item */
    const put = (r, item) => { out[r.state === "seeded" ? "seeded" : r.state === "already" ? "already" : "unseeded"].push(
      { ...item, ...(r.entity_id ? { entity_id: r.entity_id } : {}), ...(r.line_id ? { line_id: r.line_id } : {}),
        ...(r.why ? { why: r.why } : {}) }); };
    if (!active.length) { out.detail = word("instance-setup.bodies.detail.no_profile"); return out; }
    /* each endpoint was read above, a page at least, or the act refused: the three are always there */
    const recordPages = parsed.officerecords, bodiesCap = parsed.bodies?.[0], personsCap = parsed.persons?.[0];
    if (!recordPages || !bodiesCap || !personsCap) throw new TypeError("Cannot read properties of undefined (reading '0')");
    /** @param {unknown} at @returns {string | null} */
    const instant = (at) => (typeof at === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.test(at) ? `${at.slice(0, 19)}Z` : null);
    /* R51: the matches, each BodyId held on the profile's seeded body entity. */
    /** @type {Map<unknown, SeatBody>} */
    const seatBodies = new Map();   // BodyId → {entity, p, profile, label, ident}
    for (const m of this.#matchBodies(bodiesCap, active)) {
      if (!m.matched) { out.unmatched.push(m); continue; }
      /* a match is of an active profile's body, so its profile is always found */
      const found = active.find((a) => a.id === m.profile);
      if (!found) throw new TypeError("Cannot destructure property 'p' of undefined");
      const { p } = found;
      const sch = InstanceSetup.#scheme(p, LEGISTAR_SCHEMES.body);
      const office = /** @type {{body_entity: string} | null} this module's own row */ (
        this.#one(`SELECT body_entity FROM seed_bodies WHERE profile = ? AND role = ? AND body = ?`, m.profile, m.role, m.body));
      /** @type {SeatMatch} */
      const match = { profile: m.profile, entry: m.entry, role: m.role, body: m.body, form: m.form,
                      bodies: m.bodies.map((b) => ({ BodyId: b.BodyId, name: b.name })) };
      out.matches.push(match);
      if (!office) { match.why = word("setup.why.profile_names_identifier", { what: "body", field: "ids.body" }); continue; }
      if (!sch) { match.why = word("setup.why.profile_declares_identifier", { body: String(LEGISTAR_SCHEMES.body) }); continue; }
      for (const b of m.bodies) {
        const ident = { scheme: LEGISTAR_SCHEMES.body, id: String(b.BodyId) };
        const why = InstanceSetup.#identWhy(p, ident, "body");
        /** @type {SeedOutcome} */
        let r;
        if (why) r = { state: "unseeded", why };
        else {
          /* `#identWhy` above found the scheme's systems, so the read below meets one */
          const got = this.#entities().addIdentifier({ entityId: office.body_entity, scheme: ident.scheme, id: ident.id, by: SEED_MACHINE,
                                                       basis: { system: sch.systems?.[0], row: `legistar:body:${b.BodyId}` } });
          if (got && got.ok === true) r = { state: "already" in got && got.already ? "already" : "seeded", entity_id: office.body_entity };
          else r = { state: "unseeded", why: word("setup.why.registry_refused_identifier_2", { got: String(got && (got.reason || got.detail)) }) };
          if (r.state !== "unseeded") {
            this.#ledgerEntity(ident, office.body_entity, "body", m.body, { capture: bodiesCap.sha, row: b.source });
            seatBodies.set(b.BodyId, { entity: office.body_entity, p, profile: m.profile, label: m.body, ident,
                                       organisation: m.organisation });
          }
        }
        put(r, { what: "body_identifier", profile: m.profile, body: m.body, ident });
      }
    }
    /* R52: the seats of the matched bodies, and their holders. */
    /** @type {Map<unknown, LegistarReadRow>} */
    const people = new Map();
    for (const r of personsCap.rows) people.set(r.facts.PersonId, r);
    const records = legistarPages(recordPages);
    const recRows = Array.isArray(records.rows) ? records.rows : [];
    out.records = { pages: records.pages, complete: records.complete, conflicts: records.conflicts, refused: records.refused };
    if (records.why) out.records.why = records.why;
    /** @param {LegistarReadRow} row */
    const pageOf = (row) => recordPages.find((pg) => pg.rows.includes(row)) || recordPages[0];
    /** @type {Set<unknown>} */
    const seen = new Set();
    for (const row of recRows) {
      const f = row.facts || {};
      const sb = seatBodies.get(f.BodyId);
      if (!sb) continue;
      seen.add(f.BodyId);
      const page = pageOf(row) || recordPages[0];
      /* the office records hold a page at least (above), so a page is always found */
      if (!page) throw new TypeError("Cannot read properties of undefined (reading 'at')");
      const recordedAt = instant(page.at);
      const seatIdent = { scheme: LEGISTAR_SCHEMES.seat, id: String(f.OfficeRecordId) };
      const memberType = typeof f.role === "string" ? f.role.trim() : "";
      const seat = this.#seedEntity({ p: sb.p, ident: seatIdent, kind: "office", label: `${memberType || "Seat"}, ${sb.label}`,
        source: { capture: page.sha, row: row.source }, row: row.key,
        note: word("setup.note.seat_legistar_office", { label: String(sb.label), office_record_id: String(f.OfficeRecordId), legistar_basis: String(LEGISTAR_BASIS), given: String(memberType || "not given") }) });
      const where = { OfficeRecordId: f.OfficeRecordId, BodyId: f.BodyId, PersonId: f.PersonId ?? null };
      put(seat, { what: "seat", ...where });
      if (!seat.entity_id || seat.state === "unseeded") continue;
      /** @param {{from: JurisSchemeId, to: JurisSchemeId}} ids */
      const basis = (ids) => ({ rule: "a Legistar office record", source: page.sha, system: LEGISTAR_KEY, recorded_at: recordedAt,
                                row: row.source, ids });
      put(this.#seedLine({ key: `seat_on|${seat.entity_id}|${sb.entity}|${row.key}`, kind: "seat_on", from: seat.entity_id,
                           to: sb.entity, basis: basis({ from: seatIdent, to: sb.ident }) }), { what: "seat_on", ...where });
      const pr = people.get(f.PersonId);
      if (!Number.isInteger(f.PersonId) || !pr) {
        out.holders_undetermined.push({ OfficeRecordId: where.OfficeRecordId, BodyId: where.BodyId, PersonId: where.PersonId, why: Number.isInteger(f.PersonId)
          ? word("setup.why.persons_capture_holds", { person_id: String(f.PersonId) }) : word("setup.why.office_record_names") });
        continue;
      }
      const name = pr.facts.name_normal || pr.facts.name || word("setup.text.legistar_person", { person_id: f.PersonId });
      const others = Array.isArray(pr.same_name_as) ? pr.same_name_as : [];
      const personIdent = { scheme: LEGISTAR_SCHEMES.person, id: String(f.PersonId) };
      const person = this.#seedEntity({ p: sb.p, ident: personIdent, kind: "person", label: name,
        source: { capture: personsCap.sha, row: pr.source }, row: pr.key,
        note: others.length
          ? `${word("setup.note.legistar_person", { person_id: f.PersonId, basis: LEGISTAR_BASIS })} ${word("setup.note.legistar_lists_under", { x: others.map((x) => `PersonId ${x}`).join(", ") })}`
          : word("setup.note.legistar_person", { person_id: f.PersonId, basis: LEGISTAR_BASIS }) });
      if (others.length && !out.same_names.some((s2) => s2.PersonId === f.PersonId))
        out.same_names.push({ PersonId: f.PersonId, name, same_name_as: others });
      put(person, { what: "person", ...where });
      if (!person.entity_id || person.state === "unseeded") continue;
      /* jurisdictions R60 (K1729): an entry for the seat's body's organisation is read before one for all bodies.
         jurisdictions states no `member_types` on a vocabulary yet, so the list is read only where it is (a read of it
         absent is undefined, which is no list), its entries as jurisdictions states a vocabulary entry. */
      const vocab = sb.p.vocabulary;
      /** @type {JurisVocabularyEntry[]} */
      const listedTypes = vocab && "member_types" in vocab && Array.isArray(vocab.member_types) ? vocab.member_types : [];
      const types = listedTypes.filter((x) => x && x.member_type === memberType);
      const map = (sb.organisation ? types.find((x) => x.organisation === sb.organisation) : null)
        ?? types.find((x) => x.organisation === undefined || x.organisation === null);
      /* no capacity is none of the capacities, as `includes` answers it */
      const capacity = map && map.capacity !== undefined && LINE_CAPACITIES.includes(map.capacity) ? map.capacity : null;
      if (!capacity) {
        out.holders_undetermined.push({ OfficeRecordId: where.OfficeRecordId, BodyId: where.BodyId, PersonId: where.PersonId,
          person: person.entity_id, seat: seat.entity_id,
          why: word("setup.why.profile_maps_capacity", { member_type: String(JSON.stringify(memberType)), body: sb.organisation ? ` on ${sb.organisation}` : ` ${word("setup.why.body")}` }) });
        continue;
      }
      const zone = zoneOf(sb.p) ?? undefined;
      put(this.#seedLine({ key: `holds|${person.entity_id}|${seat.entity_id}|${row.key}`, kind: "holds", from: person.entity_id,
                           to: seat.entity_id, capacity,
                           valid: { from: f.start ?? null, to: f.end ?? null, precision: "day", ...(zone ? { zone } : {}) },
                           basis: basis({ from: personIdent, to: seatIdent }) }),
          { what: "holds", ...where, capacity, start: f.start ?? null, end: f.end ?? null, dated: `${LEGISTAR_BASIS} on ${recordedAt}` });
    }
    for (const [bodyId, sb] of seatBodies)
      if (!seen.has(bodyId)) out.bodies_without_records.push({ BodyId: bodyId, body: sb.label,
        why: word("setup.why.legistar_holds_office") });
    out.counts = { matched: out.matches.length, unmatched: out.unmatched.length, seeded: out.seeded.length,
                   already: out.already.length, unseeded: out.unseeded.length, holders_undetermined: out.holders_undetermined.length };
    return out;
  }

  /* =====================================================================
   * THE ASSISTANT, AND EACH MEMBER'S DISCLOSURE (R53–R55; DEC-172, K1957, K2093; D311).
   *
   * Since T36 the assistant has no switch of its own (DEC-172): it is off exactly while the group keeps its material away
   * from every assistant, `credentials`' setting (its R51, R52), and a keep-away that cannot be read is read as kept
   * away (K2093). Your group's Civicsmith holds no Claude credential: each member who wants the assistant connects their
   * own account (credentials R22), and whether an account then serves an act is `credentials` R35's. While it is off,
   * every ask and every run is refused by name through `assistantGate`, which answers credentials' `AI_KEPT_AWAY`
   * (ai-accounts R7, the one site; T37, N765, K231; moved there in T48, N996) as given, carrying the administrator's reason; it ends nothing recorded.
   * ===================================================================== */

  /** @import { Refusal as AiRefusal, Limit as AiLimit } from "./ai-accounts/index.mjs" */
  /** @import { RecoveryCodesState } from "./credentials/index.mjs" */
  /** @import { AdmitAnswer } from "./host-governor/index.mjs" */
  /** @import { RowRefusal } from "./membership/index.mjs" */
  /**
   * A refusal in one of this module's own rows (`INSTANCE_SETUP_CHECKS`), as `refusal` builds it; a site adds its own fields.
   * @typedef {{ok: false, reason: InstanceSetupCode, code: InstanceSetupCode, check: string, translation: string, detail: string}} SetupCodeRefusal
   */
  /**
   * R43: the store's silence, a read that threw or answered nothing readable, with what did not answer in `detail`.
   * @typedef {{ok: false, reason: "STORE_DID_NOT_ANSWER", code: "STORE_DID_NOT_ANSWER", detail: string}} StoreDidNotAnswer
   */
  /**
   * R53: what `assistantState` answers: the assistant on, off with the keep-away's who, when and reason, or off because the
   * keep-away was not read (`read: false`).
   * @typedef {{ok: true, on: true, set_by: null, set_at: null, reason: null, read?: undefined, detail?: undefined}
   *         | {ok: true, on: false, set_by: string | null, set_at: string | null, reason: string | null, read?: undefined, detail?: undefined}
   *         | {ok: true, on: false, set_by: null, set_at: null, reason: null, read: false, detail: string}} AssistantState
   */

  /** R53: `{ok, on, set_by, set_at, reason}` from `ai-accounts.aiKeepAwayState()` (its R21; T48, N996): `on: false` exactly while
   *  the group keeps its material away from AI, with that setting's who, when and reason; a keep-away `on` other than
   *  `false` (not read, K2093) is `on: false` with the three null; otherwise `on: true` and the three null. Writes
   *  nothing and never throws.
   *  @returns {AssistantState} */
  assistantState() {
    /** @type {AiLimit | null} */
    let k = null;
    try { k = this.#aiAccounts().aiKeepAwayState(); } catch { k = null; }
    if (k && k.on === false) return { ok: true, on: true, set_by: null, set_at: null, reason: null };
    if (k && k.on === true)
      return { ok: true, on: false, set_by: k.set_by ?? null, set_at: k.set_at ?? null, reason: k.reason ?? null };
    return { ok: true, on: false, set_by: null, set_at: null, reason: null, read: false,
             detail: word("instance-setup.assistant.detail.keep_away_unread") };
  }

  /** R55 (T37; N765, K231, K2201; T48, N996): `ai-accounts.aiKeptAway()` (its R7) as given: null while the group does not keep its
   *  material away, otherwise that service's one `AI_KEPT_AWAY` refusal with its row and `keep_away: {reason, set_by,
   *  set_at}` (null, and said so, when the setting could not be read). This module holds no copy of the condition and
   *  no row of its own for it. A provider that throws, which credentials R35 says it never does, is the store's
   *  silence (R43), never an open gate. Writes nothing.
   *  @returns {AiRefusal | StoreDidNotAnswer | null} */
  assistantGate() {
    try { return this.#aiAccounts().aiKeptAway(); }
    catch (e) {
      return { ok: false, reason: "STORE_DID_NOT_ANSWER", code: "STORE_DID_NOT_ANSWER",
               detail: localize("instance-setup.setup.whether_your_team_keeps_its", "whether your team keeps its material away from every assistant did not answer ({reason}), so no ask is put to an assistant and no run starts.", { reason: String(String(caughtReason(e))
                 .slice(0, 160)) }) };
    }
  }

  /**
   * R54: what `disclosureShown` answers: the showing recorded (`shown` whether it was of the current version's words), or
   * `DISCLOSURE_MALFORMED`, or `DISCLOSURE_NOT_THE_MEMBERS` naming the member and the stamp.
   * @typedef {{ok: true, member: string, version: string, shown_at: string, shown: boolean}
   *         | SetupCodeRefusal | (SetupCodeRefusal & {member: string, by: unknown})} DisclosureShownAnswer
   */

  /** `disclosureShown`'s argument: the member and version asked, and the stamp. @typedef {{member?: unknown, version?: unknown, by?: unknown}} DisclosureShownArgs */
  /** R54, op=disclosureshown: the disclosure was shown to `member` before they connected their own account (a reference
   *  set, or her own Claude subscription signed in: T46, N897 (3)). `by` is
   *  the control plane's stamp and must be that member's own session: no one records it on another's behalf.
   *  @param {DisclosureShownArgs} [args] the request's `member` and `version`, `by` the stamp
   *  @returns {DisclosureShownAnswer} */
  disclosureShown({ member = null, version = null, by = null } = {}) {
    const m = typeof member === "string" ? member.trim() : "";
    const v = typeof version === "string" ? version.trim() : "";
    /* DEC-49 REGION is-disclosure-shown */
    if (!m || !v)
      return refusal("DISCLOSURE_MALFORMED", !m
        ? localize("instance-setup.setup.disclosure_no_member", "The request names no member. Nothing was recorded.")
        : localize("instance-setup.setup.disclosure_no_version", "The request names no version of the disclosure's words. Nothing was recorded."));
    if (typeof by !== "string" || by !== m || /^class:/.test(by))
      return refusal("DISCLOSURE_NOT_THE_MEMBERS", localize("instance-setup.setup.the_disclosure_is_recorded_by", "the disclosure is recorded by the member it was shown to, from their own signed-in session. Nothing was recorded."), { member: m, by: by ?? null });
    /* END DEC-49 REGION is-disclosure-shown */
    const at = this.#iso();
    this.#db().exec(`INSERT INTO assistant_disclosures (member, version, shown_by, shown_at) VALUES (?, ?, ?, ?)`,
                   m, v.slice(0, 80), by, at);
    return { ok: true, member: m, version: v.slice(0, 80), shown_at: at, shown: v.slice(0, 80) === ASSISTANT_DISCLOSURE.version };
  }

  /** R54: whether the disclosure at the current version (or `version`) was recorded as shown to `member`. A member with
   *  none recorded is `shown: false`, never assumed. (T46; N897 (3)) It answers alike before a reference is set and
   *  before a sign-in to her own Claude subscription starts (credentials R43): it reads only what `disclosureShown`
   *  recorded, never whether an account is connected. (T47; N981; K3030; T48, N996) The disclosure-first order is held by
   *  `ai-accounts` (its R23), which asks this read through the registration the composition root makes
   *  (`disclosureReadOf`), so its R1 and `control-plane` R65 refuse `DISCLOSURE_DUE` while it answers `shown: false`.
   *  Writes nothing and never throws.
   *  @param {{member?: unknown, version?: unknown}} [args] `DisclosureRead`'s argument, and the version asked
   *  (the current one when absent or blank); each judged here (a member not a string is none), as the route hands the body's on
   *  @returns {DisclosureState} */
  disclosureOf({ member = null, version = ASSISTANT_DISCLOSURE.version } = {}) {
    const m = typeof member === "string" ? member.trim() : "";
    const v = typeof version === "string" && version.trim() ? version.trim() : ASSISTANT_DISCLOSURE.version;
    /** @type {{shown_at: string} | null} */
    let r = null;
    try {
      r = m ? /** @type {{shown_at: string} | null} a row of its own `assistant_disclosures` */ (this.#one(`SELECT version, shown_at FROM assistant_disclosures WHERE member = ? AND version = ?
                         ORDER BY seq DESC LIMIT 1`, m, v)) : null;
    } catch { r = null; }
    return r ? { ok: true, member: m, version: v, shown: true, shown_at: r.shown_at }
             : { ok: true, member: m || null, version: v, shown: false, shown_at: null,
                 detail: m ? word("instance-setup.disclosure.detail.not_shown") : word("instance-setup.disclosure.detail.no_member") };
  }

  /* =====================================================================
   * A PLACE NOT YET HELD (R60, R62; DEC-150). An administrator may name the place the group works in when no held
   * profile covers it. The name is held only here: no public read, notice, submission, edition, export or request to
   * another host carries it, and it is never a profile, a jurisdiction or a local fact. At each start, a held profile
   * that matches it and was not held before is recorded once as an arrival, which `queue-producers` (its R38) raises to
   * the administrators as one Status item through the read this module registers; it leaves when that profile is made
   * active (R14) or the name is cleared or changed.
   * ===================================================================== */

  /**
   * A row of the module's own `place_wanted`: a name set (null: cleared), with who and when.
   * @typedef {{seq: number, name: string | null, set_by: string, set_at: string}} PlaceWantedRow
   */
  /**
   * R62: an open arrival as the reads answer it: the place's name, the profile, its name and covers, and when it was found.
   * @typedef {{name: string, profile: string, profile_name: string | null, covers: string[], found_at: string}} PlaceArrival
   */
  /**
   * R60: one set or clear of the place's name, as the history answers it.
   * @typedef {{name: string | null, set_by: string, set_at: string}} PlaceWantedSet
   */
  /**
   * R60: what `placeWantedSet` answers: the name set or cleared with every earlier one, or `NOT_AN_ADMIN`, or
   * `PLACE_NAME_MALFORMED`.
   * @typedef {{ok: true, name: string | null, set_by: string, set_at: string, history: PlaceWantedSet[], note: string}
   *         | RowRefusal | SetupCodeRefusal} PlaceWantedSetAnswer
   */

  /** @returns {PlaceWantedRow | null} */
  #placeCurrent() {
    return /** @type {PlaceWantedRow | null} a row of its own `place_wanted` */ (this.#one(`SELECT seq, name, set_by, set_at FROM place_wanted ORDER BY seq DESC LIMIT 1`)) || null;
  }
  /* The held profiles a place can arrive as: every held profile that is not a test profile, by id. */
  /** @returns {string[]} */
  #heldPlaceIds() {
    return this.#juris().list().filter((p) => p && p.test !== true && typeof p.id === "string").map((p) => p.id);
  }
  /** @param {string} at @returns {void} */
  #seePlaces(at) {
    this.#db().exec(`INSERT INTO place_seen (id, profiles, seen_at) VALUES (1, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET profiles = excluded.profiles, seen_at = excluded.seen_at`,
                   JSON.stringify(this.#heldPlaceIds()), at);
  }
  /** @param {string} why @param {string} at @param {readonly string[] | null} [profiles] the profiles whose arrivals leave;
   *  null or absent: every open one @returns {void} */
  #leaveArrivals(why, at, profiles = null) {
    for (const r of /** @type {{seq: number, profile: string}[]} rows of its own `place_arrivals` */ (this.#rows(`SELECT seq, profile FROM place_arrivals WHERE left_at IS NULL`)))
      if (!profiles || profiles.includes(r.profile))
        this.#db().exec(`UPDATE place_arrivals SET left_at = ?, left_why = ? WHERE seq = ?`, at, why, r.seq);
  }
  /* R62: a profile matches the named place when its name or one of its covers, folded as extraction's term fold, is
     exactly the name folded the same way. */
  /** @param {Profile | null} p @param {string} name @returns {boolean} */
  static #placeMatches(p, name) {
    const want = termFold(name);
    return !!want && [p && p.name, ...(p && Array.isArray(p.covers) ? p.covers : [])]
      .some((x) => typeof x === "string" && termFold(x) === want);
  }

  /** `placeWantedSet`'s argument: the name asked, and the stamp. @typedef {{name?: unknown, by?: unknown}} PlaceWantedSetArgs */
  /** R60, op=placewanted: an administrator names the place the group works in that no held profile covers, or clears
   *  it with `name: null`. `by` is the control plane's stamp (R29). Each set or clear is appended with who and when.
   *  @param {PlaceWantedSetArgs} [args] the request's `name` (null clears it), `by` the stamp
   *  @returns {PlaceWantedSetAnswer} */
  placeWantedSet({ name = undefined, by = null } = {}) {
    if (typeof by !== "string" || !by || !this.#membership().isAdministrator(by))
      return notAnAdmin(by ?? null, localize("instance-setup.setup.what_naming_place", "naming the place your team works in"));
    /** @type {string | null} */
    let value = null;
    if (name !== null) {
      const s = typeof name === "string" ? name.trim() : "";
      const chars = [...s].length;
      /* DEC-49 REGION is-place-name */
      if (!s || chars > PLACE_NAME_MAX || /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(s))
        return refusal("PLACE_NAME_MALFORMED", s
          ? localize("instance-setup.setup.place_not_one_line", "A name of {chars} characters is not one line of 1 to {max} characters with no control characters; null clears it. Nothing was changed.", { chars, max: PLACE_NAME_MAX })
          : localize("instance-setup.setup.place_none_given", "The request names no place. A place is named in one line of 1 to {max} characters with no control characters; null clears it. Nothing was changed.", { max: PLACE_NAME_MAX }));
      /* END DEC-49 REGION is-place-name */
      value = s;
    }
    const at = this.#iso();
    const before = this.#placeCurrent();
    this.#db().exec(`INSERT INTO place_wanted (name, set_by, set_at) VALUES (?, ?, ?)`, value, by, at);
    /* R62: the open arrivals leave when the name is cleared or changed; the profiles held now are what a later start
       compares against, so a profile already held when the name is set is not an arrival. */
    if (before && before.name !== null && before.name !== value)
      this.#leaveArrivals(value === null ? word("setup.leave_arrivals.name_cleared") : word("setup.leave_arrivals.name_changed"), at);
    this.#seePlaces(at);
    return { ok: true, name: value, set_by: by, set_at: at,
             history: /** @type {PlaceWantedSet[]} rows of its own `place_wanted` */ (this.#rows(`SELECT name, set_by, set_at FROM place_wanted ORDER BY seq`)).map((r) => ({ ...r })),
             note: value === null
               ? word("setup.note.place_named_ever")
               : word("setup.note.name_kept_group") };
  }

  /** R60, op=placewantedstate: the named place, to an administrator only, with R62's open arrivals as `matches`.
   *  @param {{viewer?: unknown}} [args] `viewer` the stamp
   *  @returns {RowRefusal | {ok: true, name: string | null, set_by: string | null, set_at: string | null, matches: PlaceArrival[]}} */
  placeWanted({ viewer = null } = {}) {
    if (typeof viewer !== "string" || !viewer || !this.#membership().isAdministrator(viewer))
      return notAnAdmin(viewer ?? null, localize("instance-setup.setup.what_reading_place", "reading the place your team named"));
    const cur = this.#placeCurrent();
    return { ok: true, name: cur ? cur.name : null, set_by: cur ? cur.set_by : null, set_at: cur ? cur.set_at : null,
             matches: this.placeArrivals({ viewer }).arrivals };
  }

  /** R62: `{ok, arrivals}`, the open arrivals (those that have not left), each with the profile's name and covers: to
   *  an administrator, and to the plane's own in-process read (`viewer: null`, as `queue-producers` R38 reads it, which
   *  addresses its item to the administrators); `arrivals: []` to anyone else. Writes nothing; never throws.
   *  @param {{viewer?: unknown}} [args] `viewer` the stamp, or null for the plane's own read
   *  @returns {{ok: true, arrivals: PlaceArrival[]}} */
  placeArrivals({ viewer = null } = {}) {
    try {
      if (viewer !== null && viewer !== undefined
          && (typeof viewer !== "string" || !viewer || !this.#membership().isAdministrator(viewer))) return { ok: true, arrivals: [] };
      return { ok: true, arrivals: /** @type {{name: string, profile: string, found_at: string}[]} rows of its own `place_arrivals` */ (this.#rows(`SELECT name, profile, found_at FROM place_arrivals WHERE left_at IS NULL ORDER BY seq`)).map((r) => {
        const p = this.#juris().get(r.profile);
        return { name: r.name, profile: r.profile, profile_name: p ? p.name ?? null : null,
                 covers: p && Array.isArray(p.covers) ? [...p.covers] : [], found_at: r.found_at };
      }) };
    } catch { return { ok: true, arrivals: [] }; }
  }

  /* R62, at each start with a place named: every held non-test profile matching the name, not held at the last compare
     (or at the set), and not active, is recorded once as an arrival; then the profiles held now are what the next start
     compares against. */
  /** What a compare answers: none made (no place named), or how many profiles arrived.
   *  @typedef {{compared: false} | {compared: true, arrived: number}} PlacesCompared */
  /** @returns {PlacesCompared} */
  #comparePlaces() {
    const cur = this.#placeCurrent();
    if (!cur || cur.name === null) return { compared: false };
    const at = this.#iso();
    const seenRow = /** @type {{profiles: string} | null} the row of its own `place_seen` */ (this.#one(`SELECT profiles FROM place_seen WHERE id = 1`));
    /** @type {unknown} the ids it stored itself, as JSON */
    let seen = null;
    try { seen = seenRow ? JSON.parse(seenRow.profiles) : null; } catch { seen = null; }
    const active = new Set(this.#activeIds());
    let found = 0;
    /** @type {readonly unknown[] | null} */
    const held = Array.isArray(seen) ? seen : null;
    if (held)
      for (const id of this.#heldPlaceIds()) {
        if (held.includes(id) || active.has(id) || !InstanceSetup.#placeMatches(this.#juris().get(id), cur.name)) continue;
        const r = this.#rows(`INSERT INTO place_arrivals (place_seq, name, profile, found_at) VALUES (?, ?, ?, ?)
                              ON CONFLICT(place_seq, profile) DO NOTHING RETURNING seq`, cur.seq, cur.name, id, at);
        found += r.length;
      }
    this.#seePlaces(at);
    return { compared: true, arrived: found };
  }
  /** @returns {string[]} */
  #activeIds() {
    const set = this.#record().getSetting("jurisdiction_profiles");
    return Array.isArray(set) ? set.filter((x) => typeof x === "string") : [];
  }

  /* =====================================================================
   * A MEMBER'S LANGUAGE (R64; DEC-127 (1)). The language a member chooses for the screens, by their own act; the screens
   * show each word in it where a translation is held and in English where none is. `null` clears the choice.
   * ===================================================================== */

  /**
   * R64: what `memberLanguageSet` answers: the choice recorded (null: cleared), or `MACHINE_CANNOT_SET_LANGUAGE` naming the
   * stamp, or `translations`' `LANGUAGE_MALFORMED`.
   * @typedef {{ok: true, member: string, language: string | null, set_at: string, note: string}
   *         | (SetupCodeRefusal & {by: unknown}) | LanguageRefusal} MemberLanguageSetAnswer
   */
  /**
   * R64: a member's own choice of language as `memberLanguage` answers it, both null when none is set.
   * @typedef {{ok: true, language: string | null, set_at: string | null}} MemberLanguageState
   */

  /** `memberLanguageSet`'s argument: the language asked, and the stamp. @typedef {{language?: unknown, by?: unknown}} MemberLanguageSetArgs */
  /** R64, op=memberlanguageset: `by` (the control plane's stamp) is the member, and nobody sets it for another.
   *  @param {MemberLanguageSetArgs} [args] the request's `language` (null clears it), `by` the stamp
   *  @returns {MemberLanguageSetAnswer} */
  memberLanguageSet({ language = undefined, by = null } = {}) {
    const who = typeof by === "string" ? by.trim() : "";
    /* DEC-49 REGION is-member-language */
    if (!who || /^class:/.test(who))
      return refusal("MACHINE_CANNOT_SET_LANGUAGE", localize("instance-setup.setup.the_language_of_the_screens", "the language of the screens is set by the member, from their own signed-in session. Nothing was changed."), { by: by ?? null });
    /** @type {string | null} */
    let tag = null;
    if (language !== null) {
      tag = typeof language === "string" ? language.trim() : "";
      if (!isLocale(tag))
        return languageMalformed(tag
          ? localize("instance-setup.setup.language_not_a_tag", "'{tag}' is not a well-formed BCP 47 language tag (en, es, zh-Hant); null clears the choice. Nothing was changed.", { tag: tag.slice(0, 40) })
          : localize("instance-setup.setup.language_none_given", "The request names no language. A language is chosen as one well-formed BCP 47 language tag (en, es, zh-Hant); null clears the choice. Nothing was changed.", {}));
    }
    /* END DEC-49 REGION is-member-language */
    const at = this.#iso();
    this.#db().exec(`INSERT INTO member_languages (member, language, set_at) VALUES (?, ?, ?)`, who, tag, at);
    return { ok: true, member: who, language: tag, set_at: at,
             note: tag === null
               ? word("setup.note.language_chosen_screens")
               : word("setup.note.screens_show_word") };
  }

  /** R64, op=memberlanguage: the viewer's own choice, `{language, set_at}`, and nobody else's. Writes nothing.
   *  @param {{viewer?: unknown}} [args] `viewer` the stamp
   *  @returns {MemberLanguageState} */
  memberLanguage({ viewer = null } = {}) {
    const who = typeof viewer === "string" ? viewer.trim() : "";
    /** @type {{language: string | null, set_at: string} | null} */
    let r = null;
    try {
      r = who && !/^class:/.test(who)
        ? /** @type {{language: string | null, set_at: string} | null} a row of its own `member_languages` */ (this.#one(`SELECT language, set_at FROM member_languages WHERE member = ? ORDER BY seq DESC LIMIT 1`, who)) : null;
    } catch { r = null; }
    return { ok: true, language: r ? r.language ?? null : null, set_at: r ? r.set_at : null };
  }

  /* =====================================================================
   * A MEMBER'S EXPLANATION LEVEL (R79; T46; DEC-162, DEC-175). How quickly explanations open for a member: `prompt`
   * ("Explain promptly", where every member starts) or `pause` (guidance on a longer pause, so less opens while she
   * moves; nothing is ever hidden). The member's own act, beside her language (R64). `asked: true` records, in the same
   * act, that the set answers the one question the interface asks after her first month (DEC-162 (2)); its instant is
   * kept from then on, whatever later sets say.
   * ===================================================================== */

  /**
   * A row of the module's own `member_info_levels`: the level, when the first-month question was answered, and the set.
   * @typedef {{level: InfoLevel, asked_at: string | null, set_at: string}} InfoLevelRow
   */
  /**
   * R79: what `infoLevelSet` answers: the level recorded, or `MACHINE_CANNOT_SET_INFO_LEVEL` naming the stamp, or
   * `INFO_LEVEL_UNKNOWN`.
   * @typedef {{ok: true, member: string, level: InfoLevel, set_at: string, asked_at: string | null, note: string}
   *         | (SetupCodeRefusal & {by: unknown}) | SetupCodeRefusal} InfoLevelSetAnswer
   */

  /** `infoLevelSet`'s argument: the level and `asked` asked, and the stamp. @typedef {{level?: unknown, asked?: unknown, by?: unknown}} InfoLevelSetArgs */
  /** R79, op=infolevelset: `by` (the control plane's stamp, R29) is the member, and nobody sets it for another. Refusals,
   *  each writing nothing: a missing or machine `by` `MACHINE_CANNOT_SET_INFO_LEVEL`; a `level` other than `prompt` or
   *  `pause`, or an `asked` other than absent, `true` or `false`, `INFO_LEVEL_UNKNOWN` (K2996). Each set is appended with
   *  when.
   *  @param {InfoLevelSetArgs} [args] the request's `level` and `asked`, `by` the stamp
   *  @returns {InfoLevelSetAnswer} */
  infoLevelSet({ level = undefined, asked = undefined, by = null } = {}) {
    const who = typeof by === "string" ? by.trim() : "";
    /* DEC-49 REGION is-info-level */
    if (!who || isMachineIdentity(who))
      return refusal("MACHINE_CANNOT_SET_INFO_LEVEL", localize("instance-setup.setup.how_quickly_explanations_open_is", "how quickly explanations open is set by the member, from their own signed-in session. Nothing was changed."), { by: by ?? null });
    if (!InstanceSetup.#isInfoLevel(level))
      return refusal("INFO_LEVEL_UNKNOWN", typeof level === "string" && level
        ? localize("instance-setup.setup.level_not_one_of", "'{level}' is not one of {levels}. Nothing was changed.", { level: level.slice(0, 40), levels: INFO_LEVELS.join(" or ") })
        : localize("instance-setup.setup.level_none_given", "The request names no level. A level is chosen as one of {levels}. Nothing was changed.", { levels: INFO_LEVELS.join(" or ") }));
    /* K2996: `asked` is absent, `true` or `false`; anything else is no answer to the first-month question. */
    if (asked !== undefined && asked !== null && asked !== true && asked !== false)
      return refusal("INFO_LEVEL_UNKNOWN", localize("instance-setup.setup.whether_this_set_answers_the", "whether this set answers the first-month question is said as true or false, or not at all. Nothing was changed."));
    /* END DEC-49 REGION is-info-level */
    const before = this.#infoLevelRow(who);
    const at = this.#iso();
    const askedAt = before && before.asked_at ? before.asked_at : asked === true ? at : null;
    this.#db().exec(`INSERT INTO member_info_levels (member, level, asked_at, set_at) VALUES (?, ?, ?, ?)`, who, level, askedAt, at);
    return { ok: true, member: who, level, set_at: at, asked_at: askedAt,
             note: level === "prompt" ? word("setup.note.explanations_open_promptly")
               : word("setup.note.explanations_open_longer") };
  }

  /** @param {unknown} v @returns {v is InfoLevel} */
  static #isInfoLevel(v) { return /** @type {readonly unknown[]} */ (INFO_LEVELS).includes(v); }

  /** @param {string} who @returns {InfoLevelRow | null} */
  #infoLevelRow(who) {
    return /** @type {InfoLevelRow | null} a row of its own `member_info_levels` */ (this.#one(`SELECT level, asked_at, set_at FROM member_info_levels WHERE member = ? ORDER BY seq DESC LIMIT 1`, who));
  }

  /** R79, op=infolevel: the viewer's own `{level, set_at, asked_at}`, and nobody else's: `prompt` with `set_at` null
   *  when none is set, `asked_at` null until the first-month question is answered. Writes nothing; never throws.
   *  @param {{viewer?: unknown}} [args] `viewer` the stamp
   *  @returns {{ok: true, level: InfoLevel, set_at: string | null, asked_at: string | null}} */
  infoLevel({ viewer = null } = {}) {
    const who = typeof viewer === "string" ? viewer.trim() : "";
    /** @type {InfoLevelRow | null} */
    let r = null;
    try { r = who && !isMachineIdentity(who) ? this.#infoLevelRow(who) : null; } catch { r = null; }
    return { ok: true, level: r ? r.level : INFO_LEVEL_DEFAULT, set_at: r ? r.set_at : null, asked_at: r ? r.asked_at ?? null : null };
  }

  /* =====================================================================
   * TWO ADMINISTRATORS, EACH HOLDING RECOVERY CODES (R66; K1888, DEC-134 (2), (6)). The one-time recommendation of a
   * second administrator is a step of setting up the group, answered to each administrator: how many administrators the
   * group has (`membership.activeAdmins`, its R86) and whether the viewer's own role holds unspent recovery codes
   * (`credentials.recoveryCodesState`, its R46). It gates nothing: a group may run with one administrator.
   * ===================================================================== */

  /** R66, op=adminrecoverystep: `{ok: true, administrators, codes_held, remaining, met}` to an administrator (`viewer`,
   *  the control plane's stamp, R29), `NOT_AN_ADMIN` to anyone else, a machine credential included. A provider that does
   *  not answer is the store's silence (R43), never `met: false`. Writes nothing and never throws.
   *  @param {{viewer?: unknown}} [args] `viewer` the stamp
   *  @returns {{ok: true, administrators: number, codes_held: boolean, remaining: number, met: boolean} | RowRefusal
   *            | StoreDidNotAnswer} */
  adminRecoveryStep({ viewer = null } = {}) {
    /** @param {string} what @param {unknown} e what was caught, or why the answer is unreadable @returns {StoreDidNotAnswer} */
    const silent = (what, e) => ({ ok: false, reason: "STORE_DID_NOT_ANSWER", code: "STORE_DID_NOT_ANSWER",
      detail: localize("instance-setup.setup.what_did_not_answer_string", "{what} did not answer ({reason}), so whether the step is met is not known", { what: String(what), reason: String(String(caughtReason(e)).slice(0, 160)) }) });
    const who = typeof viewer === "string" ? viewer.trim() : "";
    /** @type {boolean} */
    let admin;
    try { admin = !!who &&!/^class:/.test(who) && this.#membership().isAdministrator(who) === true; }
    catch (e) { return silent("the membership read of who is an administrator", e); }
    if (!admin) return notAnAdmin(viewer ?? null, localize("instance-setup.setup.what_reading_recovery_step", "reading the step of two administrators holding recovery codes"));
    /** @type {string[]} */
    let admins;
    /** @type {RecoveryCodesState} */
    let codes;
    try { admins = this.#membership().activeAdmins(); }
    catch (e) { return silent("the membership read of the administrators", e); }
    try { codes = this.#credentials().recoveryCodesState({ by: who }); }
    catch (e) { return silent("the read of your recovery codes", e); }
    if (!Array.isArray(admins)) return silent("the membership read of the administrators", "no list");
    if (!codes || codes.ok !== true || typeof codes.held !== "boolean") return silent("the read of your recovery codes", "no answer");
    const administrators = admins.length;
    const remaining = Number.isInteger(codes.remaining) && codes.remaining > 0 ? codes.remaining : 0;
    const codes_held = codes.held === true && remaining > 0;
    return { ok: true, administrators, codes_held, remaining, met: administrators >= 2 && codes_held };
  }

  /* =====================================================================
   * THE ASSISTANT DRAFTS THE GROUP'S DESCRIPTION (R65; DEC-152, K1818, K1837, K1841 (2)). On "Who your group is", an
   * administrator answers a few questions and asks for a labeled draft of the group's focus and purpose
   * (`membership` R109). It writes nothing: the words become the group's only when the administrator keeps them through
   * `op=groupdescriptionset`. The draft is built from the answers and, while the suggestions switch of the account that
   * serves the administrator is on, what the group holds, and it passes `wizard-scripts`' no-added-fact check. In T35
   * (N686, K1974) the door routes the draft past every refusal to `agent-worker`'s `POST /draft` (its R59; `control-plane`
   * R57): it may hand that call in as `turn`, and a draft it cannot serve (no turn, no answer, or one over the limits)
   * answers `ASSISTANT_DRAFT_UNAVAILABLE`, so the page's fields are unchanged.
   * ===================================================================== */

  /**
   * R65: one drafted field, the checked text with its label naming who asked by their handle. The text is as
   * wizard-scripts' `checkDraft` gives it, which states no kind yet (its answer reads `text` as possibly absent).
   * @typedef {{text: string | undefined, label: {kind: "machine", asked_by: string}}} GroupDraftField
   */
  /**
   * R65: the labeled draft `groupDescriptionDraft` answers: each field (set by the time it is answered), with what the
   * no-added-fact check withheld from each, by field, as that check gives it.
   * @typedef {{ok: true, withheld: {field: "focus" | "purpose", readonly [part: string]: unknown}[], focus?: GroupDraftField,
   *            purpose?: GroupDraftField, note?: string}} GroupDraft
   */
  /**
   * R65: what `groupDescriptionDraft` answers: the draft, or `NOT_AN_ADMIN`, R55's gate (`AI_KEPT_AWAY`, or the store's
   * silence), wizard-scripts' rows (`ASSISTANT_DRAFT_UNAVAILABLE` and the check's own), or this module's
   * `GROUP_DRAFT_ANSWERS_MALFORMED` and `GROUP_DRAFT_NO_ANSWERS`.
   * @typedef {GroupDraft | RowRefusal | AiRefusal | StoreDidNotAnswer | ScriptRefusal | SetupCodeRefusal} GroupDraftAnswer
   */

  /** R65, op=groupdescriptiondraft, which the door routes itself and calls here in-process (control-plane R57): `by` and
   *  `viewer` are its stamps (R29) and `assistant` is `{on, account}` as it resolved them (never the key); `answers` is
   *  the request's. The refusals, in order: NOT_AN_ADMIN, AI_KEPT_AWAY (R55's gate), the door's NO_ACCOUNT
   *  (credentials', relayed as given, K2577), AI_USE_SWITCHED_OFF and AI_LIMIT_REACHED (T40: answered there, never minted here), GROUP_DRAFT_ANSWERS_MALFORMED or
   *  GROUP_DRAFT_NO_ANSWERS; then the draft, or, when the draft cannot be served, ASSISTANT_DRAFT_UNAVAILABLE. A draft
   *  carries no project (T40): a project's account handed in serves none. `turn` is the door's call to agent-worker's
   *  `/draft` (`{answers, account, holdings}` → `{focus, purpose, readLog}`), else the one this module was built with.
   *  @param {{answers?: unknown, assistant?: unknown, viewer?: unknown, by?: unknown, turn?: GroupDraftTurn | null}} [args]
   *  the request's `answers`, the door's `assistant` and `turn`, `viewer` and `by` its stamps
   *  @returns {Promise<GroupDraftAnswer>} */
  async groupDescriptionDraft({ answers = undefined, assistant = null, viewer = null, by = null, turn = null } = {}) {
    if (typeof by !== "string" || !by || !this.#membership().isAdministrator(by))
      return notAnAdmin(by ?? null, localize("instance-setup.setup.what_asking_draft", "asking the assistant to draft your team's description"));
    const off = this.assistantGate();
    if (off) return off;
    /* The door resolved no assistant for this request (store-door R10's `{on}`), though the gate now answers open: the
       keep-away changed between the two reads, so no draft is asked for and nothing is minted here (K231). */
    if (assistant && typeof assistant === "object" && "on" in assistant && assistant.on === false)
      return draftUnavailable(localize("instance-setup.setup.the_assistant_was_not_on", "the assistant was not on when this request was resolved, so nothing was drafted and the fields are as they were."));
    const served = draftAccount(assistant);
    if (served.project) return projectAccount(localize("instance-setup.setup.fields_as_they_were", "the fields are as they were"));
    /* DEC-49 REGION is-group-draft-answers */
    /** @type {readonly unknown[] | null} */
    const given = Array.isArray(answers) && answers.length <= GROUP_DRAFT_ANSWERS_MAX ? answers : null;
    if (!given || !given.every(InstanceSetup.#isDraftAnswer))
      return refusal("GROUP_DRAFT_ANSWERS_MALFORMED", localize("instance-setup.setup.draft_answers_malformed", "The answers are a list of at most {max_answers} {question, text}, each text at most {max_text} characters. Nothing was saved.", { max_answers: GROUP_DRAFT_ANSWERS_MAX, max_text: GROUP_DRAFT_ANSWER_MAX }));
    if (given.every((a) => !a.text.trim()))
      return refusal("GROUP_DRAFT_NO_ANSWERS", localize("instance-setup.setup.every_answer_is_empty_so", "every answer is empty, so there is nothing to draft from. Nothing was saved."));
    /* END DEC-49 REGION is-group-draft-answers */
    const unavailable = () => draftUnavailable(localize("instance-setup.setup.the_assistant_could_not_serve", "the assistant could not serve a draft of the team's description, so nothing was drafted and the fields are as they were."));
    const draftTurn = typeof turn === "function" ? turn : this.#deps.groupDraftTurn;
    if (typeof draftTurn !== "function") return unavailable();
    const account = served.account;
    const suggestions = !!(account && account.suggestions === true);
    /** @type {unknown} what the draft service sent, judged here */
    let got = null;
    try { got = await draftTurn({ answers: given.map((a) => ({ question: a.question, text: a.text })), account, holdings: suggestions }); }
    catch { got = null; }
    if (!got || typeof got !== "object") return unavailable();
    const told = given.map((a) => a.text);
    /* R65: the label names who asked by their handle, as R67's readings do (the id itself for the founder). */
    const askedBy = this.#nameOf(by);
    /** @type {readonly unknown[]} */
    const readLog = "readLog" in got && Array.isArray(got.readLog) ? got.readLog : [];
    /** @type {GroupDraft} */
    const out = { ok: true, withheld: [] };
    /** @type {readonly ["focus" | "purpose", number][]} */
    const fields = [["focus", GROUP_FOCUS_MAX], ["purpose", GROUP_PURPOSE_MAX]];
    for (const [field, max] of fields) {
      const said = InstanceSetup.#draftFieldOf(got, field);
      const text = typeof said === "string" ? said : "";
      const checked = checkDraft(text, { told, readLog, firsthand: false, suggestions, askedBy: by });
      if (!checked || checked.ok !== true) return draftRefused(checked);
      if ([...checked.text].length > max) return unavailable();
      out[field] = { text: checked.text, label: { kind: "machine", asked_by: askedBy } };
      out.withheld.push(...(checked.withheld || []).map((w) => ({ field, ...w })));
    }
    out.note = word("setup.note.draft_saved_until");
    return out;
  }
  /* R65: one of the request's answers is `{question, text}`, the text at most GROUP_DRAFT_ANSWER_MAX characters. */
  /** @param {unknown} a @returns {a is {question: string, text: string}} */
  static #isDraftAnswer(a) {
    return !!a && typeof a === "object" && "question" in a && typeof a.question === "string"
      && "text" in a && typeof a.text === "string" && [...a.text].length <= GROUP_DRAFT_ANSWER_MAX;
  }
  /* R65: the field of the draft service's answer, as sent. */
  /** @param {object} got @param {"focus" | "purpose"} field @returns {unknown} */
  static #draftFieldOf(got, field) {
    return field === "focus" ? ("focus" in got ? got.focus : undefined) : ("purpose" in got ? got.purpose : undefined);
  }

  /* Who someone is, by value, beside their id (R75): their handle, or the id itself for the founder. */
  /** @param {string} id @returns {string} */
  #nameOf(id) {
    try { const f = this.#membership().memberFacts?.(id); if (f && typeof f.handle === "string" && f.handle) return f.handle; }
    catch { /* the id stands */ }
    return id;
  }
  /** @param {unknown} id @returns {boolean} */
  #isAdmin(id) {
    try { return typeof id === "string" && !!id && this.#membership().isAdministrator(id) === true; } catch { return false; }
  }


  /* =====================================================================
   * THE TRANSLATION WORKSPACE IS `translations`' (R94; T50; N1084; K3696; R99). No delegate remains: the routes and the
   * plane's reading of a member's language are `translations`' own.
   * ===================================================================== */

  /* R94, R64: `memberLanguage` registered once with `translations` (its R11), at start, so the translations read the member's
     own language through it; a second registration is only `PROVIDER_DECLARED`, harmless. Answered in the start's report. */
  /** @returns {Translations} */
  #translationsSvc() {
    const me = this;
    /* `aiAccounts` is a getter: `translations` asks for it only when a draft reaches the keep-away gate. */
    return this.#deps.translations ?? translationsOf(this.#ctx, { record: this.#record(), membership: this.#membership(),
      get aiAccounts() { return me.#aiAccounts(); }, jurisdictions: this.#deps.jurisdictions, now: this.#deps.now });
  }
  #registerLanguage() {
    if (this.#languageRegistered) return this.#languageRegistered;
    try {
      const t = this.#translationsSvc();
      this.#languageRegistered = t.registerMemberLanguageRead((/** @type {{viewer?: unknown}} */ { viewer = null } = {}) => this.memberLanguage({ viewer }));
    } catch (e) { return { ok: false, detail: String(caughtReason(e)).slice(0, 200) }; }
    return this.#languageRegistered;
  }

  /* =====================================================================
   * UPDATES OF THE GROUP'S CIVICSMITH (R88–R91; T48; N1047; K3158, Bob's; DEC-226; K3189; `build/plan/draft-updates.md`).
   * Once a day, at a minute fixed once for the group from a random value it keeps, the group's Civicsmith asks for the
   * release notice at the one fixed public address, a plain GET that sends nothing about the group (R88). It stores a
   * notice only when `signatures` verifies it against the release keys, in its own namespace, as newer than the running
   * release (a downgrade and a replay are refused). Administrators read the notice (R89) and choose (R90): update,
   * not now, or skip with a reason. Nothing here installs anything and this module holds no credential that could
   * deploy code: the installer installs, with Cloudflare's consent (R91). Every table is append-only.
   * ===================================================================== */

  /**
   * R88: one run of the check as `updateCheckTick` answers it: its instant, its outcome (`found`, `none`, `unreachable`, or
   * the notice's refusal), and the version and detail when it has them.
   * @typedef {{at: string, outcome: string, version?: string, detail?: string}} UpdateCheckRun
   */
  /**
   * R88: what asking for the notice came to: the outcome, with the version and detail when it has them.
   * @typedef {{outcome: string, version?: string, detail?: string}} NoticeAsk
   */
  /**
   * A row of the module's own `release_notices`: a verified notice, exactly as signed (`security` 0 or 1, `notes` the
   * JSON text signed).
   * @typedef {{seq: number, version: string, date: string, manifest: string, security: number, notes: string,
   *            found_at: string}} NoticeRow
   */
  /** @import { ReleaseNotes } from "./sshsig.mjs" */
  /**
   * R89: a held notice as the reads answer it, its notes as signed.
   * @typedef {{version: string, date: string, security: boolean, notes: ReleaseNotes, signed: true, found_at: string}} NoticeOut
   */
  /**
   * A row of the module's own `update_decisions`.
   * @typedef {{version: string, kind: "start" | "later" | "skip", by_member: string, by_name: string | null, at: string,
   *            until_at: string | null, reason: string | null}} DecisionRow
   */
  /**
   * R90: an administrator's decision on a release, with who (id and name) and when; `until` set for `later`, `reason`
   * for `skip`.
   * @typedef {{version: string, kind: "start" | "later" | "skip", by: string, by_name: string, at: string, until: string | null,
   *            reason: string | null}} UpdateDecision
   */
  /**
   * R89: the release ready to install, with the latest decision on it or null.
   * @typedef {NoticeOut & {decision: UpdateDecision | null}} ReadyRelease
   */
  /**
   * R90: `UPDATE_NOT_READY`, naming the version the act asked for (null when none).
   * @typedef {SetupCodeRefusal & {version: string | null}} UpdateNotReady
   */
  /**
   * R89: the release running, when it was first seen, and the administrator whose `updatestart` chose it.
   * @typedef {{version: string, installed_at: string | null, allowed_by: string | null}} RunningRelease
   */

  /* The version this isolate runs: R17's `VERSION`, `0.0.0` when unset. */
  /** @returns {string} */
  #runningVersion() { return String(this.#env.VERSION || "0.0.0"); }

  /* R88: the group's minute of the day (UTC, 0 to 1439), drawn once at random and kept; never computed from the slug or
     anything sent. Uniform: a draw past the last whole multiple of 1440 is drawn again. */
  /** @returns {number} */
  #checkMinute() {
    const held = /** @type {{minute: number} | null} the row of its own `update_check_slot` */ (this.#one(`SELECT minute FROM update_check_slot WHERE id = 1`));
    if (held) return held.minute;
    /** @type {number | null} */
    let minute = null;
    if (typeof this.#deps.drawMinute === "function") {
      const d = Number(this.#deps.drawMinute());
      minute = Number.isInteger(d) && d >= 0 && d < 1440 ? d : null;
    }
    const buf = new Uint32Array(1);
    const limit = Math.floor(2 ** 32 / 1440) * 1440;
    while (minute === null) { crypto.getRandomValues(buf); const x = buf[0]; if (x !== undefined && x < limit) minute = x % 1440; }
    this.#db().exec(`INSERT INTO update_check_slot (id, minute, drawn_at) VALUES (1, ?, ?) ON CONFLICT(id) DO NOTHING`,
                   minute, this.#iso());
    return /** @type {{minute: number}} the row of its own `update_check_slot`, held or just written */ (this.#one(`SELECT minute FROM update_check_slot WHERE id = 1`)).minute;
  }

  /** R88, the scheduler consumer's `due` and `wake`: the instant of the group's next daily check, the first of its
   *  minute of the day after the latest check (after the draw, before any check). Never null.
   *  @returns {number} milliseconds since the epoch */
  updateCheckWake() {
    const minute = this.#checkMinute();
    const last = /** @type {{at: string} | null} the latest row of its own `update_checks` */ (this.#one(`SELECT at FROM update_checks ORDER BY seq DESC LIMIT 1`));
    const drawn = /** @type {{drawn_at: string}} the row of its own `update_check_slot`, drawn just above */ (this.#one(`SELECT drawn_at FROM update_check_slot WHERE id = 1`));
    const from = Date.parse(last ? last.at : drawn.drawn_at);
    let t = Math.floor(from / UPDATE_CHECK_EVERY_MS) * UPDATE_CHECK_EVERY_MS + minute * 60_000;
    if (t <= from) t += UPDATE_CHECK_EVERY_MS;
    return t;
  }

  /** R88, R92 (T50; N1113), the consumer's `tick`: one check at the alarm's `now` (milliseconds), answered under the
   *  consumer's key. A failed or tampered fetch stores no notice and raises no item; the next day's run tries again.
   *  @param {number} [now] the alarm's instant, milliseconds since the epoch
   *  @returns {Promise<{updatecheck: UpdateCheckRun}>} */
  async updateCheckTick(now) { return { updatecheck: await this.#runUpdateCheck(now) }; }

  /* R92: the check's recorded instant is the alarm's `now` when one is handed in, else a read of the clock. */
  /** @param {number} [now] @returns {Promise<UpdateCheckRun>} */
  async #runUpdateCheck(now) {
    const at = typeof now === "number" && Number.isFinite(now) ? new Date(now).toISOString() : this.#iso();
    /** @type {NoticeAsk} */
    let got;
    try { got = await this.#askNotice(); }
    catch (e) { got = { outcome: "unreachable", detail: localize("instance-setup.setup.check_did_not_complete", "The check did not complete ({why}).", { why: String(caughtReason(e)).slice(0, 160) }) }; }
    this.#db().exec(`INSERT INTO update_checks (at, outcome, version, detail) VALUES (?, ?, ?, ?)`,
                   at, got.outcome, got.version ?? null, got.detail ? String(got.detail).slice(0, 300) : null);
    return { at, outcome: got.outcome, ...(got.version ? { version: got.version } : {}), ...(got.detail ? { detail: got.detail } : {}) };
  }

  /* R88: ask for the notice and judge it: `{outcome, version?, detail?}`. The request is a GET of the fixed address with
     an `accept` and a fixed `user-agent` and nothing else, no redirect followed, at most 64 KiB read; the notice is
     stored only when `signatures.verifyReleaseNotice` says `ok` (R48) and it is newer than any notice already held. */
  /** @returns {Promise<NoticeAsk>} */
  async #askNotice() {
    const running = this.#runningVersion();
    const host = new URL(RELEASE_NOTICE_ADDRESS).host;
    /** @type {AdmitAnswer | {admitted: false, reason: string}} */
    let g;
    try { g = this.#governor().governorAdmit({ host }); }
    catch (e) { g = { admitted: false, reason: localize("instance-setup.setup.the_governor_did_not_answer_2", "the governor did not answer ({reason})", { reason: String(String(caughtReason(e)).slice(0, 120)) }) }; }
    if (!g || !g.admitted)
      return { outcome: "unreachable", detail: word("instance-setup.updates.detail.held", { host, reason: String(g && g.reason) }) };
    if (g.wait_ms) await this.#sleep(g.wait_ms);
    /** @type {Response | null} */
    let res = null;
    try {
      res = await this.#fetch(RELEASE_NOTICE_ADDRESS, { method: "GET", redirect: "manual",
        headers: { accept: "application/json", "user-agent": UPDATE_CHECK_USER_AGENT } });
    } catch { res = null; }
    if (!res) return { outcome: "unreachable", detail: word("instance-setup.updates.detail.not_fetched") };
    const status = res.status;
    try { this.#governor().governorReport({ host, status }); } catch { /* an unrecorded outcome is not a verdict */ }
    if (!(status >= 200 && status < 300))
      return { outcome: "unreachable", detail: status >= 300 && status < 400
        ? word("instance-setup.updates.detail.redirected", { status }) : word("instance-setup.updates.detail.answered", { status }) };
    const read = await boundedBytes(res, RELEASE_NOTICE_MAX_BYTES);
    if (read.over) return { outcome: "MALFORMED", detail: word("instance-setup.updates.detail.too_big", { bytes: RELEASE_NOTICE_MAX_BYTES }) };
    /** @type {{readonly [field: string]: unknown} | null} */
    let f = null;
    try { f = /** @type {{readonly [field: string]: unknown} | null} the notice as fetched, from outside the product, judged below */ (JSON.parse(new TextDecoder().decode(read.bytes))); } catch { f = null; }
    if (!f || typeof f !== "object" || Array.isArray(f)) return { outcome: "MALFORMED", detail: word("instance-setup.updates.detail.not_object") };
    if (typeof f.sig !== "string" || !f.sig) return { outcome: "MALFORMED", detail: word("instance-setup.updates.detail.no_signature") };
    const v = await verifyReleaseNotice({ version: f.version, date: f.date, manifest: f.manifest, security: f.security, notes: f.notes },
                                        f.sig, running, this.#deps.releaseKeys ?? RELEASE_KEYS);
    if (!v.ok) {
      /* the release the feed names is the one running: nothing newer, which is the steady state; an older one is a replay */
      if (v.reason === "NOT_NEWER" && v.version === v.running)
        return { outcome: "none", version: v.version, detail: word("instance-setup.updates.detail.up_to_date") };
      return { outcome: String(v.reason), ...("version" in v && typeof v.version === "string" ? { version: v.version } : {}),
               detail: v.reason === "MALFORMED" ? word("instance-setup.updates.detail.malformed", { field: String(v.field ?? "notice").slice(0, 40) })
                 : v.reason === "NOT_NEWER" ? word("instance-setup.updates.detail.older_than_running", { running: String(v.running) }) : String(("detail" in v ? v.detail : undefined) ?? v.reason).slice(0, 160) };
    }
    const n = v.notice;
    const held = this.#noticeRows()[0] ?? null;
    if (held) {
      const c = cmpVersion(n.version, held.version);
      if (c === 0) return { outcome: "none", version: n.version, detail: word("instance-setup.updates.detail.already_held") };
      if (c < 0) return { outcome: "NOT_NEWER", version: n.version, detail: word("instance-setup.updates.detail.older_than_held", { held: String(held.version) }) };
    }
    this.#db().exec(`INSERT INTO release_notices (version, date, manifest, security, notes, sig, found_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                   n.version, n.date, n.manifest, n.security ? 1 : 0, JSON.stringify(n.notes), f.sig, this.#iso());
    return { outcome: "found", version: n.version };
  }

  /* R88: at each start, when the version running differs from the last recorded, the release now running is recorded
     with the instant it was first seen. */
  /** The release running at a start: already the last recorded, or recorded now with the instant it was first seen.
   *  @typedef {{recorded: false, version: string} | {recorded: true, version: string, first_seen_at: string}} RunningRecord */
  /** @returns {RunningRecord} */
  #recordRunning() {
    const version = this.#runningVersion();
    const last = /** @type {{version: string} | null} the latest row of its own `running_releases` */ (this.#one(`SELECT version FROM running_releases ORDER BY seq DESC LIMIT 1`));
    if (last && last.version === version) return { recorded: false, version };
    const at = this.#iso();
    this.#db().exec(`INSERT INTO running_releases (version, first_seen_at) VALUES (?, ?)`, version, at);
    return { recorded: true, version, first_seen_at: at };
  }

  /* The notices held, newest release first. */
  /** @returns {NoticeRow[]} */
  #noticeRows() {
    return /** @type {NoticeRow[]} rows of its own `release_notices` */ (this.#rows(`SELECT seq, version, date, manifest, security, notes, found_at FROM release_notices ORDER BY seq`))
      .sort((a, b) => cmpVersion(b.version, a.version) || b.seq - a.seq);
  }
  /** @param {NoticeRow} r @returns {NoticeOut} */
  #noticeOut(r) {
    return { version: r.version, date: r.date, security: r.security === 1, notes: /** @type {ReleaseNotes} the notes it stored itself, as signed */ (JSON.parse(r.notes)), signed: true, found_at: r.found_at };
  }
  /* A release's decisions, oldest first. */
  /** @param {string} version @returns {UpdateDecision[]} */
  #decisionsOf(version) {
    return /** @type {DecisionRow[]} rows of its own `update_decisions` */ (this.#rows(`SELECT version, kind, by_member, by_name, at, until_at, reason FROM update_decisions WHERE version = ? ORDER BY seq`, version))
      .map((d) => ({ version: d.version, kind: d.kind, by: d.by_member, by_name: d.by_name ?? d.by_member, at: d.at,
                     until: d.until_at ?? null, reason: d.reason ?? null }));
  }
  /* The newest release held, when it is newer than the running one and not skipped: the one ready to install (R89). A
     skip is final; a release an administrator has chosen to start stays ready until it is the one running. */
  /** @returns {NoticeRow | null} */
  #readyNotice() {
    const newest = this.#noticeRows()[0] ?? null;
    if (!newest || cmpVersion(newest.version, this.#runningVersion()) <= 0) return null;
    return this.#decisionsOf(newest.version).some((d) => d.kind === "skip") ? null : newest;
  }
  /* R89: the ready release as both reads answer it: the notice, and `decision`, the latest decision on it or null. */
  /** @param {NoticeRow} row @returns {ReadyRelease} */
  #readyOut(row) {
    const ds = this.#decisionsOf(row.version);
    return { ...this.#noticeOut(row), decision: ds.length ? ds[ds.length - 1] ?? null : null };
  }
  /* R89: the version running, when it was first seen, and the administrator whose `updatestart` chose it. */
  /** @returns {RunningRelease} */
  #runningOut() {
    const version = this.#runningVersion();
    const seen = /** @type {{first_seen_at: string} | null} a row of its own `running_releases` */ (this.#one(`SELECT first_seen_at FROM running_releases WHERE version = ? ORDER BY seq DESC LIMIT 1`, version));
    const by = /** @type {{by_member: string, by_name: string | null} | null} a row of its own `update_decisions` */ (this.#one(`SELECT by_member, by_name FROM update_decisions WHERE version = ? AND kind = 'start' ORDER BY seq DESC LIMIT 1`, version));
    return { version, installed_at: seen ? seen.first_seen_at : null, allowed_by: by ? by.by_name ?? by.by_member : null };
  }
  /* R106: the release the copy was set up with, the oldest `running_releases` records (R88's first sighting), or null. */
  /** @returns {{version: string, installed_at: string} | null} */
  #setupOut() {
    const first = /** @type {{version: string, first_seen_at: string} | null} the first row of its own `running_releases` */ (this.#one(`SELECT version, first_seen_at FROM running_releases ORDER BY seq ASC LIMIT 1`));
    return first ? { version: first.version, installed_at: first.first_seen_at } : null;
  }
  /** R95 (T51; N1239; K3777): what this copy already holds, as the seven flat scalars `op=bootstrap` states to a
   *  credentialed caller (the door's to ask, `bootstrapReport`). The team's name as its members read it (R10); the instant
   *  the running release was first seen (R88); the newest activity of any session held (`credentials` R65); and the
   *  copy's own projects, documents, published case editions and active members, each taken whole, never through a
   *  viewer's sight. A fact that cannot be read now is `null`, never omitted and never `0`; no value names a member,
   *  handle or role, and none is nested. Writes nothing; never throws. */
  /** R105 (fix round 10, K5170; extraction R110): each migration's counts, read only, as extraction states them. The Worker's
   *  `selftest` asks this through the store's route, for an administrator; the store is the only place extraction is held. */
  /* Its answer is extraction's `migrationCounts`', which extraction does not state yet: left unstated until it does. */
  selftestMigrations() { return extractionOf(this.#ctx).migrationCounts(); }

  /**
   * R103, R104: what `bootstrapFacts` answers beside the facts: the viewer's own language and the words' stamp (when a
   * viewer is named) and the fleet's parts the object keeps (when asked).
   * @typedef {{language?: string | null, words_version?: string | null, kept_parts?: KeptFleetParts | null}} BootstrapOwn
   */
  /**
   * R95: the seven flat facts, each null when it cannot be read now.
   * @typedef {{team_name: string | null, installed_at: string | null, last_used_at: string | null,
   *            count_projects: number | null, count_documents: number | null, count_published: number | null,
   *            count_members: number | null}} BootstrapCounts
   */
  /**
   * R104: the fleet's parts the object keeps, by the three flat keys, with their age by the object's clock.
   * @typedef {{readonly [part: string]: boolean | number | null, readonly age_ms: number}} KeptFleetParts
   */

  /** R95, R103, R104, op=bootstrapfacts.
   *  @param {{facts?: boolean, viewer?: unknown, parts?: boolean}} [args] `facts` false: only the viewer's and the parts;
   *  `viewer` the stamp; `parts` true: the kept parts too
   *  @returns {BootstrapOwn | (BootstrapOwn & BootstrapCounts)} */
  bootstrapFacts({ facts = true, viewer = null, parts = false } = {}) {
    /** @param {() => unknown} f @returns {unknown} */
    const read = (f) => { try { return f(); } catch { return null; } };
    /** @param {() => unknown} f @returns {string | null} */
    const text = (f) => { const v = read(f); return typeof v === "string" && v ? v : null; };
    /** @param {() => unknown} f @returns {number | null} */
    const count = (f) => { const n = read(f); return typeof n === "number" && Number.isInteger(n) && n >= 0 ? n : null; };
    /* R103: a signed-in viewer's own screen language (R64) and the stamp of the team's adoptions (`translations` R20), in the
       same answer so `bootstrap` makes one hop for both; a stamp that cannot be read is `null`, never guessed. */
    /** @type {BootstrapOwn} */
    const own = {};
    if (viewer) { own.language = text(() => this.memberLanguage({ viewer }).language);
                  own.words_version = text(() => this.#translationsSvc().wordsVersion()); }
    /* R104 (G118b): the fleet's parts the object keeps, in the same visit, only when asked; the default answer is unchanged. */
    if (parts) own.kept_parts = this.keptFleetParts();
    if (!facts) return own;
    return {
      ...own,
      team_name: text(() => this.groupIdentityPublic().display_name),
      installed_at: text(() => this.#runningOut().installed_at),
      last_used_at: text(() => this.#credentials().lastActivity()),
      count_projects: count(() => this.#countProjects()),
      count_documents: count(() => (this.#deps.provenance ?? provenanceOf(this.#ctx)).counts(null).register),
      count_published: count(() => { const pr = this.#publicRead(); const l = pr ? pr.publishedList() : null; return l && Array.isArray(l.cases) ? l.cases.length : null; }),
      count_members: count(() => { const l = this.#membership().memberList({ administer: false });
        return Array.isArray(l && l.members) ? l.members.filter((x) => x && x.status === "active").length : null; }),
    };
  }
  /** R104 (fix round 9, G118b; K4853): the fleet's parts, kept for every isolate. The isolate that asked the fleet tells the object
   *  (`keepFleetParts`), by the three flat keys; the object keeps them with its own time, in memory (a restart loses them, and the
   *  next call asks the fleet once). `keptFleetParts` answers them with their age by the object's clock, or `null` when none is
   *  kept or they are past `PARTS_KEPT_MS`. Neither writes the record, throws, or answers any key but the three and the age.
   *  @returns {KeptFleetParts | null} */
  keptFleetParts() {
    const k = this.#fleetKept;
    if (!k) return null;
    const age = this.#now() - k.at;
    return age >= 0 && age < PARTS_KEPT_MS ? { ...k.parts, age_ms: age } : null;
  }
  /** R104: the object keeps the parts an isolate tells it, the three flat keys, or refuses anything else.
   *  @param {unknown} parts the request's `keep`
   *  @returns {{ok: false, reason: "PARTS_NOT_KEPT"} | {ok: true, reason?: undefined}} */
  keepFleetParts(parts) {
    const flat = flatParts(parts);
    if (!flat) return { ok: false, reason: "PARTS_NOT_KEPT" };
    this.#fleetKept = { at: this.#now(), parts: flat };
    return { ok: true };
  }
  /* R95: every project the record holds, paged whole through record-core's `listByType`. */
  /** @returns {number | null} */
  #countProjects() {
    const record = this.#record();
    let n = 0, after = "";
    for (;;) {
      const page = record.listByType({ type: "project", after, limit: 200 });
      if (!page || !Array.isArray(page.ids)) return null;
      n += page.ids.length;
      if (!page.ids.length || !page.cursor) return n;
      after = page.cursor;
    }
  }

  /** @param {string} what @param {unknown} e the value caught @returns {StoreDidNotAnswer} */
  #updateSilence(what, e) {
    return { ok: false, reason: "STORE_DID_NOT_ANSWER", code: "STORE_DID_NOT_ANSWER",
             detail: localize("instance-setup.setup.what_could_not_be_read", "{what} could not be read ({reason}), so it is not known.", { what: String(what), reason: String(String(caughtReason(e)).slice(0, 160)) }) };
  }

  /**
   * R89: an earlier release as Settings › Updates lists it: skipped (with who, when and why), installed or passed over
   * (when it was first seen running and who chose it), or replaced by the newest held.
   * @typedef {{version: string, date: string, security: boolean, skipped_at: string, skipped_by: string, reason: string | null}
   *         | {version: string, date: string, security: boolean, installed_at: string | null, allowed_by: string | null}
   *         | {version: string, date: string, security: boolean, replaced_by: string}} EarlierRelease
   */
  /**
   * R89: what `updateNotice` answers an administrator.
   * @typedef {{ok: true, running: RunningRelease, setup: {version: string, installed_at: string} | null,
   *            last_check: {at: string, outcome: string} | null, ready: ReadyRelease | null, earlier: EarlierRelease[],
   *            earlier_limit: number, earlier_truncated: boolean,
   *            holder: {holders: string, note: string | null, recorded_by: unknown, at: string} | null,
   *            viewer_holds: boolean | null}} UpdateNotice
   */

  /** R89, op=updatenotice: to an administrator only (`NOT_AN_ADMIN`, a machine included), what Settings › Updates draws:
   *  `running`, `last_check`, `ready` (with `decision`, the latest on it, or null), `earlier` (newest first, at most 50),
   *  `holder` (who holds the hosting account, as `membership.hostingAccess` records it) and `viewer_holds`. A store that
   *  does not answer is the store's silence (R43). Writes nothing; never throws.
   *  @param {{viewer?: unknown}} [args] `viewer` the stamp
   *  @returns {UpdateNotice | RowRefusal | StoreDidNotAnswer} */
  updateNotice({ viewer = null } = {}) {
    const who = typeof viewer === "string" ? viewer.trim() : "";
    if (!who || isMachineIdentity(who) || !this.#isAdmin(who))
      return notAnAdmin(viewer ?? null, localize("instance-setup.setup.what_reading_updates", "reading the updates of your team's Civicsmith"));
    try {
      const running = this.#runningOut();
      const last = /** @type {{at: string, outcome: string} | null} the latest row of its own `update_checks` */ (this.#one(`SELECT at, outcome FROM update_checks ORDER BY seq DESC LIMIT 1`));
      const readyRow = this.#readyNotice();
      const ready = readyRow ? this.#readyOut(readyRow) : null;
      const newest = this.#noticeRows();
      const rest = newest.filter((r) => !readyRow || r.version !== readyRow.version);
      /** @type {EarlierRelease[]} */
      const earlier = rest.slice(0, UPDATE_EARLIER_MAX).map((r) => {
        const ds = this.#decisionsOf(r.version);
        const base = { version: r.version, date: r.date, security: r.security === 1 };
        const skip = ds.find((d) => d.kind === "skip");
        if (skip) return { ...base, skipped_at: skip.at, skipped_by: skip.by_name, reason: skip.reason };
        if (cmpVersion(r.version, running.version) <= 0) {
          const seen = /** @type {{first_seen_at: string} | null} a row of its own `running_releases` */ (this.#one(`SELECT first_seen_at FROM running_releases WHERE version = ? ORDER BY seq DESC LIMIT 1`, r.version));
          const start = [...ds].reverse().find((d) => d.kind === "start");
          return { ...base, installed_at: seen ? seen.first_seen_at : null, allowed_by: start ? start.by_name : null };
        }
        /* `r` is one of `newest`, so its first is there */
        return { ...base, replaced_by: (newest[0] ?? r).version };
      });
      /** @type {{holders: string, note: string | null, recorded_by: unknown, at: string} | null} */
      let holder = null;
      /** @type {boolean | null} */
      let viewerHolds = null;
      try {
        const h = this.#membership().hostingAccess({ limit: 1 });
        if (h && h.ok === true) {
          holder = h.recorded && h.current ? { holders: h.current.holders, note: h.current.note ?? null,
                                               recorded_by: h.current.recorded_by, at: h.current.at } : null;
          viewerHolds = holder ? this.#namesMember(holder.holders, who) : false;
        }
      } catch { holder = null; viewerHolds = null; }
      return { ok: true, running, setup: this.#setupOut(), last_check: last ? { at: last.at, outcome: last.outcome } : null, ready, earlier,
               earlier_limit: UPDATE_EARLIER_MAX, earlier_truncated: rest.length > UPDATE_EARLIER_MAX, holder, viewer_holds: viewerHolds };
    } catch (e) { return this.#updateSilence(localize("instance-setup.setup.what_the_updates", "the updates of your team's Civicsmith"), e); }
  }

  /* R89: whether the text a group recorded as who holds the hosting account names `id`, by the member's id or handle as a
     whole word (the record is free text, so this is the one exact reading it allows). */
  /** @param {unknown} text the record's holders @param {string} id @returns {boolean} */
  #namesMember(text, id) {
    const words = new Set(String(text ?? "").toLowerCase().split(/[^\p{L}\p{N}_:.-]+/u).filter(Boolean));
    return [id, this.#nameOf(id)].some((x) => typeof x === "string" && x && words.has(x.toLowerCase()));
  }

  /** R89, in-process, for `machinery-producers` R12 through the plane's composition: `{ok, running, ready, decisions}`
   *  for the newest release ready to install, naming no viewer: `ready` as `updateNotice` answers it (with `decision`),
   *  `decisions` every decision on it oldest first, each `{version, kind, by, by_name, at, until, reason}` (`ready: null`
   *  and `decisions: []` when none). A store
   *  that does not answer is the store's silence (R43). Writes nothing; never throws.
   *  @returns {{ok: true, running: RunningRelease, ready: ReadyRelease | null, decisions: UpdateDecision[]} | StoreDidNotAnswer} */
  updateNoticeState() {
    try {
      const readyRow = this.#readyNotice();
      return { ok: true, running: this.#runningOut(), ready: readyRow ? this.#readyOut(readyRow) : null,
               decisions: readyRow ? this.#decisionsOf(readyRow.version) : [] };
    } catch (e) { return this.#updateSilence(localize("instance-setup.setup.what_the_updates", "the updates of your team's Civicsmith"), e); }
  }

  /* R90: an update act is an administrator's (`by` the control plane's stamp, R29): `{who}`, or `NOT_AN_ADMIN` first, a
     machine included. */
  /** @param {unknown} by the stamp @param {string} what the act, for the refusal
   *  @returns {{refused: RowRefusal, who?: undefined} | {who: string, refused?: undefined}} */
  #updateActor(by, what) {
    const who = typeof by === "string" ? by.trim() : "";
    if (!who || isMachineIdentity(who) || !this.#isAdmin(who)) return { refused: notAnAdmin(by ?? null, what) };
    return { who };
  }
  /* R90: the release an act names must be the one ready to install (R89), else `UPDATE_NOT_READY`. */
  /** @param {unknown} version the request's
   *  @returns {{refused: UpdateNotReady, ready?: undefined} | {ready: NoticeRow, refused?: undefined}} */
  #updateReady(version) {
    const v = typeof version === "string" ? version.trim() : "";
    const ready = this.#readyNotice();
    /* DEC-49 REGION is-update-ready */
    if (!ready || !v || ready.version !== v)
      return { refused: refusal("UPDATE_NOT_READY", !ready
          ? localize("instance-setup.setup.update_none_ready", "No release is ready to install. Nothing was recorded.")
          : v ? localize("instance-setup.setup.update_not_the_ready_one", "'{version}' is not the release ready to install, which is {ready}. Nothing was recorded.", { version: v.slice(0, 40), ready: ready.version })
          : localize("instance-setup.setup.update_no_version", "The request names no version, and a release is decided by its version. The release ready to install is {ready}. Nothing was recorded.", { ready: ready.version }),
        { version: v || null }) };
    /* END DEC-49 REGION is-update-ready */
    return { ready };
  }
  /** @param {string} version @param {"start" | "later" | "skip"} kind @param {string} who
   *  @param {{until?: string | null, reason?: string | null}} [also] `until` for `later`, `reason` for `skip`
   *  @returns {string} the instant recorded */
  #decide(version, kind, who, { until = null, reason = null } = {}) {
    const at = this.#iso();
    this.#db().exec(`INSERT INTO update_decisions (version, kind, by_member, by_name, at, until_at, reason) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                   version, kind, who, this.#nameOf(who), at, until, reason);
    return at;
  }

  /** `updateStart`'s argument: the version asked, and the stamp. @typedef {{version?: unknown, by?: unknown}} UpdateStartArgs */
  /** R90, op=updatestart: an administrator chooses to update to the release ready, and gets the installer's update page
   *  set to that release and no other. Nothing is installed by this act, which carries no credential, slug or member.
   *  @param {UpdateStartArgs} [args] the request's `version`, `by` the stamp
   *  @returns {{ok: true, version: string, kind: "start", by: string, at: string, address: string, note: string}
   *            | RowRefusal | UpdateNotReady} */
  updateStart({ version = null, by = null } = {}) {
    const a = this.#updateActor(by, localize("instance-setup.setup.what_choosing_update", "choosing to update your team's Civicsmith"));
    if (a.refused) return a.refused;
    const r = this.#updateReady(version);
    if (r.refused) return r.refused;
    const at = this.#decide(r.ready.version, "start", a.who);
    return { ok: true, version: r.ready.version, kind: "start", by: a.who, at,
             address: `${INSTALLER_UPDATE_ADDRESS}?version=${encodeURIComponent(r.ready.version)}`,
             note: word("setup.note.installed_whoever_holds") };
  }

  /** `updateLater`'s argument: the version asked, and the stamp. @typedef {{version?: unknown, by?: unknown}} UpdateLaterArgs */
  /** R90, op=updatelater: an administrator sets the release ready aside: for 14 days, or, for a security release, until
   *  the start of the next local day (`civil-time`, the profile's zone, else UTC). A newer release replaces it at once.
   *  @param {UpdateLaterArgs} [args] the request's `version`, `by` the stamp
   *  @returns {{ok: true, version: string, kind: "later", by: string, at: string, until: string, zone?: string}
   *            | RowRefusal | UpdateNotReady} */
  updateLater({ version = null, by = null } = {}) {
    const a = this.#updateActor(by, localize("instance-setup.setup.what_setting_aside_update", "setting aside an update of your team's Civicsmith"));
    if (a.refused) return a.refused;
    const r = this.#updateReady(version);
    if (r.refused) return r.refused;
    const now = this.#instant();
    /** @type {string} */
    let until;
    /** @type {string | null} */
    let zone = null;
    if (r.ready.security === 1) ({ until, zone } = this.#nextLocalDay(now));
    else until = new Date(now + UPDATE_LATER_DAYS * 86_400_000).toISOString();
    const at = this.#decide(r.ready.version, "later", a.who, { until });
    return { ok: true, version: r.ready.version, kind: "later", by: a.who, at, until, ...(zone ? { zone } : {}) };
  }
  /* R90: the start of the next local day after `nowMs` in the first active profile's zone, UTC when none states one. */
  /** @param {number} nowMs @returns {{until: string, zone: string}} */
  #nextLocalDay(nowMs) {
    const iso = `${new Date(nowMs).toISOString().slice(0, 19)}Z`;
    /* K5292 (jurisdictions R98): the team's governing zone first, then each active profile's own */
    const rec = this.#record();
    /** @type {string | null} */
    let team = null;
    try { team = governingZone(rec.getSetting("jurisdiction_profiles"), rec.getSetting("team_time_zone")); } catch { team = null; }
    const zones = [...(team ? [team] : []), ...this.#activeProfiles().flatMap(({ p }) => { const z = zoneOf(p); return z ? [z] : []; }), "UTC"];
    for (const zone of zones) {
      const day = localDay(iso, zone);
      if (typeof day !== "string") continue;
      const next = new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
      const b = dayBounds({ value: next, precision: "day", zone });
      if (b && "earliest" in b && typeof b.earliest === "string") return { until: b.earliest, zone };
    }
    return { until: new Date(nowMs + 86_400_000).toISOString(), zone: "UTC" };
  }

  /** `updateSkip`'s argument: the version and reason asked, and the stamp. @typedef {{version?: unknown, reason?: unknown, by?: unknown}} UpdateSkipArgs */
  /** R90, op=updateskip: an administrator skips the release ready, with a reason (1 to 1,000 characters on one line):
   *  recorded with who and when and never erased; the release is never ready again, and the next one is offered.
   *  @param {UpdateSkipArgs} [args] the request's `version` and `reason`, `by` the stamp
   *  @returns {{ok: true, version: string, kind: "skip", by: string, at: string, reason: string}
   *            | RowRefusal | UpdateNotReady | (SetupCodeRefusal & {version: string})} */
  updateSkip({ version = null, reason = null, by = null } = {}) {
    const a = this.#updateActor(by, localize("instance-setup.setup.what_skipping_update", "skipping an update of your team's Civicsmith"));
    if (a.refused) return a.refused;
    const r = this.#updateReady(version);
    if (r.refused) return r.refused;
    const why = typeof reason === "string" ? reason.trim() : "";
    /* DEC-49 REGION is-update-skip */
    if (!why || [...why].length > UPDATE_SKIP_REASON_MAX || !oneLine(why))
      return refusal("UPDATE_SKIP_NO_REASON", typeof reason !== "string" || !why
          ? localize("instance-setup.setup.skip_no_reason", "No reason was given. A release is skipped with a reason of one line of 1 to {max} characters. Nothing was recorded.", { max: UPDATE_SKIP_REASON_MAX })
          : oneLine(why) ? localize("instance-setup.setup.skip_reason_too_long", "A reason of {chars} characters is not one line of 1 to {max} characters, and a release is skipped with one. Nothing was recorded.", { chars: [...why].length, max: UPDATE_SKIP_REASON_MAX })
          : localize("instance-setup.setup.skip_reason_many_lines", "A reason of {chars} characters over more than one line is not one line of 1 to {max} characters, and a release is skipped with one. Nothing was recorded.", { chars: [...why].length, max: UPDATE_SKIP_REASON_MAX }),
        { version: r.ready.version });
    /* END DEC-49 REGION is-update-skip */
    const at = this.#decide(r.ready.version, "skip", a.who, { reason: why });
    return { ok: true, version: r.ready.version, kind: "skip", by: a.who, at, reason: why };
  }

  /* =====================================================================
   * THE INSTANCE'S OWN LIMITS (K98; R33–R40). What runs here COST, measured, and where the CPU ceiling lies, found
   * by walking into it. They are measurements of the runtime, not of the corpus (R41).
   * ===================================================================== */

  /**
   * A row of the module's own `runtime_observations`: one metric's peak, last, count and total, in its unit.
   * @typedef {{metric: string, peak_ms: number, peak_at: string, peak_detail: string | null, last_ms: number, last_at: string,
   *            samples: number, total_ms: number, unit: string | null}} ObservationRow
   */
  /**
   * R33: what `recordRuntimeObservation` answers: the metric as it now stands, or `recorded: false` for an observation
   * not recorded (malformed, or the store did not take it).
   * @typedef {{recorded: false}
   *         | {metric: string, peak_ms: number, last_ms: number, samples: number, new_peak: boolean}} ObservationRecorded
   */
  /**
   * R34: one metric as `runtimeObservations` answers it, a time's also under its `_ms` names.
   * @typedef {{metric: string, unit: string, peak: number, peak_at: string, peak_detail: string | null, last: number,
   *            last_at: string, samples: number, total: number, mean: number | null, peak_ms?: number, last_ms?: number,
   *            total_ms?: number, mean_ms?: number | null}} RuntimeMetric
   */
  /**
   * A row of the module's own `cpu_probe_runs`.
   * @typedef {{run: string, started_at: string, iterations: number | null, budget_ms: number | null, ended_at: string | null,
   *            reason: string | null, completed: number | null, elapsed_ms: number | null}} ProbeRunRow
   */
  /**
   * R35: one completed step of a probe run, as `cpuProbeState` answers it.
   * @typedef {{step: number, elapsed_ms: number, iterations: number, at: string}} ProbeStep
   */
  /**
   * R36, R40: one probe run as `cpuProbeState` answers it: its steps, whether it returned (null: no start was recorded),
   * its end when it returned, and, when it was cut off, the bracket its ceiling lies in.
   * @typedef {{run: string, started_at: string, iterations: number | null, budget_ms: number | null, steps: ProbeStep[],
   *            returned: boolean | null,
   *            ended?: {at: string, completed: number | null, elapsed_ms: number | null, reason: string | null},
   *            bracket?: {last_completed_step: number, above_ms: number, next_step: number}}} ProbeRun
   */
  /**
   * R36, R40: what `cpuProbeState` answers.
   * @typedef {{steps: number, highest_completed: number, elapsed_at_highest_ms: number, rows: (ProbeStep & {run: string})[],
   *            runs: ProbeRun[], note: string}} CpuProbeState
   */
  /**
   * R40: what the probe's start and end answer: the run recorded, or `recorded: false` for a call that names no run.
   * @typedef {{recorded: false, run?: undefined} | {run: string, recorded: true}} ProbeRunRecorded
   */

  /** R33: record what a run cost. The peak is kept beside the last because the peak is the run that will die first
   *  and a mean would hide it. `unit` is the metric's (R34), fixed by its first observation. Never throws.
   *  @param {{metric?: unknown, ms?: unknown, detail?: string | null, at?: string | null, unit?: unknown}} [obs] the
   *  observation as `capture`'s `compute` hands it on
   *  @returns {ObservationRecorded} */
  recordRuntimeObservation({ metric, ms, detail = null, at = null, unit = null } = {}) {
    try {
      if (typeof metric !== "string" || !metric || typeof ms !== "number" || !Number.isFinite(ms)) return { recorded: false };
      const now = at || stampInstant("second", this.#now());
      const cur = /** @type {ObservationRow | null} a row of its own `runtime_observations` */ (this.#one(`SELECT * FROM runtime_observations WHERE metric = ?`, metric));
      if (!cur) {
        this.#db().exec(
          `INSERT INTO runtime_observations (metric, peak_ms, peak_at, peak_detail, last_ms, last_at, samples, total_ms, unit)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`, metric, ms, now, detail, ms, now, ms,
          typeof unit === "string" && unit ? unit : unitOfMetric(metric));
        return { metric, peak_ms: ms, last_ms: ms, samples: 1, new_peak: true };
      }
      const isPeak = ms > cur.peak_ms;
      this.#db().exec(
        `UPDATE runtime_observations SET last_ms = ?, last_at = ?, samples = samples + 1, total_ms = total_ms + ?
         ${isPeak ? ", peak_ms = ?, peak_at = ?, peak_detail = ?" : ""} WHERE metric = ?`,
        ...(isPeak ? [ms, now, ms, ms, now, detail, metric] : [ms, now, ms, metric]));
      return { metric, peak_ms: isPeak ? ms : cur.peak_ms, last_ms: ms, samples: cur.samples + 1, new_peak: isPeak };
    } catch { return { recorded: false }; }
  }

  /** R34: every metric in name order, each with the unit it was recorded in. A time is also given under its `_ms`
   *  names; a count of work never is, so a count is never described as a time.
   *  @returns {{metrics: RuntimeMetric[], note: string}} */
  runtimeObservations() {
    /** @type {RuntimeMetric[]} */
    const metrics = /** @type {ObservationRow[]} rows of its own `runtime_observations` */ (this.#rows(`SELECT * FROM runtime_observations ORDER BY metric`)).map((r) => {
      const unit = r.unit || unitOfMetric(r.metric);
      const mean = r.samples ? r.total_ms / r.samples : null;
      /** @type {RuntimeMetric} */
      const one = { metric: r.metric, unit, peak: r.peak_ms, peak_at: r.peak_at, peak_detail: r.peak_detail ?? null,
                    last: r.last_ms, last_at: r.last_at, samples: r.samples, total: r.total_ms, mean };
      if (unit === "ms") { one.peak_ms = r.peak_ms; one.last_ms = r.last_ms; one.total_ms = r.total_ms; one.mean_ms = mean; }
      return one;
    });
    return { metrics,
      note: localize("instance-setup.setup.each_metric_is_stated_in", "each metric is stated in its own unit. A metric in ms is measured wall time across synchronous compute segments, not billed CPU time; a metric in bytes is a count of the work a run handled, not a time. peak is the run that would die first if a ceiling were near; a mean would hide it.") };
  }

  /** `recordCpuProbeStart`'s argument: the run, its iterations, budget and instant. @typedef {{run?: unknown, iterations?: number | null, budgetMs?: number | null, at?: string | null}} CpuProbeStartArgs */
  /** R40: a probe run begins. Its steps are numbered and timed from this run's own start.
   *  @param {CpuProbeStartArgs} [start] the request's
   *  @returns {ProbeRunRecorded} */
  recordCpuProbeStart({ run, iterations = null, budgetMs = null, at = null } = {}) {
    if (typeof run !== "string" || !run) return { recorded: false };
    this.#db().exec(`INSERT INTO cpu_probe_runs (run, started_at, iterations, budget_ms) VALUES (?, ?, ?, ?)
                    ON CONFLICT(run) DO NOTHING`, run, at || stampInstant("second", this.#now()), iterations, budgetMs);
    return { run, recorded: true };
  }

  /** `recordCpuProbeStep`'s argument: the run, the step, its timing and instant. @typedef {{run?: string, step?: number, elapsedMs?: number, iterations?: number, at?: string | null}} CpuProbeStepArgs */
  /** R35: one completed step of one run (`run`, R40): its number, its elapsed time from its run's start, its
   *  iterations and the instant. Never throws for a well-formed call.
   *  @param {CpuProbeStepArgs} [done] the request's
   *  @returns {{run: string, step: number | undefined, elapsed_ms: number | undefined}} */
  recordCpuProbeStep({ run = LEGACY_PROBE_RUN, step, elapsedMs, iterations, at = null } = {}) {
    const now = at || stampInstant("second", this.#now());
    /* A step with no recorded start (a caller that names no run) belongs to a run whose end is not known either. */
    if (!this.#one(`SELECT run FROM cpu_probe_runs WHERE run = ?`, run))
      this.#db().exec(`INSERT INTO cpu_probe_runs (run, started_at, iterations, reason) VALUES (?, ?, ?, 'unrecorded')`,
                     run, now, iterations);
    this.#db().exec(
      `INSERT INTO cpu_probe_steps (run, step, elapsed_ms, iterations, at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(run, step) DO UPDATE SET elapsed_ms = excluded.elapsed_ms, at = excluded.at`,
      run, step, elapsedMs, iterations, now);
    return { run, step, elapsed_ms: elapsedMs };
  }

  /** `recordCpuProbeEnd`'s argument: the run, its completion, timing, reason and instant. @typedef {{run?: unknown, completed?: number | null, elapsedMs?: number | null, reason?: string | null, at?: string | null}} CpuProbeEndArgs */
  /** R40: a probe run returned, with what it completed and why it stopped. A run with no end is one cut off.
   *  @param {CpuProbeEndArgs} [end]
   *  the request's
   *  @returns {ProbeRunRecorded} */
  recordCpuProbeEnd({ run, completed = null, elapsedMs = null, reason = null, at = null } = {}) {
    if (typeof run !== "string" || !run) return { recorded: false };
    this.#db().exec(`UPDATE cpu_probe_runs SET ended_at = ?, completed = ?, elapsed_ms = ?, reason = ? WHERE run = ?`,
                   at || stampInstant("second", this.#now()), completed, elapsedMs, reason, run);
    return { run, recorded: true };
  }

  /** R36, R40: where the probe got to, and so what is known about the ceiling. Writes nothing.
   *  @returns {CpuProbeState} */
  cpuProbeState() {
    const runs = /** @type {ProbeRunRow[]} rows of its own `cpu_probe_runs` */ (this.#rows(`SELECT * FROM cpu_probe_runs ORDER BY started_at, run`));
    const steps = /** @type {(ProbeStep & {run: string})[]} rows of its own `cpu_probe_steps` */ (this.#rows(`SELECT run, step, elapsed_ms, iterations, at FROM cpu_probe_steps ORDER BY run, step`));
    /** @type {Map<string, (ProbeStep & {run: string})[]>} */
    const byRun = new Map(runs.map((r) => [r.run, []]));
    for (const s of steps) {
      let own = byRun.get(s.run);
      if (!own) { own = []; byRun.set(s.run, own); }
      own.push(s);
    }
    /** @type {(ProbeStep & {run: string})[]} */
    const rows = [];
    /* set inside the map below: typed at the start as what it may hold there, so the reads after it see that */
    let top = /** @type {ProbeStep | null} */ (null);
    /** @type {ProbeRun[]} */
    const runOut = runs.map((r) => {
      const own = (byRun.get(r.run) || []).map((s) => ({ step: s.step, elapsed_ms: s.elapsed_ms, iterations: s.iterations, at: s.at }));
      for (const s of own) {
        rows.push({ run: r.run, ...s });
        if (!top || s.elapsed_ms > top.elapsed_ms) top = s;
      }
      const last = own[own.length - 1] || null;
      const returned = r.ended_at ? true : r.reason === "unrecorded" ? null : false;
      /** @type {ProbeRun} */
      const one = { run: r.run, started_at: r.started_at, iterations: r.iterations, budget_ms: r.budget_ms ?? null,
                    steps: own, returned };
      if (r.ended_at) one.ended = { at: r.ended_at, completed: r.completed, elapsed_ms: r.elapsed_ms, reason: r.reason };
      if (returned === false) one.bracket = { last_completed_step: last ? last.step : 0,
                                              above_ms: last ? last.elapsed_ms : 0,
                                              next_step: (last ? last.step : 0) + 1 };
      return one;
    });
    const cut = runOut.filter((r) => r.returned === false && r.steps.length);
    return { steps: rows.length, highest_completed: top ? top.step : 0, elapsed_at_highest_ms: top ? top.elapsed_ms : 0,
      rows, runs: runOut,
      note: !rows.length
        ? "the probe has never run, so nothing is known about the ceiling by measurement"
        : cut.length
          ? localize("instance-setup.setup.probe_cut_off", "a run completed a step {elapsed_ms} ms into its own isolate, so the ceiling lies above elapsed_at_highest_ms. A run with no recorded end was cut off: the ceiling lies within its bracket, above its last completed step's elapsed time and below what its next step would have cost.", { elapsed_ms: top ? top.elapsed_ms : 0 })
          : localize("instance-setup.setup.probe_none_cut_off", "a run completed a step {elapsed_ms} ms into its own isolate, so the ceiling lies above elapsed_at_highest_ms. No run has been cut off yet, so the ceiling is above everything tried.", { elapsed_ms: top ? top.elapsed_ms : 0 }) };
  }
}

/* R12 (N420): the three facts of the active profiles' combined view that `agent-worker` R51 reads (and, since fix round
   4, `records_laws`, `records_help` and `name` for the screens): `deadlines` and
   `legal_organisations` as `jurisdictions.combine` gives them (its R29, R34), and `venues`, each `{kind, venue}` of a
   combined `action_kinds` entry that gives one (its R25, R29). A fact no active profile states, or that `combine`
   withholds (a conflict) or cannot give (its errors), is ABSENT, never an empty list: the reader then reads it
   undetermined, which is what it is. Nothing here chooses between profiles or supplies a default. */
/** @import { Combination, ActionKind, Venue, Deadline, LegalOrganisation, RecordsLaw, RecordsHelp } from "../../jurisdictions/types.mjs" */
/**
 * R12 (N420): the facts of the active profiles' combined view `agent-worker` and the screens read, each absent when no
 * active profile states it or `combine` withholds it.
 * @typedef {{deadlines?: Deadline[], legal_organisations?: LegalOrganisation[], venues?: {kind: string, venue: Venue}[],
 *            records_laws?: RecordsLaw[], records_help?: RecordsHelp, name?: string}} ProfileView
 */
/**
 * R12: what `profiles()` reads in place of a combination while no profile is active: nothing was combined, so there is
 * no view and no conflict (`jurisdictions.combine` is not asked).
 * @typedef {{ok: true, conflicts: never[], view?: undefined, errors?: undefined}} NothingCombined
 */
/** @param {Combination | NothingCombined} combined @returns {ProfileView} */
function profileView(combined) {
  /** @type {ProfileView} */
  const view = {};
  const v = combined && combined.ok === true && combined.view && typeof combined.view === "object" ? combined.view : null;
  if (!v) return view;
  /* the two facts in turn, `deadlines` then `legal_organisations` */
  if (Array.isArray(v.deadlines) && v.deadlines.length) view.deadlines = v.deadlines;
  if (Array.isArray(v.legal_organisations) && v.legal_organisations.length) view.legal_organisations = v.legal_organisations;
  const venues = (Array.isArray(v.action_kinds) ? v.action_kinds : [])
    .filter(/** @param {ActionKind} k @returns {k is ActionKind & {venue: Venue}} */
            (k) => !!(k && typeof k.kind === "string" && k.venue && typeof k.venue === "object"))
    .map((k) => ({ kind: k.kind, venue: k.venue }));
  if (venues.length) view.venues = venues;
  /* (fix round 4, C64-law) the law picker, "Change the law" and the records help read these three, as `combine` gives them */
  if (Array.isArray(v.records_laws) && v.records_laws.length) view.records_laws = v.records_laws;
  if (v.records_help && typeof v.records_help === "object") view.records_help = v.records_help;
  if (typeof v.name === "string" && v.name) view.name = v.name;
  return view;
}

/** @type {WeakMap<object, InstanceSetup>} */
const INSTANCES = new WeakMap();

/** The one instance of this module for a Durable Object's storage (K61). `deps` is read on the first call only.
 *  @param {SetupContext} ctx
 *  @param {SetupEnv | null} [env]
 *  @param {SetupDeps} [deps]
 *  @returns {InstanceSetup} */
export function instanceSetupOf(ctx, env = null, deps = {}) {
  const storage = ctx && ctx.storage ? ctx.storage : ctx;
  let m = INSTANCES.get(storage);
  if (!m) { m = new InstanceSetup(ctx, env || {}, deps); INSTANCES.set(storage, m); }
  return m;
}

/** R54 (T47; N981; K3030; T48, N996; `ai-accounts` R23): the one read `ai-accounts` asks before a member's own account
 *  is connected, `disclosureOf({member})` of this module's instance on the storage. This module registers nothing with
 *  `ai-accounts` itself: the composition root registers it, `ai-accounts.registerDisclosureRead(DISCLOSURE_READER,
 *  disclosureReadOf(m))` (`plane`'s T48-78), and `ai-accounts` R1 and `control-plane` R65 then refuse `DISCLOSURE_DUE`
 *  through `ai-accounts.disclosureDue` while it answers `shown: false`.
 *  @type {"instance-setup"} */
export const DISCLOSURE_READER = "instance-setup";
/** @param {InstanceSetup} m @returns {DisclosureRead} */
export function disclosureReadOf(m) {
  return ({ member = null } = {}) => m.disclosureOf({ member });
}

/** This module's Durable Object routes (the `membershipOps` pattern). The stamps (`author`, `by`, `origin`) are the
 *  control plane's, read from the query AFTER the body is spread, so a body naming its own is overwritten (R29).
 *  The map joins `control-plane`'s one route map (its R35; N348), so every route passes its frame: R26's body read,
 *  R27's existence read, the envelope and R25's catch. This module keeps no door or Durable Object class of its own.
 *  @param {InstanceSetup} m the instance whose methods answer the routes
 *  @param {URL} url the store-internal request's address: its query carries the stamps and the named fields
 *  @param {unknown} body the request's body as the door decoded it (this module's own routes' request, R2): a JSON value,
 *    or for `grouplogoset` the bytes or stream as handed on
 *  @returns {InstanceSetupRoutes} each route's arm, answering its method's answer */
export function instanceSetupOps(m, url, body) {
  /** @param {string} k @returns {string | null} */
  const q = (k) => url.searchParams.get(k);
  /* The body is this module's own routes' request (R2), read as the fields it names; the same value, never a copy. */
  const b = /** @type {RouteBody} */ (body);
  /* An arm handing the body to a method reads it, by the same cast, as that method's own argument. */
  return {
    instancegroup: () => m.instanceGroup(),
    instancegrouppublic: () => m.instanceGroupPublic(),
    instancegroupseed: () => m.instanceGroupSeed({ ...(/** @type {GroupSeedArgs | null | undefined} */ (body) || {}), author: q("author") }),
    groupnameset: () => m.groupNameSet({ ...(/** @type {GroupNameSetArgs | null | undefined} */ (body) || {}), by: q("by") }),
    groupdomainset: () => m.groupDomainSet({ ...(/** @type {GroupDomainSetArgs | null | undefined} */ (body) || {}), by: q("by"), origin: q("origin") }),
    groupidentity: () => m.groupIdentity(),
    groupidentitypublic: () => m.groupIdentityPublic(),
    profiles: () => m.profiles(),
    profilesset: () => m.profilesSet({ ...(/** @type {ProfilesSetArgs | null | undefined} */ (body) || {}), by: q("by") }),
    runtimeobservations: () => m.runtimeObservations(),
    cpuprobestate: () => m.cpuProbeState(),
    cpuprobestart: () => m.recordCpuProbeStart(/** @type {CpuProbeStartArgs | null | undefined} */ (body) || {}),
    recordcpuprobestep: () => m.recordCpuProbeStep(/** @type {CpuProbeStepArgs | null | undefined} */ (body) || {}),
    cpuprobeend: () => m.recordCpuProbeEnd(/** @type {CpuProbeEndArgs | null | undefined} */ (body) || {}),
    assistantstate: () => m.assistantState(),
    disclosureshown: () => m.disclosureShown({ ...(/** @type {DisclosureShownArgs | null | undefined} */ (body) || {}), by: q("by") }),
    disclosureof: () => m.disclosureOf({ member: q("member") ?? (b || {}).member, version: q("version") ?? (b || {}).version }),
    officesseed: () => m.officesSeed({ ...(/** @type {OfficesSeedArgs | null | undefined} */ (body) || {}), boot: false, by: q("by") }),
    seatsseed: () => m.seatsSeed({ ...(/** @type {SeatsSeedArgs | null | undefined} */ (body) || {}), by: q("by") }),
    placewanted: () => m.placeWantedSet({ ...(/** @type {PlaceWantedSetArgs | null | undefined} */ (body) || {}), by: q("by") }),
    placewantedstate: () => m.placeWanted({ viewer: q("viewer") }),
    memberlanguageset: () => m.memberLanguageSet({ ...(/** @type {MemberLanguageSetArgs | null | undefined} */ (body) || {}), by: q("by") }),
    memberlanguage: () => m.memberLanguage({ viewer: q("viewer") }),
    /* R79 (T46): a member's own explanation level. */
    infolevelset: () => m.infoLevelSet({ ...(/** @type {InfoLevelSetArgs | null | undefined} */ (body) || {}), by: q("by") }),
    infolevel: () => m.infoLevel({ viewer: q("viewer") }),
    adminrecoverystep: () => m.adminRecoveryStep({ viewer: q("viewer") }),
    /* R95 (T51): the seven facts `op=bootstrap` states to a credentialed caller; a store-internal route (no spec), asked
       by `bootstrapReport` only for such a caller. */
    /* R105 (fix round 10, K5170): the migrations' counts `op=selftest` states to an administrator; a store-internal route (no spec). */
    selftestmigrations: () => m.selftestMigrations(),
    bootstrapfacts: () => (b && typeof b === "object" && !Array.isArray(b) && b.keep !== undefined
      ? m.keepFleetParts(b.keep)
      : m.bootstrapFacts({ facts: q("facts") !== "0", viewer: q("viewer"), parts: q("parts") === "1" })),
    /* R84, R85 (T47; DEC-205): the group's logo and languages; `grouplogo` is the read control-plane serves. */
    /* R86: the logo's bytes are the request's body (a stream or bytes as the door hands them on, with `rawType` its
       content-type stamped in the query), or a JSON `{raw, rawType}` (`raw` base64, or null to clear). */
    grouplogoset: () => (b && typeof b === "object" && !ArrayBuffer.isView(b) && !(b instanceof ArrayBuffer)
      && typeof b.getReader !== "function"
      ? m.groupLogoSet({ raw: b.raw, rawType: b.rawType ?? null, by: q("by") })
      : m.groupLogoSet({ raw: body ?? undefined, rawType: q("rawType"), by: q("by") })),
    grouplogo: () => m.groupLogoResponse(),
    grouplanguagesset: () => m.groupLanguagesSet({ ...(/** @type {GroupLanguagesSetArgs | null | undefined} */ (body) || {}), by: q("by") }),
    grouplanguages: () => m.groupLanguages(),
    /* R77 (T45): the administrators' act setting the group's declared stake. */
    declaredstakeset: () => m.declaredStakeSet({ ...(/** @type {DeclaredStakeSetArgs | null | undefined} */ (body) || {}), by: q("by") }),
    /* R89, R90 (T48; N1047): the update notice and the administrators' three choices; `by` and `viewer` are the stamps. */
    updatenotice: () => m.updateNotice({ viewer: q("viewer") }),
    updatestart: () => m.updateStart({ ...(/** @type {UpdateStartArgs | null | undefined} */ (body) || {}), by: q("by") }),
    updatelater: () => m.updateLater({ ...(/** @type {UpdateLaterArgs | null | undefined} */ (body) || {}), by: q("by") }),
    updateskip: () => m.updateSkip({ ...(/** @type {UpdateSkipArgs | null | undefined} */ (body) || {}), by: q("by") }),
  };
}
/** A route's request body as these arms read it (R2: this module's own routes' request): a decoded JSON object's fields,
 *  or none.
 *  @typedef {{readonly [field: string]: unknown} | null | undefined} RouteBody */
/** The routes `instanceSetupOps` answers, by route name: each arm calls the instance's method for it and answers what that
 *  method answers (a value, or a promise of one), which the control plane's frame wraps in its envelope.
 *  @typedef {{readonly [route: string]: () => unknown}} InstanceSetupRoutes */

/* R101 (T51 fix round; K4168, K4202; op-declarations R80, op-grades R49): the ops this module serves that the screens send,
   declared by their owner beside the ops map. Each row's classes, machine classes and mutating are the op's rows in
   `op-declarations`, its weight and description the op's in `op-grades` (copied, never chosen); its fields are what the arm
   reads from the request: the stamps (`viewer`, `by`, `origin`) are the control plane's and are no field, and a field a call
   cannot do without is one the arm refuses without, `null` being an answer where it clears (`stake`, `raw`, `language`,
   `name` of a place). `runtime` and `selftest` are answered at the Worker (`instanceSetupOp`) and read nothing from the
   request; they are reads, so their weight is `read`. `officesseed` forces its own `boot`. */
/** One op's declaration (R101): the credential classes that may send it (and, where stated, the machine classes), whether
 *  it writes, its weight, the refusal a reasoned op answers without its reason, its description, and the fields it accepts
 *  and requires. This module's own statement of the row; `op-declarations` and `op-grades` read it.
 *  @typedef {Object} DeclaredOp
 *  @property {readonly string[]} classes
 *  @property {readonly string[]} [machineClasses]
 *  @property {boolean} mutating
 *  @property {string} weight
 *  @property {string} [refusal]
 *  @property {string} description
 *  @property {{readonly accepts: readonly string[], readonly requires: readonly string[]}} fields */
/** @type {readonly string[]} */
const ADMIN_ACT = Object.freeze(["admin", "member"]);
/** @type {readonly string[]} */
const STAMPED_ACT = Object.freeze(["admin", "member", "probe"]);
/** @type {Readonly<{declaredstakeset: DeclaredOp, disclosureshown: DeclaredOp, groupdomainset: DeclaredOp,
 *                    grouplanguagesset: DeclaredOp, grouplogoset: DeclaredOp, groupnameset: DeclaredOp, infolevelset: DeclaredOp,
 *                    memberlanguageset: DeclaredOp, officesseed: DeclaredOp, placewanted: DeclaredOp, profilesset: DeclaredOp,
 *                    runtime: DeclaredOp, selftest: DeclaredOp, updatelater: DeclaredOp, updateskip: DeclaredOp,
 *                    updatestart: DeclaredOp}>} */
export const DECLARED_OPS = Object.freeze({
  declaredstakeset: { classes: ADMIN_ACT, machineClasses: [], mutating: true, weight: "reversible",
    description: localize("instance-setup.declared.declaredstakeset", "setting: the group's declared stake in its own words, carried beside its public identity on what it sends or publishes from then; an administrator's act, every earlier value kept; moves no bundle"),
    fields: { accepts: ["stake"], requires: ["stake"] } },
  disclosureshown: { classes: ADMIN_ACT, machineClasses: [], mutating: true, weight: "caller-owned",
    description: localize("instance-setup.declared.disclosureshown", "personal state, keyed by member: the assistant's disclosure shown to them, with its version"),
    fields: { accepts: ["member", "version"], requires: ["member", "version"] } },
  groupdomainset: { classes: STAMPED_ACT, mutating: true, weight: "substrate",
    description: localize("instance-setup.declared.groupdomainset", "the group's claimed domain — the subject is the instance's identity, not a bundle"),
    fields: { accepts: ["domain"], requires: ["domain"] } },
  grouplanguagesset: { classes: ADMIN_ACT, machineClasses: [], mutating: true, weight: "reversible",
    description: localize("instance-setup.declared.grouplanguagesset", "setting: the languages the group works in; an administrator's act, a later one replacing it; moves no bundle"),
    fields: { accepts: ["languages"], requires: ["languages"] } },
  grouplogoset: { classes: ADMIN_ACT, machineClasses: [], mutating: true, weight: "reversible",
    description: localize("instance-setup.declared.grouplogoset", "setting: the group's logo, PNG or JPEG, or none; an administrator's act, a later one replacing it; moves no bundle"),
    fields: { accepts: ["raw", "rawType"], requires: ["raw"] } },
  groupnameset: { classes: STAMPED_ACT, mutating: true, weight: "substrate",
    description: localize("instance-setup.declared.groupnameset", "the group's public display name — the subject is the instance's identity, not a bundle"),
    fields: { accepts: ["name"], requires: ["name"] } },
  infolevelset: { classes: STAMPED_ACT, machineClasses: [], mutating: true, weight: "caller-owned",
    description: localize("instance-setup.declared.infolevelset", "personal state, keyed by member: how quickly explanations open, promptly or after a longer pause; nothing is hidden"),
    fields: { accepts: ["level", "asked"], requires: ["level"] } },
  memberlanguageset: { classes: STAMPED_ACT, machineClasses: [], mutating: true, weight: "caller-owned",
    description: localize("instance-setup.declared.memberlanguageset", "personal state, keyed by member: the language the interface speaks to them"),
    fields: { accepts: ["language"], requires: ["language"] } },
  officesseed: { classes: ADMIN_ACT, machineClasses: [], mutating: true, weight: "substrate",
    description: localize("instance-setup.declared.officesseed", "the instance's configuration: seeds the active profiles' offices and bodies as entities; an administrator's"),
    fields: { accepts: [], requires: [] } },
  placewanted: { classes: ADMIN_ACT, machineClasses: [], mutating: true, weight: "substrate",
    description: localize("instance-setup.declared.placewanted", "the instance's configuration: the place the group wants its profile for; an administrator's"),
    fields: { accepts: ["name"], requires: ["name"] } },
  profilesset: { classes: ADMIN_ACT, machineClasses: [], mutating: true, weight: "substrate",
    description: localize("instance-setup.declared.profilesset", "the instance's active jurisdiction profiles — the subject is the instance's configuration, not a bundle; refused PROFILES_NOT_ADMIN to a caller who is not an administrator"),
    fields: { accepts: ["profiles"], requires: ["profiles"] } },
  runtime: { classes: STAMPED_ACT, mutating: false, weight: "read",
    description: localize("instance-setup.declared.runtime", "read: what the instance was measured to cost and where its limits lie (the runtime's measurements, the CPU probe's trail, the subrequest ceiling)"),
    fields: { accepts: [], requires: [] } },
  selftest: { classes: STAMPED_ACT, mutating: false, weight: "read",
    description: localize("instance-setup.declared.selftest", "read: whether the deployment is healthy (its bindings, the store's stats and a storage round trip); it never returns a secret"),
    fields: { accepts: [], requires: [] } },
  updatelater: { classes: ADMIN_ACT, machineClasses: [], mutating: true, weight: "reversible",
    description: localize("instance-setup.declared.updatelater", "release-directed: keyed by a verified release notice, reached from Settings › Updates and the administrators' queue; an administrator's choice, recorded with who and when; installs nothing (the installer installs, with Cloudflare's consent)"),
    fields: { accepts: ["version"], requires: ["version"] } },
  updateskip: { classes: ADMIN_ACT, machineClasses: [], mutating: true, weight: "reasoned", refusal: "UPDATE_SKIP_NO_REASON",
    description: localize("instance-setup.declared.updateskip", "release-directed: keyed by a verified release notice, reached from Settings › Updates and the administrators' queue; an administrator's choice, recorded with who and when; installs nothing (the installer installs, with Cloudflare's consent)"),
    fields: { accepts: ["version", "reason"], requires: ["version", "reason"] } },
  updatestart: { classes: ADMIN_ACT, machineClasses: [], mutating: true, weight: "reversible",
    description: localize("instance-setup.declared.updatestart", "release-directed: keyed by a verified release notice, reached from Settings › Updates and the administrators' queue; an administrator's choice, recorded with who and when; installs nothing (the installer installs, with Cloudflare's consent)"),
    fields: { accepts: ["version"], requires: ["version"] } },
});

/* ============================================================================================================
 * THE INSTANCE'S REPORTS, WORKER SIDE (R17–R19, R37, R38). The credential, the namespace and the envelope are the
 * control plane's: each function takes the `{json, storeSilent, doAnswer, storeRefusal}` it hands them (capture's
 * `knockOp` pattern) and the store it resolved, and answers a Response.
 * ============================================================================================================ */

/** @import { StoreEnv, StoreBinding, PlaceEnv } from "./store-place.mjs" */
/** @import { UnattendedEnv } from "./tokens.mjs" */
/** @import { ProbeArgs, ProbeResult } from "./cpu.mjs" */
/** A write to the team's room as these reports make it: its method, its headers and its JSON text.
 *  @typedef {{readonly method?: string, readonly headers?: {readonly [name: string]: string}, readonly body?: string}} RoomAsk */
/** The team's room as these reports call on it: the record object's stub, asked by address (the host binding's own `fetch`).
 *  @typedef {{fetch: (input: string | Request, init?: RoomAsk) => Promise<Response>}} RoomStub */
/** What the door's `doAnswer` makes of a store reply, as this module reads it (the door's modules come later in the order,
 *  so this is this module's own statement of what it calls on): `answered` and its `result`, or not answered, with the
 *  store's own refusal (`refused`, its `reply`) or a silence carrying the store's correlation id when it gave one.
 *  @typedef {Object} DoorAnswer
 *  @property {boolean} answered
 *  @property {unknown} result
 *  @property {boolean} [refused]
 *  @property {{readonly status: number, readonly body: unknown}} [reply]
 *  @property {string} [correlation] */
/** The door's `doAnswer`: a store fetch's reply, opened.
 *  @typedef {(res: Promise<Response>) => Promise<DoorAnswer>} DoorRead */
/** The door's `json`: a body and its status (absent is 200) as a Response.
 *  @typedef {(body: unknown, status?: number) => Response} DoorJson */
/** The door's `storeSilent`: the silence refusal for an op, with the correlation id when one was read.
 *  @typedef {(op: string, correlation?: string) => Response} DoorSilence */
/** The door's `storeRefusal`: the store's own refusal, relayed with its status. It is handed a refused reply only (one
 *  that carries the store's `reply`), as `notAnswered` calls it; a silence never reaches it.
 *  @typedef {(out: DoorRefused) => Response} DoorRefusal */
/** What a relay answers with when the store did not answer (R43): `json` and `storeSilent`, and `storeRefusal` when handed.
 *  @typedef {Object} DoorRelay
 *  @property {DoorJson} json
 *  @property {DoorSilence} storeSilent
 *  @property {DoorRefusal | undefined} [storeRefusal] */
/** The door's functions a report is handed: the relay's, and `doAnswer`.
 *  @typedef {DoorRelay & {doAnswer: DoorRead}} DoorIo */
/** An R2 bucket as `selftest` uses it, the host binding's own calls: one scratch key written, read back and removed.
 *  @typedef {Object} ScratchBucket
 *  @property {(key: string, value: string) => Promise<unknown>} put
 *  @property {(key: string) => Promise<{text: () => Promise<string>} | null>} get
 *  @property {(key: string) => Promise<unknown>} delete */
/** The Worker's bindings these reports read beside the record object: the room's place (runtime-limits' `PlaceEnv`), the
 *  token bindings (`UnattendedEnv`, with `PROBE_TOKEN` beside them), the deployed `VERSION`, and the two R2 buckets, each
 *  absent when not configured; every other binding is handed on as given.
 *  @typedef {PlaceEnv & UnattendedEnv & {readonly PROBE_TOKEN?: unknown, readonly VERSION?: unknown,
 *            readonly CAPTURES?: ScratchBucket, readonly PUBLISHED?: ScratchBucket, readonly [binding: string]: unknown}} DeploymentEnv */
/** The Worker's environment as these reports read it: the deployment's bindings and the record-object binding
 *  (runtime-limits' `StoreEnv`); its two R2 buckets, each absent when not configured, are also the ones `livefire`'s
 *  battery calls (its `Bucket`), the host binding serving both.
 *  @typedef {DeploymentEnv & StoreEnv<unknown, RoomStub>
 *            & {readonly CAPTURES?: BatteryBucket, readonly PUBLISHED?: BatteryBucket}} ReportEnv */
/** The Worker's environment as `op=selftest` reads it: the record-object binding may be absent, which is what it reports.
 *  @typedef {DeploymentEnv & {readonly STORE?: StoreBinding<unknown, RoomStub> | null}} SelftestEnv */
/** Who reads a group report, as the control plane resolved the caller: `viewer` set for a credentialed reader, `cls` its class.
 *  @typedef {{readonly viewer?: string | null, readonly cls?: string | null}} GroupReader */

/* R43 (N339, N349; control-plane R23, R25): what a relay answers for a store reply `doAnswer` did not read as an
   answer. The store's own refusal (`ok: false` below 500) is relayed with its status, code and sentence, through the
   plane's `storeRefusal` when it is handed one, else as that function answers it (`json(body, status)`); anything
   else is a silence, carrying the correlation id `doAnswer` read from the store's internal error, when it gave one.
   One rule for every relay, a sub-read inside a longer act included (K444). */
/** @param {DoorAnswer} out the store's reply as `doAnswer` read it @param {string} op the op named in a silence
 *  @param {DoorRelay} relay @returns {Response} */
function notAnswered(out, op, { json, storeSilent, storeRefusal }) {
  if (out && out.refused === true && out.reply)
    return typeof storeRefusal === "function" ? storeRefusal(out) : json(out.reply.body, out.reply.status);
  return storeSilent(op, out ? out.correlation : undefined);
}

/* REC-163 / IC-174 / D-596 — THE PUBLIC READ OF THE PRODUCING GROUP, ONE READER FOR THE SURFACES THAT SHOW IT TO A
   STRANGER: op=instancegroup's and op=groupidentity's public arms (R3, R10).
   Exactly two projections may be named; any other value is answered as a silence rather than forwarded, so a typo
   cannot reach a Durable Object path. An instance with no store binding cannot be asked, and that is a silence too. */
/** @type {readonly string[]} */
export const PUBLIC_GROUP_PROJECTIONS = Object.freeze(["instancegrouppublic", "groupidentitypublic"]);
/** @param {ReportEnv} env @param {string} storeName the namespace the door resolved
 *  @param {string | undefined} projection one of `PUBLIC_GROUP_PROJECTIONS` (absent is `instancegrouppublic`)
 *  @param {DoorRead} doAnswer @returns {Promise<DoorAnswer>} the store's reply, or not answered */
export async function publicInstanceGroup(env, storeName, projection = "instancegrouppublic", doAnswer) {
  if (!PUBLIC_GROUP_PROJECTIONS.includes(projection)) return { answered: false, result: undefined };
  /** @type {RoomStub | null} */
  let stub = null;
  try { stub = storeStub(env, storeName); } catch { stub = null; }
  if (!stub) return { answered: false, result: undefined };
  return doAnswer(stub.fetch(`http://do/${projection}`));
}

/** R3 over the wire: a credentialed reader (`viewer` set by the control plane) is answered the whole row; anybody
 *  else the public projection. A silence is a silence (REC-52), never "no group is recorded".
 *  @param {ReportEnv} env @param {string} storeName @param {GroupReader | undefined} reader absent is a stranger @param {DoorIo} io
 *  @returns {Promise<Response>} */
export async function instanceGroupOp(env, storeName, { viewer = null, cls = null } = {}, io) {
  const { json, doAnswer } = io;
  if (viewer) {
    const out = await doAnswer(storeStub(env, storeName).fetch("http://do/instancegroup"));
    if (!out.answered) return notAnswered(out, "instancegroup", io);
    return json({ ok: true, result: out.result, store: storeName, tokenClass: cls }, 200);
  }
  const pub = await publicInstanceGroup(env, storeName, "instancegrouppublic", doAnswer);
  if (!pub.answered) return notAnswered(pub, "instancegroup", io);
  return json({ ok: true, result: pub.result, store: storeName }, 200);
}

/** R10, R11 over the wire: the credentialed read (R11) or the public projection (R10).
 *  @param {ReportEnv} env @param {string} storeName @param {GroupReader | undefined} reader absent is a stranger @param {DoorIo} io
 *  @returns {Promise<Response>} */
export async function groupIdentityOp(env, storeName, { viewer = null, cls = null } = {}, io) {
  const { json, doAnswer } = io;
  const out = await doAnswer(storeStub(env, storeName)
    .fetch(viewer ? "http://do/groupidentity" : "http://do/groupidentitypublic"));
  if (!out.answered) return notAnswered(out, "groupidentity", io);
  return json({ ok: true, result: out.result, store: storeName, ...(viewer ? { tokenClass: cls } : {}) }, 200);
}

/** R84, R86 (control-plane R84): the group's logo as served in public at `/app/assets/group-logo`, the store-internal
 *  route `grouplogo`'s bytes and headers relayed as given; 404 with no body when none is set; any other answer, or none,
 *  is a silence (R43).
 *  @param {ReportEnv} env @param {string} storeName @param {DoorIo} io @returns {Promise<Response>} */
export async function groupLogoAsset(env, storeName, io) {
  /** @type {Response | null} */
  let res = null;
  try { res = await storeStub(env, storeName).fetch("http://do/grouplogo"); } catch { res = null; }
  /* `split` answers one part at least, so the `?? ""` never holds */
  const type = res ? (String(res.headers.get("content-type") || "").split(";")[0] ?? "").trim() : "";
  if (res && res.status === 200 && GROUP_LOGO_TYPES.some((t) => t.type === type))
    return new Response(res.body, { status: 200, headers: { "content-type": type, "cache-control": "no-store",
                                                            "x-content-type-options": "nosniff" } });
  if (res && res.status === 404) return new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
  return io.storeSilent("grouplogo");
}

/** R17, op=bootstrap: this isolate's `version`, `bootstrapConfigured` (a live ADMIN_TOKEN), membership's
 *  `bootstrapState` and the store's own `storeVersion` from the Durable Object's route, and with `members` each
 *  member's own build (D-116: THREE BUILDS, EACH READ FROM WHERE IT RUNS — `storeVersion` is never written here).
 *  R95 (T51): to a credentialed `caller` only (`{cls: "admin"}` for an admin-class token, `{administrator: true}` for an
 *  administrator's signed-in session, as the control plane resolved it) it adds the seven flat facts of the copy, read from
 *  the store's own `bootstrapfacts` route; a caller with none, or of another class, is answered exactly R132's key set.
 *  @param {BootstrapEnv} env this isolate's environment @param {string | null} fp the caller's fingerprint, handed on to the store
 *  as the address's `fp` (null where no `ADMIN_TOKEN` is bound, written there as the text `null`)
 *  @param {BootstrapOptions} options @returns {Promise<Response>} */
export async function bootstrapReport(env, fp, { members = false, stub, json, storeSilent, doAnswer, storeRefusal, caller = null, stateTiming = null, now = () => Date.now() }) {
  /* R104: `stateTiming(name, ms)`, when the door hands one, is told `fleet` (the time of the parts' ask, 0 when kept) and `facts` (the
     time of this report's hops to the store), which the door states in `Server-Timing` (`fleet;dur`, `facts;dur`). G118b (R-LOG): and
     `isolate`, this isolate's age, with its id as the third argument (`desc`), so a deploy shows how many isolates answer. */
  /** @param {string} name @param {number} ms @param {string} [desc] */
  const tell = (name, ms, desc) => { try { if (typeof stateTiming === "function") stateTiming(name, Math.max(0, Math.round(ms)), desc); } catch { /* a sink never fails the report */ } };
  const tellIsolate = () => { const iso = isolateOf(now); tell("isolate", now() - iso.at, iso.id); };
  let storeMs = 0;
  /** @template T @param {() => Promise<T>} f @returns {Promise<T>} */
  const hop = async (f) => { const t = now(); try { return await f(); } finally { storeMs += now() - t; } };
  /* The first look at the parts is made before the hops. A signed-in caller's call that must ask the fleet reads the object's keep in the
     one visit it already makes for the facts, and tells the object once after an ask (K4870); a stranger's keeps to this isolate and makes
     no visit of its own for it, and a call that finds this isolate's entry reads none. */
  const since = now();
  const claim = !members && claimable(env, null) ? claimParts(env, now) : null;
  const owner = !!claim && claim.owner;
  const signedIn = credentialedCaller(caller) || !!signedInViewer(caller);
  const outHop = hop(() => doAnswer(stub.fetch(new Request(`http://do/bootstrap?fp=${fp}`))));
  const factsHop = hop(() => bootstrapFactsOf(stub, doAnswer, { facts: credentialedCaller(caller), viewer: signedInViewer(caller), parts: owner && signedIn }));
  if (owner) runOwner(claim.entry, env, now, {
    readKept: async () => (signedIn ? (await factsHop).kept : null),
    writeKept: async (/** @type {Parts} */ parts) => { if (signedIn) await hop(() => keepPartsOf(stub, doAnswer, parts)); },
  });
  const out = await outHop;
  if (!out.answered) { await factsHop; tell("facts", storeMs); tellIsolate(); return notAnswered(out, "bootstrap", { json, storeSilent, storeRefusal }); }
  const versions = members ? await memberVersions(env) : null;
  /* R80, R82: the deployment's facts are this isolate's alone, so a store answer naming any of them sets nothing, and
     the retired nested `parts` (R81) is never relayed. R95: nor does it set any of the seven facts, which only a
     credentialed caller is told, from the store's own route for them; R103: nor `language` or `words_version`. */
  /* the store's own `bootstrap` route's answer (R2), read as the keys it names */
  const { parts: _retired, test_instance: _t, part_signin: _s, part_scanner: _c, part_safe_view: _v, ...held } =
    out.result && typeof out.result === "object" ? /** @type {{readonly [key: string]: unknown}} */ (out.result) : {};
  const store = Object.fromEntries(Object.entries(held).filter(([k]) => !BOOTSTRAP_FACT_KEYS.includes(k) && !BOOTSTRAP_VIEWER_KEYS.includes(k)));
  const [parts, facts] = await Promise.all([partsResult(claim, env, versions, now, since), factsHop]);
  tell("fleet", parts.ms);
  tell("facts", storeMs);
  tellIsolate();
  return json({ ok: true, service: "bio-plane", version: env.VERSION || "0.0.0",
                bootstrapConfigured: await liveToken(env.ADMIN_TOKEN), ...store,
                test_instance: testInstanceOf(env), ...parts.parts, ...facts.out,
                ...(members ? { memberVersions: versions } : {}) }, 200);
}

/** What `op=bootstrap` reads of this isolate's environment: the deployed `VERSION` and the admin token, the rest handed on
 *  to the fleet's parts and the test-instance read as given.
 *  @typedef {UnattendedEnv & {readonly VERSION?: unknown, readonly [binding: string]: unknown}} BootstrapEnv */
/** Who asks `op=bootstrap`, as the control plane resolved the caller: an admin-class token's `cls`, an administrator's
 *  signed-in session (`administrator`), a member's `viewer` stamp; any may be absent.
 *  @typedef {{readonly cls?: unknown, readonly administrator?: unknown, readonly viewer?: unknown}} BootstrapCaller */
/** The door's `stateTiming` sink: a timing's name, its milliseconds and, for `isolate`, the isolate's id.
 *  @typedef {(name: string, ms: number, desc?: string) => void} TimingSink */
/** What `bootstrapReport` is handed: the store's stub, the door's functions, whether to add each member's build, the
 *  caller, the timing sink and the clock (absent is `Date.now`).
 *  @typedef {Object} BootstrapOptions
 *  @property {boolean} [members]
 *  @property {RoomStub} stub
 *  @property {DoorJson} json
 *  @property {DoorSilence} storeSilent
 *  @property {DoorRead} doAnswer
 *  @property {DoorRefusal | undefined} [storeRefusal]
 *  @property {BootstrapCaller | null | undefined} [caller] absent or undefined: none, as null is
 *  @property {TimingSink | null} [stateTiming]
 *  @property {() => number} [now] */
/** The facts a caller is told (`BOOTSTRAP_FACT_KEYS`, `BOOTSTRAP_VIEWER_KEYS`), each a value or `null`.
 *  @typedef {{[key: string]: string | number | null}} BootstrapFacts */

/* R95: the seven facts of a copy, by the wire names the installer reads (`newgroup/src/account.mjs`' `FACT_KEYS`). */
/** @type {readonly string[]} */
export const BOOTSTRAP_FACT_KEYS = Object.freeze(["team_name", "installed_at", "last_used_at", "count_projects",
  "count_documents", "count_published", "count_members"]);
/* R95: a caller the door admits as the deployer's or an administrator's: an `admin`-class token (`cls`), or an
   administrator's signed-in session (`administrator`). The control plane hands both in as it resolved them; a caller that
   presented no credential, or one of another class, is told none of the seven. */
/** @param {BootstrapCaller | null | undefined} caller @returns {boolean} */
const credentialedCaller = (caller) => !!caller && typeof caller === "object" && (caller.cls === "admin" || caller.administrator === true);
/* R103 (fix round 8, G114): the keys of a signed-in caller, the viewer's screen language (R64) and the words stamp
   (`translations` R20); never in a stranger's answer. */
/** @type {readonly string[]} */
export const BOOTSTRAP_VIEWER_KEYS = Object.freeze(["language", "words_version"]);
/* R103: a caller the door signed in as a member: the control plane's `viewer` stamp, a member's id (never a machine identity). */
/** @param {BootstrapCaller | null | undefined} caller @returns {string | null} */
const signedInViewer = (caller) => {
  const v = caller && typeof caller === "object" && typeof caller.viewer === "string" ? caller.viewer.trim() : "";
  return v && !isMachineIdentity(v) ? v : null;
};
/* R95, R103: the store's answer, in one hop. With `facts` the seven, each key a non-empty string or a non-negative integer,
   else `null`; with a `viewer` the viewer's `language` and the `words_version`, each a non-empty string or `null`. A read
   that does not answer states every key asked `null`, never leaving a key out and never inventing a count; nothing asked,
   no hop. R104 (G118b): with `parts` the same visit also asks the fleet's parts the object keeps for every isolate, answered
   as `kept`: `{parts, age_ms}` (the three flat keys and the age by the object's own clock), or `null` when none is kept, they
   are past the minute, or the visit was not answered. `{out, kept}`: `out` is what the answer states, `kept` is read by the owner of the ask. */
/** @param {StoreChannel} stub the room, asked by a Request alone (a `RoomStub` is one) @param {DoorRead} doAnswer
 *  @param {{facts?: boolean, viewer?: string | null, parts?: boolean}} [asked]
 *  @returns {Promise<{out: BootstrapFacts, kept: KeptParts | null}>} */
async function bootstrapFactsOf(stub, doAnswer, { facts = true, viewer = null, parts = false } = {}) {
  if (!facts && !viewer && !parts) return { out: {}, kept: null };
  /** @type {{readonly [key: string]: unknown} | null} */
  let got = null;
  try {
    /** @type {{[name: string]: string}} */
    const query = { facts: facts ? "1" : "0" };
    if (viewer) query.viewer = viewer;
    if (parts) query.parts = "1";
    const q = new URLSearchParams(query);
    const a = await doAnswer(stub.fetch(new Request(`http://do/bootstrapfacts?${q}`)));
    /* the store's own `bootstrapfacts` route's answer (R2), read as the keys it names */
    got = a.answered && a.result && typeof a.result === "object" ? /** @type {{readonly [key: string]: unknown}} */ (a.result) : null;
  } catch { got = null; }
  /** @param {unknown} v @returns {string | null} */
  const text = (v) => (typeof v === "string" && v !== "" ? v : null);
  /** @type {BootstrapFacts} */
  const out = {};
  if (facts) for (const k of BOOTSTRAP_FACT_KEYS) {
    const v = got ? got[k] : null;
    /* `Number.isInteger` holds of numbers alone, so the `typeof` adds no condition */
    out[k] = k === "team_name" || k === "installed_at" || k === "last_used_at"
      ? (typeof v === "string" && v !== "" ? v : null) : (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);
  }
  if (viewer) for (const k of BOOTSTRAP_VIEWER_KEYS) out[k] = text(got ? got[k] : null);
  const k = parts && got && got.kept_parts && typeof got.kept_parts === "object"
    ? /** @type {{readonly [key: string]: unknown}} */ (got.kept_parts) : null;
  const flat = k ? flatParts(k) : null;
  const age = flat && k ? k.age_ms : undefined;
  /* `Number.isFinite` holds of numbers alone, so the `typeof` adds no condition */
  return { out, kept: flat && typeof age === "number" && Number.isFinite(age) ? { parts: flat, age_ms: age } : null };
}
/* R104 (G118b): the owner of an ask tells the object what the fleet answered, the three flat keys, so every other isolate reads it. */
/** @param {StoreChannel} stub the room, asked by a Request alone @param {DoorRead} doAnswer @param {Parts} parts
 *  @returns {Promise<boolean>} whether the object answered */
async function keepPartsOf(stub, doAnswer, parts) {
  const a = await doAnswer(stub.fetch(new Request("http://do/bootstrapfacts", { method: "POST", body: JSON.stringify({ keep: parts }) })));
  return a.answered === true;
}

/** R18, op=selftest: deployment health as JSON, so "did the deploy work" is a link rather than a command. It
 *  reports every binding, relays the store's stats (under op=stats' stamps: `capacity` for the admin class and the
 *  caller's `viewer`), and round-trips R2 under the scratch prefix; it never returns a secret. `ok` is false when
 *  exactly one bucket is bound, when the store does not answer, when the round trip fails, or when a required token
 *  binding is not live.
 *  @param {SelftestEnv} env @param {string} storeName the namespace the door resolved
 *  @param {{cls?: string | null, viewer?: string | null, scratch?: string} | undefined} stamps the caller's class and viewer, and the
 *    R2 prefix the round trip writes under (absent is `scratch`)
 *  @param {{json: DoorJson, doAnswer: DoorRead}} io @returns {Promise<Response>} */
export async function selftest(env, storeName, { cls = null, viewer = "", scratch = "scratch" } = {}, { json, doAnswer }) {
  /* R2 is optional by design: "not configured" is a first-class healthy state, distinct from "configured and
     broken", and the buckets are only ever added as a pair. */
  const r2Configured = typeof env.CAPTURES?.get === "function" && typeof env.PUBLISHED?.get === "function";
  /** @type {SelftestReport} */
  const out = {
    ok: true, service: "bio-plane", version: env.VERSION || "0.0.0", time: new Date().toISOString(), tokenClass: cls,
    bindings: {
      STORE: typeof env.STORE?.idFromName === "function",
      CAPTURES: typeof env.CAPTURES?.get === "function" ? true : "not configured",
      PUBLISHED: typeof env.PUBLISHED?.get === "function" ? true : "not configured",
      ADMIN_TOKEN: await liveToken(env.ADMIN_TOKEN),
      PROBE_TOKEN: await liveToken(env.PROBE_TOKEN),
      /* REC-33: REPORTED, and deliberately NOT required: an instance that predates this class runs monitoring on the
         ADMIN_TOKEN fallback and is healthy. */
      DAEMON_TOKEN: (typeof env.DAEMON_TOKEN === "string" && env.DAEMON_TOKEN.length > 0)
        ? await liveToken(env.DAEMON_TOKEN) : "not configured",
    },
    r2Configured,
    /* R102: what this copy is configured with for its team's room: the location hint it asks the platform for when the room is
       first created (`null` when none is configured) and the generation of the room it uses. Configuration only, never where
       the room runs, and never a secret. */
    store_location: storeHint(env),
    store_generation: storeGeneration(env),
    store_place_note: localize("instance-setup.selftest.store_place_note", "store_location and store_generation are what this copy is configured with for where its team's room is first created and which room it uses. They do not say where the room runs."),
  };
  /* Half a fence is a defect, not an option. */
  if ((typeof env.CAPTURES?.get === "function") !== (typeof env.PUBLISHED?.get === "function")) {
    out.ok = false;
    out.r2 = "MISCONFIGURED: one bucket bound without the other; the fence requires both or neither";
  }
  try {
    /* REC-52: a store that answered `ok:false`, or did not answer, is a failure of the health check, never healthy. */
    const sOut = await doAnswer(selftestRoom(env, storeName)
      .fetch(`http://x/stats?capacity=${cls === "admin" ? "1" : "0"}&viewer=${encodeURIComponent(viewer ?? "")}`));
    if (!sOut.answered) { out.ok = false; out.store = "ERR the store did not answer /stats"; }
    else out.store = sOut.result;
  } catch (e) { out.ok = false; out.store = "ERR " + String(caughtReason(e)); }
  /* R105 (K5170; extraction R110): an administrator is told each migration's counts, read only; a store that does not answer
     states none, which is not a health failure. */
  if (cls === "admin") {
    out.migrations = null;
    try {
      const mOut = await doAnswer(selftestRoom(env, storeName).fetch("http://x/selftestmigrations"));
      /* the store's own `selftestmigrations` route's answer (R2), read as the key it names */
      const mRow = /** @type {{readonly migrations?: unknown} | null | undefined} */ (mOut.result);
      if (mOut.answered && mRow && Array.isArray(mRow.migrations)) out.migrations = mRow.migrations;
    } catch { out.migrations = null; }
  }
  if (r2Configured) {
    try {
      const key = `${scratch}/selftest-${Date.now()}`;
      await env.CAPTURES.put(key, "ok");
      const back = await env.CAPTURES.get(key);
      /* the TypeError reading `text` of a missing object raised, word for word */
      if (back === null) throw new TypeError("Cannot read properties of null (reading 'text')");
      out.captures = (await back.text()) === "ok" ? "read-write ok" : "MISMATCH";
      if (out.captures !== "read-write ok") out.ok = false;
      await env.CAPTURES.delete(key);
    } catch (e) { out.ok = false; out.captures = "ERR " + String(caughtReason(e)); }
  } else {
    out.captures = "not configured";
  }
  /* Required for health: the store and two live token bindings. R2 is reported but not required. (T36; N711) The
     shared member key is no binding: a member acts under their own session or an `aik-` credential, so it is neither
     read, reported nor required here. */
  out.bindingsAllPresent = out.bindings.STORE === true && out.bindings.ADMIN_TOKEN === true
    && out.bindings.PROBE_TOKEN === true;
  if (!out.bindingsAllPresent) out.ok = false;
  return json(out, out.ok ? 200 : 500);
}

/** Whether the record-object binding is there. @param {SelftestEnv} env @returns {env is SelftestEnv & ReportEnv} */
const storeBound = (env) => env.STORE !== undefined && env.STORE !== null;
/** The room `op=selftest` reads, obtained as `storeStub` obtains it; with no record-object binding, the TypeError
 *  `storeStub`'s own read of it raises, word for word, which the report states.
 *  @param {SelftestEnv} env @param {string} name @returns {RoomStub} */
const selftestRoom = (env, name) => {
  if (storeBound(env)) return storeStub(env, name);
  throw new TypeError(`Cannot read properties of ${env.STORE} (reading 'idFromName')`);
};
/** What `op=selftest` answers (R18): the deployment's bindings, the store's stats, the R2 round trip and the verdict.
 *  @typedef {Object} SelftestReport
 *  @property {boolean} ok
 *  @property {string} service
 *  @property {unknown} version
 *  @property {string} time
 *  @property {string | null} tokenClass
 *  @property {SelftestBindings} bindings
 *  @property {boolean} r2Configured
 *  @property {string | null} store_location
 *  @property {number} store_generation
 *  @property {string} store_place_note
 *  @property {string} [r2]
 *  @property {unknown} [store]
 *  @property {unknown[] | null} [migrations]
 *  @property {string} [captures]
 *  @property {boolean} [bindingsAllPresent] */
/** Each binding `op=selftest` reports: present or live, or "not configured" where that is a healthy state.
 *  @typedef {{STORE: boolean, CAPTURES: true | "not configured", PUBLISHED: true | "not configured", ADMIN_TOKEN: boolean,
 *             PROBE_TOKEN: boolean, DAEMON_TOKEN: boolean | "not configured"}} SelftestBindings */

/* The sentence R37 states: the subrequest ceiling is known by being refused, the CPU ceiling by op=cpuprobe. */
/** @type {string} */
export const RUNTIME_ASYMMETRY = "a refused subrequest throws and is caught, so the subrequest ceiling is known by "
  + "having hit it. Exceeding the CPU limit TERMINATES the isolate, so no run can report its own death: consumption "
  + "is measured on every run and the ceiling is found by op=cpuprobe, whose checkpoints survive the kill.";

/** R37, op=runtime: R34's measurements, R36's probe state and capture's subrequest ceiling (capture R23), through one
 *  surface. When any of the three reads does not answer, the op answers the store-silence refusal (REC-52); the first
 *  of them, in read order, that is the store's own refusal or a silence is relayed as R43 says (K444).
 *  @param {RoomStub} stub @param {DoorIo} io @returns {Promise<Response>} */
export async function runtimeOp(stub, io) {
  const { json, doAnswer } = io;
  const obsOut = await doAnswer(stub.fetch("http://x/runtimeobservations"));
  const probeOut = await doAnswer(stub.fetch("http://x/cpuprobestate"));
  const limOut = await doAnswer(stub.fetch("http://x/capturelimit?runtime=subrequests"));
  const miss = [obsOut, probeOut, limOut].find((o) => !o.answered);
  if (miss) return notAnswered(miss, "runtime", io);
  return json({ ok: true, measured: obsOut.result, cpu_probe: probeOut.result, subrequests: limOut.result,
                asymmetry: RUNTIME_ASYMMETRY });
}

/** R38–R40, op=cpuprobe: find the CPU ceiling by walking into it. R36 is read first (a store that does not answer
 *  burns nothing); a new run is started under its own id, each completed step is written, and CONFIRMED, before the
 *  next begins (R39: an unconfirmed checkpoint ends the probe); its end is written when it returns.
 *  @param {RoomStub} stub
 *  @param {{iterations?: string | number | null, budget_ms?: string | number | null, run?: string | null,
 *           probe?: (args: ProbeArgs) => Promise<ProbeResult>} | undefined} asked the iterations per step and the budget (as the
 *    query names them; absent or not a number is the default), the run's id (absent is a new one), and the probe
 *    (absent is runtime-limits' `cpuProbe`)
 *  @param {DoorIo} io @returns {Promise<Response>} */
export async function cpuProbeOp(stub, { iterations = null, budget_ms = null, run = null, probe = cpuProbe } = {},
                                 io) {
  const { json, storeSilent, doAnswer } = io;
  const beforeOut = await doAnswer(stub.fetch("http://x/cpuprobestate"));
  if (!beforeOut.answered) return notAnswered(beforeOut, "cpuprobe", io);
  if (!beforeOut.result) return storeSilent("cpuprobe");
  const iters = Math.max(100000, Number(iterations) || 2000000);
  const budget = Math.max(50, Number(budget_ms) || 20000);
  const id = typeof run === "string" && run ? run
    : `${new Date().toISOString().slice(0, 19)}Z~${crypto.randomUUID().slice(0, 8)}`;
  /** @param {string} path @param {unknown} body @returns {Promise<DoorAnswer>} */
  const post = (path, body) => doAnswer(stub.fetch(`http://x/${path}`, { method: "POST",
    headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
  const started = await post("cpuprobestart", { run: id, iterations: iters, budgetMs: budget });
  if (!started.answered) return notAnswered(started, "cpuprobe", io);
  /* the store's own `cpuprobestart` route's answer (R2), read as the key it names */
  const startedRow = /** @type {{readonly recorded?: unknown} | null | undefined} */ (started.result);
  if (!startedRow || startedRow.recorded !== true) return storeSilent("cpuprobe");
  let confirmed = 0;
  const UNCONFIRMED = Symbol("unconfirmed");
  /** @type {ProbeResult | null} */
  let r;
  try {
    r = await probe({
      startStep: 0, iterationsPerStep: iters, budgetMs: budget,
      checkpoint: async (/** @type {number} */ step, /** @type {number} */ elapsed) => {
        const w = await post("recordcpuprobestep", { run: id, step, elapsedMs: elapsed, iterations: iters });
        if (!w.answered) throw UNCONFIRMED;
        /* the store's own `recordcpuprobestep` route's answer (R2), read as the key it names */
        const wRow = /** @type {{readonly step?: unknown} | null | undefined} */ (w.result);
        if (!wRow || wRow.step !== step) throw UNCONFIRMED;
        confirmed = step;
      },
    });
  } catch (e) {
    if (e !== UNCONFIRMED) throw e;
    r = null;
  }
  /* R39: a probe the store stopped confirming returned no result of its own; the trail says how far it got. */
  const complete = r !== null;
  /** @type {ProbeResult | {completed: number, elapsed_ms: null, reason: null}} */
  const ran = r !== null ? r : { completed: confirmed, elapsed_ms: null, reason: null };
  if (r !== null) await post("cpuprobeend", { run: id, completed: r.completed, elapsedMs: r.elapsed_ms, reason: r.reason });
  const afterOut = await doAnswer(stub.fetch("http://x/cpuprobestate"));
  if (!afterOut.answered) return notAnswered(afterOut, "cpuprobe", io);
  return json({ ok: true, run: { ...ran, id }, state: afterOut.result, trail_complete: complete,
    ...(complete ? {} : { last_confirmed_step: confirmed }),
    note: complete
      ? localize("instance-setup.setup.this_run_returned_so_the", "this run RETURNED, so the ceiling is above its elapsed time. If a later run does not return, its last recorded step is the last one that fit and the ceiling lies just above that step's elapsed_ms.")
      : localize("instance-setup.setup.the_store_did_not_confirm", "the store did not confirm step {next}, so the probe stopped there and burned nothing more: the trail is incomplete, and the last step the store confirmed is {confirmed}.", { next: confirmed + 1, confirmed }) });
}

/* ============================================================================================================
 * THE REPORT OPS' DISPATCH (the legacy-index map's §4.4 plain move, K649 (7)): which of this module's Worker functions
 * answers each report op, moved out of `src/index.mjs`. The door resolves the store, the class and the viewer stamp
 * (`control-plane`'s) and hands them in; who may call each op is `op-declarations`' and `admission`'s.
 * ============================================================================================================ */

/* The admitted ops this module answers at the Worker. `bootstrap` is the public door's default answer (below). */
/** @type {readonly string[]} */
export const INSTANCE_SETUP_OPS = Object.freeze(["selftest", "livefire", "runtime", "cpuprobe"]);

/** One of INSTANCE_SETUP_OPS, answered. `storeName` is the namespace the door resolved, `cls` the caller's class,
 *  `viewer` the door's viewer stamp for that caller, `scratch` the rehearsal namespace's name.
 *  @param {string} op @param {URL} url the request's address (`cpuprobe` reads `iterations` and `budget_ms` from its query)
 *  @param {ReportEnv} env @param {string} storeName
 *  @param {InstanceSetupOpOptions} [options] the caller's stamps and the door's functions
 *  @returns {Promise<Response | null>} the op's answer, or null for an op not in INSTANCE_SETUP_OPS */
export async function instanceSetupOp(op, url, env, storeName, { cls = null, viewer = "", scratch = "scratch", json,
                                                                  doAnswer, storeSilent, storeRefusal } =
                                                                  /** @type {InstanceSetupOpOptions} the old default, kept */ ({})) {
  const io = { json, doAnswer, storeSilent, storeRefusal };
  const store = () => storeStub(env, storeName);
  /* selftest reports deployment health as JSON, so "did the deploy work" is a
     link rather than a command. It asserts every binding is present and that
     the store answers, and it never returns a secret. */
  if (op === "selftest") return selftest(env, storeName, { cls, scratch, viewer }, { json, doAnswer });

  if (op === "livefire") {
    const out = await livefire(env, storeName, { capacity: cls === "admin", viewer });
    /* D-506 / IC-265, on BOB #32's ruling of 2026-09-24 06:07Z. This read `out.ok ? 200 : 500`, and
       `out.ok` WAS the canary's verdict — which is why a failing canary answered `ok:false` with no
       code of any kind to every consumer that reads `ok:false` as a refusal. `out.ok` is now
       `true` whenever the op answered, and the verdict lives in `out.verdict` / `out.failing`.
       THE STATUS IS KEYED TO THE VERDICT, so it is byte-for-byte what it was for every outcome: a
       DIST gate or a curl that reads the status alone loses nothing to this change, which is the
       whole point of moving the verdict to keys of its own rather than deleting it from the wire. */
    return json(out, out.verdict === "pass" ? 200 : 500);
  }

  /* What runs here have COST, measured. A read, and the honest counterpart to
     the store's `capturelimit` read — a DO PATH and not an op, M0-12; nothing
     on the control plane reaches it — : that one reports a ceiling found by
     being refused, this one reports consumption found by measuring, because
     CPU has no catchable refusal to find a ceiling with. */
  if (op === "runtime") return runtimeOp(store(), io);

  /* Find the CPU ceiling by walking into it. Each completed step is
     checkpointed durably BEFORE the next begins, so when the isolate is killed
     the trail shows the last step that finished and the ceiling is bracketed.
     Probe class only: it burns compute on purpose and belongs nowhere near a
     member's session. */
  if (op === "cpuprobe") return cpuProbeOp(store(),
    { iterations: url.searchParams.get("iterations"), budget_ms: url.searchParams.get("budget_ms") }, io);

  return null;
}

/** What `instanceSetupOp` is handed: the caller's class and viewer stamp, the rehearsal namespace's name, and the door's
 *  functions.
 *  @typedef {Object} InstanceSetupOpOptions
 *  @property {string | null} [cls]
 *  @property {string} [viewer]
 *  @property {string} [scratch]
 *  @property {DoorJson} json
 *  @property {DoorRead} doAnswer
 *  @property {DoorSilence} storeSilent
 *  @property {DoorRefusal | undefined} [storeRefusal] */

/** R17 at the public door: op=bootstrap, the default answer of an unauthenticated call. REC-52: the same spread as
 *  the store reads'. A store silence used to leave a `{ok:true}` carrying the service name, the version and the
 *  bootstrap flag and NOTHING the store knows — an instance answering "here is what I am" while unable to say
 *  anything about itself. The installer and `newgroup` both read this op, so the false success reached a caller
 *  deciding whether an instance was ready. `members=1` adds each member's own build.
 *  @param {URL} url the request's address @param {BootstrapEnv} env @param {string | null} fp the caller's fingerprint, or null
 *  where no `ADMIN_TOKEN` is bound
 *  @param {BootstrapOptions} options the door's functions, the store's stub, the caller and the timing sink
 *  @returns {Promise<Response>} */
export function bootstrapOp(url, env, fp, { stub, json, storeSilent, storeRefusal, doAnswer, caller = null, stateTiming = null }) {
  return bootstrapReport(env, fp, { members: url.searchParams.get("members") === "1", stub, json, storeSilent,
                                    storeRefusal, doAnswer, caller, stateTiming });
}
