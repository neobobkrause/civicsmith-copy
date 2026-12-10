/* The checks that read a bundle's record of promotions, moved here from the catalogue (K64): C-20.1 (a mechanical
 * promotion held to its operation's field set and envelope), C-17.2 (a pending package's divergence classified on the
 * I-17 ladder) and C-4.2 (a document's own state history, read against the record). Requirements R30 and R32.
 *
 * WRITE ORDER (R30, record-core R16 as K65 states it): the history manifest lists entries by key, each carrying `seq`,
 * its write-order rank. A walk that needs "the promotion before" takes `seq` order, never key order, whose lexical
 * order is not a clock. An image with no `seq` on every entry is still walked, in key order, and the finding says so. */

import { parseFrontmatter, canonicalJson, normalizeType, STATES, OBJECT_TYPES } from "../record-grammar/index.mjs";
import { EMPTY_STRING_SHA } from "../record-core/index.mjs";

/**
 * A finding of the moved checks, `{check, severity, message, repairs?}`.
 * @typedef {Object} HistoryFinding
 * @property {string} check
 * @property {"error" | "warn" | "info"} severity
 * @property {string} message
 * @property {string[]} [repairs]
 */
/**
 * The image's files by path, each held as text or as bytes.
 * @typedef {ReadonlyMap<string, string | Uint8Array>} HistoryFiles
 */
/**
 * The caller's digest: the lowercase hex SHA-256 of text (its UTF-8) or bytes.
 * @typedef {(v: string | Uint8Array) => Promise<string>} HistorySha256
 */
/**
 * A member of the history manifest, a promotion record or a front matter list, as the image holds it: its members are
 * whatever the writer wrote.
 * @typedef {Readonly<Record<string, unknown>>} HistoryEntry
 */
/**
 * The history manifest's entries in an order, and which order: `write` (by `seq`) or `key`.
 * @typedef {Object} HistoryOrder
 * @property {"write" | "key"} order
 * @property {HistoryEntry[]} entries
 */
/**
 * A recorded state move: `{from, to, date, key}`, `date` the later promotion's manifest `created` (null when it
 * states none) and `key` its snap key, each as the manifest holds it.
 * @typedef {Object} RecordedMove
 * @property {string} from
 * @property {string} to
 * @property {unknown} date
 * @property {unknown} key
 */

/**
 * @param {string} check @param {"error" | "warn" | "info"} severity @param {string} message @param {string[]} [repairs]
 * @returns {HistoryFinding}
 */
const f = (check, severity, message, repairs) => {
  /** @type {HistoryFinding} */
  const out = { check, severity, message };
  if (repairs) out.repairs = repairs;
  return out;
};
/** @param {string | Uint8Array | undefined} v @returns {string} */
const asText = (v) => (typeof v === "string" ? v : new TextDecoder().decode(v));
/** @param {unknown} v @returns {v is HistoryEntry} */
const isRecord = (v) => v !== null && typeof v === "object";
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** `x && x.name`, for a value read from JSON or front matter (a primitive has no `name`).
 *  @param {unknown} x @returns {unknown} */
const nameOf = (x) => (isRecord(x) ? x.name : x && undefined);
/** An operand of `<` as the language reads it: `null` compares as 0, `undefined` as NaN, anything else as itself.
 *  @param {unknown} v @returns {{}} */
const operand = (v) => (v === null ? 0 : v === undefined ? NaN : v);
/** A member name as the language reads it (`o[k]`, `hasOwnProperty`): its text. A symbol is read by its description,
 *  where the language reads the symbol itself; the tables read here hold no symbol and no key that is a symbol's
 *  description, so the answer is the same. @param {unknown} k @returns {string} */
const propertyKey = (k) => String(k);
/**
 * @typedef {Object} JsonRead
 * @property {true} [absent]
 * @property {true} [unreadable]
 * @property {unknown} [value]
 */
/** @param {HistoryFiles} files @param {string} path @returns {JsonRead} */
const readJson = (files, path) => {
  const raw = files.get(path);
  if (raw == null) return { absent: true };
  try { return { value: JSON.parse(asText(raw)) }; } catch { return { unreadable: true }; }
};

