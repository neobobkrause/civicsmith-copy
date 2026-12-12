/* connections: the modules it creates (K155). `connectionsOf` is reached from the store's constructor before capture's
   own creation, and capture, extraction and host-governor keep the FIRST instance per storage, so whatever this
   module creates is what the whole plane reaches; a later caller that supplies a different `env` is refused by
   capture (its R58, K175), never silently handed the first. Driven at the factory, on a fresh host, before anything
   else. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { storage } from "./fixture.mjs";
import { connectionsOf } from "../../../src/connections/index.mjs";
import { captureOf } from "../../../src/capture/index.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";

test("R24, R18, K155, N131: the capture and extraction connections creates carry the env it was given, so the plane's capture has its renderer and its governor its bindings", () => {
  const renderer = { fetch: async () => new Response(JSON.stringify({ ok: true })) };
  const env = { RENDERER: renderer, GOVERNOR_APPETITE_PER_MIN: "7", CONNECTION_DERIVE_DELAY_MS: "5" };
  const host = { storage: storage() };
  const k = connectionsOf(host, { env });
  /* The capture connections reaches (R24's `resolveLinks`) is the one every later caller gets, with this env. */
  assert.equal(/** @type {any} */ (k.capture).env, env);
  /* capture R58 (N131): a later caller supplying a different env is refused by a throw naming the option, never
     handed the instance with another env; the first instance and its env stand. */
  assert.throws(() => captureOf(host, { env: {} }), /`env`.*R58/);
  assert.equal(captureOf(host, { env }), k.capture, "the same env reaches the first instance");
  assert.equal(captureOf(host).env, env);
  const g = captureOf(host).governor;
  assert.ok(g && "env" in g);
  assert.equal(g.env, env, "host-governor is created from capture with the same env");
  /* What a rendered acquire asks first is capture's env for a renderer binding (RENDER_NO_RENDERER is its absence);
     the rendered acquire itself is driven through the plane by browser-render and rendered-capture. */
  assert.equal(captureOf(host).env.RENDERER, renderer);
  assert.equal(extractionOf(host).env, env);
  /* R18's bindings are read from the same env. */
  k.migrate();
  assert.equal(k.wake(1000), null);
  k.markDirty("ENT-2026-0001");
  assert.equal(k.wake(1000), 1005);
});

test("R24, K155: with no env, the modules connections creates are created with none, and a module passed in is used as given", () => {
  const host = { storage: storage() };
  const capture = { env: { MINE: true }, resolveLinks: () => ({ links: [] }) };
  /* The test's stand-in capture, not a Capture: capture's kind refuses it, and connections uses it as given. */
  const k = connectionsOf(host, { capture: /** @type {any} */ (capture) });
  assert.equal(k.capture, capture);
  const bare = connectionsOf({ storage: storage() });
  assert.deepEqual(/** @type {any} */ (bare.capture).env, {});
  assert.equal(/** @type {any} */ (bare.capture).env.RENDERER, undefined);
});
