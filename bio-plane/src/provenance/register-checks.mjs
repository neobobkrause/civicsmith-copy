/* provenance — the C-18 register arms (R42–R46; K49, K72 (4)), moved from the check catalogue (`bio-checks.mjs`,
 * legacy-checks) with their comments, unchanged in what they find: C-18.1 (the intake provenance register's shape at
 * @1 and @2, release authority and the ratification fence), C-18.3 and C-18.4 (register integrity), C-18.9 (what a
 * capture must establish before it may be published). Each keeps its catalogue id and severity. C-18.6's hashing of
 * the stored bytes (R45) is asynchronous and runs at the gate before the transaction (K72 (4)): since T19 it is
 * promotion's information@2 grammar with C-18.7 (promotion R55, K773), registered with record-core into
 * record-grammar's `checkBundle`; C-18.5 went to monitoring (K49). The shared grammar these arms read (actor classes,
 * the grade letters) is record-grammar's.
 *
 * They run in three places, so the move loses none of them: at every promotion, as this module's registered check
 * (`index.mjs`); at the gate, after `runGate` (`withRegisterChecks`); and in the audit, as the module's registered
 * audit check (record-core R59, `provenanceOf`). */

import { isMachineIdentity, ACTOR_CLASSES, BASIS_GRADES, TESTIMONY_GRADE, OBJECT_TYPES } from "../record-grammar/index.mjs";
import { NS_RELEASE } from "../sshsig.mjs";

/** A value as `JSON.parse` answers it: the register (`data/provenance.json`) and the bundle's front matter are read as these.
 * @typedef {null | boolean | number | string | JsonArray | JsonObject} Json
 */
/** @typedef {{ [key: string]: Json }} JsonObject */
/** @typedef {Json[]} JsonArray */

/**
 * One finding of the C-18 arms, in the catalogue's shape.
 * @typedef {Object} Finding
 * @property {string} check the catalogue id
 * @property {string} severity `error` or `warn`
 * @property {string} message
 * @property {boolean} [repairable] present, and true, exactly when `repairs` is
 * @property {string[]} [repairs]
 * @property {string} [code]
 */

/**
 * R66's standing decision on a capture's content authority, as the record answers it.
 * @typedef {Object} AuthorityDecision
 * @property {Json | undefined} [authority_state]
 * @property {Json | undefined} [authority]
 * @property {Json | undefined} [basis]
 */
/**
 * R59's answer for one entry of an archive.
 * @typedef {Object} GradeVia
 * @property {Json | undefined} [grade]
 * @property {Json | undefined} [basis]
 * @property {Json | undefined} [archive] the archive's own answer, whose `basis` stands where the entry earns no letter
 */
/**
 * The archive's own document in its home's register.
 * @typedef {Object} ArchiveOrigin
 * @property {unknown} [found]
 * @property {Json | undefined} [origin]
 */
/**
 * The record's answers an `unpacked` document is judged against (R42, `checkContainer`), and R66's decisions.
 * @typedef {Object} Resolve
 * @property {(sha: string) => unknown} holds the record registers the capture or holds a receipt for it (R5)
 * @property {(sha: string, index: Json | undefined) => GradeVia | null | undefined} gradeVia R59's answer for entry `index` of archive `sha`
 * @property {(sha: string) => ArchiveOrigin | null | undefined} archiveOrigin the archive's own document's origin
 * @property {(sha: Json | undefined) => AuthorityDecision | null | undefined} [authority] R66's standing decision on a capture
 */

/**
 * What the arms read of one bundle.
 * @typedef {Object} Ctx
 * @property {Map<string, string | Uint8Array>} files each path's text or bytes
 * @property {JsonObject} fm the parsed `bundle.md` front matter
 * @property {Set<string>} elided the paths held and not carried
 * @property {Resolve | null} resolve
 */

/** A member of a JSON value, read as a plain member read reads it for one: an object's member, else undefined (an
 *  array, a text, a number or a truth value carries none of the names these arms read).
 * @param {Json | undefined} v
 * @param {string} k
 * @returns {Json | undefined}
 */
const get = (v, k) => (v !== null && typeof v === 'object' && !Array.isArray(v) ? v[k] : undefined);

/** Whether `v` is one of `list`'s words.
 * @param {ReadonlyArray<string>} list
 * @param {Json | undefined} v
 * @returns {boolean}
 */
const among = (list, v) => list.some((x) => x === v);

/* The catalogue's finding shape (bio-checks' `f`): check id, severity, message, and optionally repairs and a code. */
/**
 * @param {string} check
 * @param {string} severity
 * @param {string} message
 * @param {string[]} [repairs]
 * @param {string} [code]
 * @returns {Finding}
 */
function f(check, severity, message, repairs, code) {
  /** @type {Finding} */
  const out = { check, severity, message };
  if (repairs) { out.repairable = true; out.repairs = repairs; }
  if (code) out.code = code;
  return out;
}

/** @param {string | Uint8Array} v @returns {string} */
function asText(v) {
  if (typeof v === 'string') return v;
  return new TextDecoder().decode(v);
}

/** The register's text read (R2: the register, `data/provenance.json`, is this module's own form, R42): `JSON.parse`
 *  answers a JSON value. Throws as `JSON.parse` does.
 * @param {string | Uint8Array} raw
 * @returns {Json}
 */
function readRegister(raw) {
  return /** @type {Json} */ (JSON.parse(asText(raw)));
}

/** Presence semantics (1.13.0): a path exists if its bytes are in files OR
 *  it is declared elided (present in the store, deliberately not carried).
 *  Used ONLY by existence assertions; byte checks read ctx.files directly. */
/** @param {Ctx} ctx @param {string} path @returns {boolean} */
function hasFile_(ctx, path) {
  return ctx.files.has(path) || (ctx.elided && ctx.elided.has(path));
}

/* The letters a capture may declare: the basis grades but testimony's, which no capture carries (MK-2). */
/** @type {string[]} */
const CAPTURE_GRADES = BASIS_GRADES.filter((g) => g !== TESTIMONY_GRADE);
/* R51 · N381 (K560): material handed in at the doorbell and brought in by a member's pull (capture R65) was RECEIVED,
   never fetched, so its document carries no capture letter and says why: `grade: null` with this basis, the one
   `captureGrade` answers for its receipt. The one spelling of the basis, and of the origin kind the pull writes. */
/** @type {'CAPTURE_RECEIVED_NOT_FETCHED'} */
export const RECEIVED_NOT_FETCHED = 'CAPTURE_RECEIVED_NOT_FETCHED';
/** @type {'doorbell'} */
export const DOORBELL_ORIGIN = 'doorbell';
/* R63 · K2425 (4): a file a member holds and brought in herself (capture R86) was received too, never fetched. Its
   document's origin kind, its `capture.method`, and the member's own statement of where it came from, which is never
   evidence of its truth. One spelling each. */