/** The history manifest's entries in write order (`seq` on every entry, all distinct), else key order.
 *  @param {unknown} raw the manifest's `entries`, as the image holds it
 *  @returns {HistoryOrder} */
export function historyWriteOrder(raw) {
  const list = isList(raw) ? raw.filter(isRecord) : [];
  const seqs = list.map((e) => e.seq);
  const write = list.length > 0 && seqs.every((s) => Number.isSafeInteger(s)) && new Set(seqs).size === list.length;
  /* `write` holds only when every seq is a safe integer, so Number(seq) is the seq itself. */
  return write ? { order: "write", entries: [...list].sort((a, b) => Number(a.seq) - Number(b.seq)) }
               : { order: "key", entries: [...list].sort((a, b) => (operand(a.key) < operand(b.key) ? -1 : operand(a.key) > operand(b.key) ? 1 : 0)) };
}

/* ------------------------------------------------------------------------------------------------ C-20.1 */

/** Per-operation closed field sets (daemon slate Section 0), the registry C-20.1 and R8 read: a mechanical promotion
 *  names one of these operations and changes only its fields. `last_updated` rides every mutating set: the
 *  write-completeness law (C-12.1, C-13.2) makes it inseparable from any update. Front-matter paths in dotted form;
 *  `clock[]` denotes clock entry fields. Moved here from the catalogue in T18 (K636); the catalogue's copy was deleted in
 *  T19 (K750), so this is the one registry. */
/** @type {Readonly<Record<string, readonly string[]>>} */
export const MECHANICAL_FIELD_SETS = Object.freeze({
  "monitor-tick": Object.freeze(["source_status", "monitoring.last_checked", "reeval_pending.flag", "reeval_pending.since",
                                 "reeval_pending.source", "last_updated"]),
  "sweep": Object.freeze([]),
  "deadline-recheck": Object.freeze(["clock[].status", "last_updated"]),
  "member-attest": Object.freeze(["last_updated"]),
});

/** Append-only surfaces a mechanical writer may add to, beyond bundle.md and snapshots/ (daemon slate Section 0;
 *  data/snapshot-manifest.json joined with capture fidelity, 0.36.0). */
/** @type {string[]} */
export const MECHANICAL_APPEND_FILES = ["data/changes.json", "data/provenance.json", "data/snapshot-manifest.json"];

/* Front matter as dotted scalar paths; maps one level deep, everything else by canonical JSON at its key. */
/* Held in a Map, in the order the paths were first written: a front matter key is a name (record-grammar's grammar),
   never an index, so the order is the one an object's keys gave; `__proto__` is skipped, as writing it on an object
   never made a key. */
/* A value record-grammar's `canonicalJson` writes no text for (as `JSON.stringify` writes none) is held as undefined. */
/** @param {unknown} fm @returns {Map<string, string | undefined>} */
function flattenFm(fm) {
  const out = new Map(/** @type {[string, string | undefined][]} */ ([]));
  /** @param {string} k @param {string | undefined} v */
  const put = (k, v) => { if (k !== "__proto__") out.set(k, v); };
  if (!isRecord(fm)) return out;
  for (const [k, v] of Object.entries(fm)) {
    if (isRecord(v) && !Array.isArray(v)) for (const [c, vc] of Object.entries(v)) put(k + "." + c, canonicalJson(vc));
    else put(k, canonicalJson(v));
  }
  return out;
}
/* The dotted paths whose values differ; `clock` compared entry by entry, field by field. */
/** @param {HistoryEntry} prevFm @param {HistoryEntry} nextFm @returns {Set<string>} */
function fmDiffPaths(prevFm, nextFm) {
  /** @type {Set<string>} */
  const changed = new Set();
  const a = flattenFm(prevFm), b = flattenFm(nextFm);
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    if (k === "clock") {
      const pc = isList(prevFm.clock) ? prevFm.clock : [], nc = isList(nextFm.clock) ? nextFm.clock : [];
      for (let i = 0; i < Math.max(pc.length, nc.length); i++) {
        /* Each entry as an object (`new Object` gives an object itself, a primitive its wrapper), whose keys and members
           are the ones the entry's own reads give. */
        const pe = new Object(pc[i] || {}), ne = new Object(nc[i] || {});
        if (!isRecord(pe) || !isRecord(ne)) continue;           // never: each is an object
        for (const field of new Set([...Object.keys(pe), ...Object.keys(ne)]))
          if (canonicalJson(pe[field]) !== canonicalJson(ne[field])) changed.add("clock[]." + field);
      }
      continue;
    }
    if (a.get(k) !== b.get(k)) changed.add(k);
  }
  return changed;
}
/* Body sections keyed by heading (each key begins "## ", so a Map keeps an object's order and lookups). */
/** @param {string} body @returns {Map<string, string>} */
function bodySections(body) {
  const out = new Map(/** @type {[string, string][]} */ ([]));
  /** @type {{h: string, i: number}[]} */
  const starts = [];
  const re = /^## .*$/gm;
  /** @type {RegExpExecArray | null} */
  let m;
  while ((m = re.exec(body)) !== null) starts.push({ h: m[0].trimEnd(), i: m.index });
  starts.forEach((st, i) => {
    const next = starts[i + 1];
    out.set(st.h, body.slice(st.i, next !== undefined ? next.i : body.length));
  });
  return out;
}

