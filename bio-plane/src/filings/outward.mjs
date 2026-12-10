/* What filings reads in a text it prepares (requirements: `build/requirements/filings.md`, T45: R24, R34–R40, R43–R49;
 * Actions v0.2 rules 2, 3, 5, 8, 9, 12, 19, 21). Pure: nothing here reads the record or a module; `index.mjs` hands each
 * function what the record and the modules it uses answered. The one sentence split every check reads (R34, R43), the
 * classes this module gives a sentence itself (`question`, `own_doing`; reconciliation R7), the record check's verdicts
 * from `case-checker.checkAccount`'s departures (R34), the asking sentences of a notice (R38), the disclosures printed
 * first (R24, R35), and the keyed sentences whose words are the design stream's (each held here under its key, as
 * `words.json` holds it since T46, R52). */

import { word } from "./words.mjs";
import { localize } from "../setup-words/index.mjs";
/** @import { WordVars, WordError } from "../setup-words/index.mjs" */
/** @import { AccountAnswer } from "../case-checker/account.mjs" */

/**
 * R34: one sentence's verdict from the record check: `undetermined` when the check's answer was not read, `supported`
 * naming what it cites, `contradicted` naming what contradicts it, `unsupported` with the departure's words.
 * @template C
 * @typedef {{verdict: "undetermined", code: "RECORD_CHECK_UNREAD"}
 *   | {verdict: "supported", by: readonly C[]}
 *   | {verdict: "contradicted", code: string, contradicted_by: string}
 *   | {verdict: "unsupported", code: string, why: string}} Verdict
 */
/**
 * R38: what a notice may ask for, as the record states it; only `words` is read here, the rest is the caller's.
 * @typedef {{words?: unknown}} AllowedAsk
 */
/**
 * R24 (actions R74): an override's ground as the action's read states it, each member as stated.
 * @typedef {Object} OverrideGround
 * @property {unknown} [kind] `legal_deadline` or `irreversible_act`; another is no ground
 * @property {unknown} [citation]
 * @property {unknown} [date]
 * @property {unknown} [what]
 * @property {unknown} [when]
 */
/**
 * R24 (actions R8, R74): a premise override as the action's read answers it: its reason, its ground where one is
 * stated (a ground stated before T45 is none), who stated it and when.
 * @typedef {Object} OverrideRead
 * @property {OverrideGround | string | null} [ground]
 * @property {unknown} [reason]
 * @property {unknown} [by]
 * @property {unknown} [at]
 */
/**
 * R61, R63 (R60): a matter stake with who set it, when and from where.
 * @typedef {Object} MatterStake
 * @property {unknown} [stake] the stake's words, or `"undetermined"`; absent or null is none
 * @property {unknown} [set_by]
 * @property {unknown} [set_at] an ISO time; its date is printed
 * @property {unknown} [source] `"action"`, or anything else for the project
 */
/**
 * R35, R63 (actions R75, conformance R32): a group's public identity as a disclosure carries it.
 * @typedef {Object} DisclosedIdentity
 * @property {unknown} [name]
 * @property {unknown} [display_name]
 * @property {unknown} [domain]
 */
/**
 * R24, R35 (actions R75): one disclosure an action's read answers: `checked_held`, `accepted`, `override` or another
 * kind, with the members its kind reads.
 * @typedef {Object} Disclosure
 * @property {string | null} [kind]
 * @property {unknown} [checked_at]
 * @property {unknown} [group]
 * @property {unknown} [edition_date]
 * @property {unknown} [accepted_at]
 * @property {DisclosedIdentity | null} [identity]
 * @property {unknown} [stake]
 * @property {MatterStake | string | null} [matter_stake]
 * @property {OverrideGround | string | null} [ground]
 * @property {unknown} [reason]
 * @property {unknown} [by]
 * @property {unknown} [at]
 */
/**
 * R24, R35: a line printed first on what is prepared: the key its words are read by, the disclosure's kind, the words.
 * @typedef {{key: string, kind: string | null, text: string}} DisclosureLine
 */

/** A keyed sentence with its `{name}`s filled: the words `words.json` holds for `key`, read through setup-words' `word`
 *  (layer 1), never a copy (R52; T50, N1116, DEC-259). Every sentence this module writes into what it prepares, or
 *  answers beside it, is read this way: the pointers (R34, R38, R39, R48), the notices (R39, R45, R49), the voices
 *  (R44), the second approval (R42), the disclosures (R24, R35), the stake (R61, R63) and the review copy (R46).
 *  @type {(key: string, fill?: WordVars) => string}
 *  @throws {WordError} as setup-words' `word` */
export const keyed = (key, fill = {}) => word(key, fill);

