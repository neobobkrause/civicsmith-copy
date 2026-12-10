/* stewards: the service's vocabulary, its configuration (R1, R10), and the deploy check (R2, R21). Pure: no I/O. */
import { GROUP_SLUG_RE } from "../../bio-plane/src/setup-fleet.mjs";
import { localize } from "../../bio-plane/src/setup-words/index.mjs";

/** The kinds of abuse a report names (R3).
 * @typedef {"fabricated_evidence"|"harassment"|"impersonation"|"other"} Kind */
/** A steward's decision on a report (R12).
 * @typedef {"dismiss"|"withdraw"} Decision */
/** The shared services a steward may withdraw an item of (R12).
 * @typedef {"shared_profile"|"template_library"|"public_listing"} SharedService */
/** A report's state, as the store keeps it.
 * @typedef {"undecided"|"dismissed"|"withdrawn"} State */
/** One steward's line of STEWARD_KEYS (R10): the name and the SHA-256 of the key, in lower-case hex.
 * @typedef {{name: string, sha: string}} StewardKey */
/**
 * The Worker's vars and secrets the configuration is read from (R1); each may be absent.
 * @typedef {Object} ConfigEnv
 * @property {string} [STEWARDS_ADDRESS]
 * @property {string} [REPORT_RETENTION_DAYS]
 * @property {string} [CONTACT_RETENTION_DAYS]
 * @property {string} [STEWARD_KEYS]
 * @property {string} [SOURCE_KEY]
 * @property {string} [NOTIFY_FROM]
 */
/**
 * The configuration of a service that is open (R1): every value it needs set and well formed.
 * @typedef {Object} OpenConfig
 * @property {true} open
 * @property {string} address the stewards' contact address
 * @property {number} reportDays
 * @property {number} contactDays
 * @property {StewardKey[]} stewards
 * @property {string} sourceKey
 * @property {string | null | undefined} from the notice's sender address
 */
/**
 * The configuration of a service not yet open (R1): each value null when absent, empty or malformed.
 * @typedef {Object} ClosedConfig
 * @property {false} open
 * @property {string | null | undefined} address
 * @property {number | null} reportDays
 * @property {number | null} contactDays
 * @property {StewardKey[] | null} stewards
 * @property {string | null} sourceKey
 * @property {string | null | undefined} from
 */
/** The configuration as the service reads it (R1): open only when every value it needs is set and well formed.
 * @typedef {OpenConfig | ClosedConfig} Config */
/**
 * The deploy configuration's vars that the deploy check reads (R2), as wrangler.jsonc holds them.
 * @typedef {Object} WranglerVars
 * @property {unknown} [STEWARDS_ADDRESS]
 * @property {unknown} [REPORT_RETENTION_DAYS]
 * @property {unknown} [CONTACT_RETENTION_DAYS]
 * @property {unknown} [STEWARD_KEYS]
 * @property {unknown} [SOURCE_KEY]
 */
/** A mail binding of the deploy configuration.
 * @typedef {{name?: unknown, destination_address?: unknown}} WranglerMailBinding */
/**
 * The parts of the deploy configuration (wrangler.jsonc, this module's own) that the deploy checks read.
 * @typedef {Object} WranglerConfig
 * @property {unknown} [account_id]
 * @property {WranglerVars} [vars]
 * @property {WranglerMailBinding[]} [send_email]
 */
/** What the deploy check finds missing or malformed: the name, and the problem in words.
 * @typedef {{name: string, problem: string}} Problem */
/**
 * A request's body, as the Worker parses it (JSON or a form): fields by name, each of no known kind until checked.
 * @typedef {{[name: string]: unknown}} Body */
/** A report that passed R3's checks.
 * @typedef {{kind: Kind, concerns: string, description: string, contact: string | null}} Report */
/** R3's answer: the refusal's code and field, or the report.
 * @typedef {{code: ReportRefusal, field: string, report?: undefined} | {code?: undefined, field?: undefined, report: Report}} ReportCheck */
/** R3's refusals, in its order.
 * @typedef {"REPORT_KIND_UNKNOWN"|"REPORT_CONCERNS_INVALID"|"REPORT_DESCRIPTION_INVALID"|"REPORT_CONTACT_INVALID"} ReportRefusal */

/** @type {ReadonlyArray<Kind>} */
export const KINDS = Object.freeze(["fabricated_evidence", "harassment", "impersonation", "other"]);
/** @type {ReadonlyArray<Decision>} */
export const DECISIONS = Object.freeze(["dismiss", "withdraw"]);
/** @type {ReadonlyArray<SharedService>} */
export const SHARED_SERVICES = Object.freeze(["shared_profile", "template_library", "public_listing"]);
/** @type {ReadonlyArray<State>} */
export const STATES = Object.freeze(["undecided", "dismissed", "withdrawn"]);