/* R30 (N631, K1718): whether promotion `e` wrote `name`, judged against e's own pre-image snapshot alone (the live
   files R3 copied into history under e's key), never against the previous promotion's recorded entry. `wrote` when
   the name is absent from that snapshot (new) or its copy's digest differs from the digest e's record states;
   `carried` when they agree; `undetermined` (R37) when a side cannot be read: the snapshot lists the name but the
   image holds no copy, or no digest of the copy or of what e wrote is stated. A copy held as a blob is compared by
   its stated digest (`raw`, the image's reference), never fetched. */
/* A file's copy under snap key K, as record-core R15 names it in the image: the key in the file name, before the
   extension (`data/dataset.json` → `_history/data/dataset_K.json`), the form C-12.2 reads. */
/** @param {string} path @param {unknown} key @returns {string} */
const snapCopyPath = (path, key) => {
  const cut = path.lastIndexOf("/"), dir = path.slice(0, cut + 1), name = path.slice(cut + 1), dot = name.lastIndexOf(".");
  return dot === -1 ? `_history/${dir}${name}_${key}` : `_history/${dir}${name.slice(0, dot)}_${key}${name.slice(dot)}`;
};
/**
 * A file the image holds as a blob reference, by its stated digests.
 * @typedef {Object} HistoryBlobRef
 * @property {string | null} [sha256]
 * @property {string | null} [blobSha]
 */
/**
 * The image as given: each path's text, or its blob reference; a value that is not an object (null among them) is read
 * as no reference.
 * @typedef {Readonly<Record<string, string | Uint8Array | HistoryBlobRef | number | boolean | null>>} HistoryImage
 */
/** @typedef {{wrote: true} | {carried: true} | {undetermined: string}} WrittenBy */
/**
 * @param {HistoryEntry} e @param {unknown} x
 * @param {{files: HistoryFiles, raw: HistoryImage | null, sha256: HistorySha256}} io
 * @returns {Promise<WrittenBy>}
 */
async function writtenBy(e, x, { files, raw, sha256 }) {
  const name = nameOf(x);
  const copy = snapCopyPath(String(name), e.key);
  const listed = isList(e.snapshotted) ? e.snapshotted.includes(name) : null;
  const inImage = raw ? raw[copy] : undefined;
  const ref = inImage && typeof inImage === "object" ? inImage : null;
  const held = files.has(copy) || ref !== null;
  if (!held) return listed ? { undetermined: "the pre-image snapshot lists it, but the image holds no copy" } : { wrote: true };
  /* Held: in the files (each text or bytes), else as the blob reference. */
  const copyBytes = files.get(copy);
  const was = files.has(copy) && copyBytes !== undefined ? await sha256(copyBytes)
    : ref !== null ? (ref.sha256 || ref.blobSha || null) : null;
  /* The record's own entry for the file: a missing one throws here as reading its member always has. */
  if (x === null || x === undefined) throw new TypeError(`Cannot read properties of ${x} (reading 'sha256')`);
  const recorded = typeof x === "object" && "sha256" in x ? x.sha256 : undefined;
  const now = typeof recorded === "string" && recorded ? recorded : null;
  if (!was) return { undetermined: "its pre-image copy states no digest" };
  if (!now) return { undetermined: "the promotion's record states no digest for it" };
  return was.toLowerCase() === now.toLowerCase() ? { carried: true } : { wrote: true };
}

