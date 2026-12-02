// @ts-check
/* record-grammar: the restricted front-matter parser (R6–R11), with the core fields and forbidden aliases it
   recovers buried keys by (R10). Moved from the check catalogue at T18 with its comments. */

/**
 * A finding. `code` is REC-56's optional discriminator, which the bundle check's findings may carry; no finding of this
 * parser carries one.
 * @typedef {{check: string, severity: 'error'|'warn'|'info', message: string, repairable?: boolean, repairs?: string[], code?: string}} Finding
 */

/**
 * A value of the restricted grammar, as the parser decodes it: a scalar, an array (of scalars, inline arrays or
 * objects), or a map.
 * @typedef {string|number|boolean|null|FrontList|FrontMap} FrontValue
 */
/**
 * An array of the grammar: a block's items or an inline `[a, b]`.
 * @typedef {FrontValue[]} FrontList
 */
/**
 * A map of the grammar (the front matter itself, a block map, or an array element object): each key an own data
 * property.
 * @typedef {{[key: string]: FrontValue}} FrontMap
 */
/**
 * What `parseFrontmatter` answers: the decoded front matter (`null` when the fences are wrong), the findings, and the
 * body after the closing fence.
 * @typedef {{data: FrontMap|null, findings: Finding[], body: string}} ParsedFrontmatter
 */

/** Universal core fields (spec 3.1). */
import { localize } from '../setup-words/index.mjs';

/** @type {string[]} */
export const CORE_FIELDS = [
  'id', 'object_type', 'schema', 'title', 'current_state', 'prior_state',
  'created', 'last_updated', 'produced_by', 'group', 'references',
  'state_history', 'annotations_open', 'reeval_pending', 'visuals'
];

/** Forbidden alias -> canonical (spec 3.3).
 * @type {{[alias: string]: string}} */
export const FORBIDDEN_ALIASES = {
  status: 'current_state', state: 'current_state', pipeline_state: 'current_state',
  verdict: 'current_state', type: 'object_type', updated: 'last_updated', modified: 'last_updated'
};

/** A finding (R11): `repairable` and `repairs` only when a repair is named. The catalogue's own `f` also carries
 *  REC-56's optional `code`; no finding here has one.
 * @param {string} check
 * @param {'error'|'warn'|'info'} severity
 * @param {string} message
 * @param {string[]} [repairs]
 * @returns {Finding} */
function f(check, severity, message, repairs) {
  /** @type {Finding} */
  const out = { check, severity, message };
  if (repairs) { out.repairable = true; out.repairs = repairs; }
  return out;
}

/** @type {(o: object, k: string) => boolean} */
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* A key is written as an OWN data property, so `__proto__` in a document is a key like any other and never reaches
   the object's prototype. */
/** A block's key holds `undefined` until its first child decides it, or the parse's end makes it `[]`. `o` is the
 *  object the key goes on (a value that is not an object throws, as `Object.defineProperty` does).
 * @param {FrontValue|undefined} o
 * @param {string} k
 * @param {FrontValue|undefined} v
 * @returns {void} */
function put(o, k, v) {
  Object.defineProperty(o, k, { value: v, writable: true, enumerable: true, configurable: true });
}

// ---------------------------------------------------------------------------
// Restricted-grammar frontmatter parser (spec 2.2, 3.3)
// Grammar: '---' fences; top-level keys at column 0; one-level maps at 2 spaces;
// arrays of scalars or of objects ('- ' at 2 spaces, object props at 4 spaces);
// inline [] arrays; optional '# ' comments after values; double or single quotes.
// ---------------------------------------------------------------------------

/** @param {string} raw @returns {string} */
function stripComment(raw) {
  let inS = false, inD = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c === "'" && !inD) inS = !inS;
    else if (c === '"' && !inS) inD = !inD;
    else if (c === '#' && !inS && !inD && (i === 0 || raw[i - 1] === ' ')) return raw.slice(0, i);
  }
  return raw;
}

/** @param {string} raw @returns {FrontValue} */
function parseScalar(raw) {
  let v = stripComment(raw).trim();
  if (v === '') return '';
  if (v === 'null' || v === '~') return null;
  if (v === 'true') return true;
  if (v === 'false') return false;
  /* Wrapped means two quote characters: a lone `"` or `'` is the string it is (R8). */
  if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) return v.slice(1, -1);
  if (v.startsWith('[') && v.endsWith(']')) {
    const inner = v.slice(1, -1).trim();
    if (inner === '') return [];
    return inner.split(',').map(s => parseScalar(s));
  }
  if (/^-?\d+$/.test(v)) return parseInt(v, 10);
  if (/^-?\d+\.\d+$/.test(v)) return parseFloat(v);
  return v;
}

/**
 * Parse bundle.md frontmatter under the restricted grammar.
 * @param {string} text full bundle.md content
 * @returns {ParsedFrontmatter}
 */