/** @type {'upload'} */
export const UPLOAD_ORIGIN = 'upload';
/** @type {'uploaded'} */
export const UPLOADED_METHOD = 'uploaded';
const ORIGIN_KINDS = ['named_request', 'sweep', 'member', DOORBELL_ORIGIN, UPLOAD_ORIGIN];
const CAPTURE_ENCODINGS = ['utf8', 'base64', 'binary'];
const HIST_TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const RAW_SHA_RE = /^[0-9a-f]{64}$/;
/* R42 · N688 (K1844, K1852): the `capture.method` of a file `acquisition.unpack` cut out of a captured archive (its
   R39), and the one document that carries a `container` block. */
/** @type {'unpacked'} */
export const UNPACKED_METHOD = 'unpacked';
/** @param {Json | undefined} v @returns {boolean} */
const positive = (v) => typeof v === 'number' && Number.isInteger(v) && v > 0;
/** @param {Json | undefined} v @returns {boolean} */
const whole = (v) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
/* A JSON value with every object's keys sorted, so two origins are compared as values, key order ignored. */
/** @param {Json} v @returns {string} */
const canon = (v) => JSON.stringify(v, /** @param {string} k @param {Json} x @returns {unknown} */ (k, x) => (x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map(/** @returns {[string, Json | undefined]} */ (key) => [key, x[key]])) : x));

/** R42 · N688: an `unpacked` document's `container` block, its shape, and, when the record is at hand (`resolve`, at
 *  the write and in the audit), the three facts the record decides: the archive is held (R5), the document's letter is
 *  the one its archive earns (R59), and its origin is the archive's own document's. `resolve`:
 *    holds(sha)               the record registers the capture or holds a receipt for it (R5)
 *    gradeVia(sha, index)     R59's answer for entry `index` of archive `sha`
 *    archiveOrigin(sha)       `{found, origin}` of the archive's own document in its home's register
 *  Without it (the ratify gate's pure call) the shape and the method's pairing with the block are asked alone. */
/**
 * @param {Ctx} ctx
 * @param {Finding[]} findings
 * @param {JsonArray | JsonObject} d
 * @param {number} i
 * @returns {void}
 */
function checkContainer(ctx, findings, d, i) {
  const dcap = get(d, 'capture');
  const cap = dcap && typeof dcap === 'object' ? dcap : null;
  const unpacked = !!cap && get(cap, 'method') === UNPACKED_METHOD;
  const c = get(d, 'container');
  if (!unpacked) {
    if (c !== undefined) findings.push(f('C-18.1', 'error', `provenance documents[${i}] carries a container block but its capture.method is '${cap ? get(cap, 'method') : undefined}', not '${UNPACKED_METHOD}': only a file cut out of a captured archive names the archive it came from`));
    return;
  }
  if (!c || typeof c !== 'object' || Array.isArray(c)) {
    findings.push(f('C-18.1', 'error', `provenance documents[${i}] was cut out of an archive (capture.method '${UNPACKED_METHOD}') and carries no container block naming the archive and the entry it came from`));
    return;
  }
  /** @type {string[]} */
  const bad = [];
  if (typeof c.archive_sha256 !== 'string' || !RAW_SHA_RE.test(c.archive_sha256)) bad.push('archive_sha256 (64 lowercase hex)');
  for (const k of ['index', 'compressed', 'uncompressed', 'local_offset']) if (!whole(c[k])) bad.push(`${k} (a whole number, at least 0)`);
  if (!(c.path === null || typeof c.path === 'string')) bad.push('path (the entry\'s name, or null)');
  if (typeof c.name_raw !== 'string' || !/^(?:[0-9a-f]{2})*$/.test(c.name_raw)) bad.push('name_raw (lowercase hex)');
  if (c.method !== 0 && c.method !== 8) bad.push('method (0 or 8)');
  if (!whole(c.crc32)) bad.push('crc32 (a whole number)');
  if (typeof c.member_sha256 !== 'string' || c.member_sha256 !== get(cap, 'sha256')) bad.push('member_sha256 (equal to capture.sha256)');
  if (!(c.dos_time_stated === null || (typeof c.dos_time_stated === 'string' && c.dos_time_stated !== ''))) bad.push('dos_time_stated (the archive\'s stated time, or null)');
  if (bad.length) {
    findings.push(f('C-18.1', 'error', `provenance documents[${i}].container is malformed: ${bad.join('; ')}`));
    return;
  }
  const r = ctx.resolve;
  if (!r) {
    if (get(cap, 'grade') !== undefined && get(cap, 'grade') !== null && !among(CAPTURE_GRADES, get(cap, 'grade'))) findings.push(f('C-18.1', 'error', `provenance documents[${i}].capture.grade '${get(cap, 'grade')}' is not one of: ${CAPTURE_GRADES.join(', ')}`));
    if ((get(cap, 'grade') === undefined || get(cap, 'grade') === null) && (typeof get(cap, 'grade_basis') !== 'string' || !get(cap, 'grade_basis'))) findings.push(f('C-18.1', 'error', `provenance documents[${i}] was cut out of an archive and carries no capture.grade and no grade_basis: why it carries no letter is stated, never left to be inferred`));
    return;
  }
  const a = String(c.archive_sha256);
  if (!r.holds(a)) {
    findings.push(f('C-18.1', 'error', `provenance documents[${i}].container names archive ${a.slice(0, 16)}…, which the record neither registers nor holds a receipt for: a file is cut out only of an archive the record holds`));
    return;
  }
  /* R59: the archive's answer, through the entry this block names. A letter is stated exactly when it earns one;
     otherwise the basis is the archive's (the basis of the archive whose route decided it). */
  /** @type {GradeVia} */
  const g = r.gradeVia(a, c.index) || {};
  const letter = typeof g.grade === 'string' && g.grade ? g.grade : null;
  const capGrade = get(cap, 'grade');
  const stated = capGrade === undefined || capGrade === null ? null : capGrade;
  if (letter && stated !== letter) findings.push(f('C-18.1', 'error', `provenance documents[${i}] was cut out of archive ${a.slice(0, 16)}… and states capture.grade '${stated}', but a file earns exactly what its archive earns, ${letter}`));
  if (!letter) {
    const basis = g.archive && typeof g.archive === 'object' ? get(g.archive, 'basis') : g.basis;
    if (stated !== null) findings.push(f('C-18.1', 'error', `provenance documents[${i}] was cut out of archive ${a.slice(0, 16)}… and states capture.grade '${stated}', but its archive earns no letter (${basis}), so neither does the file`));
    if (get(cap, 'grade_basis') !== basis) findings.push(f('C-18.1', 'error', `provenance documents[${i}] was cut out of archive ${a.slice(0, 16)}… and its capture.grade_basis is '${get(cap, 'grade_basis')}', not its archive's, '${basis}'`));
  }
  /* The archive's own document, found by its capture digest through the record: its home's live register. Each file
     is its own document in its own bundle beside the archive (K1940 (1)), so this register never holds it. */
  /** @type {ArchiveOrigin} */
  const found = r.archiveOrigin(a) || { found: false };
  if (!found.found) findings.push(f('C-18.1', 'error', `provenance documents[${i}] was cut out of archive ${a.slice(0, 16)}…, and no register document of that archive can be read, so its origin cannot be shown to be the archive's`));
  else if (canon(get(d, 'origin') ?? null) !== canon(found.origin ?? null)) findings.push(f('C-18.1', 'error', `provenance documents[${i}] was cut out of archive ${a.slice(0, 16)}… and its origin is ${canon(get(d, 'origin') ?? null).slice(0, 120)}, not its archive's, ${canon(found.origin ?? null).slice(0, 120)}`));
}