/**
 * The image a record check reads: its files, the image as given where the caller has it (whose blob references state
 * a held copy's digest), and the caller's digest.
 * @typedef {Object} MechanicalInput
 * @property {HistoryFiles} files
 * @property {HistoryImage | null} [raw]
 * @property {HistorySha256} sha256
 */
/** C-20.1 (R30): every mechanical promotion with a recoverable pre-image stays within its operation's declared field
 *  set, touches only the Session Log in the body, and writes only inside the mechanical envelope; a file it carried
 *  unchanged from its own pre-image is not written (N631). `raw`, optional, is the image as given, whose blob
 *  references state a held copy's digest.
 *  @param {MechanicalInput} input @param {HistoryFinding[]} findings @returns {Promise<void>} */
export async function checkMechanicalConformance({ files, raw = null, sha256 }, findings) {
  const man = readJson(files, "_history/manifest.json");
  if (!man.value) return;
  const { order, entries } = historyWriteOrder(isRecord(man.value) ? man.value.entries : undefined);
  if (order !== "write" && entries.length > 1)
    findings.push(f("C-20.1", "info", "the history manifest carries no write order (a seq on every entry), so mechanical promotions were audited in snap-key order, which is not a clock: \"prior\" may not be the snapshot written before (I-20)",
      ["re-export the record from a plane that writes seq into _history/manifest.json"]));
  for (const [i, e] of entries.entries()) {
    if (!e || e.kind !== "promotion" || !e.key) continue;
    const r = readJson(files, `_history/promotion_${e.key}.json`);
    if (!r.value) continue;                                   // C-12.2 reports a missing record
    /* A record that is not an object names no writer, so it is not mechanical. */
    const rec = r.value;
    if (!isRecord(rec)) continue;
    const man2 = rec.manifest || rec;
    /** @type {HistoryEntry} the manifest's members (none on a manifest that is not an object) */
    const m2 = isRecord(man2) ? man2 : {};
    if ((m2.writer || rec.writer) !== "mechanical") continue;
    const op = m2.operation || rec.operation;
    if (!op || !Object.prototype.hasOwnProperty.call(MECHANICAL_FIELD_SETS, propertyKey(op))) {
      findings.push(f("C-20.1", "error", `history entry '${e.key}' is marked mechanical but names undeclared operation '${op}'`,
        ["a mechanical promotion must name a registered operation", "if hand-authored, remove the mechanical marker"]));
      continue;
    }
    /* `bundle_<key>.md` is the pre-image promotion <key> took: the state before e is e's own snapshot (absent for a
       creation), the state after it the pre-image of the next promotion, in write order, that touched bundle.md, or
       live while live still hashes to what e wrote. A gap makes the post state unknowable: skip, never blame. */
    const preSnapPath = `_history/bundle_${e.key}.md`;
    const preSnap = files.has(preSnapPath) ? files.get(preSnapPath) : null;
    const isCreation = m2.base === EMPTY_STRING_SHA || preSnap === null;
    /** @type {string | Uint8Array | null | undefined} */
    let postRaw = null;
    let postUnknowable = false;
    for (const later of entries.slice(i + 1)) {
      const p = `_history/bundle_${later.key}.md`;
      if (files.has(p)) { postRaw = files.get(p); break; }
      if ((later.files || []).includes("bundle.md")) { postUnknowable = true; break; }
    }
    if (postRaw === null && !postUnknowable) {
      const live = files.get("bundle.md");
      if (live) {
        const rb = isList(m2.files) ? m2.files.filter(isRecord).find((x) => x.name === "bundle.md") : null;
        if (rb && rb.sha256) { if (await sha256(live) === rb.sha256) postRaw = live; }
        else postRaw = live;
      }
    }
    if (!postRaw) continue;
    const post = parseFrontmatter(asText(postRaw));
    /** @type {HistoryEntry | null} */
    const postData = post.data;
    if (isCreation) {
      if (postData && postData.current_state && postData.current_state !== "collected" && postData.object_type === OBJECT_TYPES.INFO)
        findings.push(f("C-20.1", "error", `mechanical creation '${e.key}' lands at '${postData.current_state}', not collected (daemon creations never elevate)`,
          ["re-produce the creation at collected", "if a member released it, the release transition must be a separate member-authored promotion"]));
      continue;
    }
    const prev = parseFrontmatter(asText(preSnap ?? undefined));
    /** @type {HistoryEntry | null} */
    const prevData = prev.data;
    const allowed = new Set(MECHANICAL_FIELD_SETS[String(op)]);
    for (const path of fmDiffPaths(prevData || {}, postData || {}))
      if (!allowed.has(path))
        findings.push(f("C-20.1", "error", `mechanical '${op}' promotion '${e.key}' changed frontmatter '${path}', outside its declared field set {${[...allowed].join(", ")}}`,
          ["revert the out-of-envelope change", "if the change is legitimate, it belongs to a member-authored promotion, not a mechanical one"]));
    const prevSec = bodySections(prev.body || ""), postSec = bodySections(post.body || "");
    for (const h of new Set([...prevSec.keys(), ...postSec.keys()])) {
      if (h === "## Session Log") continue;
      if ((prevSec.get(h) || "") !== (postSec.get(h) || ""))
        findings.push(f("C-20.1", "error", `mechanical '${op}' promotion '${e.key}' changed body section '${h}'; a mechanical writer touches only the Session Log`,
          ["revert the body change outside the Session Log"]));
    }
    /** @type {readonly unknown[]} the envelope's append files, read as a list of anything for `includes` */
    const appendFiles = MECHANICAL_APPEND_FILES;
    for (const x of (isList(m2.files) ? m2.files.map((x) => (typeof x === "string" ? { name: x } : x)) : [])) {
      const name = nameOf(x);
      if (name === "bundle.md" || String(name).startsWith("snapshots/") || appendFiles.includes(name)) continue;
      const w = await writtenBy(e, x, { files, raw, sha256 });
      if ("carried" in w) continue;
      if ("undetermined" in w)
        findings.push(f("C-20.1", "warn", `mechanical '${op}' promotion '${e.key}' named '${name}', outside the mechanical envelope, and whether it wrote it is undetermined: ${w.undetermined}`,
          ["re-export the record with the pre-image copy and the promotion's per-file digests, so the carry can be compared"]));
      else
        findings.push(f("C-20.1", "error", `mechanical '${op}' promotion '${e.key}' wrote '${name}', outside the mechanical envelope (bundle.md, snapshots/, ${MECHANICAL_APPEND_FILES.join(", ")})`,
          ["revert the out-of-envelope write"]));
    }
  }
}

