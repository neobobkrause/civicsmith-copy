/* provenance R81: the one helper that files a releasable bundle. `ratification`'s `release` refuses `ENTRY_REQUIREMENTS` a
 * collected Information document without a well-formed `content_hash`, `data/dataset.json`, a file under `snapshots/` and
 * a chain for each document (its R22); this composes all four in one place, so no filer builds them again. The dataset's
 * shape is `screens-intake`'s R23 (`{documents: [{bytes, locator, sha256}]}`, copied: that file is served to the browser
 * and keeps its own). Pure: it answers the files and the hash, writes nothing, and never throws. */

import { canonicalJson, createSha256 } from "../record-grammar/index.mjs";
import { localize } from "../setup-words/index.mjs";
/** @import { Json, JsonObject } from "./register-checks.mjs" */

/** A member of a JSON value, as a member read reads it there: an object's member, else undefined.
 * @param {Json | undefined} v
 * @param {string} k
 * @returns {Json | undefined}
 */
const get = (v, k) => (v !== null && typeof v === "object" && !Array.isArray(v) ? v[k] : undefined);

const SHA256_RE = /^[0-9a-f]{64}$/;
const enc = new TextEncoder();

/**
 * A file of a bundle as `promote` takes it.
 * @typedef {Object} BundleFile
 * @property {string} path
 * @property {string} [text]
 * @property {string} [blobSha]
 * @property {number} [bytes]
 * @property {string} [sha256]
 */
/**
 * @typedef {Object} Releasable
 * @property {true} ok
 * @property {BundleFile[]} files `bundle.md`, `data/provenance.json`, `data/dataset.json`, then the snapshots
 * @property {string} contentHash `sha256:<hex>`, the digest of `dataset`
 * @property {string} dataset `data/dataset.json`'s text
 */
/**
 * @typedef {Object} ReleasableRefusal
 * @property {false} ok
 * @property {string} reason
 * @property {string} code the same as `reason`
 * @property {string} detail
 */

/** @param {string} reason @param {string} detail @returns {ReleasableRefusal} */
const refusal = (reason, detail) => ({ ok: false, reason, code: reason, detail });

/** The digest of `text`'s UTF-8 bytes, hex. @param {string} text @returns {string} */
const digestOf = (text) => createSha256().update(enc.encode(text)).hex();

/** `md` with `content_hash: <hash>` set in its front matter (replacing a line already there, else added before the
 *  closing fence); null when `md` has no front matter. */
/** @param {unknown} md @param {string} hash @returns {string | null} */
function withContentHash(md, hash) {
  const lines = String(md).split("\n");
  if (lines[0] !== "---") return null;
  const close = lines.indexOf("---", 1);
  if (close < 0) return null;
  const line = `content_hash: ${hash}`;
  const at = lines.findIndex((l, i) => i > 0 && i < close && /^content_hash:/.test(l));
  if (at >= 0) lines[at] = line; else lines.splice(close, 0, line);
  return lines.join("\n");
}

/** R81: the files of an information bundle at `collected` that `release` does not refuse `ENTRY_REQUIREMENTS`.
 *  `md` is the bundle's `bundle.md` as the filer composes it (its own front matter and body); `doc` is the document's row of
 *  `data/provenance.json` (`capture.sha256`, `capture.bytes`, `provenance_chain`); `locator` is the address the dataset
 *  names it by (default `doc.locator`); `snapshots` are the document's own files, each `{path, text | blobSha, bytes,
 *  sha256}` as `promote` takes them, every path under `snapshots/`; `indent` is `data/provenance.json`'s JSON indent
 *  (default 2). Answers `{ok: true, files, contentHash, dataset}`, `files` in `promote`'s shape (`bundle.md`,
 *  `data/provenance.json`, `data/dataset.json`, then `snapshots`), or a refusal `{ok: false, reason, code, detail}`:
 *  `NO_DOCUMENT_DIGEST` for a document with no SHA-256 digest, `NO_CHAIN` for one with no chain, `NO_SNAPSHOT` for none
 *  under `snapshots/`, `NO_FRONT_MATTER` for an `md` that has none. */
/**
 * @param {{
 *   md?: string | undefined,
 *   doc?: JsonObject | null | undefined,
 *   locator?: string | undefined,
 *   snapshots?: BundleFile[] | undefined,
 *   indent?: number | undefined
 * }} [args]
 * @returns {Releasable | ReleasableRefusal}
 */
export function releasableBundle({ md, doc, locator, snapshots, indent = 2 } = {}) {
  try {
    /** @type {JsonObject} */
    const d = doc && typeof doc === "object" && !Array.isArray(doc) ? doc : {};
    const dcap = d.capture;
    /** @type {Json} */
    const cap = dcap && typeof dcap === "object" ? dcap : {};
    const capSha = get(cap, "sha256");
    const sha256 = typeof capSha === "string" ? capSha : "";
    if (!SHA256_RE.test(sha256))
      return refusal("NO_DOCUMENT_DIGEST",
        localize("provenance.releasable.no_digest", "this document has no SHA-256 digest, so a dataset naming it cannot be written and the bundle cannot be released."));
    const chain = d.provenance_chain;
    if (!Array.isArray(chain) || !chain.length)
      return refusal("NO_CHAIN",
        localize("provenance.releasable.no_chain", "this document carries no provenance chain, so the bundle cannot be released."));
    const snaps = Array.isArray(snapshots) ? snapshots.filter((f) => f && typeof f.path === "string") : [];
    if (!snaps.some((f) => f.path.startsWith("snapshots/")))
      return refusal("NO_SNAPSHOT",
        localize("provenance.releasable.no_snapshot", "this bundle holds no file under snapshots/, so it cannot be released."));
    const capBytes = get(cap, "bytes");
    const bytes = typeof capBytes === "number" && Number.isSafeInteger(capBytes) ? capBytes : null;
    /* canonicalJson answers undefined only for a top-level value JSON cannot hold; this object always has its text. */
    /** @type {string} */
    const dataset = canonicalJson({ documents: [{ bytes, locator: String(locator ?? d.locator ?? ""), sha256 }] }) ?? "";
    const contentHash = `sha256:${digestOf(dataset)}`;
    const stamped = withContentHash(md, contentHash);
    if (stamped === null)
      return refusal("NO_FRONT_MATTER",
        localize("provenance.releasable.no_front_matter", "this bundle's document has no front matter to carry its content hash."));
    /** @param {string} path @param {string} text @returns {BundleFile} */
    const file = (path, text) => ({ path, text, bytes: enc.encode(text).length, sha256: digestOf(text) });
    const prov = JSON.stringify({ documents: [d] }, null, indent);
    return { ok: true, contentHash, dataset,
             files: [file("bundle.md", stamped), file("data/provenance.json", prov), file("data/dataset.json", dataset), ...snaps] };
  } catch (e) {
    const message = (typeof e === "object" || typeof e === "function") && e !== null && "message" in e ? e.message : undefined;
    return refusal("NO_DOCUMENT_DIGEST", String(e && message || e).slice(0, 200));
  }
}
