/* CPDF-18 — a throwaway workerd entry for the table-recognition MEASUREMENT.
 * `pagepixels-worker.mjs`'s pattern: it exists so the candidate runs INSIDE
 * WORKERD, the runtime the GO/NO-GO is about, rather than only in node. It is
 * NOT the member's surface and no route is added to `src/index.mjs`. Imported
 * only by `table-recognition.probe.mjs`, which bundles it into a temp dir. */
if (!("sumPrecise" in Math && typeof Math.sumPrecise === "function")) {
  Object.assign(Math, { sumPrecise: (/** @type {number[]} */ values) => { let s = 0; for (const v of values) s += v; return s; } });
}
import { getDocumentProxy } from "unpdf";
/** @import { RecognisedTable } from "./table-candidate.mjs" */
import { recogniseTables } from "./table-candidate.mjs";

/** @param {Uint8Array} bytes
 *  @param {number} pageIdx 0-based
 *  @returns {Promise<{ items: number, tables: RecognisedTable[] }>} */
export async function tablesOnPage(bytes, pageIdx) {
  const pdf = await getDocumentProxy(bytes);
  const page = await pdf.getPage(pageIdx + 1);
  const tc = await page.getTextContent();
  const items = tc.items.flatMap((i) => ("str" in i && typeof i.str === "string"
    ? [{ str: i.str, x: Number(i.transform[4]), y: Number(i.transform[5]), w: i.width }] : []));
  return { items: items.length, tables: recogniseTables(items, pageIdx) };
}

/** @type {{ fetch: (request: Request) => Promise<Response> }} */
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname !== "/tables") return new Response("not found", { status: 404 });
    const page = Number(url.searchParams.get("page") ?? "0");
    const bytes = new Uint8Array(await request.arrayBuffer());
    try {
      return Response.json({ ok: true, ...(await tablesOnPage(bytes, page)) });
    } catch (e) {
      return Response.json({ ok: false, reason: "THREW", message: String(e && (e instanceof Error ? e.message : undefined) || e) }, { status: 500 });
    }
  },
};