/** R42 · R63: an upload's document and its two marks, paired as `container` is with `unpacked`. A document of origin
 *  `upload` carries `capture.method` `uploaded` and the member's `origin_statement` `{text, words_of,
 *  evidence_of_truth: false}`, but for a file cut out of an uploaded archive; the method or a statement on a document
 *  of any other origin is an error finding. */
/**
 * @param {Finding[]} findings
 * @param {JsonArray | JsonObject} d
 * @param {number} i
 * @returns {void}
 */
function checkUpload(findings, d, i) {
  const origin = get(d, 'origin');
  const upload = !!origin && typeof origin === 'object' && get(origin, 'kind') === UPLOAD_ORIGIN;
  const dcap = get(d, 'capture');
  const cap = dcap && typeof dcap === 'object' ? dcap : null;
  const st = get(d, 'origin_statement');
  /* A file cut out of an uploaded archive carries the archive's origin (R42's `container` rule) and its own method,
     `unpacked`; the statement is the archive's document's, so the file owes neither. */
  if (upload && cap && get(cap, 'method') === UNPACKED_METHOD) return;
  if (!upload) {
    if (cap && get(cap, 'method') === UPLOADED_METHOD) findings.push(f('C-18.1', 'error', `provenance documents[${i}] states capture.method '${UPLOADED_METHOD}' but its origin.kind is not '${UPLOAD_ORIGIN}': only a file a member brought in by an upload was uploaded`));
    if (st !== undefined) findings.push(f('C-18.1', 'error', `provenance documents[${i}] carries an origin_statement but its origin.kind is not '${UPLOAD_ORIGIN}': only an upload records its member's statement of where the file came from`));
    return;
  }
  if (cap && get(cap, 'method') !== UPLOADED_METHOD) findings.push(f('C-18.1', 'error', `provenance documents[${i}] was brought in by a member's upload and its capture.method is '${get(cap, 'method')}', not '${UPLOADED_METHOD}'`));
  /** @param {Json | undefined} v @returns {boolean} */
  const text = (v) => typeof v === 'string' && v.trim() !== '';
  if (!st || typeof st !== 'object' || Array.isArray(st)) {
    findings.push(f('C-18.1', 'error', `provenance documents[${i}] was brought in by a member's upload and carries no origin_statement: a file brought in records where it came from, in the member's own words`));
    return;
  }
  /** @type {string[]} */
  const bad = [];
  if (!text(st.text)) bad.push('text (the member\'s words, not blank)');
  if (!text(st.words_of)) bad.push('words_of (who said them)');
  if (st.evidence_of_truth !== false) bad.push('evidence_of_truth (false: the member\'s words are never evidence of the file\'s truth)');
  if (bad.length) findings.push(f('C-18.1', 'error', `provenance documents[${i}].origin_statement is malformed: ${bad.join('; ')}`));
}

/** C-18.1: intake provenance register shape, release authority, and the
 *  ratification fence (sweep intake lands at collected, never higher). */
/** C-18.9: what a capture must establish before it may be PUBLISHED.
 *
 * REVISED 2026-07-31, and the revision is a correction of a conflation rather
 * than a loosening. Two different things were being called "authority":
 *
 *   PROVENANCE authority  who served us the bytes at each hop. We always know
 *                         our own leg, and an archive hop names the archive.
 *                         This is what a published hash actually attests.
 *   CONTENT authority     who ISSUED the document. Frequently unknown, and
 *                         legitimately so.
 *
 * The old rule refused publication whenever the CONTENT authority was
 * undetermined. That recreated, at the publication gate, exactly the failure
 * D-97 removed at the intake gate: a hard refusal on a missing attribution
 * pressures whoever wants to publish into INVENTING one, which is the false
 * assertion the three-valued ruling exists to prevent. Moving the pressure
 * later in the pipeline does not make it less corrupting; it makes it worse,
 * because by then a member has done the work and wants it out.
 *
 * What a published hash claims is: these bytes, this address, this date, this
 * chain of custody. It does not claim the document is authentic municipal
 * record. So the gate belongs on the CHAIN:
 *
 *   1. A bundle at or past verified must carry a provenance chain for every
 *      captured document. No chain is not "we fetched it ourselves"; it is a
 *      claim with nothing behind it.
 *   2. Every hop must name WHO. An unattributed hop cannot support the only
 *      claim publication makes.
 *   3. Content authority MAY be undetermined, but it must be STATED, dated,
 *      and carried into what the public reads. Silence is refused. Publishing
 *      "we do not know who issued this, and here is when we recorded that" is
 *      honest; publishing it with the question quietly absent is not.
 *
 * Ratification remains a member's signed act, so nothing here publishes
 * anything by itself: this decides what a member is ALLOWED to sign for. */
/**
 * @param {Ctx} ctx
 * @param {Finding[]} findings
 * @returns {void}
 */