export const PINNED_ACCOUNT = "20b533579290b9b93168345edd3b7f72";
/** @type {ReadonlyArray<"STEWARDS_ADDRESS"|"REPORT_RETENTION_DAYS"|"CONTACT_RETENTION_DAYS">} */
export const OPEN_VARS = Object.freeze(["STEWARDS_ADDRESS", "REPORT_RETENTION_DAYS", "CONTACT_RETENTION_DAYS"]);
/** @type {ReadonlyArray<"STEWARD_KEYS"|"SOURCE_KEY">} */
export const OPEN_SECRETS = Object.freeze(["STEWARD_KEYS", "SOURCE_KEY"]);

/* R3's and R12's caps. */
export const CAPS = Object.freeze({ body: 16 * 1024, concerns: 2048, description: 8000, contact: 254, reason: 4000, item: 512 });

/** @param {string} s @returns {number} */
const chars = (s) => [...s].length;
/** @param {string} s @returns {number} */
const utf8Len = (s) => new TextEncoder().encode(s).length;

/* R1: exactly one e-mail address, one local@domain. */
/** @param {unknown} v @returns {boolean} */
export function validAddress(v) {
  if (typeof v !== "string" || v.length === 0 || v.length > 254) return false;
  return /^[^\s@,<>"()\[\];:\\]+@[^\s@,<>"()\[\];:\\]+\.[^\s@,<>"()\[\];:\\.]+$/.test(v) && !/\.\./.test(v);
}

/* R1: a whole number from 1 to 3650, written plainly. */
/** @param {unknown} v @returns {number | null} */
export function retentionDays(v) {
  if (typeof v === "number" && Number.isInteger(v)) v = String(v);
  if (typeof v !== "string" || !/^[1-9][0-9]{0,3}$/.test(v)) return null;
  const n = Number(v);
  return n <= 3650 ? n : null;
}

/* R10: one line per steward, `name:sha256`; any malformed line makes the whole value unset. */
/** @param {unknown} v @returns {StewardKey[] | null} */
export function parseStewardKeys(v) {
  if (typeof v !== "string") return null;
  /** @type {StewardKey[]} */
  const out = [];
  for (const raw of v.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const at = line.lastIndexOf(":");
    if (at < 1) return null;
    const name = line.slice(0, at), sha = line.slice(at + 1).toLowerCase();
    if (chars(name) > 64 || /[\u0000-\u001f\u007f-\u009f]/u.test(name) || !/^[0-9a-f]{64}$/.test(sha)) return null;
    if (out.some((s) => s.name === name)) return null;
    out.push({ name, sha });
  }
  return out.length ? out : null;
}

/* R1: the configuration as the service reads it, each value null when absent, empty or malformed. */
/** @param {ConfigEnv} [env] @returns {Config} */
export function readConfig(env = {}) {
  const address = validAddress(env.STEWARDS_ADDRESS) ? env.STEWARDS_ADDRESS : null;
  const reportDays = retentionDays(env.REPORT_RETENTION_DAYS);
  const contactDays = retentionDays(env.CONTACT_RETENTION_DAYS);
  const stewards = parseStewardKeys(env.STEWARD_KEYS);
  const sourceKey = typeof env.SOURCE_KEY === "string" && utf8Len(env.SOURCE_KEY) >= 32 ? env.SOURCE_KEY : null;
  const from = validAddress(env.NOTIFY_FROM) ? env.NOTIFY_FROM : null;
  const open = !!(address && reportDays && contactDays && stewards && sourceKey);
  return /** @type {Config} open exactly when each value it needs is set */ ({ open, address, reportDays, contactDays, stewards, sourceKey, from });
}

/* JSONC as wrangler writes it: comments and trailing commas outside strings. */
/* Its result is JSON.parse's, of no stated kind: the caller gives it a shape where it reads it. */
/** @param {string} text */
export function parseJsonc(text) {
  let out = "", i = 0, inStr = false;
  while (i < text.length) {
    const c = text[i], d = text[i + 1];
    if (inStr) {
      out += c;
      if (c === "\\") { out += d ?? ""; i += 2; continue; }
      if (c === '"') inStr = false;
      i++;
    } else if (c === '"') { inStr = true; out += c; i++; }
    else if (c === "/" && d === "/") { while (i < text.length && text[i] !== "\n") i++; }
    else if (c === "/" && d === "*") { i += 2; while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++; i += 2; }
    else { out += c; i++; }
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1"));
}

/* The deploy configuration, read from its text (this module's own wrangler.jsonc) or as already read. */
/** @param {string | WranglerConfig | undefined} w @returns {WranglerConfig} */
const asConfig = (w) => (typeof w === "string" ? /** @type {WranglerConfig} this module's own deploy configuration */ (parseJsonc(w)) : w || {});

/* R2: null when the deploy configuration would open the service; otherwise what is missing or malformed, by name and
   in words. Secret values are never seen here, only their names. */
/** @param {{wranglerJsonc?: string | WranglerConfig, secretNames?: ReadonlyArray<string>}} [options] @returns {Problem[] | null} */
export function checkOpen({ wranglerJsonc, secretNames = [] } = {}) {
  /** @type {WranglerConfig} */
  let cfg;
  try { cfg = asConfig(wranglerJsonc); } catch { return [{ name: "wrangler.jsonc", problem: localize("stewards.config.deploy_configuration_unreadable", "the deploy configuration could not be read") }]; }
  const vars = cfg.vars || {}, problems = /** @type {Problem[]} */ ([]);
  if (!(("STEWARDS_ADDRESS") in vars)) problems.push({ name: "STEWARDS_ADDRESS", problem: localize("stewards.config.address_not_set", "is not set: the stewards' contact address is missing") });
  else if (!validAddress(vars.STEWARDS_ADDRESS)) problems.push({ name: "STEWARDS_ADDRESS", problem: localize("stewards.config.address_not_one", "is not exactly one e-mail address") });
  for (const n of /** @type {ReadonlyArray<"REPORT_RETENTION_DAYS"|"CONTACT_RETENTION_DAYS">} */ (["REPORT_RETENTION_DAYS", "CONTACT_RETENTION_DAYS"])) {
    if (!(n in vars)) problems.push({ name: n, problem: localize("stewards.config.retention_not_set", "is not set: a retention period in days is missing") });
    else if (retentionDays(vars[n]) == null) problems.push({ name: n, problem: localize("stewards.config.retention_not_days", "is not a whole number of days from 1 to 3650") });
  }
  const names = new Set(secretNames);
  for (const n of OPEN_SECRETS) if (!names.has(n)) problems.push({ name: n, problem: localize("stewards.config.secret_missing", "is not among the Worker's secrets") });
  for (const n of OPEN_SECRETS) if (n in vars) problems.push({ name: n, problem: localize("stewards.config.secret_in_vars", "must be a secret, never a plain variable") });
  const dest = (cfg.send_email || []).find((b) => b.name === "NOTIFY")?.destination_address;
  if (dest != null && dest !== vars.STEWARDS_ADDRESS) problems.push({ name: "NOTIFY", problem: localize("stewards.config.notify_destination_differs", "the mail binding's destination is not STEWARDS_ADDRESS") });
  return problems.length ? problems : null;
}

/* R2, R21: the account the configuration deploys to is the project's pinned one. */
/** @param {string | WranglerConfig} [wranglerJsonc] @returns {Problem | null} */
export function checkAccount(wranglerJsonc) {
  /** @type {WranglerConfig} */
  let cfg;
  try { cfg = asConfig(wranglerJsonc); } catch { return { name: "account_id", problem: localize("stewards.config.deploy_configuration_unreadable", "the deploy configuration could not be read") }; }
  return cfg.account_id === PINNED_ACCOUNT ? null
    : { name: "account_id", problem: localize("stewards.config.account_not_pinned", "is not the project's pinned Cloudflare account ({account})", { account: PINNED_ACCOUNT }) };
}

/* R3: the report's fields, in R3's refusal order. Answers {code, field} or {report}. */
/** @param {Body | null | undefined} body @returns {ReportCheck} */
export function validateReport(body) {
  const b = body && typeof body === "object" ? body : {};
  if (typeof b.kind !== "string" || !/** @type {ReadonlyArray<string>} */ (KINDS).includes(b.kind)) return { code: "REPORT_KIND_UNKNOWN", field: "kind" };
  if (!validConcerns(b.concerns)) return { code: "REPORT_CONCERNS_INVALID", field: "concerns" };
  if (typeof b.description !== "string" || chars(b.description) < 1 || chars(b.description) > CAPS.description)
    return { code: "REPORT_DESCRIPTION_INVALID", field: "description" };
  /** @type {{} | null | undefined} */
  let contact = b.contact;
  if (contact === undefined || contact === null || contact === "") contact = null;
  else if (typeof contact !== "string" || chars(contact) > CAPS.contact) return { code: "REPORT_CONTACT_INVALID", field: "contact" };
  return { report: { kind: /** @type {Kind} checked above */ (b.kind), concerns: /** @type {string} checked above */ (b.concerns), description: b.description, contact } };
}

/* R3: a team's short name, or an https:// address with no credentials. */
/** @param {unknown} v @returns {boolean} */
export function validConcerns(v) {
  if (typeof v !== "string" || v.length === 0 || chars(v) > CAPS.concerns) return false;
  if (GROUP_SLUG_RE.test(v)) return true;
  if (!v.startsWith("https://") || /[\s\u0000-\u001f\u007f]/u.test(v)) return false;
  try { const u = new URL(v); return u.protocol === "https:" && !!u.hostname && !u.username && !u.password; } catch { return false; }
}

/** A withdrawal's target (R12): a shared service and its item.
 * @typedef {{service: SharedService, item: string}} Target */
/* R12's target. */
/** @param {unknown} w @returns {w is Target} */
export function validTarget(w) {
  const t = /** @type {Body | null | undefined} the value handed in, its fields read only as checked below */ (w);
  return !!t && typeof t === "object" && /** @type {ReadonlyArray<unknown>} */ (SHARED_SERVICES).includes(t.service)
    && typeof t.item === "string" && chars(t.item) >= 1 && chars(t.item) <= CAPS.item;
}

/* R12, R13: a reason, not blank, within its cap. */
/** @param {unknown} r @returns {boolean} */
export const validReason = (r) => typeof r === "string" && r.trim().length > 0 && chars(r) <= CAPS.reason;
