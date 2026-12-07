/* corpus-export over the T33 owners (R7–R10): people's test world (`../people/fixture.mjs`: record-core, membership,
   promotion, provenance, content, entities, events, lines, money, duties, standards and people, each the real module on
   one host), with this module created on that host and handed those owners. Every test drives corpus-export at its
   interface. */
import { world as peopleWorld, ANN, OUT, BOSS, doc } from "../people/fixture.mjs";
import { corpusExportOf } from "../../../src/corpus-export/index.mjs";
import { textOf, inlineText } from "./fixture.mjs";
/** @import { CorpusExport, ExportManifest } from '../../../src/corpus-export/index.mjs' */
/** @import { HeldBytes } from './fixture.mjs' */

export { ANN, OUT, BOSS, doc };
export const NOW = "2026-10-06T00:00:00Z";

/** A capture as people's world answers it: its digest. @typedef {{readonly captureSha: unknown}} Capture */
/** A money party as money takes it: the entity, as people's world names it. @typedef {{entity: unknown, as_written?: string}} Party */
/** What `factOn` is asked with. @typedef {{kind?: string, from?: Party, to?: Party, amount?: string, concerns?: unknown[]}} FactArgs */
/** One participant of an event: the entity, as people's world names it, and its role. @typedef {{entity: unknown, role: string}} Participant */

export function rich() {
  const w = peopleWorld();
  /* duties' world, under people's, states its rows' cells as holding a Uint8Array, which entities' stated storage does
     not take: the host is handed on unstated, and the place stays listed until a provider's statement carries it
     (ARCH's decision "A conversion leaves unstated what a provider cannot yet take"). */
  /** @type {any} */
  const host = w.host;
  /** @type {CorpusExport} */
  const ce = corpusExportOf(host, { record: w.record, entities: w.entities, events: w.ev, lines: w.lines, money: w.money,
                                    now: () => NOW });
  /** Every page a manifest names, fetched alone from its index and after, keyed by its digest.
   *  @param {ExportManifest} manifest @returns {HeldBytes} */
  const pagesFor = (manifest) => {
    /** @type {HeldBytes} */
    const out = new Map([]);
    for (const t of manifest.tables)
      for (const p of t.pages) { const g = ce.exportPage({ table: t.table, index: p.index, after: p.after }); if (g.ok) out.set(g.sha256, g.bytes); }
    return out;
  };
  return { ...w,
    ce,
    pagesFor,
    /** Every byte sequence an export names, keyed by its digest: live files, snapshots, registered captures and pages.
     *  @param {ExportManifest} manifest @returns {HeldBytes} */
    bytesFor(manifest) {
      const out = pagesFor(manifest);
      /** @param {unknown} s @param {unknown} text */
      const put = (s, text) => { if (typeof text === "string") out.set(s, new TextEncoder().encode(text)); };
      for (const b of manifest.bundles) {
        for (const f of b.files) put(f.sha256, inlineText(w.record.readFile(textOf(b.bundle_id), textOf(f.path))));
        for (const s of b.snapshots)
          put(s.sha256, w.one(`SELECT content FROM history WHERE bundle_id=? AND snap_key=? AND path=?`, b.bundle_id, s.snap_key, s.path)?.content);
      }
      for (const r of manifest.register) put(r.capture_sha, inlineText(w.record.readFile(textOf(r.bundle_id), textOf(r.path))));
      return out;
    },
    /** A money fact read from a capture (fenced in the project when `fenced`).
     *  @param {Capture} capture @param {FactArgs} [args] @returns {string} */
    factOn(capture, { kind = "payment", from, to, amount = "250.00", concerns } = {}) {
      const r = w.money.recordFact({ amount, as_read: `$${amount}`, currency: "USD", sign: "+", precision: "exact", kind, phase: "actual",
        stage: "paid", basis: "cash", period: { from: "2026-01-01", to: "2026-12-31", precision: "day", zone: "UTC" }, from, to,
        ...(concerns ? { concerns } : {}),
        source: { capture_sha: capture.captureSha, extent: { kind: "pdf-page", page: 0 } }, by: ANN });
      if (!r.ok) throw new Error(`fixture fact refused: ${JSON.stringify(r).slice(0, 300)}`);
      return r.fact_id;
    },
    /** An event attested by a capture extent (fenced when the capture is).
     *  @param {Capture} capture @param {string} kind @param {Participant[]} [participants] @returns {string} */
    eventOn(capture, kind, participants = []) {
      const r = w.ev.createEvent({ kind, attestations: [{ captureSha: capture.captureSha, extent: { kind: "pdf-page", page: 0 } }],
        participants: participants.map((x) => ({ entityId: x.entity, role: x.role, attestation: 0 })), by: ANN });
      if (!r.ok) throw new Error(`fixture event refused: ${JSON.stringify(r).slice(0, 300)}`);
      return r.event_id;
    },
  };
}