function checkAuthorityPublishable(ctx, findings) {
  const sh = ctx.fm?.state_history;
  const hist = Array.isArray(sh) ? sh : [];
  const atFence = ctx.fm?.current_state === 'verified' || hist.some(e => e && get(e, 'to_state') === 'verified');
  if (!atFence) return;
  const raw = ctx.files.get('data/provenance.json');
  if (!raw) return; // pre-contract bundle; C-18.1 governs register presence
  /** @type {Json} */
  let reg; try { reg = readRegister(raw); } catch { return; /* C-14.3 reports unparsable JSON */ }
  const rdocs = reg && get(reg, 'documents');
  const docs = reg && Array.isArray(rdocs) ? rdocs : [];
  docs.forEach((d, i) => {
    if (!d || typeof d !== 'object') return; // C-18.1 reports the shape
    const chain = get(d, 'provenance_chain');
    /* REC-54 / D-200, 2026-08-05: THESE WERE ONE FINDING AND THEY ARE THREE
       DIFFERENT FACTS ABOUT THE RECORD. `!Array.isArray(chain) || chain.length
       === 0` collapsed "nobody ever recorded a chain here", "something wrote a
       chain field that is not a chain" and "somebody recorded a chain and it
       came out empty" into one message reading "with no provenance_chain".
       They are not the same claim and they do not have the same repair: the
       first is a gap in what was captured, the second is a writer producing
       malformed output, and the third is a derivation that RAN and FOUND
       NOTHING — which is a statement about the route, not an absence of one.
       An operator reading the audit could not tell which they had, and the ten
       live bundles D-200 names are ALL the first kind (measured 2026-08-05:
       every one has the key ABSENT, not empty), a fact the old message could
       not express. Nothing is weakened: every input that produced an error
       before produces an error now, which `test/m/provenance/convert-chain-marker.test.mjs`
       (R46) asserts arm by arm rather than leaving to inspection. */
    if (!('provenance_chain' in d)) {
      findings.push(f('C-18.9', 'error', `provenance documents[${i}] is at or past verified and records no provenance_chain at all: a published hash claims these bytes came from somewhere by some route, and this document names none`,
        ['record the chain of custody for this capture, one hop per party, from us back to the source',
         'or, where the capture record already holds the route, derive it from that evidence with op=provenancechain'],
        /* REC-56 / D-206: the codes REC-54's three findings needed to reach a
           reader through the TALLY and not only through the bounded offender
           sample. One per arm, and they are the three facts in the comment
           above in the order it states them. */
        'chain-absent'));
    } else if (!Array.isArray(chain)) {
      findings.push(f('C-18.9', 'error', `provenance documents[${i}] is at or past verified and its provenance_chain is ${chain === null ? 'null' : typeof chain}, not an array of hops: whatever wrote this did not write a chain`,
        ['record the chain of custody as an array of hops, one per party, from us back to the source'],
        'chain-not-an-array'));
    } else if (chain.length === 0) {
      findings.push(f('C-18.9', 'error', `provenance documents[${i}] is at or past verified and records an EMPTY provenance_chain: a chain was recorded for this document and it names no party, which is a different fact from never having recorded one and must not be repaired by assuming a route`,
        ['name the parties that actually served these bytes, one hop each',
         'or state plainly that the route is undetermined rather than leaving an empty chain standing at verified'],
        'chain-empty'));
    } else {
      chain.forEach((hop, h) => {
        if (!hop || typeof hop !== 'object' || typeof get(hop, 'who') !== 'string' || String(get(hop, 'who')).trim() === '') {
          findings.push(f('C-18.9', 'error', `provenance documents[${i}].provenance_chain[${h}] names no attestor: an unattributed hop cannot support the claim a published hash makes`,
            ['name the party that served these bytes at this hop', 'or remove the hop if it did not happen']));
        }
      });
    }
    /* Undetermined content authority does NOT block publication, and this is
       the deliberate change. What blocks it is undetermined and SILENT: a
       reader of the published record must be able to see that the question was
       asked and not answered, and when. */
    /* R66 (K4169, C62): a member's decision on this capture's content authority, where the record holds one, is the
       standing value: its state, issuer and basis are read here in place of the document's own, so a stale
       `undetermined` is never read after a decision. Without a resolver, or a decision, the document's own stands. */
    const resolve = ctx.resolve;
    const dcap = get(d, 'capture');
    const decided = resolve && typeof resolve.authority === 'function' && dcap && typeof dcap === 'object'
      ? resolve.authority(get(dcap, 'sha256')) : null;
    const aState = decided ? decided.authority_state : get(d, 'authority_state');
    const aName = decided ? decided.authority : get(d, 'authority');
    const aBasis = decided ? decided.basis : get(d, 'authority_basis');
    if (aState === 'undetermined') {
      const basis = aBasis;
      if (typeof basis !== 'string' || basis.trim() === '') {
        findings.push(f('C-18.9', 'error', `provenance documents[${i}] is content-authority undetermined and this record is at or past verified, but states no authority_basis: publishing an unanswered question is honest only when the record says it is unanswered and since when`,
          ['record a dated authority_basis saying what was tried and what it established',
           'or determine the authority through the task list and record the determination']));
      }
    } else if (aState === 'determined' && (typeof aName !== 'string' || aName.trim() === '')) {
      findings.push(f('C-18.9', 'error', `provenance documents[${i}] declares authority_state 'determined' with no authority named, and this record is at or past verified`,
        ['name the issuing party', "or correct authority_state to 'undetermined' with a dated basis"]));
    }
  });
}

/**
 * @param {Ctx} ctx
 * @param {Finding[]} findings
 * @returns {void}
 */
