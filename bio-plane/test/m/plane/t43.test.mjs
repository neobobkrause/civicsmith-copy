/* plane R6 (T43-15; N866; K2692; control-plane R17): an `ai` caller's author on the gated hook, checked at the Worker's
   interface (`door.mjs`' `gatedOp`) with a negative control (K874). The rest of T43's cases (the `bundle` screen's acts, the
   picture renderer) moved with the transcriber and the registry to `store-assembly`. */
import "../../../src/store-assembly/register.mjs";   /* R68: the start's registration before any op table is read */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { storage } from "./fixture.mjs";
import { SCREEN_REGISTRY } from "../../../src/wizard-scripts/index.mjs";

/** @param {string} rel */
const fixture = (rel) => new Uint8Array(readFileSync(fileURLToPath(new URL(rel, import.meta.url))));
const SENTINEL = "sk-ant-SENTINEL-T43-0000";

/* ===== R24 ===== */

/* (T51; K3807) the registry is the design's (`wizard-scripts`' `SCREEN_REGISTRY`): the `document` screen carries what the
   old `bundle` screen did, and lists the acts itself. `reading` is no act of that screen in the registry. */

/* ===== R36: the picture route ===== */

/* The evidence bucket, in memory. */
function bucket() {
  /** @type {Map<string, Uint8Array>} */
  const held = new Map([]);
  /** The bytes held under a key the bucket holds; none throws the `TypeError` reading their length threw.
   *  @param {string} k @returns {Uint8Array} */
  const bytesOf = (k) => { const b = held.get(k); if (b === undefined) throw new TypeError("Cannot read properties of undefined (reading 'length')"); return b; };
  /** @param {string} k @param {Uint8Array} b */
  const object = (k, b) => ({ key: k, size: b.length, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) });
  return { held,
    /** @param {string} k @param {Uint8Array} v */
    async put(k, v) { held.set(k, v); return { key: k, size: v.length }; },
    /** @param {string} k */
    async get(k) { return held.has(k) ? object(k, bytesOf(k)) : null; },
    /** @param {string} k */
    async head(k) { return held.has(k) ? { key: k, size: bytesOf(k).length } : null; },
    /** @param {string} k */
    async delete(k) { held.delete(k); },
    async list() { return { objects: [...held.keys()].map((key) => ({ key })), truncated: false }; } };
}
/* A plane over a fresh storage with a one-matter set passed, `ann` holding an API-key account, and `bytes` filed as an
   uploaded capture with its reading (one page, not read as text), as a promotion leaves it. */