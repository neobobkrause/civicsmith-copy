/* strength R41 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, strengthOps } from "../../../src/strength/index.mjs";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { strengthOf } from "../../../src/strength/index.mjs";
import { storage } from "./fixture.mjs";
/** @import { LegEarningHost } from "../../../src/leg-earning/index.mjs" */
/** @import { StepCheck, StepProjection, PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { Strength } from "../../../src/strength/index.mjs" */
/** @import { OpDeclaration } from "../../declared-ops.mjs" */
/**
 * An op's answer as these helpers read it: an object whose members are read by name when present, or none.
 * @typedef {{ readonly [member: string]: unknown, readonly ok?: unknown, readonly code?: unknown, readonly reason?: unknown,
 *   readonly error?: unknown, readonly refused?: unknown, readonly detail?: unknown, readonly why?: unknown,
 *   readonly findings?: unknown }} OpAnswer
 */
/** The ops these tests hold to their declarations. @typedef {"strengthbarset" | "projectbarset" | "inquirystrength"} StrengthOpName */
/** A refusal's code as the table names it: the code alone, or the code and what else the answer must carry. @typedef {string | { readonly [member: string]: unknown, readonly code: string }} CodeEntry */
/** What a test's setup hands the call: a world with its strength instance and its project P. @typedef {{ s: Strength, P: string }} OpEnv */
/** @param {unknown} v @returns {v is OpAnswer} */
const isOpAnswer = (v) => !!v && typeof v === "object";
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => isOpAnswer(x) && isOpAnswer(y) && x.ok === y.ok && (x.code ?? x.reason) === (y.code ?? y.reason);
/* one declared op as the helper reads it: its accepts and requires, copied as the helper's own lists */
/** @param {{ readonly fields: { readonly accepts: readonly string[], readonly requires: ReadonlyArray<string | readonly string[]> } }} d @returns {OpDeclaration} */
const declaration = (d) => ({ fields: { accepts: [...d.fields.accepts], requires: d.fields.requires.map((r) => (typeof r === "string" ? r : [...r])) } });
/* the project-bar test's world: alice owns P with bob joined; ann an administrator outside it */
const NOW = "2026-10-13T12:00:00.000Z";
const EMPTY = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
/** @param {string} m @returns {string} */
const V = (m) => `member:${m}`;
const WHY = "Our readers are the council's own auditors, so every document must be a capture we made ourselves.";

/** @param {string} title @param {readonly string[]} [extra] @returns {string} */
const projMd = (title, extra = []) => ["---", "object_type: project", "schema: project@1", `title: "${title}"`,
  "current_state: forming", "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
  `objective: "Find out what happened."`, ...extra, "references: []", "state_history: []", "---", "",
  "## Objective", "", "Find out.", ""].join("\n");

/** One world: alice (owner of P) and bob joined in P; carol invited to P, not joined; dave a member outside it; an
 *  administrator ann outside it; Q a second project of dave's; I an inquiry outside every project. */
function world() {
  const st = storage();
  /** @type {LegEarningHost} */
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now: NOW };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const real = promotionOf(host, { record, membership, now: () => clock.now });
  real.registerFact("producingGroup", "instance-setup", () => "grp-one");
  /** @type {{ refuse: PromoteAnswer | null, packages: unknown[] }} */
  const mode = { refuse: null, packages: [] };
  const promotion = {
    registerStep: (/** @type {[module: unknown, step?: { check?: StepCheck | null, project?: StepProjection | null }]} */ ...a) => real.registerStep(...a),
    fact: (/** @type {[name: unknown, ...args: unknown[]]} */ ...a) => real.fact(...a),
    /** @param {unknown} pkg @returns {PromoteAnswer} */
    promote: (pkg) => { mode.packages.push(pkg); return mode.refuse ?? real.promote(pkg); },
  };
  const inquiry = { onGrounded: () => ({ ok: true }), restingOn: () => ({ ok: true, dependents: [] }),
                    /** @param {string} id */
                    basisFor: (id) => ({ ok: true, bundleId: id, legs: [] }), earned: () => ({ earned: {} }),
                    legCapped: () => null, subjectEntityOf: () => null };
  const s = strengthOf(host, { record, membership, promotion, inquiry, now: () => clock.now });
  let n = 0;
  const w = {
    st, record, membership, s, clock, mode,
    /** The project P (alice's, bob joined, carol invited), Q (dave's) and the inquiry I, as `world` makes them. */
    P: "", Q: "", I: "",
    /** @param {string} id @param {string} [role] @returns {void} */
    member(id, role = "member") {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, 'active', '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role);
    },
    /** @param {string} title @param {string} owner @param {readonly string[]} [extra] @returns {string} the project's id */
    project(title, owner, extra = []) {
      const r = real.promote({ base: null, snapKey: `k${++n}`, author: V(owner), ownerMemberId: owner,
        files: [{ path: "bundle.md", text: projMd(title, extra) }, { path: "notes/plan.md", text: "Kept as it is.\n" }],
        meta: { object_type: "project" } });
      if (!r.ok) throw new Error(`fixture project refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.bundleId;
    },
    /** @param {string} project @param {string} member @param {string} [state] @returns {void} */
    join(project, member, state = "joined") {
      st.sql.exec(`INSERT OR REPLACE INTO project_participants (project_id, member_id, state, owner, created, updated)
                   VALUES (?, ?, ?, 0, 't', 't')`, project, member, state);
    },
    /** @param {string} id @returns {string} */
    inquiry(id) {
      const text = ["---", `id: ${id}`, "object_type: inquiry", `title: "${id}"`, "current_state: open", "---", "",
                    "## Question", "", "Why?", ""].join("\n");
      const sha = createHash("sha256").update(text, "utf8").digest("hex");
      record.transact(() => record.commit({ bundleId: id, type: "inquiry", title: id, project: null, snapKey: `b${++n}`,
        kind: "promotion", base: EMPTY, author: V("alice"), writer: null, operation: null,
        files: [{ path: "bundle.md", text, sha256: sha, bytes: Buffer.byteLength(text) }], state: "open", priorState: null,
        group: "grp-one", created: clock.now, lastUpdated: clock.now, criticality: null, at: clock.now }));
      return id;
    },
    /** A bundle's bundle.md as the record holds it: its text, which this world always holds inline (a promoted
     *  bundle.md is never a blob), so every caller reads a string.
     *  @param {string} id @returns {string} */
    doc: (id) => {
      const f = record.readFile(id, "bundle.md");
      if (!f) throw new TypeError("Cannot read properties of null (reading 'text')");
      if (!("text" in f)) throw new TypeError(`${id}'s bundle.md is held as a blob, not as text`);
      return f.text;
    },
    /** What a refused act must leave as it was: the document, the head, the manifest and the group's default.
     *  @param {string} id @returns {string} */
    snapshot: (id) => {
      const f = record.readFile(id, "bundle.md");
      if (!f) throw new TypeError("Cannot read properties of null (reading 'text')");
      const text = "text" in f ? f.text : undefined;
      const head = record.head(id);
      if (!head) throw new TypeError("Cannot read properties of null (reading 'bundleSha')");
      const [count] = st.sql.exec(`SELECT COUNT(*) AS n FROM manifest`);
      if (!count) throw new TypeError("Cannot read properties of undefined (reading 'n')");
      return JSON.stringify([text, head.bundleSha, count.n, st.sql.exec(`SELECT * FROM group_strength_bar`)]);
    },
  };
  for (const m of ["alice", "bob", "carol", "dave"]) w.member(m);
  w.member("ann", "admin");
  w.P = w.project("Budget watch", "alice");
  w.join(w.P, "bob");
  w.join(w.P, "carol", "invited");
  w.Q = w.project("Parks watch", "dave");
  w.I = w.inquiry("INQ-2026-0001-q");
  return w;
}