/** R34, R43: the one split: a sentence ends at `.`, `!` or `?` before white space, or at a line break; each is kept
 *  whole and trimmed, and an empty one is dropped (the rule `wizard-scripts`' writing help reads, its R25).
 *  @param {unknown} text absent or null is no text; anything else is read as `String` writes it
 *  @returns {string[]} */
export function sentencesOf(text) {
  return String(text ?? "").split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
}

/** R34: a sentence that asks (it ends in a question mark, quotes and brackets after it aside). A question is never
 *  flagged.
 *  @type {(s: unknown) => boolean} */
export const isQuestion = (s) => /\?["'”’)\]]*$/.test(String(s).trim());

/** R34: the verdicts the record check gives a sentence, and the two classes this module gives itself. */
export const VERDICTS = Object.freeze(["supported", "unsupported", "contradicted", "undetermined", "question", "own_doing"]);

/** R34: each sentence's verdict from `checkAccount`'s answer over the sentences `judged` (their `index`es, each its
 *  account row's `ord`): no departure, `supported` naming what it cites; `ACCOUNT_CONTRADICTED_BY_RECORD`, `contradicted`
 *  naming what contradicts it (the departure's own words); any other departure `unsupported` with its words. An answer
 *  that is not `ok` reads every judged sentence undetermined, never supported.
 *  @template C
 *  @param {readonly number[]} judged the judged sentences' indexes
 *  @param {AccountAnswer | null | undefined} answer the check's answer; absent is not read
 *  @param {readonly C[]} cites what a supported sentence names
 *  @returns {Map<number, Verdict<C>>} */
export function verdictsOf(judged, answer, cites) {
  /** @type {Map<number, Verdict<C>>} */
  const out = new Map([]);
  if (!answer || answer.ok !== true || !Array.isArray(answer.departures)) {
    for (const i of judged) out.set(i, { verdict: "undetermined", code: "RECORD_CHECK_UNREAD" });
    return out;
  }
  for (const i of judged) out.set(i, { verdict: "supported", by: cites });
  for (const d of answer.departures) {
    const prior = out.get(d.ord);
    if (prior === undefined) continue;
    if (d.code === "ACCOUNT_CONTRADICTED_BY_RECORD")
      out.set(d.ord, { verdict: "contradicted", code: d.code, contradicted_by: d.detail });
    else if (prior.verdict !== "contradicted") out.set(d.ord, { verdict: "unsupported", code: d.code, why: d.detail });
  }
  return out;
}

/** R38: a sentence that asks something of its reader (a request, a demand or an instruction), questions aside. */
const ASKING_RE = /\b(?:we (?:ask|request|demand|call on|urge|expect|require)|(?:you|the \w+) (?:must|shall|should|need to|are asked to|is asked to)|please|we would like)\b/i;
/** @type {(s: unknown) => boolean} */
export const asks = (s) => !isQuestion(s) && ASKING_RE.test(String(s));

/* Lower case, white space collapsed, plain quotes. */
const flat = (/** @type {unknown} */ s) => String(s ?? "").toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();

/** R38: whether an asking sentence asks only for what the record lets a notice ask: what a standard requires (the
 *  determination's comparison rows), remedy of a recorded consequence (its affected part) or a route the profile names
 *  (an action kind's label or a procedure guide's route). `allowed` is `[{what, words, source}]`; answers the first that
 *  the sentence names, or null.
 *  @template {AllowedAsk} A
 *  @param {unknown} sentence
 *  @param {readonly A[]} allowed
 *  @returns {A | null} */
export function askAllowed(sentence, allowed) {
  const s = flat(sentence);
  for (const a of allowed) {
    const w = flat(a.words);
    if (w && w.length >= 4 && s.includes(w)) return a;
  }
  return null;
}

/** R24: an override's ground in words (actions R74: a legal deadline with its citation and date, or an imminent
 *  irreversible act with what and when); null for an override stated before T45, which states none.
 *  @param {OverrideGround | string | null | undefined} g
 *  @returns {string | null}
 *  @throws {WordError} as setup-words' `word` */
export function groundWords(g) {
  if (!g || typeof g !== "object") return null;
  if (g.kind === "legal_deadline")
    return word("filings.legal_deadline_falling", { citation: g.citation ?? word("filings.citation_stated"),
                                                    date: g.date ?? word("filings.date_stated") });
  if (g.kind === "irreversible_act")
    return word("filings.imminent_irreversible_act", { what: g.what ?? word("filings.stated"), when: g.when ?? word("filings.time_stated") });
  return null;
}

/** R24: the words a draft, packet or communication prepared from an action carrying a premise override opens with. */
export const OVERRIDE_HEAD = word("filings.rests_unestablished_premise");
/** R24: the disclosure line, from the override as the action's read answers it (actions R8, R74): its reason, its
 *  ground where one is stated, who stated it and when.
 *  @param {OverrideRead} o
 *  @returns {string}
 *  @throws {WordError} as setup-words' `word` */
export function overrideDisclosure(o) {
  const g = groundWords(o.ground);
  return word("filings.stated_by_at", { override_head: OVERRIDE_HEAD, reason: o.reason,
                                        grade: g ? word("filings.ground", { grade: g }) : "",
                                        by: o.by ?? word("filings.author_record_name"), at: o.at ?? word("filings.date_record_state") });
}

/** R61, R63 (T50; N933): a matter stake in words, as `{stake, set_by, set_at, source}` (R60) or the string
 *  `"undetermined"` (conformance R41): null for none. An unread stake is told as unread, never as none
 *  (`stake.unreadable`). With `source` true the line names who set it and when (the in-band block, R61); without, only
 *  the stake (an accepted source's, R63, whose stating group is not ours).
 *  @param {MatterStake | string | null | undefined} m
 *  @param {{source?: boolean}} [how]
 *  @returns {string | null}
 *  @throws {WordError} as setup-words' `word` */
export function matterWords(m, { source = false } = {}) {
  if (m == null) return null;
  const s = m && typeof m === "object" ? m.stake : m;
  if (s === null || s === undefined) return null;
  const head = word("stake.inmatter");
  if (s === "undetermined") return `${head}: ${word("stake.unreadable")}`;
  if (!source || !m || typeof m !== "object") return `${head}: ${s}`;
  const key = m.source === "action" ? "stake.source.action" : "stake.source.project";
  const date = typeof m.set_at === "string" && m.set_at ? m.set_at.slice(0, 10) : word("filings.date_record_state");
  return `${head}: ${s} (${word(key, { who: m.set_by || word("filings.author_record_name"), date })})`;
}

/** R35, R63: a group's public identity and declared stake in words, as the disclosure carries them (`actions` R75, from
 *  conformance R32): undetermined where the import recorded none; (T50) its stake in the matter after them, when the
 *  disclosure carries one (`matter_stake`, `actions` R105), and nothing added when it carries none.
 *  @param {Disclosure} d
 *  @returns {string} */
function identityWords(d) {
  const id = d.identity && typeof d.identity === "object" ? d.identity : null;
  const name = id ? [id.name ?? id.display_name, id.domain].filter(Boolean).join(", ") : "";
  const stake = d.stake == null ? localize("filings.outward.none_declared", "none declared") : String(d.stake);
  const matter = matterWords(d.matter_stake);
  const head = word("filings.public_identity_declared", { name: name || localize("filings.outward.undetermined", "undetermined"), stake });
  return matter ? `${head} ${matter}.` : head;
}

/** R24, R35: every disclosure an action's read answers (`actions` R75), in its order, as lines printed first on what is
 *  prepared from it, each `{key, kind, text}`; the held and accepted sentences canon's (keyed), the override R24's. With
 *  no `disclosures` read (an action read before T45), the override alone. A disclosure of another kind is printed by
 *  its kind, never dropped.
 *  @param {Disclosure[] | null | undefined} disclosures absent or not a list is none read
 *  @param {OverrideRead | null | undefined} override
 *  @returns {DisclosureLine[]}
 *  @throws {WordError} as setup-words' `word` */
export function disclosureLines(disclosures, override) {
  const list = Array.isArray(disclosures) ? disclosures.filter((d) => d && typeof d === "object") : null;
  if (!list) return override ? [{ key: "filings.override", kind: "override", text: overrideDisclosure(override) }] : [];
  return list.map((d) => {
    if (d.kind === "checked_held")
      return { key: "prepared.rests.held", kind: d.kind, text: word("prepared.rests.held", { date: d.checked_at ?? word("filings.date_stated") }) };
    if (d.kind === "accepted")
      return { key: "prepared.rests.accepted", kind: d.kind,
               text: `${word("prepared.rests.accepted", { group: d.group ?? word("filings.group_named"),
                                                           date: d.edition_date ?? word("filings.date_stated"),
                                                           date_accepted: d.accepted_at ?? word("filings.date_stated") })} ${identityWords(d)}` };
    if (d.kind === "override") return { key: "filings.override", kind: d.kind, text: overrideDisclosure({ ...(override || {}), ...d }) };
    return { key: `filings.disclosure.${d.kind}`, kind: d.kind ?? null, text: word("filings.disclosed", { date: JSON.stringify(d) }) };
  });
}
