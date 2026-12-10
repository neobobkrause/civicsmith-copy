/* Preloaded (`node --import`) into `release-advisories.mjs` under test (R29), or installed in-process by
 * `installOsv`: a stand-in for OSV (`api.osv.dev`), so no test reaches the real database. Every request is
 * appended to `$OSV_STUB_LOG` (or the in-process log) as `{method, path, body}`.
 *
 * Scenario: { vulns: { "<ecosystem>|<name>|<version>": [<id>, …] }, details: { <id>: <OSV vuln> },
 *             pages: { "<ecosystem>|<name>|<version>": [[<id>, …], …] }  (further pages, behind next_page_token),
 *             unreachable?: true, batchStatus?: <status>, batchShort?: true, entryUnreadable?: [<key>],
 *             detailFail?: [<id>], pageFail?: true } */
import { readFileSync, appendFileSync } from "node:fs";

/**
 * A scenario the stand-in answers by (above). The three lists of answers are filled in empty where absent.
 * @typedef {{vulns?: {[key: string]: string[]}, details?: {[id: string]: unknown}, pages?: {[key: string]: string[][]},
 *   unreachable?: boolean, batchStatus?: number, batchShort?: boolean, entryUnreadable?: string[], detailFail?: string[],
 *   pageFail?: boolean}} OsvScenario
 */
/** One query of a request, as `release-advisories.mjs` sends it. @typedef {{package: {ecosystem: string, name: string}, version: string}} OsvQuery */
/**
 * A request's body, as `release-advisories.mjs` sends it (this module's own channel): a batch's queries, or a
 * further page's query and token.
 * @typedef {{queries: OsvQuery[], page_token: string}} OsvRequestBody
 */
/** One request, as the stand-in logs it. @typedef {{method: string, host: string, path: string, body: OsvRequestBody}} OsvRequest */
/** One entry of a batch's answer. @typedef {{vulns?: Array<{id: string, modified?: string}> | string, next_page_token?: string}} OsvEntry */

/** @param {OsvScenario} S @param {(request: OsvRequest) => void} log @returns {typeof fetch} */
export function osvFetch(S, log) {
  S.vulns ||= {}; S.details ||= {}; S.pages ||= {};
  /** @param {number} status @param {unknown} obj @returns {Response} */
  const json = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });
  /** @param {OsvQuery} q @returns {string} */
  const key = (q) => `${q.package.ecosystem}|${q.package.name}|${q.version}`;
  return async (input, init = {}) => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    const method = (init.method || "GET").toUpperCase();
    /* JSON.parse reads its argument's text, so `String` hands it the same text. */
    const body = /** @type {OsvRequestBody} the request release-advisories.mjs sends, this module's own channel */ (init.body ? JSON.parse(String(init.body)) : null);
    log({ method, host: url.host, path: url.pathname, body });
    if (url.host !== "api.osv.dev") throw new TypeError(`osvstub: no route to ${url}`);
    if (S.unreachable) throw new TypeError("fetch failed");
    if (url.pathname === "/v1/querybatch") {
      if (S.batchStatus) return json(S.batchStatus, { code: 13, message: "internal" });
      const results = body.queries.map((q) => {
        const k = key(q);
        if ((S.entryUnreadable || []).includes(k)) return { vulns: "not a list" };
        const ids = S.vulns?.[k] || [];
        /** @type {OsvEntry} */
        const r = ids.length ? { vulns: ids.map((id) => ({ id, modified: "2026-01-01T00:00:00Z" })) } : {};
        if ((S.pages?.[k] || []).length) r.next_page_token = `${k}#1`;
        return r;
      });
      return json(200, { results: S.batchShort ? results.slice(1) : results });
    }
    if (url.pathname === "/v1/query") {
      if (S.pageFail) return json(500, {});
      const [k, n] = body.page_token.split("#");
      const page = (S.pages?.[String(k)] || [])[Number(n) - 1] || [];
      /** @type {OsvEntry} */
      const r = { vulns: page.map((id) => ({ id })) };
      if (Number(n) < (S.pages?.[String(k)] || []).length) r.next_page_token = `${k}#${Number(n) + 1}`;
      return json(200, r);
    }
    const m = url.pathname.match(/^\/v1\/vulns\/(.+)$/);
    if (m && method === "GET") {
      const id = decodeURIComponent(m[1] ?? "");   /* the pattern's group always matches */
      if ((S.detailFail || []).includes(id) || !S.details?.[id]) return json(404, { code: 5, message: "Bug not found." });
      return json(200, S.details?.[id]);
    }
    return json(404, {});
  };
}

if (process.env.OSV_STUB) {
  const S = JSON.parse(readFileSync(process.env.OSV_STUB, "utf8"));
  globalThis.fetch = osvFetch(S, (e) => { if (process.env.OSV_STUB_LOG) appendFileSync(process.env.OSV_STUB_LOG, JSON.stringify(e) + "\n"); });
}
