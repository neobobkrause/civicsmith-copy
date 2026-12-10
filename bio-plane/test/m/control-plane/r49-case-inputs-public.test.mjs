/* control-plane R49 (T51; K4230; case-inputs R24, R27): case-inputs' credential-free public read `casedetailspublic`, routed by its
   own name and as `op=publicread&name=` through public-read's door read, with no route of this module's. The public reads are
   read from case-inputs' own DECLARED_OPS, never a list typed here (K3268). Driven through `makeFetch(hooks)`, as R49's
   routing test is (`r49-routes.test.mjs`). */
import "./register-declared.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { M, O, world, call, refused, FORGED, QUERY_STAMPS, at } from "./harness.mjs";
/** @import { Named, StoreAnswerer } from "./harness.mjs" */
/** @import { DoorStub } from "../../../src/control-plane/index.mjs" */
const { DECLARED_OPS } = await import("../../../src/case-inputs/index.mjs");
const { publicReadDoorOp } = await import("../../../src/public-read/door.mjs");
const D = await import("../../../src/store-door/dispatch.mjs");

const { OPS } = O;
const U = new URL("http://do/");
/* A stand-in handed where a provider states a kind that is not met here: the store host the routes map is built over (only its
   names are read), and the envelope's helpers, which answer-envelope states in kinds public-read's `DoorHelpers` does not yet take.
   Left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"); each waits on its owner. */
/** @param v */
const unstated = (v) => v;
/* case-inputs' own credential-free reads (its rows with `classes: null`, none of them acts) */
const PUBLIC_READS = Object.entries(DECLARED_OPS).filter(([, row]) => row.classes === null && row.mutating === false).map(([op]) => op);

/* The plane's public hook as plane/door.mjs calls public-read's door: without the control-plane's list, so a name is answered by
   that list alone, and `op=publicread&name=` by the door's own route. */
const hooks = { async publicOp(/** @type {{op: string, url: URL, env: object, stub: DoorStub}} */ { op, url, env, stub }) {
  return (await publicReadDoorOp(op, url, env, stub, unstated({ json: M.json, requiredArgument: M.requiredArgument, storeSilent: M.storeSilent,
                                                storeRefusal: M.storeRefusal, doAnswer: M.doAnswer })))
    ?? M.json({ ok: true, publicOp: op });
} };

test("R49, R2, R26 (case-inputs R24; K4230): case-inputs' public read is declared credential-free, and is routed by its own name and as `op=publicread&name=` through public-read's door read to bio's store, with its declared parameter `case` passed and no credential or stamp", async () => {
  assert.deepEqual(PUBLIC_READS, ["casedetailspublic"], "case-inputs declares one public read");
  for (const op of PUBLIC_READS) {
    assert.equal(OPS[op]?.classes, null, `${op} is public`);
    assert.equal(OPS[op]?.mutating, false, op);
    assert.equal(Object.hasOwn(D.controlPlaneRoutes(unstated({}), U, null), op), false, `${op}: no route of this module's`);
  }
  /** @type {StoreAnswerer} */
  const answer = (c) => (c.route === "publicread"
    ? new Response(JSON.stringify({ ok: true, result: { ok: true, read: c.params.name, module: "case-inputs", result: { held: true } } })) : null);
  const { env, S } = world({ answer });
  /** The two ways a public read is asked: by its own name, and as `op=publicread&name=`. @param {string} name @returns {{op: string, params: Named}[]} */
  const asksOf = (name) => [{ op: name, params: {} }, { op: "publicread", params: { name } }];
  for (const name of PUBLIC_READS) for (const token of [undefined, S.ann, env.ADMIN_TOKEN, "junk"])
    for (const asked of asksOf(name)) {
      env.calls.length = 0;
      const r = await call(env, { op: asked.op, token, hooks,
        params: { ...asked.params, case: "C1", viewer: FORGED, by: FORGED, author: FORGED } });
      assert.equal(r.status, 200, `${asked.op}/${name}: ${r.text.slice(0, 200)}`);
      assert.deepEqual([at(r.json, "ok"), at(r.json, "read")], [true, name]);
      /* admission R27: a presented live session is resolved once (a `session` lookup) before the one read */
      assert.deepEqual(env.calls.map((x) => x.route), [...(token === S.ann ? ["session"] : []), "publicread"], `${name}: one read`);
      const c = env.calls.at(-1);
      assert.ok(c, `${name}: the read`);
      assert.deepEqual([c.route, c.ns, c.params.name, c.params.case], ["publicread", "bio", name, "C1"]);
      for (const k of ["token", ...QUERY_STAMPS]) assert.equal(c.params[k] ?? null, null, `${name}: ?${k} reaches the read`);
      env.calls.length = 0;
      refused(await call(env, { op: asked.op, token, hooks, params: { ...asked.params, store: "scratch" } }), 400, "NAMESPACE_PINNED", "C-78.2");
      assert.equal(env.calls.length, 0);
    }
  const unregistered = world({ answer: (c) => (c.route === "publicread"
    ? new Response(JSON.stringify({ ok: true, result: { ok: false, reason: "PUBLIC_READ_NOT_REGISTERED" } })) : null) });
  for (const op of PUBLIC_READS) assert.equal((await call(unregistered.env, { op, hooks, params: { case: "C1" } })).status, 404, op);
  const silent = world({ answer: (c) => (c.route === "publicread" ? new Response("not json") : null) });
  for (const op of PUBLIC_READS) refused(await call(silent.env, { op, hooks, params: { case: "C1" } }), 502, "STORE_DID_NOT_ANSWER", "C-69.2");
});

test("R49 (control; case-inputs R24): a member's read `casedetails` is not a public read: asked with no credential it is refused at admission, and no public read is asked for it", async () => {
  const { env } = world({ answer: (c) => (c.route === "publicread"
    ? new Response(JSON.stringify({ ok: true, result: { ok: true, read: c.params.name } })) : null) });
  const r = await call(env, { op: "casedetails", params: { case: "C1" }, hooks });
  assert.notEqual(r.status, 200, r.text.slice(0, 200));
  assert.equal(env.calls.some((c) => c.route === "publicread"), false, "no public read is asked for a member's read");
});