function checkReleaseAuthority(ctx, findings) {
  if (ctx.fm?.object_type !== OBJECT_TYPES.INFO) return;
  const raw = ctx.files.get('data/provenance.json');
  if (!raw) return; // pre-contract bundle: the register is the declaration
  /** @type {Json} */
  let reg;
  try { reg = readRegister(raw); } catch { return; /* C-14.3 reports unparsable JSON */ }
  const rdocs = reg && get(reg, 'documents');
  const docs = reg && Array.isArray(rdocs) ? rdocs : null;
  if (!docs) {
    findings.push(f('C-18.1', 'error', 'data/provenance.json must be {"documents": [...]} (the intake provenance register)'));
    return;
  }
  let sweepOrigin = false;
  docs.forEach((d, i) => {
    if (!d || typeof d !== 'object') { findings.push(f('C-18.1', 'error', `provenance documents[${i}] is not an object`)); return; }
    /* D-97: authority is THREE-VALUED (RULED, AUTHORITY-AND-TRUST.md). A
       document either carries an authority, or carries
       authority_state 'undetermined' with a basis saying why the
       determination could not be made. Undetermined must be STATED, never
       inferred from absence; a document with neither is missing its source
       axis, exactly as before the ruling. Documents from before the ruling
       carry authority with no authority_state and remain conformant: the
       corpus is non-uniform by design and provenance is never reshaped. */
    for (const k of ['file', 'locator', 'retrieved']) {
      if (!get(d, k)) findings.push(f('C-18.1', 'error', `provenance documents[${i}] missing '${k}'`));
    }
    const aState = get(d, 'authority_state');
    if (aState !== undefined && !among(['determined', 'undetermined'], aState)) {
      findings.push(f('C-18.1', 'error', `provenance documents[${i}].authority_state '${aState}' is not 'determined' or 'undetermined'`));
    }
    if (aState === 'undetermined') {
      if (!get(d, 'authority_basis')) findings.push(f('C-18.1', 'error', `provenance documents[${i}] is authority-undetermined but names no authority_basis: why it could not be established is itself a recorded fact`));
    } else if (!get(d, 'authority')) {
      findings.push(f('C-18.1', 'error', `provenance documents[${i}] missing 'authority' and does not state authority_state 'undetermined': the source axis is named or its absence is declared, never left blank`));
    }
    if (aState === 'determined' && !get(d, 'authority_basis')) {
      findings.push(f('C-18.1', 'error', `provenance documents[${i}] is authority-determined but names no authority_basis: how it was reached is recorded in BOTH cases`));
    }
    if (get(d, 'file') && !hasFile_(ctx, String(get(d, 'file'))) && !Array.isArray(get(d, 'parts'))) {
      findings.push(f('C-18.1', 'error', `provenance documents[${i}] names '${get(d, 'file')}' which does not exist in the record`));
    }
    const cap = get(d, 'capture');
    if (!cap || typeof cap !== 'object') findings.push(f('C-18.1', 'error', `provenance documents[${i}] missing capture block`));
    else {
      if (!get(cap, 'method')) findings.push(f('C-18.1', 'error', `provenance documents[${i}].capture missing 'method'`));
      /* MK-1 / D-184 (`MEMBER-KNOWLEDGE-DESIGN.md` §3): AN AUTHORED DOCUMENT
         CARRIES NO CAPTURE GRADE, and the absence is the statement. The capture
         axis measures the act of reading a document in (DEC-21's amendment), and
         a member's own words were not read in from anywhere — so a letter here
         would be true of the bytes (we hold exactly what the member wrote) and
         would read as strength the observation does not have. Its grade is
         testimony, on MK-2's axis (IC-142). RULED RIGHT by BOB #14, 2026-09-18
         (§3 says so). `authored === true` is the ONLY
         spelling that switches the arm: the store's fence (C-53.8) refuses the
         flag on any document the testimony path did not write, so the catalogue
         can read it as said. */
      if (get(d, 'authored') === true) {
        if (get(cap, 'grade') !== undefined && get(cap, 'grade') !== null) findings.push(f('C-18.1', 'error', `provenance documents[${i}] is a member's authored observation and carries capture.grade '${get(cap, 'grade')}': the capture axis does not apply to an authored document, and a letter on it would read as strength the observation does not have (MEMBER-KNOWLEDGE-DESIGN.md §3)`));
        if (get(cap, 'actor_class') !== 'member') findings.push(f('C-18.1', 'error', `provenance documents[${i}] is a member's authored observation and its capture.actor_class is '${get(cap, 'actor_class')}', not 'member'`));
      } else if (get(cap, 'method') === UNPACKED_METHOD) {
        /* N688 (R42, R59): a file cut out of an archive earns exactly what its archive earns, so its letter (or the
           basis of none) is judged against the archive, with its container block (`checkContainer`, below). */
      } else if (get(d, 'origin') && typeof get(d, 'origin') === 'object' && get(get(d, 'origin'), 'kind') === UPLOAD_ORIGIN) {
        /* R63: an upload is graded exactly as the doorbell's material, below: no letter, the basis stated. */
        if (get(cap, 'grade') !== undefined && get(cap, 'grade') !== null) findings.push(f('C-18.1', 'error', `provenance documents[${i}] was brought in by a member's upload and carries capture.grade '${get(cap, 'grade')}': a file a member holds was fetched from no address, so it earns no fetched letter (Intake Doctrine §2a)`));
        if (get(cap, 'grade_basis') !== RECEIVED_NOT_FETCHED) findings.push(f('C-18.1', 'error', `provenance documents[${i}] was brought in by a member's upload and its capture.grade_basis is '${get(cap, 'grade_basis')}', not '${RECEIVED_NOT_FETCHED}': why it carries no letter is stated, never left to be inferred`));
      } else if (get(d, 'origin') && typeof get(d, 'origin') === 'object' && get(get(d, 'origin'), 'kind') === DOORBELL_ORIGIN) {
        /* N381 (R51; K509 (3)): A PULLED KNOCK CARRIES NO FETCHED LETTER, and the basis is the statement. No instance
           asked any address for these bytes, so a letter would read as a measurement of a fetch that never happened;
           the document says instead that they were received, and a leg on them keeps its author's letter. As the
           authored arm admits no letter, this one admits none, and asks the basis be stated rather than inferred. */
        if (get(cap, 'grade') !== undefined && get(cap, 'grade') !== null) findings.push(f('C-18.1', 'error', `provenance documents[${i}] was received through the doorbell and carries capture.grade '${get(cap, 'grade')}': received material was fetched from no address, so it earns no fetched letter (Intake Doctrine §2a)`));
        if (get(cap, 'grade_basis') !== RECEIVED_NOT_FETCHED) findings.push(f('C-18.1', 'error', `provenance documents[${i}] was received through the doorbell and its capture.grade_basis is '${get(cap, 'grade_basis')}', not '${RECEIVED_NOT_FETCHED}': why it carries no letter is stated, never left to be inferred`));
      } else if (!among(CAPTURE_GRADES, get(cap, 'grade'))) findings.push(f('C-18.1', 'error', `provenance documents[${i}].capture.grade '${get(cap, 'grade')}' is not one of: ${CAPTURE_GRADES.join(', ')}`));
      if (!among(ACTOR_CLASSES, get(cap, 'actor_class'))) findings.push(f('C-18.1', 'error', `provenance documents[${i}].capture.actor_class '${get(cap, 'actor_class')}' is not one of: ${ACTOR_CLASSES.join(', ')}`));
    }
    checkContainer(ctx, findings, d, i);
    checkUpload(findings, d, i);
    const or = get(d, 'origin');
    /* MK-1: the design's first §7 refusal, stated in the catalogue as well as
       fenced at the write (C-53.7) — an authored observation's origin is the
       member who made it. */
    if (get(d, 'authored') === true && (!or || typeof or !== 'object' || get(or, 'kind') !== 'member')) {
      findings.push(f('C-18.1', 'error', `provenance documents[${i}] is a member's authored observation and its origin.kind is '${or && typeof or === 'object' ? get(or, 'kind') : or}', not 'member'`));
    }
    if (!or || typeof or !== 'object' || !among(ORIGIN_KINDS, get(or, 'kind'))) {
      findings.push(f('C-18.1', 'error', `provenance documents[${i}].origin.kind must be one of: ${ORIGIN_KINDS.join(', ')}`));
    } else if (get(or, 'kind') === 'sweep') {
      sweepOrigin = true;
      if (!get(or, 'matched_sweep')) findings.push(f('C-18.1', 'error', `provenance documents[${i}].origin (sweep) missing 'matched_sweep'`));
      if (!get(or, 'deeming_actor')) findings.push(f('C-18.1', 'error', `provenance documents[${i}].origin (sweep) missing 'deeming_actor'`));
    }
  });
  /* Release authority: the collected -> verified transition is a named
     member's decision, AI-assisted but member-made (doctrine 4a).

     REC-56 / D-203, 2026-08-05: BOTH ARMS BELOW ADVISED ACTS NOBODY CAN
     PERFORM, and it was not only the `collected` half the item was routed for.

       - `return the bundle to collected` / `set current_state to collected`.
         `STATES.information.edges` carries no `verified -> collected`, so
         appending that transition fires C-4.2 (`transition verified ->
         collected is not a legal information edge`) and setting `current_state`
         WITHOUT appending fires C-4.2's other arm (`current_state 'collected'
         disagrees with last transition to 'verified'`). MEASURED here rather
         than assumed: the advice produces a second error in BOTH readings, so
         there was no careful way to follow it.
       - `a named member re-makes the release decision` and `a named member
         ratifies and records the collected -> verified transition`. Both arms
         only fire on a bundle that is AT OR PAST `verified`, and `op=release`
         — the one act that writes that edge — refuses anything already there
         (ILLEGAL_TRANSITION, "release is not repeatable"). So the FIRST repair
         in each array was as unreachable as the second, which is the part the
         routing did not predict.

     What replaces them names acts the plane actually offers, and nothing here
     rules on DEC-56. `op=retire` is real, reachable from `verified`, and
     terminal, and it is named with its edge; recording the defect and raising
     it is always followable. The third line states the FENCE rather than a
     destination — an operator who edits `current_state` by hand gets C-4.2
     whatever DEC-56 decides, because C-4.2 checks the transition against
     whatever the machine carries at the time. If Bob rules a retraction edge,
     these strings do not become false; they become incomplete. (The legacy
     `test/repair-reachability.test.mjs`, which re-derived what is reachable from
     `STATES` and `deriveActs`, was deleted at T20; no module test re-derives it.) */
  const sh = ctx.fm.state_history;
  const hist = Array.isArray(sh) ? sh : [];
  const releases = hist.filter(e => e && get(e, 'from_state') === 'collected' && get(e, 'to_state') === 'verified');
  for (const e of releases) {
    const a = String(get(e, 'author') || '').toLowerCase();
    /* REC-46: one predicate. The word list was one of three answers to this
       question and knew nothing of the two spellings the control plane mints. */
    if (!a || isMachineIdentity(a)) {
      findings.push(f('C-18.1', 'error', `collected -> verified transition authored by '${get(e, 'author')}': release is a named member's decision, never a surface or AI identity (intake doctrine 4a)`,
        ['retire this record with the reason recorded (verified -> retired, op=retire), if the release cannot stand as it is',
         'or record the defect against this release in Review Notes and raise it, so the record carries the doubt rather than a repair nobody can perform',
         'the state is not moved back by hand: C-4.2 refuses any transition that is not an edge in this machine, so hand-editing current_state or state_history produces a second error on top of this one']));
    }
  }
  // The ratification fence: sweep intake lands at collected, never higher
  // (doctrine Section 4). Verified, now or ever, requires a member-authored
  // release transition.
  const everVerified = ctx.fm.current_state === 'verified' || hist.some(e => e && get(e, 'to_state') === 'verified');
  /* REC-46: the same predicate NEGATED — the one site in this family that asks
     whether a person DID act rather than whether a machine did. It must move
     with its complement above or the fence and the refusal disagree. */
  const memberRelease = releases.some(e => { const a = String(get(e, 'author') || '').toLowerCase(); return a && !isMachineIdentity(a); });
  if (sweepOrigin && everVerified && !memberRelease) {
    findings.push(f('C-18.1', 'error', 'sweep-origin intake lands at collected, never higher: verified requires per-document human ratification, a member-authored collected -> verified transition (intake doctrine Section 4)',
      ['retire this record with the reason recorded (verified -> retired, op=retire), if this intake cannot be ratified as it stands',
       'or record in Review Notes that it reached verified without the per-document ratification the doctrine requires, and raise it: op=release writes the collected -> verified edge and refuses a record already at verified, so the ratification cannot be re-made in place',
       'the state is not moved back by hand: C-4.2 refuses any transition that is not an edge in this machine']));
  }
}

