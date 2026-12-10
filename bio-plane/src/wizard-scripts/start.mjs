/* wizard-scripts: the front door's routes and the assistant's proposal of one (requirements:
 * `build/requirements/wizard-scripts.md`, R23, R28; DEC-129 (7), (2); N820, N821; D52, D53; K2418). Pure: nothing here
 * writes, calls a model or throws. The door's words are the design stream's (`FRONT_DOORS`, N821) and its screens the
 * UX stream's: no route here carries words, a place or a law. */

/** R23 (D52, D53): the six places a first message leads to, by the member's choice: a new project (a member's own
 *  matter with a public body goes to a hidden project of hers, `project-roster` creation with visibility `hidden`); an
 *  existing question or project (found at the door, R23's `matches`); a lead, optionally watched (`following`), which
 *  may become a project later; a step for understanding (`steps` R1, placed in the group or a project); an action; or
 *  "not Civicsmith's", with a pointer (profile data, handed in at registration, never named here). */
/** @type {readonly StartRoute[]} */
export const START_ROUTES = Object.freeze([
  Object.freeze({ route: "project", own_matter: Object.freeze({ visibility: "hidden" }) }),
  Object.freeze({ route: "existing", finds: Object.freeze(["question", "project"]) }),
  Object.freeze({ route: "lead", watch: "optional", becomes: Object.freeze(["project"]) }),
  Object.freeze({ route: "step", placed: Object.freeze(["group", "project"]) }),
  Object.freeze({ route: "action" }),
  Object.freeze({ route: "elsewhere" }),
]);
/** R23: the kinds of existing work the door shows as matching a message. */
/** @type {readonly MatchKind[]} */
export const MATCH_KINDS = Object.freeze(["question", "project", "step"]);
/** R23: the most matches the door shows. */
export const MATCHES_MAX = 20;
/** R28: the most parts of one message read. */
export const PARTS_MAX = 50;

import { word } from "../setup-words/index.mjs";
import { WIZARD_SCRIPTS_CHECKS } from "./checks.mjs";

/** R23: one of the six places a first message leads to, and what the door says of it.
 *  @typedef {{readonly route: string, readonly own_matter?: {readonly visibility: string}, readonly finds?: readonly string[],
 *    readonly watch?: string, readonly becomes?: readonly string[], readonly placed?: readonly string[]}} StartRoute */
/** A kind of existing work the door shows (R23). @typedef {"question" | "project" | "step"} MatchKind */
/** R23: one piece of existing work matching a message. @typedef {{kind: MatchKind, id: string, name: string | null}} Match */
/** An object handed in, read member by member (R2: a caller's value, guarded here). @typedef {{readonly [key: string]: unknown}} Members */
/** R28: a project proposed for the parts that share a subject, each part a question of it, named by its place.
 *  @typedef {{route: "project", subject: string | null, questions: number[]}} ProjectProposal */
/** R28: a rumour part proposed as a lead, never as a question. @typedef {{route: "lead", part: number, watch: false}} LeadProposal */
/** R28: the assistant's proposal, labelled the machine's; the member decides.
 *  @typedef {{ok: true, proposals: (ProjectProposal | LeadProposal)[], label: {kind: "machine"}, decides: "member"}} StartProposal */
/** R28 (K2574): a proposal holding a rumour part as a project's question, refused, naming the part (null where the proposal
 *  could not be read through).
 *  @typedef {{ok: false, reason: "START_RUMOUR_AS_QUESTION", code: "START_RUMOUR_AS_QUESTION", check: string, translation: string,
 *    part: number | null, detail: string}} StartRumourRefusal */