/* ------------------------------------------------------------------------------------------------ C-17.2 */

/**
 * A pending package's divergence, `adjudicated` with the reason, or `disjoint-auto` with the anchor and the intervening
 * promotions; `order` and `walked` say how much of the manifest was walked, and in which order. Snap keys and file
 * names are as the manifest holds them.
 * @typedef {Object} DivergenceAdjudicated
 * @property {"adjudicated"} rung
 * @property {string} reason
 * @property {"write" | "key"} [order]
 * @property {number} [walked]
 * @property {Set<unknown>} [interveningFiles]
 */
/**
 * @typedef {Object} DivergenceDisjoint
 * @property {"disjoint-auto"} rung
 * @property {string | null} baseKey
 * @property {unknown[]} intervening
 * @property {Set<unknown>} interveningFiles
 * @property {"write" | "key"} order
 * @property {number} walked
 */
/** @typedef {DivergenceAdjudicated | DivergenceDisjoint} Divergence */

/** The I-17 divergence ladder's mechanical rung (State Rules 5.5), walking the recorded chain in write order: a pending
 *  package whose base is not live is `disjoint-auto` only when the base resolves in recorded history and the
 *  package's files are disjoint from every intervening promotion's; otherwise `adjudicated`, with the reason.
 *  @param {HistoryEntry} man the pending package's manifest
 *  @param {HistoryFiles} files
 *  @returns {Divergence} */