/** C-18.3 (error): a missed corroboration under the ring-once rule (identical
 *  content is corroboration on one entry, never two review items). TWO arms:
 *  the RAW arm folds captures with the same capture.sha256; the NORMALISED arm
 *  (CONSTRUCTS Step 2 / FW-4) folds captures whose determined evidentiary digest
 *  matches though their raw bytes differ — the same document served with a
 *  different __VIEWSTATE or furniture, which raw byte comparison cannot see. An
 *  undetermined (null) evidentiary digest is never bucketed. C-18.4 (warn, F4):
 *  crucial-criticality material whose register entries lack both co_archive
 *  and timestamp. Both scoped by declared contract (register present). */
/**
 * @param {Ctx} ctx
 * @param {Finding[]} findings
 * @returns {void}
 */
function checkRegisterIntegrity(ctx, findings) {
  if (ctx.fm?.object_type !== OBJECT_TYPES.INFO) return;
  const raw = ctx.files.get('data/provenance.json');
  if (!raw) return;
  /** @type {Json} */
  let reg;
  try { reg = readRegister(raw); } catch { return; }
  const rdocs = reg && get(reg, 'documents');
  const docs = reg && Array.isArray(rdocs) ? rdocs : null;
  if (!docs) return; // C-18.1 reports shape
  /** @type {{ [hash: string]: number[] }} */
  const byHash = {};
  /* The NORMALISED bucket (CONSTRUCTS Step 2 / FW-4). Keyed by the evidentiary
     digest — presentational and mechanical normalised — so two captures of the
     SAME document that differ only in per-render machinery (an ASP.NET __VIEWSTATE)
     or furniture fold into ONE corroboration, which the raw-hash bucket above
     cannot see because their raw bytes differ. Only a DETERMINED digest is bucketed:
     an undetermined capture records `evidentiary: null` and two of those must never
     be treated as equal (an equality that costs nothing to produce is not evidence),
     so nulls are skipped rather than collated. */
  /** @type {{ [digest: string]: number[] }} */
  const byEvid = {};
  /** The capture digest of document `j`, as a member read reads it: falsy where there is none. @param {number} j @returns {Json | undefined} */
  const shaOf = (j) => { const dj = docs[j]; const dcap = dj && get(dj, 'capture'); return dcap && get(dcap, 'sha256'); };
  for (let i = 0; i < docs.length; i++) {
    const h = shaOf(i);
    if (h) { const key = String(h); (byHash[key] = byHash[key] || []).push(i); }
    const di = docs[i];
    const prof = di && get(di, 'profile');
    const dg = prof && get(prof, 'digests');
    if (dg && get(dg, 'determined') === true) {
      const ev = get(dg, 'evidentiary');
      if (typeof ev === 'string') (byEvid[ev] = byEvid[ev] || []).push(i);
    }
  }
  for (const [h, list] of Object.entries(byHash)) {
    if (list.length > 1) {
      findings.push(f('C-18.3', 'error', `capture hash ${h.slice(0, 16)}… appears in ${list.length} register documents (indices ${list.join(', ')}); identical content is corroboration on one entry, never duplicate review items`,
        ['fold the duplicates into corroborations[] on the earliest entry', 'if the captures genuinely differ, correct the recorded hashes']));
    }
  }
  for (const [e, idx] of Object.entries(byEvid)) {
    if (idx.length < 2) continue;
    /* Fire ONLY when at least two DIFFERENT raw captures share the evidentiary
       digest: a bucket whose members are all one raw sha is identical bytes and is
       already reported by the raw arm above, so reporting it again would double-count
       the same corroboration. This arm is exactly the duplicate the raw arm cannot
       see — same substance, different viewstate/boilerplate. */
    const rawShas = new Set(idx.map(shaOf).filter(Boolean));
    if (rawShas.size < 2) continue;
    findings.push(f('C-18.3', 'error', `${idx.length} register documents (indices ${idx.join(', ')}) share the evidentiary digest ${e.slice(0, 16)}… but differ in raw bytes; the substance is identical and only per-render machinery or furniture differs — corroboration on one entry, never duplicate review items`,
      ['fold the duplicates into corroborations[] on the earliest entry', 'if the substance genuinely differs the normalisation is wrong — correct the handler']));
  }
  if (ctx.fm.criticality === 'crucial') {
    for (let i = 0; i < docs.length; i++) {
      const d = docs[i];
      if (!d || typeof d !== 'object') continue;
      if (!get(d, 'co_archive') && !get(d, 'timestamp')) {
        findings.push(f('C-18.4', 'warn', `crucial-criticality document[${i}] (${get(d, 'file') || '?'}) carries neither co_archive nor timestamp; a reviewing member must verify co-attestation before release (F4)`,
          ['attach a co-archive or trusted timestamp', 'record the verified provenance in Review Notes at ratification']));
      }
    }
  }
}

