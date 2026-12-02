// @ts-check
/* record-grammar: the one accepting act's record (R52; T41-1, N820; D3; K2405, K2418). Investigation §5: "One accepting
   act for every kind of proposal: a find, a hunch, a proposed question or step, or the reading of a passage. The member
   takes it up as proposed, takes it up edited, or writes her own instead, and the record keeps which." Every owner of an
   accepting act (`steps` R24, `hypotheses` R17, `run-productions` R22, `question-explorer` R6, `investigation` R12, R20,
   `case-authoring` R64) records this one shape, so "how often each kind is accepted unchanged" is one count over one
   field, group-wide (D3), and no owner spells the forms again.

   It refuses nothing on vouching grounds: which acts would make a member vouch for a legal or authored statement is
   each owner's, and that owner refuses `as_proposed` with `ACCEPT_MUST_REAUTHOR`, the one spelling held here. What it
   does refuse is a record that is not an acceptance at all: an unknown form, no proposal, no kind, no time, or no member
   (accepting is a member's act; a machine identity never accepts, R15). Pure: the caller stamps `at` (R24). */

import { isMachineIdentity } from './actors.mjs';
import { ISO_TS_RE } from './ids.mjs';

/** R52: the three forms of the one accepting act, in this order.
 *  @type {ReadonlyArray<string>} */
export const ACCEPTANCE_FORMS = Object.freeze(['as_proposed', 'edited', 'own_instead']);

/** R52: the code an act's owner refuses `as_proposed` with, where accepting would make a member vouch for a legal or
 *  authored statement (an action's reason, a case statement, a testimony): she writes it in her own words.
 *  @type {string} */
export const ACCEPT_MUST_REAUTHOR = 'ACCEPT_MUST_REAUTHOR';

/** @param {unknown} v @returns {boolean} */
const blank = (v) => typeof v !== 'string' || v.trim() === '';

/** Any object's members, read by name: what each string key holds, unknown until read.
 *  @typedef {{[key: string]: unknown}} Members */
/** @param {unknown} x @returns {x is Members} */
const isObject = (x) => !!x && typeof x === 'object';

/**
 * The one accepting act's record.
 * @typedef {Object} Acceptance
 * @property {string} proposal what was proposed
 * @property {string} form one of `ACCEPTANCE_FORMS`
 * @property {string} by the member who accepted
 * @property {string} at the instant, `ISO_TS_RE`'s form
 * @property {string} kind the kind of proposal
 */

/** R52: the one shape every accepting act records, `{proposal, form, by, at, kind}`, frozen, with no other key. Throws a
 *  `TypeError` naming the field for a blank or non-string `proposal` or `kind`, a `form` outside `ACCEPTANCE_FORMS`, a
 *  blank `by` or one that is a machine identity, or an `at` that is not `ISO_TS_RE`'s instant.
 *  @param {unknown} input
 *  @returns {Readonly<Acceptance>}
 *  @throws {TypeError} naming the field that is not an acceptance's */
export function acceptanceRecord(input) {
  /** @type {Members} */
  const none = {};
  const { proposal, form, by, at, kind } = isObject(input) ? input : none;
  if (typeof proposal !== 'string' || blank(proposal)) throw new TypeError('acceptanceRecord: proposal must be a non-blank string');
  if (typeof form !== 'string' || !ACCEPTANCE_FORMS.includes(form))
    throw new TypeError(`acceptanceRecord: form must be one of ${ACCEPTANCE_FORMS.join(', ')}`);
  if (typeof by !== 'string' || blank(by) || isMachineIdentity(by)) throw new TypeError('acceptanceRecord: by must be a member, not blank or a machine');
  if (typeof at !== 'string' || !ISO_TS_RE.test(at)) throw new TypeError('acceptanceRecord: at must be YYYY-MM-DDTHH:MM:SSZ');
  if (typeof kind !== 'string' || blank(kind)) throw new TypeError('acceptanceRecord: kind must be a non-blank string');
  return Object.freeze({ proposal, form, by, at, kind });
}