/** @param {unknown} v @returns {v is Members} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** A list handed in, read item by item. @typedef {readonly unknown[]} HandedList */
/** A list, read item by item (`Array.isArray`). @param {unknown} v @returns {v is HandedList} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v @param {number} [max] @returns {string | null} */
const line = (v, max = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
/** @param {unknown} v @returns {v is MatchKind} */
const isMatchKind = (v) => MATCH_KINDS.some((k) => k === v);

/** R23: existing work as the registered finder answered it, each `{kind, id, name}` of a kind the door shows, at most
 *  `MATCHES_MAX`, each id once; anything else dropped. */
/** @param {unknown} found @returns {Match[]} */
export function matchesOf(found) {
  /** @type {Match[]} */
  const out = [];
  /** @type {Set<string>} */
  const seen = new Set();
  for (const m of isList(found) ? found : []) {
    if (!isObj(m)) continue;
    const kind = m.kind, id = line(m.id);
    if (!isMatchKind(kind) || !id || seen.has(`${kind}:${id}`)) continue;
    seen.add(`${kind}:${id}`);
    out.push({ kind, id, name: line(m.name) });
    if (out.length === MATCHES_MAX) break;
  }
  return out;
}

/** R28 (pure; D52 detail): the assistant's proposal for a message it reads as tangled, from its reading `parts`, each
 *  `{text, subject, rumour}`: every rumour part proposed as a lead, never as a question (so never as one aimed at a
 *  person); the other parts grouped by subject (compared without case or surrounding space), one project for each
 *  subject with one question per part, so parts that share a subject are one project with several questions and parts
 *  that do not are separate projects (a part with no subject its own). Parts are named by their place in `parts`, from
 *  0. A proposal, labelled the machine's: the member decides; it writes nothing. */
/** @param {{parts?: unknown}} [asked] @returns {StartProposal} */
export function proposeStart({ parts = [] } = {}) {
  const list = (isList(parts) ? parts : []).slice(0, PARTS_MAX);
  /** @type {[string, ProjectProposal][]} */
  const none = [];
  const projects = new Map(none);
  /** @type {LeadProposal[]} */
  const leads = [];
  list.forEach((p, i) => {
    if (!isObj(p)) return;
    if (p.rumour === true) { leads.push({ route: "lead", part: i, watch: false }); return; }
    const subject = line(p.subject);
    const key = subject ? subject.toLowerCase().replace(/\s+/g, " ") : `\u0000${i}`;
    let project = projects.get(key);
    if (!project) { project = { route: "project", subject, questions: [] }; projects.set(key, project); }
    project.questions.push(i);
  });
  return { ok: true, proposals: [...projects.values(), ...leads], label: { kind: "machine" }, decides: "member" };
}

/** R28 (pure; K2574): the check the door runs on any proposal the assistant makes for a message, against its own reading
 *  `parts`: `{ok: true}`, or `START_RUMOUR_AS_QUESTION` naming the first rumour part a `project` proposal holds as one
 *  of its questions (a rumour is proposed as a lead, never as a question aimed at a person). A proposal that is not one
 *  answers `{ok: true}` with nothing to check; one that cannot be read through is refused (fail closed). Writes nothing;
 *  never throws. */
/** @param {{proposal?: unknown, parts?: unknown}} [asked] @returns {{ok: true} | StartRumourRefusal} */
export function checkStartProposal({ proposal = null, parts = [] } = {}) {
  try {
    const list = isList(parts) ? parts : [];
    const proposals = isObj(proposal) && isList(proposal.proposals) ? proposal.proposals : isList(proposal) ? proposal : [];
    /** @param {unknown} v @returns {boolean} */
    const isRumour = (v) => isObj(v) && v.rumour === true;
    for (const p of proposals) {
      if (!isObj(p) || p.route !== "project" || !isList(p.questions)) continue;
      const questions = p.questions;
      /** @type {number | undefined} */
      let i;
      for (const q of questions) if (typeof q === "number" && Number.isInteger(q) && isRumour(list[q])) { i = q; break; }
      /* DEC-49 REGION is-start-rumour */
      if (i !== undefined) return rumourRefusal(i);
      /* END DEC-49 REGION is-start-rumour */
    }
    return { ok: true };
  } catch { return rumourRefusal(null); }
}
/** @param {number | null} part @returns {StartRumourRefusal} */
function rumourRefusal(part) {
  const row = WIZARD_SCRIPTS_CHECKS.START_RUMOUR_AS_QUESTION;
  return { ok: false, reason: "START_RUMOUR_AS_QUESTION", code: "START_RUMOUR_AS_QUESTION", check: row.check, translation: row.translation,
           part, detail: word("wizard-scripts.refusal.rumor_as_lead") };
}