export function parseFrontmatter(text) {
  if (typeof text !== 'string') throw new TypeError('parseFrontmatter: text must be a string');
  /** @type {Finding[]} */
  const findings = [];
  const lines = text.split(/\r?\n/);
  if (lines[0] !== '---') {
    findings.push(f('C-2.1', 'error', localize('record-grammar.frontmatter.bundle_md_does_not_begin_with', 'bundle.md does not begin with a --- frontmatter fence')));
    return { data: null, findings, body: text };
  }
  let end = -1;
  for (let i = 1; i < lines.length; i++) if (lines[i] === '---') { end = i; break; }
  if (end === -1) {
    findings.push(f('C-2.1', 'error', localize('record-grammar.frontmatter.frontmatter_fence_is_never_closed', 'frontmatter fence is never closed')));
    return { data: null, findings, body: text };
  }

  /** @type {FrontMap} */
  const data = {};
  /** @type {string|null} */
  let topKey = null;          // current open block key ('key:' with no value)
  /** @type {'map'|'array'|null} */
  let topMode = null;         // 'map' | 'array' | null (undecided)
  /** @type {FrontMap|null} */
  let curElem = null;         // current array element object

  const keyLine = /^([A-Za-z_][A-Za-z0-9_]*):(.*)$/;
  const indKeyLine = /^( +)([A-Za-z_][A-Za-z0-9_]*):(.*)$/;
  const itemLine = /^( +)- (.*)$/;

  for (let n = 1; n < end; n++) {
    const line = lines[n];
    if (line === undefined) continue;                   // never: n < end <= lines.length
    const stripped = stripComment(line);
    if (stripped.trim() === '') continue;

    /** @type {RegExpExecArray|null} */
    let m;
    if ((m = keyLine.exec(line))) {                     // column-0 key
      const key = m[1] ?? '';                           // the groups always match
      const rest = m[2] ?? '';
      topKey = null; topMode = null; curElem = null;
      if (own(data, key)) {
        findings.push(f('C-2.1', 'error', localize('record-grammar.frontmatter.duplicate_top_level_key_key', 'duplicate top-level key \'{key}\' at line {v1}', { key: String(key), v1: String(n + 1) })));
      }
      if (stripComment(rest).trim() === '') {           // block start
        topKey = key; put(data, key, undefined);        // decided by first child
      } else {
        put(data, key, parseScalar(rest));
      }
    } else if ((m = itemLine.exec(line))) {             // '- ' array item
      const indent = (m[1] ?? '').length;               // the groups always match
      const rest = m[2] ?? '';
      if (!topKey) {
        findings.push(f('C-2.1', 'error', localize('record-grammar.frontmatter.array_item_outside_any_block', 'array item outside any block at line {v1}', { v1: String(n + 1) })));
        continue;
      }
      if (indent !== 2) findings.push(f('C-2.1', 'error', localize('record-grammar.frontmatter.array_item_indented_indent_expected', 'array item indented {indent} (expected 2) at line {v1}', { indent: String(indent), v1: String(n + 1) })));
      if (topMode === null) { topMode = 'array'; put(data, topKey, []); }
      if (topMode !== 'array') { findings.push(f('C-2.1', 'error', localize('record-grammar.frontmatter.array_item_inside_a_map', 'array item inside a map block \'{topKey}\' at line {v1}', { topKey: String(topKey), v1: String(n + 1) }))); continue; }
      const km = /^([A-Za-z_][A-Za-z0-9_]*):(.*)$/.exec(rest);
      if (km && stripComment(km[2] ?? '').trim() !== '') { // object element: '- key: value'
        curElem = {}; put(curElem, km[1] ?? '', parseScalar(km[2] ?? ''));
        /** @type {FrontList} the block's array, as this parser put it */ (data[topKey]).push(curElem);
      } else {                                          // scalar element
        curElem = null;
        /** @type {FrontList} the block's array, as this parser put it */ (data[topKey]).push(parseScalar(rest));
      }
    } else if ((m = indKeyLine.exec(line))) {           // indented key
      const indent = (m[1] ?? '').length;               // the groups always match
      const key = m[2] ?? '';
      const rest = m[3] ?? '';
      const isCore = CORE_FIELDS.includes(key) || own(FORBIDDEN_ALIASES, key);
      if (topKey && topMode === null && indent === 2) { // first child decides: map
        topMode = 'map'; put(data, topKey, {});
        put(data[topKey], key, parseScalar(rest));
      } else if (topKey && topMode === 'map' && indent === 2) {
        put(data[topKey], key, parseScalar(rest));
      } else if (topKey && topMode === 'array' && curElem && indent === 4) {
        put(curElem, key, parseScalar(rest));
      } else {
        // A key indented where the grammar has no slot for it: the Alpha buried-key failure mode.
        if (isCore) {
          findings.push(f('C-2.4', 'error',
            localize('record-grammar.frontmatter.top_level_key_key_is', 'top-level key \'{key}\' is buried by stray indentation at line {v1} and will not register', { key: String(key), v1: String(n + 1) }),
            [localize('record-grammar.frontmatter.re_indent_key_to_column', 're-indent \'{key}\' to column 0', { key: String(key) })]));
          put(data, key, parseScalar(rest));            // recover for downstream checks
        } else {
          findings.push(f('C-2.1', 'error', localize('record-grammar.frontmatter.key_key_indented_indent_does', 'key \'{key}\' indented {indent} does not fit the restricted grammar at line {v1}', { key: String(key), indent: String(indent), v1: String(n + 1) })));
        }
      }
    } else {
      findings.push(f('C-2.1', 'error', localize('record-grammar.frontmatter.line_v1_does_not_fit', 'line {v1} does not fit the restricted grammar: {line}', { v1: String(n + 1), line: String(line.slice(0, 60)) })));
    }
  }

  // undecided empty blocks become empty arrays
  for (const k of Object.keys(data)) if (data[k] === undefined) data[k] = [];

  return { data, findings, body: lines.slice(end + 1).join('\n') };
}
