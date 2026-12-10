/* capture — the information grammar, C-2.7 (K585 (3)'s capture ruling; `build/plan/draft-T18.md` §1b; R89). The type
 * arm the catalogue's `checkBundle` runs over an `information` bundle: its two enumerations, the source and monitoring
 * blocks, the content hash (recomputed from the canonical dataset when both exist), what the verified state requires,
 * and the change records. Capture owns it because capture brings information into the record and is the earliest
 * module that owns their intake (the ruling). It leaves the catalogue by REGISTERING with record-core's grammar seam
 * (`registerGrammar`, its R67), once per storage in `captureOf`: record-core's audit and promotion's gate pass the
 * registrations to `checkBundle` as `opts.grammars`, and a grammar claiming an arm's whole id list runs IN THAT ARM'S
 * PLACE over the same context, so the findings, their ids, severities and order are the catalogue's own. Copied
 * whole from the catalogue in T18; the catalogue holds a copy (rule 1, K767) only for the callers that still judge
 * through its own `checkBundle` without registering this grammar (instance-setup's tests), and the last of them to
 * re-point deletes it. Its shared grammar (`canonicalJson`, `ISO_TS_RE`) is record-grammar's (its R2, R12). Pure: no
 * store, no network, no clock. */
import { canonicalJson, ISO_TS_RE } from "../record-grammar/index.mjs";
import { localize } from '../setup-words/index.mjs';

/** @import { BundleContext } from "../record-grammar/bundle.mjs" */
/** @import { Finding, FrontValue } from "../record-grammar/frontmatter.mjs" */

/** The catalogue's finding shape (`f`), so a finding from this arm is the one the built-in arm made.
   @param {string} check @param {'error'|'warn'|'info'} severity @param {string} message @param {string[]} [repairs]
   @returns {Finding} */
const f = (check, severity, message, repairs) => {
  /** @type {Finding} */
  const out = { check, severity, message };
  if (repairs) { out.repairable = true; out.repairs = repairs; }
  return out;
};
/** One change record of `data/changes.json` (C-2.7), as the arm reads it. @typedef {{detected?: unknown, kind?: unknown, summary?: unknown} | null} ChangeRecord */
/** @param {Uint8Array|string} v @returns {string} */
const asText = (v) => (typeof v === "string" ? v : new TextDecoder().decode(v));

/** `list.includes(v)`, for a value of any kind (record-grammar's own pattern, its `bundle.mjs`).
   @param {readonly unknown[]} list @param {unknown} v @returns {boolean} */
const includes = (list, v) => list.includes(v);

/** One member of a front-matter value, read by key as the arm reads `fm.source[k]` and `fm.monitoring.enabled`: a map's
   member, else undefined (an array, or a scalar, answers undefined, as the member read did before).
   @param {FrontValue|undefined} v @param {string} k @returns {FrontValue|undefined} */
const member = (v, k) => (v !== null && typeof v === "object" && !Array.isArray(v)) ? v[k] : undefined;

const INFO_ENUMS = {
  criticality: ['crucial', 'supporting'],
  source_status: ['unchanged', 'modified', 'removed']
};
/** The two enumerated fields of an information item (C-2.7), in the order they are checked.
 *  @type {ReadonlyArray<'criticality'|'source_status'>} */
const INFO_FIELDS = ['criticality', 'source_status'];
/** The monitoring cadences an information item may name (C-2.7). `monitoring` keys its interval table off THIS array
 *  rather than a local copy of the words, so a frequency the grammar gains cannot silently fall through to a default
 *  interval (REC-26's map rule). */
export const MONITOR_FREQ = Object.freeze(['hourly', 'daily', 'weekly', 'monthly', 'per_meeting', 'none']);
const CONTENT_HASH_RE = /^sha256:[0-9a-f]{64}$/;

/** C-2.7: the information grammar, `arm(ctx, findings)` over `checkBundle`'s context. `findings` is `unknown` because
 *  record-core's `GrammarArm` (its R67) takes it so, the one contract a registered arm meets; `checkBundle` and
 *  record-core both hand this arm the finding list, which it adds to.
 *  @param {BundleContext} ctx @param {unknown} findings @returns {Promise<void>} */
