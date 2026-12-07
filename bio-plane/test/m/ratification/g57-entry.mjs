/* ratification R57 (T51 fix round 6, G57), the platform check L: `G57Held` is G54's Durable Object (`g54-entry.mjs`: the real
   record, publication, public-read and ratification over `ctx.storage`, the real R2 buckets) with routes (`/g57/...`) that lay
   an edition of N member findings whose bundle.md was never copied to the published bucket (what a copy that failed leaves),
   one reached non-member finding whose bytes are absent, read the record's `textAtSha` over the real SQLite storage, and run
   the sweep's tick with the bucket's operations counted (get, head, put) and the door's. The default export is a Worker whose
   route (`/g57w/copyfail`) runs the Worker half's `copyFinding` with the finding's put made to throw, which is how the copy
   fails. R-CLOCK: counted, not timed. */
import { G54Held } from "./g54-entry.mjs";
// The attestor key G54Held lays (g54-entry.mjs: KEY); not exported there, since workerd reads every export of an entry module as a handler.
const KEY_B64 = "AAAAC3NzaC1lZDI1NTE5AAAAIKEY";
import { copyFinding } from "../../../src/ratification/finding.mjs";
import { gradingFactsLines, materialsLines, materialAttestationLines } from "../../../src/case-grammar/index.mjs";
/** @import { G54Env } from "./g54-entry.mjs" */
/** @import { RecordCore, InlineFile, BlobFile } from "../../../src/record-core/index.mjs" */
/** @import { ImageSha } from "../../../src/ratification/finding.mjs" */

/** A finding the edition pins: its id and the SHA it pins. @typedef {{id: string, pin: string}} Target */
/** A `grading_facts` row naming the reached finding. @typedef {{finding: string, ord: number, target: string, kind: string,
 *  target_edition: number}} GradingRow */
/** A text a route was asked with, which the route requires. @param {URL} url @param {string} k @returns {string} */
const asked = (url, k) => { const v = url.searchParams.get(k); if (v === null) throw new Error(`no ${k} asked`); return v; };
/** The head SHA of a bundle the record holds, which the route requires. @param {RecordCore} record @param {string} id @returns {string} */
const headOf = (record, id) => { const h = record.head(id); if (!h) throw new Error(`${id} is not held`); return h.bundleSha; };
/** A held file's inline text, which the route requires. @param {InlineFile | BlobFile | null} f @returns {string} */
const inlineText = (f) => { if (!f || !("text" in f)) throw new Error("the file is not held inline"); return f.text; };
/** The first finding the edition pins, which the route requires. @param {readonly Target[]} targets @returns {Target} */
const firstOf = (targets) => { const [t] = targets; if (!t) throw new Error("the edition pins no finding"); return t; };
/** A response's body, as JSON reads it. @param {Response} r @returns {Promise<unknown>} */
const bodyOf = (r) => r.json();
/** A member of an object, read by a name the proxy was asked: what it holds, unread.
 *  @param {object} o @param {string | symbol} k @returns {unknown} */
const memberOf = (o, k) => /** @type {{[member: string | symbol]: unknown}} every object's members, read by name */ (o)[k];
/** A member that is a function, as the proxy hands it on. @param {unknown} v @returns {v is (...a: unknown[]) => unknown} */
const callable = (v) => typeof v === "function";

export { G54Held };
/** @param {unknown} v @param {number} [status] @returns {Response} */
const json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });
/** @param {string} id @returns {string} */
const V = (id) => `member:${id}`;
const NOW = "2026-10-22T20:00:00Z";
/** @param {string} t @returns {string} */
const bare = (t) => t;
/** @param {string} title @returns {string} */
const projMd = (title) => ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
  "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
  "references: []", "state_history: []", 'objective: "Find out."', "---", "", "## Objective", "", "Find out.", ""].join("\n");
