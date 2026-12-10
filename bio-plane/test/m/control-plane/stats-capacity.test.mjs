/* control-plane R40, G42 (K4635, K4638), platform check (L): `op=stats` through the whole plane in Miniflare's real Worker and
   Store (the `host-governor/ops.test.mjs` pattern). The object's measured size is a real, non-zero figure that grows with a
   1 MB insert; the admin binding and the founder read it exact, an administering member's session reads it floored to a whole
   100,000,000 B, and an ordinary member's and the probe's answer carries none. */
import "../../sandbox.mjs";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";

/** A value the plane's door answered, read as a record by member (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {{readonly [k: string]: unknown}}
 */
const rec = (v) => /** @type {{readonly [k: string]: unknown}} the plane's own JSON answer */ (v);
/** A member of an answer by its path, read as `v.a.b` reads it (a member of a missing value throws as it did).
 * @param {unknown} v
 * @param {...string} path
 * @returns {unknown}
 */
const at = (v, ...path) => path.reduce((o, k) => rec(o)[k], v);
/** A member of an answer read as `v?.k` reads it: undefined when the value is null or undefined.
 * @param {unknown} v
 * @param {string} k
 * @returns {unknown}
 */
const maybe = (v, k) => (v === null || v === undefined ? undefined : rec(v)[k]);
/** A value that is there, or the TypeError reading `what` of it threw before.
 * @template T
 * @param {T | null | undefined} v
 * @param {string} what
 * @returns {T}
 */
const must = (v, what) => { if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${what}')`); return v; };

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const T = { admin: "cp-adm", probe: "cp-prb" };
const GRAIN = 100_000_000;
/** @type {Miniflare | undefined} made in `before` */
let mf;
/** @type {{ruth?: unknown, cai?: unknown, founder?: unknown}} the members' session tokens, as `login` answers them */
const S = {};
/** @param {string} q @param {unknown} [tok] @param {unknown} [body] @returns {Promise<unknown>} */
const call = async (q, tok, body) => {
  /** @type {{[name: string]: string}} */
  const headers = {};
  if (tok !== undefined) headers.authorization = `Bearer ${tok}`;
  const res = await must(mf, "dispatchFetch").dispatchFetch(`http://x/api/?${q}`, { method: "POST", body: JSON.stringify(body ?? {}), headers });
  const j = await res.json();
  return (j && typeof j === "object" && "result" in j) ? j.result : j;
};

before(async () => {
  mf = new Miniflare({
    modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
    modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
    compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
    durableObjects: { STORE: { className: "Store", useSQLite: true } },
    r2Buckets: ["CAPTURES", "PUBLISHED"],
    bindings: { ADMIN_TOKEN: T.admin, PROBE_TOKEN: T.probe, VERSION: "test" },
    outboundService() { return new Response("unscripted", { status: 500 }); },
  });
  /** @param {string} id @param {string} role @param {string[]} capabilities @returns {Promise<unknown>} the session's token */
  const enrol = async (id, role, capabilities) => {
    const add = await call("op=memberadd", T.admin, { memberId: id, cover: `cover for ${id}`, role, capabilities });
    if (!maybe(add, "invite")) throw new Error(`memberadd ${id}: ${JSON.stringify(add)}`);
    const en = await call("op=enroll", undefined, { invite: at(add, "invite"), handle: id, password: `${id}-passphrase-cp` });
    if (!maybe(en, "ok")) throw new Error(`enroll ${id}: ${JSON.stringify(en)}`);
    const lg = await call("op=login", undefined, { handle: id, password: `${id}-passphrase-cp` });
    if (!maybe(lg, "token")) throw new Error(`login ${id}: ${JSON.stringify(lg)}`);
    return at(lg, "token");
  };
  S.ruth = await enrol("ruth", "admin", ["contribute"]);
  await enrol("gus", "admin", ["contribute"]);   /* a group's second member is an administrator */
  S.cai = await enrol("cai", "member", ["contribute"]);
  const claimed = await call("op=claim", undefined, { bootstrapToken: T.admin, password: "founder-passphrase-cp" });
  if (!maybe(claimed, "ok")) throw new Error(`claim: ${JSON.stringify(claimed)}`);
  const fl = await call("op=login", undefined, { handle: "admin", password: "founder-passphrase-cp" });
  if (!maybe(fl, "token")) throw new Error(`founder login: ${JSON.stringify(fl)}`);
  S.founder = at(fl, "token");
});
after(async () => { if (mf) await mf.dispose(); });

test("R40, G42 (L): the real object's `dbBytes` is non-zero and grows across a 1 MB insert; the admin binding and the founder read it exact, an administering member floored to 100,000,000 B, a member and the probe none", async () => {
  const before = await call("op=stats", T.admin);
  assert.ok(Number.isInteger(at(before, "dbBytes")) && Number(at(before, "dbBytes")) > 0, `a measured size: ${at(before, "dbBytes")}`);
  /* nine leads of 126 KiB each (under the cap): about 1.1 MB of rows */
  for (let i = 0; i < 9; i++) {
    const lead = await call("op=lead", S.cai, { words: `${i} ${"minutes rewritten after the vote. ".repeat(4000)}`.slice(0, 126 * 1024) });
    assert.ok(maybe(lead, "lead_id"), `lead ${i}: ${JSON.stringify(lead).slice(0, 200)}`);
  }
  const after = await call("op=stats", T.admin);
  assert.ok(Number(at(after, "dbBytes")) - Number(at(before, "dbBytes")) >= 1_000_000, `grew by ${Number(at(after, "dbBytes")) - Number(at(before, "dbBytes"))}`);
  const founder = await call("op=stats", S.founder);
  assert.equal(at(founder, "dbBytes"), at(after, "dbBytes"), "the founder reads the exact figure");
  const ruth = await call("op=stats", S.ruth);
  assert.equal(at(ruth, "dbBytes"), Math.floor(Number(at(after, "dbBytes")) / GRAIN) * GRAIN, "an administering member reads it floored");
  assert.equal(Number(at(ruth, "dbBytes")) % GRAIN, 0);
  assert.equal("dbBytes" in rec(await call("op=stats", S.cai)), false, "a member none");
  assert.equal("dbBytes" in rec(await call("op=stats", T.probe)), false, "the probe none");
});