/* a refusal names a field by its code (the table; an entry {code, end} also needs the answer to carry that end, and {code, whyHas} its why to hold those words; a refusal may be answered as refused) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{ readonly [field: string]: readonly CodeEntry[] }} codes @param {boolean} [strict] */
const named = (codes, strict = false) =>
  /** @param {unknown} answer @param {string} field */
  (answer, field) => {
  if (!isOpAnswer(answer)) return false;
  /** @param {CodeEntry} c */
  const hit = (c) => (typeof c === "string" ? answer.code === c || answer.reason === c || answer.error === c || answer.refused === c
    : (answer.code === c.code || answer.reason === c.code || answer.refused === c.code)
      && Object.entries(c).every(([k, v]) => k === "code" || (k === "whyHas" ? [answer.why, answer.detail, answer.findings && JSON.stringify(answer.findings)].filter(Boolean).join(" ").includes(String(v)) : answer[k] === v)));
  if ((codes[field] || []).some(hit)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([answer.code, answer.detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/**
 * @param {StrengthOpName} op
 * @param {Record<string, string>} [stamps]
 * @param {(() => Promise<OpEnv>) | null} [setup]
 * @param {((url: URL, fields: Record<string, unknown>, env: OpEnv, op: StrengthOpName) => unknown) | null} [invoke]
 * @param {((given: Record<string, unknown>, env: OpEnv) => Record<string, unknown>) | null} [adapt]
 */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) =>
  /** @param {Record<string, unknown>} given */
  async (given) => {
  const env = setup ? await setup() : await (world());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op, ...stamps, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (strengthOps(env.s, url, fields)[op === "strengthbarset" ? "strengthbar" : op]());
};

test("R41 strength declares strengthbarset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "strengthbarset", declaration: declaration(DECLARED_OPS["strengthbarset"]), call: mk("strengthbarset", {"author":"ann","viewer":"member:ann"}),
    refusedNaming: named({"capture":["NO_BAR"],"connection":["NO_BAR"],"reason":["BAR_NO_REASON"]}, true), values: {"reason":"Our readers are the council's own auditors, so every document must be a capture we made ourselves.","capture":"B"}, same: sameCode });
});

test("R41 strength declares projectbarset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "projectbarset", declaration: declaration(DECLARED_OPS["projectbarset"]), call: mk("projectbarset", {"author":"alice","viewer":"member:alice"}, null, null, (fields, env) => {
      /** @type {Record<string, unknown>} */
      const f = { ...fields };
      if ("project" in fields) f.project = env.P;
      return f;
    }),
    refusedNaming: named({"project":["NO_SUCH_PROJECT"],"reason":["PROJECT_BAR_NO_REASON"]}, true), values: { reason: WHY }, same: sameCode });
});

test("R41, R44 strength declares inquirystrength: its requires (an id or a list of ids) alone raise no refusal naming a field, a call without either is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "inquirystrength", declaration: declaration(DECLARED_OPS["inquirystrength"]), call: mk("inquirystrength", {"viewer":"member:ann"}),
    refusedNaming: named({"id":["NO_ID"],"ids":["NO_ID"]}, true), values: {}, same: sameCode });
});
