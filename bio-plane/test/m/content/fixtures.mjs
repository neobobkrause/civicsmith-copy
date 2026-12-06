/* content's published fixtures (fix round 10; K4990, K4993, K4995, K5044): the answers this module's real code gives, made when a test runs and
 * never stored. A user takes the answer from here instead of hand-building content's answer (`captureFor`, `contentContextFor`, a `mint`
 * refusal). Each is checked by `fixtures.test.mjs`, which calls it and compares the real answer. */
import { world, LAYER } from "./fixture.mjs";

/** `contentContextFor`: the real `content` over captures held by the real chain (promotion, provenance) and read with the chains given.
 *  `captures` is `{<name>: {bundleId, chain?, pageCount?, text?}}` (`chain` the reading's, default one unscoped text layer; `{chain: [{step, tier,
 *  container, cap, measured_by, calibration}]}`). Answers `{captureFor, contentContextFor, mint, refusedMint, shas, world}`: `captureFor(bundleId)`
 *  is the bundle's capture sha (or null), `contentContextFor(sha)` the context `{chain, pageCount, pageBoxes, container, ...}`, `mint` the real
 *  mint, `refusedMint()` the real refusal of a mint it is not asked to make (CONTENT_EXTENT_OUT_OF_RANGE: a page past the capture's count), and
 *  `shas` the sha of each named capture. */
/** @import { Ctx, Extent } from "../../../src/content/extent-core.mjs" */
/** @import { MintAnswer } from "../../../src/content/index.mjs" */
/** A capture to seed: its bundle (default `INFO-2026-<name>`), its reading's chain (default `LAYER`), page count (default 1) and bytes.
 *  @typedef {{bundleId?: string, chain?: unknown[] | null, pageCount?: number | null, text?: string}} CaptureSeed */
/** `mint`'s arguments, as `content.mint` takes them. @typedef {{bundleId: string, captureSha: string, extent: Extent, mintedBy?: string, at?: string | null, context?: Ctx | null, ctx?: Ctx | null}} MintArgs */
/** @param {{captures?: {[name: string]: CaptureSeed}}} [options] */
export function contentContextFor({ captures = {} } = {}) {
  const w = world();
  /** @type {{[name: string]: string}} */
  const shas = {};
  /** @type {{name: string, seed: CaptureSeed, sha: string} | null} */
  let first = null;
  for (const [name, c] of Object.entries(captures)) {
    const cap = w.cap(name, c.text);
    w.doc(c.bundleId ?? `INFO-2026-${name}`, [cap]);
    w.read(cap.sha, { chain: c.chain ?? LAYER, ...(c.pageCount === undefined ? { pageCount: 1 } : { pageCount: c.pageCount }) });
    shas[name] = cap.sha;
    first ??= { name, seed: c, sha: cap.sha };
  }
  const refusedMint = () => {
    if (!first) throw new Error("contentContextFor: refusedMint needs one capture");
    const { name, seed: c, sha } = first;
    return w.content.mint({ bundleId: c.bundleId ?? `INFO-2026-${name}`, captureSha: sha, extent: { kind: "pdf-page", page: 1000 }, mintedBy: "plane" });
  };
  return {
    /** @param {string} bundleId @param {string | null} [authored] */
    captureFor: (bundleId, authored) => w.content.captureFor(bundleId, authored),
    /** @param {string} sha */
    contentContextFor: (sha) => w.content.contentContextFor(sha),
    /** @param {MintArgs} args */
    mint: (args) => w.content.mint(args), refusedMint, shas, world: w };
}