export function classifyDivergence(man, files) {
  const hist = readJson(files, "_history/manifest.json");
  if (hist.absent) return { rung: "adjudicated", reason: "no history manifest: disjointness unverifiable" };
  if (!hist.value) return { rung: "adjudicated", reason: "history manifest unreadable" };
  const { order, entries } = historyWriteOrder(isRecord(hist.value) ? hist.value.entries : undefined);
  const walked = entries.length;
  if (!walked) return { rung: "adjudicated", reason: "history manifest has no entries", order, walked };
  /* Anchor the base: (a) it was live just before promotion i (intervening = i..), or (b) it is what promotion i wrote
     (intervening = i+1..); the latest match keeps the intervening set smallest. */
  let start = -1, recordGap = false;
  /** @type {string | null} */
  let anchor = null;
  for (const [i, e] of entries.entries()) if (e.base === man.base) { start = i; anchor = `before ${e.key}`; }
  for (const [i, e] of entries.entries()) {
    const r = readJson(files, `_history/promotion_${e.key}.json`);
    if (!r.value) { recordGap = true; continue; }
    const b = isRecord(r.value) && isList(r.value.files) ? r.value.files.filter(isRecord).find((x) => x.name === "bundle.md") : null;
    if (b && b.sha256 === man.base && i + 1 > start) { start = i + 1; anchor = `after ${e.key}`; }
  }
  if (start === -1)
    return { rung: "adjudicated", order, walked, reason: recordGap
      ? "package base not found in recorded history (and some promotion records are missing or unreadable: chain incomplete)"
      : "package base not found anywhere in recorded history" };
  const intervening = entries.slice(start);
  if (!intervening.length) return { rung: "adjudicated", reason: "base resolves to the chain tail yet live differs: unrecorded live edit", order, walked };
  /** @type {Set<unknown>} */
  const interveningFiles = new Set();
  for (const e of intervening) for (const n of (e.files || [])) interveningFiles.add(n);
  const names = isList(man.files) ? man.files.map(nameOf) : [];
  const overlap = names.filter((n) => interveningFiles.has(n));
  if (overlap.length) return { rung: "adjudicated", reason: `overlapping substantive divergence on {${overlap.join(", ")}}`, interveningFiles, order, walked };
  return { rung: "disjoint-auto", baseKey: anchor, intervening: intervening.map((e) => e.key), interveningFiles, order, walked };
}

/** C-17.2 (R30): a pending package (`PENDING_PROMOTION.json`) whose base is not live bundle.md is classified.
 *  @param {{files: HistoryFiles, sha256: HistorySha256}} input @param {HistoryFinding[]} findings
 *  @returns {Promise<void>} */
export async function checkDivergence({ files, sha256 }, findings) {
  const pending = readJson(files, "PENDING_PROMOTION.json");
  const man = pending.value;
  if (!isRecord(man)) return;                                 // C-16.1/C-16.4 report the rest
  const live = files.get("bundle.md");
  if (!live || typeof man.base !== "string" || await sha256(live) === man.base) return;
  const cls = classifyDivergence(man, files);
  if (cls.order === "key" && cls.walked !== undefined && cls.walked > 1)
    findings.push(f("C-17.2", "info", "the history manifest carries no write order (a seq on every entry), so the divergence was classified in snap-key order, which is not a clock: its anchor and intervening set may not be the ones written (I-20)",
      ["re-export the record from a plane that writes seq into _history/manifest.json"]));
  const names = isList(man.files) ? man.files.map(nameOf) : [];
  if (cls.rung === "disjoint-auto")
    findings.push(f("C-17.2", "info", `divergence classified disjoint-auto: base found in history at ${cls.baseKey}; intervening promotion(s) [${cls.intervening.join(", ")}] touched {${[...cls.interveningFiles].join(", ")}}, package touches {${names.join(", ")}}, sets disjoint; apply in sequence recording both bases`,
      ["apply-disjoint: promote in sequence, recording base and applied-over in the history manifest entry"]));
  else
    findings.push(f("C-17.2", "warn", `divergence classified adjudicated: ${cls.reason}`,
      ["rebase via a reconciliation session", "supersede: human selects one, the other preserved as a diverged branch in _history", "apply-disjoint only if re-examination shows the overlap illusory"]));
}