/**
 * @param {Ctx} ctx
 * @param {Finding[]} findings
 * @returns {void}
 */
function checkInfo2Register(ctx, findings) {
  if (ctx.fm?.object_type !== OBJECT_TYPES.INFO || ctx.fm?.schema !== 'information@2') return;
  const raw = ctx.files.get('data/provenance.json');
  if (!raw) {
    findings.push(f('C-18.1', 'error', 'information@2 requires data/provenance.json: the schema bump makes the intake provenance register mandatory'));
    return;
  }
  /** @type {Json} */
  let reg; try { reg = readRegister(raw); } catch { return; } // C-14.3 reports
  const rdocs = reg && get(reg, 'documents');
  const docs = reg && Array.isArray(rdocs) ? rdocs : null;
  if (!docs) return; // C-18.1 v1 shape check reports
  for (let i = 0; i < docs.length; i++) {
    const d = docs[i]; if (!d || typeof d !== 'object') continue;
    const dcap = get(d, 'capture');
    /** @type {Json} */
    const cap = dcap && typeof dcap === 'object' ? dcap : {};
    if (!among(CAPTURE_ENCODINGS, get(cap, 'encoding'))) {
      findings.push(f('C-18.1', 'error', `provenance documents[${i}].capture.encoding '${get(cap, 'encoding')}' is not one of: ${CAPTURE_ENCODINGS.join(', ')} (@2)`));
    }
    const dor = get(d, 'origin');
    /** @type {Json} */
    const or = dor && typeof dor === 'object' ? dor : {};
    if (get(or, 'kind') === 'member') {
      if (get(cap, 'actor_class') !== 'member') {
        findings.push(f('C-18.1', 'error', `provenance documents[${i}]: member-origin capture must record actor_class 'member' (@2)`));
      }
      const c = get(d, 'custody');
      if (!c || typeof c !== 'object') {
        findings.push(f('C-18.1', 'error', `provenance documents[${i}]: member-origin document missing custody block {holder, obtained, setting, attestation} (doctrine 3a) (@2)`));
      } else {
        for (const k of ['holder', 'setting', 'attestation']) {
          if (!get(c, k)) findings.push(f('C-18.1', 'error', `provenance documents[${i}].custody missing '${k}' (@2)`));
        }
        if (!HIST_TS_RE.test(String(get(c, 'obtained') || ''))) {
          findings.push(f('C-18.1', 'error', `provenance documents[${i}].custody.obtained '${get(c, 'obtained')}' is not YYYY-MM-DDTHH:MM:SSZ (@2)`));
        }
      }
      if (get(d, 'attestation_attempts') === undefined) {
        findings.push(f('C-18.1', 'error', `provenance documents[${i}]: member-origin document missing attestation_attempts; the 7.7 asymmetry is recorded honestly, attempted false with the reason in note (@2)`));
      }
    }
    const attempts = get(d, 'attestation_attempts');
    if (attempts !== undefined) {
      if (!Array.isArray(attempts)) {
        findings.push(f('C-18.1', 'error', `provenance documents[${i}].attestation_attempts must be an array (@2)`));
      } else {
        attempts.forEach((a, j) => {
          if (!a || typeof a !== 'object' || !get(a, 'service') || typeof get(a, 'attempted') !== 'boolean' || typeof get(a, 'ok') !== 'boolean') {
            findings.push(f('C-18.1', 'error', `provenance documents[${i}].attestation_attempts[${j}] lacks the {service, attempted, ok} shape (@2)`));
          }
        });
      }
    }
    const parts = get(d, 'parts');
    if (parts !== undefined) {
      if (!Array.isArray(parts) || !parts.length) {
        findings.push(f('C-18.1', 'error', `provenance documents[${i}].parts must be a nonempty array (@2)`));
      } else {
        if (!RAW_SHA_RE.test(String(get(cap, 'sha256') || ''))) {
          findings.push(f('C-18.1', 'error', `provenance documents[${i}]: parts require capture.sha256 over the reassembled whole (@2)`));
        }
        parts.forEach((p, j) => {
          if (!p || typeof p !== 'object' || !get(p, 'file') || !RAW_SHA_RE.test(String(get(p, 'sha256') || '')) || !positive(get(p, 'bytes'))) {
            findings.push(f('C-18.1', 'error', `provenance documents[${i}].parts[${j}] lacks the {file, sha256, bytes} shape (@2)`));
          } else if (!hasFile_(ctx, String(get(p, 'file')))) {
            findings.push(f('C-18.1', 'error', `provenance documents[${i}].parts[${j}] names '${get(p, 'file')}' which does not exist in the record (@2)`));
          }
        });
      }
    }
    if (get(d, 'derived') !== undefined) {
      const dv = get(d, 'derived');
      const shapeOk = dv && typeof dv === 'object' && get(dv, 'transform') && get(dv, 'reason') && (get(dv, 'from_file') || get(dv, 'from_ref'));
      if (!shapeOk) {
        findings.push(f('C-18.1', 'error', `provenance documents[${i}].derived lacks the {transform, reason, from_file|from_ref} shape (doctrine 4a) (@2)`));
      } else if (get(dv, 'from_file') && !hasFile_(ctx, String(get(dv, 'from_file')))) {
        findings.push(f('C-18.1', 'error', `provenance documents[${i}].derived.from_file '${get(dv, 'from_file')}' does not exist in the record (@2)`));
      }
    }
    /* Renditions: artifacts derived FROM this document, which is the opposite
       direction from `derived` above and needs saying separately. Capture
       fidelity (0.36.0) introduces two, the script-stripped render companion
       and the snapshot manifest that resolves its placeholders.
       *
       * The shape is enforced rather than advisory for one reason: a rendition
       * is a file that LOOKS like the source and is not the source. If it can
       * sit in a bundle without naming what was done to it, what it was made
       * from, and its own hash, then a rendering and a capture become
       * indistinguishable inside the record, which is the single thing the
       * grading scheme exists to prevent. */
    const renditions = get(d, 'renditions');
    if (renditions !== undefined) {
      if (!Array.isArray(renditions)) {
        findings.push(f('C-18.1', 'error', `provenance documents[${i}].renditions must be an array (@2)`));
      } else {
        renditions.forEach((r, j) => {
          if (!r || typeof r !== 'object' || !get(r, 'file') || !RAW_SHA_RE.test(String(get(r, 'sha256') || '')) || !get(r, 'transform') || !get(r, 'reason') || !get(r, 'from_file')) {
            findings.push(f('C-18.1', 'error', `provenance documents[${i}].renditions[${j}] lacks the {file, sha256, transform, reason, from_file} shape: a derived artifact must say what was done to it, why, and what it was made from (@2)`));
            return;
          }
          if (!hasFile_(ctx, String(get(r, 'file')))) {
            findings.push(f('C-18.1', 'error', `provenance documents[${i}].renditions[${j}] names '${get(r, 'file')}' which does not exist in the record (@2)`));
          }
          if (!hasFile_(ctx, String(get(r, 'from_file'))) && !Array.isArray(get(d, 'parts'))) {
            findings.push(f('C-18.1', 'error', `provenance documents[${i}].renditions[${j}].from_file '${get(r, 'from_file')}' does not exist in the record (@2)`));
          }
          if (get(r, 'sha256') === get(cap, 'sha256')) {
            findings.push(f('C-18.1', 'error', `provenance documents[${i}].renditions[${j}] has the same hash as the capture it claims to be derived from, so one of the two is mislabelled (@2)`));
          }
        });
      }
    }
  }
  const releases = get(reg, 'releases');
  if (releases !== undefined) {
    if (!Array.isArray(releases)) {
      findings.push(f('C-18.1', 'error', 'provenance releases must be an array (@2)'));
    } else {
      releases.forEach((r, i) => {
        if (!r || typeof r !== 'object' || !HIST_TS_RE.test(String(get(r, 'transition') || '')) || !get(r, 'author')) {
          findings.push(f('C-18.1', 'error', `provenance releases[${i}] lacks the {transition, author} shape (@2)`));
          return;
        }
        if (get(r, 'signature_file')) {
          if (!hasFile_(ctx, String(get(r, 'signature_file')))) {
            findings.push(f('C-18.1', 'error', `provenance releases[${i}].signature_file '${get(r, 'signature_file')}' does not exist in the record (@2)`));
          }
          if (!get(r, 'signer')) findings.push(f('C-18.1', 'error', `provenance releases[${i}] carries a signature_file but no signer (@2)`));
          if (get(r, 'namespace') !== NS_RELEASE) {
            findings.push(f('C-18.1', 'error', `provenance releases[${i}].namespace '${get(r, 'namespace')}' must be '${NS_RELEASE}' (ssh-keygen -Y namespace discipline) (@2)`));
          }
        }
      });
    }
  }
}