export async function checkInformationExtension(ctx, findings) {
  if (ctx.fm?.object_type !== 'information') return;
  const fm = ctx.fm;
  const out = /** @type {Finding[]} the finding list checkBundle and record-core hand this arm */ (findings);
  for (const field of INFO_FIELDS) {
    const legal = INFO_ENUMS[field];
    if (!includes(legal, fm[field])) {
      out.push(f('C-2.7', 'error', localize('capture.grammar.field_v1_is_not_one', '{field} \'{v1}\' is not one of: {legal}', { field: String(field), v1: String(fm[field]), legal: String(legal.join(', ')) })));
    }
  }
  const src = fm.source;
  if (!src || typeof src !== 'object') out.push(f('C-2.7', 'error', 'source block is missing'));
  else for (const k of ['locator', 'authority', 'retrieved']) {
    if (!member(src, k)) out.push(f('C-2.7', 'error', `source.${k} is missing`));
  }
  const mon = fm.monitoring;
  if (!mon || typeof mon !== 'object') out.push(f('C-2.7', 'error', 'monitoring block is missing'));
  else {
    if (typeof member(mon, 'enabled') !== 'boolean') out.push(f('C-2.7', 'error', localize('capture.grammar.monitoring_enabled_enabled_is_not', 'monitoring.enabled \'{enabled}\' is not boolean', { enabled: String(member(mon, 'enabled')) })));
    if (!includes(MONITOR_FREQ, member(mon, 'frequency'))) out.push(f('C-2.7', 'error', localize('capture.grammar.monitoring_frequency_frequency_is_not', 'monitoring.frequency \'{frequency}\' is not one of: {MONITOR_FREQ}', { frequency: String(member(mon, 'frequency')), MONITOR_FREQ: String(MONITOR_FREQ.join(', ')) })));
  }
  const ch = fm.content_hash;
  const chOk = typeof ch === 'string' && CONTENT_HASH_RE.test(ch);
  if (ch !== undefined && ch !== null && ch !== '' && !chOk) {
    out.push(f('C-2.7', 'error', `content_hash '${String(ch).slice(0, 24)}…' is not sha256:<64 hex>`));
  }
  // Recompute the hash from the canonical dataset when both exist.
  const dsRaw = ctx.files.get('data/dataset.json');
  if (dsRaw && chOk) {
    try {
      const canon = canonicalJson(JSON.parse(asText(dsRaw)));
      if (typeof canon === 'string') {
        const actual = 'sha256:' + await ctx.sha256(canon);
        if (actual !== ch) {
          out.push(f('C-2.7', 'error', `content_hash does not match the canonicalized data/dataset.json (declared ${String(ch).slice(7, 19)}…, actual ${actual.slice(7, 19)}…)`,
            ['refresh content_hash and append a change record', 'restore data/dataset.json from history']));
        }
      }
    } catch { /* C-14.3 already reports unparsable JSON */ }
  }
  // verified-state entry requirements
  if (fm.current_state === 'verified') {
    if (!chOk) out.push(f('C-2.7', 'error', 'verified state requires a well-formed content_hash'));
    if (!dsRaw) out.push(f('C-2.7', 'error', 'verified state requires data/dataset.json'));
    const hasSnap = [...ctx.files.keys()].some(p => p.startsWith('snapshots/'))
      || (ctx.elided && [...ctx.elided].some(p => p.startsWith('snapshots/')));
    if (!hasSnap) out.push(f('C-2.7', 'error', localize('capture.grammar.verified_needs_snapshot', 'verified state requires at least one file in snapshots/')));
  }
  // change records, when present
  const chRaw = ctx.files.get('data/changes.json');
  if (chRaw) {
    try {
      /* capture's own decoding of the information bundle's changes: JSON, whose `records` is read as a list of change records */
      const recs = /** @type {{readonly records?: ChangeRecord[] | string | number | boolean | null | {readonly [k: string]: unknown}} | string | number | boolean | null} */ (JSON.parse(asText(chRaw)));
      const arr = recs && typeof recs === 'object' && 'records' in recs && Array.isArray(recs.records)
        ? recs.records
        : null;
      if (!arr) out.push(f('C-2.7', 'error', 'data/changes.json must be {"records": [...]}'));
      else for (let i = 0; i < arr.length; i++) {
        const r = arr[i];
        if (!r || !ISO_TS_RE.test(typeof r.detected === 'string' ? r.detected : '') || !includes(['modified', 'removed', 'corrected'], r.kind) || !r.summary) {
          out.push(f('C-2.7', 'error', `changes.json records[${i}] lacks detected/kind/summary in the required shape`));
        }
      }
    } catch { /* C-14.3 reports */ }
  }
}

/** What `captureOf` registers with record-core (its R67): the arm claims C-2.7 whole. */
export const INFORMATION_GRAMMAR = Object.freeze({ ids: Object.freeze(['C-2.7']), arm: checkInformationExtension });