/* ------------------------------------------------------------------------------------------------ C-4.2 */

/** The date each type's state-edge fence took effect (R15): bias sets' on 2026-09-24 (D-468), every other type's
 *  with this module's R15, 2026-09-26, and projects' again on 2026-10-01 (R56, N456), when the hand-written stage left
 *  the table and `forming -> investigating`, `investigating -> matured` and `closed -> investigating` stopped being
 *  edges. A move "under earlier rules" is one dated at or before its type's fence. */
/** @type {{"*": string, [type: string]: string}} */
export const STATE_MOVE_FENCED_SINCE = { bias: "2026-09-24", project: "2026-10-01", "*": "2026-09-26" };
/** `o`'s own member `k`, else nothing. @param {unknown} o @param {unknown} k @returns {unknown} */
const own = (o, k) => {
  if (!isRecord(o)) return undefined;
  const p = propertyKey(k);
  return Object.prototype.hasOwnProperty.call(o, p) ? o[p] : undefined;
};
/** @param {unknown} t @returns {string} */
const fenceOf = (t) => {
  const p = propertyKey(t);
  return (Object.prototype.hasOwnProperty.call(STATE_MOVE_FENCED_SINCE, p) ? STATE_MOVE_FENCED_SINCE[p] : undefined)
    ?? STATE_MOVE_FENCED_SINCE["*"];
};

/** The record's own state moves for a bundle, from its image: consecutive recorded versions of bundle.md, in write
 *  order, whose `current_state` differs, where the later promotion's base is the bundle.md digest the earlier one's
 *  record says it wrote (the chain the compare-and-swap enforced). Each is `{from, to, date, key}`, dated by the
 *  later promotion's manifest `created`. A pair with a side unrecorded, or that does not join, is no move.
 *  @param {HistoryFiles} files @returns {RecordedMove[]} */
export function recordedMoves(files) {
  const man = readJson(files, "_history/manifest.json");
  if (!man.value) return [];
  const { entries } = historyWriteOrder(isRecord(man.value) ? man.value.entries : undefined);
  /** @param {HistoryEntry} e @returns {string | null} */
  const wrote = (e) => {
    const r = readJson(files, `_history/promotion_${e.key}.json`);
    const b = isRecord(r.value) && isList(r.value.files) ? r.value.files.filter(isRecord).find((x) => x.name === "bundle.md") : null;
    return b && typeof b.sha256 === "string" && b.sha256 ? b.sha256.toLowerCase() : null;
  };
  /** @param {string | Uint8Array | undefined} raw @returns {string | null} */
  const stateOf = (raw) => {
    if (typeof raw !== "string") return null;              // absent, or held as a blob: unrecorded
    /** @type {HistoryEntry | null} */
    const fm = parseFrontmatter(raw).data;
    return fm && typeof fm === "object" && typeof fm.current_state === "string" ? fm.current_state : null;
  };
  const after = entries.map((e, j) => {
    /* The entry after j, absent only for the last. */
    const next = entries[j + 1];
    return next === undefined ? files.get("bundle.md") : files.get(`_history/bundle_${next.key}.md`);
  });
  /** @type {RecordedMove[]} */
  const moves = [];
  for (let j = 1; j < entries.length; j++) {
    const earlier = entries[j - 1], later = entries[j];
    if (earlier === undefined || later === undefined) continue;   // j and j - 1 are inside the list
    const w = wrote(earlier);
    if (w === null || w !== String(later.base ?? "").toLowerCase()) continue;
    const a = stateOf(after[j - 1]), z = stateOf(after[j]);
    if (a && z && a !== z) moves.push({ from: a, to: z, date: later.created ?? null, key: later.key });
  }
  return moves;
}