/** The C-18 register arms over one bundle: `files` maps a path to its text (or bytes), `elided` names the paths held
 *  and not carried (a blob), `fm` is the parsed `bundle.md` front matter (null when unreadable), `resolve` the
 *  record's answers an `unpacked` document is judged against (R42, `checkContainer`; null where no record is at hand). Answers the
 *  catalogue's findings, in the order `checkBundle` ran the arms. Never throws for a well-formed call. */
/**
 * @param {{
 *   files?: Map<string, string | Uint8Array> | { [path: string]: string | Uint8Array } | null | undefined,
 *   fm?: JsonObject | null | undefined,
 *   elided?: Set<string> | string[] | null | undefined,
 *   resolve?: Resolve | null | undefined
 * }} args
 * @returns {Finding[]}
 */
export function registerChecks({ files, fm, elided = null, resolve = null }) {
  /** @type {Finding[]} */
  const findings = [];
  const fileMap = files instanceof Map ? files : new Map(Object.entries(files || {}));
  const front = fm || null;
  const elidedSet = elided instanceof Set ? elided : new Set(elided || []);
  const resolver = resolve && typeof resolve.holds === 'function' ? resolve : null;
  if (!front || typeof front !== 'object') return findings;
  /** @type {Ctx} */
  const ctx = { files: fileMap, fm: front, elided: elidedSet, resolve: resolver };
  checkReleaseAuthority(ctx, findings);
  checkAuthorityPublishable(ctx, findings);
  checkRegisterIntegrity(ctx, findings);
  checkInfo2Register(ctx, findings);
  return findings;
}