/** @param {string} id @param {string} [rev] @returns {string} */
const inquiryMd = (id, rev = "") => ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "Is ${id} answered${rev}?"`,
  "current_state: open", "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
  "references: []", "state_history: []", "surfaced_by: human", 'disposition_reason: ""', "---", "", "## Question", "",
  `Is ${id} answered${rev}?`, "", "## Session Log", "", "## Review Notes", ""].join("\n");
/** @param {string} caseId @param {number} edition @param {string} project @param {readonly Target[]} targets
 *  @param {readonly GradingRow[]} grading @returns {string} */
const caseDocText = (caseId, edition, project, targets, grading) => ["---", "format: bio-case-document/6", `case_id: ${caseId}`,
  `case_edition: ${edition}`, `case_project: ${project}`, "case_roles:",
  ...targets.flatMap((t) => [`  - target: ${t.id}`, `    version_sha: ${t.pin}`, "    edition: 1", "    role: load_bearing"]),
  "case_findings:", ...targets.map((t) => `  - ${t.id}`), "case_strength: []", "completeness:",
  "  author: member:olive", `  at: "${NOW}"`, "completeness_excluded: []", "case_citations: []",
  "method:", '  grading: "grading/1"', '  checks: "1.0.0"', ...materialsLines([]), ...materialAttestationLines([]), ...gradingFactsLines(grading), "---", "",
  "## Scope", "", "The question.", "", "## What This Excludes", "", "Nothing else.", "", "## What Was Searched", "", "Everything.", ""].join("\n");

export class G57Held extends G54Held {
  /** @param {Request} req @returns {Promise<Response>} */
  async fetch(req) {
    const url = new URL(req.url), step = url.pathname.slice(1), q = (/** @type {string} */ k) => url.searchParams.get(k);
    if (!step.startsWith("g57/")) return super.fetch(req);
    const s = step.slice(4), { record, promotion, publication: pub, ratification } = this.w;
    let n = 0;
    const key = () => `k${Date.now()}-${++n}`;
    if (s === "seedn") {
      /* an owner's project and an edition of `n` member findings, every one committed (signed) with NO copy of its bundle.md to
         the published bucket, so the edition is complete and owed; `reached=1` adds one finding the case file reads but that is
         no member (a grading row names it), its bytes absent too */
      const caseId = asked(url, "case"), edition = 1, N = Number(q("n") || 1), reached = q("reached") === "1";
      this.ctx.storage.sql.exec(`INSERT OR IGNORE INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                            VALUES ('olive', 'Cover olive', 'h_olive', 'member', 'active', '["contribute"]', 't', 't')`);
      const proj = promotion.promote({ base: null, snapKey: key(), author: V("olive"), ownerMemberId: "olive",
        files: [{ path: "bundle.md", text: projMd(`Team ${caseId}`) }], meta: { object_type: "project" } });
      if (!proj.ok) return json({ error: "project", detail: proj }, 500);
      /** @param {string} id @returns {Target} */
      const make = (id) => {
        const r = promotion.promote({ bundleId: id, base: null, snapKey: key(), author: V("alice"),
          files: [{ path: "bundle.md", text: inquiryMd(id) }], meta: { object_type: "inquiry" } });
        if (!r.ok) throw new Error(`inquiry ${id}: ${JSON.stringify(r)}`);
        return { id, pin: headOf(record, id) };
      };
      const tag = caseId.slice(-4);
      /** @type {Target[]} */
      const targets = [];
      for (let i = 1; i <= N; i++) targets.push(make(`INQ-2026-${tag}-m${String(i).padStart(4, "0")}`));
      const other = reached ? make(`INQ-2026-${tag}-reached`) : null;
      /** @type {GradingRow[]} */
      const grading = other ? [{ finding: other.id, ord: 0, target: firstOf(targets).id, kind: "support", target_edition: 1 }] : [];
      const text = caseDocText(caseId, edition, proj.bundleId, targets, grading);
      const stored = pub.storeCaseDocument({ case: caseId, edition, text, author: V("olive"), at: NOW });
      if (!stored.ok) return json({ error: "storeCaseDocument", detail: stored }, 500);
      const signed = record.transact(() => pub.commitCaseEdition({ case: caseId, edition, project: proj.bundleId,
        scope: "The question.", completeness: { statement: "It leaves out the minutes.", author: V("olive") },
        biasAcknowledgement: "none declared", bar: null, roster: targets.map((t) => ({ bundle_id: t.id, version_sha: t.pin, role: "load_bearing" })),
        sigArmored: "-----BEGIN SSH SIGNATURE-----\nsig\n-----END SSH SIGNATURE-----", attestorKey: KEY_B64, attestorMember: "olive",
        gateVersion: "plane-gate/test", deliveredBy: V("olive"), at: NOW }));
      if (!signed.ok) return json({ error: "commitCaseEdition", detail: signed }, 500);
      /** @param {Target} t @param {number | string} i */
      const commit = (t, i) => {
        const text1 = inlineText(record.readFile(t.id, "bundle.md"));
        const done = record.transact(() => pub.commitEdition({ bundleId: t.id, bundleSha: t.pin, title: `Finding ${t.id}`, completeness: null,
          strength: null, memberCarriesBlocks: false, group: "test-group", edges: [],
          shas: [{ sha256: t.pin, path: "bundle.md", kind: "bundle", bytes: new TextEncoder().encode(text1).length }],
          attestorKey: KEY_B64, attestorMember: "olive", gateVersion: "plane-gate/test",
          sigArmored: `-----BEGIN SSH SIGNATURE-----\nsig${i}\n-----END SSH SIGNATURE-----`, deliveredBy: V("olive"), at: NOW }));
        if (!done.ok) throw new Error(`commitEdition ${t.id}: ${JSON.stringify(done)}`);
      };
      targets.forEach(commit);
      if (other) commit(other, "r");
      this.fault.counts.put = 0;
      return json({ caseId, edition, findings: targets.map((t) => t.id), pins: targets.map((t) => t.pin), reached: other ? other.id : null,
                    reachedPin: other ? other.pin : null });
    }
    if (s === "textat") return json({ text: record.textAtSha(asked(url, "bundle"), asked(url, "sha")) });
    if (s === "revise") {
      /* a second version of the bundle: the first version's bytes then live only in the snapshot rows */
      const id = asked(url, "bundle"), was = headOf(record, id);
      const r = promotion.promote({ bundleId: id, base: was, snapKey: key(), author: V("alice"),
        files: [{ path: "bundle.md", text: inquiryMd(id, " (revised)") }], meta: { object_type: "inquiry" } });
      return json({ ok: r.ok, was, now: r.ok ? headOf(record, id) : null, detail: r.ok ? null : r });
    }
    if (s === "shas") {
      const id = asked(url, "bundle"), text = inlineText(record.readFile(id, "bundle.md"));
      return json({ shas: [{ sha256: headOf(record, id), path: "bundle.md", kind: "bundle", bytes: new TextEncoder().encode(text).length, text }] });
    }
    if (s === "fault") {
      Object.assign(this.fault, { fault: q("mode") || "none", seen: 0, nth: Number(q("n") || 0) });
      Object.assign(this.fault.counts, { get: 0, head: 0, put: 0, bytes: 0, door: 0 });
      return json({ ok: true });
    }
    if (s === "sweep") {
      Object.assign(this.fault.counts, { get: 0, head: 0, put: 0, bytes: 0, door: 0 });
      const tick = await ratification.caseFileSweep(Number(q("now")) || Date.now());
      const c = this.fault.counts;
      return json({ tick, counts: { get: c.get, head: c.head, put: c.put, door: c.door, bytes: c.bytes } });
    }
    if (s === "ledger") {
      const row = [...this.ctx.storage.sql.exec(`SELECT casefile_state state, casefile_attempts attempts, casefile_why why, manifest_sha
                                                  FROM published_cases WHERE case_id=? AND edition=1`, q("case"))][0] || {};
      const listed = await this.env.PUBLISHED.list({ prefix: "bio/published/" });
      return json({ ...row, why: row.why ? JSON.parse(String(row.why)) : null, objects: listed.objects.length });
    }
    if (s === "has") return json({ has: !!(await this.env.PUBLISHED.head(`bio/published/${q("sha")}`)) });
    return json({ error: "unknown g57 step" }, 404);
  }
}

export default {
  /** @param {Request} req @param {G54Env} env @returns {Promise<Response>} */
  async fetch(req, env) {
    const url = new URL(req.url), step = url.pathname.slice(6), q = (/** @type {string} */ k) => url.searchParams.get(k);
    const ns = env.STORE, stub = ns.get(ns.idFromName("bio"));
    if (step === "copyfail") {
      /* the Worker half's copy of a finding's bytes, its put made to throw for the finding's key only */
      const { shas } = /** @type {{shas: ImageSha[]}} the object's own `/g57/shas` route answers the finding's parts */ (await bodyOf(await stub.fetch(`http://do/g57/shas?bundle=${q("bundle")}`)));
      const key = `bio/published/${shas[0]?.sha256}`;
      const guarded = new Proxy(env.PUBLISHED, { get(t, k) {
        if (k === "put") return async (/** @type {string} */ kk, /** @type {Uint8Array | ReadableStream<Uint8Array>} */ body, /** @type {{sha256: string | null} | undefined} */ options) => {
          if (kk === key) throw new Error("bucket refused (injected)"); return t.put(kk, body, options); };
        const v = memberOf(t, k); return callable(v) ? v.bind(t) : v; } });
      /** @type {string | null} */
      let threw = null;
      try { await copyFinding({ ...env, PUBLISHED: guarded }, "bio", { shas, partShaSet: new Set(), partedRows: new Map() }); }
      catch (e) { threw = String(e instanceof Error ? e.message : e && undefined); }
      return json({ threw, stored: !!(await env.PUBLISHED.head(key)) });
    }
    return json({ error: "unknown g57w step" }, 404);
  },
};