/** C-4.2 (R32): each entry of the document's own `state_history` is whole, in order, along a declared edge, and the
 *  last one agrees with `current_state` and `prior_state`. An undeclared edge is an error, read as a move made under
 *  earlier rules (info) only where the record's own history holds the same move dated at or before its type's fence;
 *  the entry's own timestamp, a writer's, never earns that reading. Each recorded move corroborates one entry.
 *  @param {{fm: HistoryEntry | null, files: HistoryFiles}} input the parsed front matter (null when there is none)
 *  @param {HistoryFinding[]} findings
 *  @returns {void} */
export function checkStateHistory({ fm, files }, findings) {
  if (!fm || typeof fm !== "object") return;
  const ot = fm.object_type;
  /* A type the state tables do not hold as their own (R32, T39): an inherited key (`toString`, `constructor`,
     `__proto__`) names no table, so it is answered as any type with none, no finding of C-4.2's; the type check is the
     catalogue's. `vocabFor`'s lookup (the name, else its alias), held to own keys. */
  /** @type {unknown} */
  const key = own(STATES, ot) !== undefined ? ot : normalizeType(ot);
  const spec = own(STATES, key);
  if (!spec || !isRecord(spec) || own(spec, "edges") === undefined) return;
  const hist = isList(fm.state_history) ? fm.state_history : [];
  /** @type {unknown} */
  const type = normalizeType(ot);
  const fence = fenceOf(type);
  const corroborating = hist.length ? recordedMoves(files) : [];
  /** @type {unknown} */
  let prevTs = null;
  for (let i = 0; i < hist.length; i++) {
    const e = hist[i];
    /* An entry that is not an object is refused by the catalogue's C-2.6 walk, whose timestamp arm needs that guard
       and keeps it (the one C-4.2 arm left in `checkStateLegality`); it is not said twice. */
    if (!isRecord(e)) continue;
    for (const k of ["timestamp", "from_state", "to_state", "blurb", "author"])
      if (!(k in e)) findings.push(f("C-4.2", "error", `state_history[${i}] missing '${k}'`));
    if (prevTs && e.timestamp && e.timestamp < prevTs) findings.push(f("C-4.2", "error", `state_history[${i}] is out of chronological order`));
    prevTs = e.timestamp || prevTs;
    const edges = own(spec.edges, e.from_state);
    if (isList(edges) && !edges.includes(e.to_state)) {
      const m = corroborating.find((m) => m.from === e.from_state && m.to === e.to_state
        && typeof m.date === "string" && m.date.slice(0, 10) <= fence);
      if (m !== undefined) {
        corroborating.splice(corroborating.indexOf(m), 1);
        findings.push(f("C-4.2", "info", `transition ${e.from_state} -> ${e.to_state} is not a legal ${ot} edge: made by a path the current rules do not allow (at or before ${fence}); the record's own history holds the same move (promotion ${m.key}), dated by its writer ${m.date}`));
      } else findings.push(f("C-4.2", "error", `transition ${e.from_state} -> ${e.to_state} is not a legal ${ot} edge`));
    }
  }
  if (hist.length > 0) {
    const last = hist[hist.length - 1];
    if (isRecord(last)) {
      if (last.to_state !== fm.current_state) findings.push(f("C-4.2", "error", `current_state '${fm.current_state}' disagrees with last transition to '${last.to_state}'`));
      if (fm.prior_state !== last.from_state) findings.push(f("C-4.2", "error", `prior_state '${fm.prior_state}' disagrees with last transition from '${last.from_state}'`));
    }
  } else if (fm.prior_state !== null && fm.prior_state !== undefined) {
    findings.push(f("C-4.2", "error", `prior_state is '${fm.prior_state}' but state_history is empty (expected null)`));
  }
}
