// Test support for file-scanner: the group's bucket in memory (recording every call), the member's dependencies, the
// two images' real servers run locally (ClamAV's clamscan and sigtool, LibreOffice and Poppler, as the images carry
// them), a test signature set standing as the mirror, and a recording network with stubs of the vendors' APIs.
import '../../bio-plane/test/sandbox.mjs';
import { createHash } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
/** @import { Server } from 'node:http' */
/** @import { Bucket, StoredHead, StoredObject, PutBody, Target, TargetPart, Deps, Answer, ContainerFetch, ContainerInit, OutgoingRequest, Connect, Vpc, RequestBody } from '../src/store.mjs' */
/** @import { IncomingRequest } from '../src/handler.mjs' */
/** @import { CurrentSet } from '../src/clamav.mjs' */

/** @typedef {[string, string]} BucketCall one recorded call of the bucket in memory: the operation and its key or prefix */
/** @typedef {{ prefix?: string, delimiter?: string }} MemoryListOptions a listing's prefix and delimiter, each optional */
/** @typedef {{ objects: { key: string }[], delimitedPrefixes: string[] }} MemoryListing what the bucket in memory's `list` answers */
/**
 * The group's bucket in memory, as `memoryBucket` makes it: the bucket's five calls, every call recorded in `calls`,
 * and the objects by key in `objects`.
 * @typedef {Object} MemoryBucket
 * @property {BucketCall[]} calls
 * @property {Map<string, Uint8Array>} objects
 * @property {(key: string) => Promise<StoredHead | null>} head
 * @property {(key: string) => Promise<StoredObject | null>} get
 * @property {(key: string, value: PutBody) => Promise<{ key: string, size: number }>} put
 * @property {(key: string) => Promise<void>} delete
 * @property {(options?: MemoryListOptions) => Promise<MemoryListing>} list
 */
/** @typedef {{ objects: Map<string, Uint8Array> }} HeldObjects a bucket in memory, as far as its objects by key */
/** @typedef {{ [key: string]: string | Uint8Array }} InitialObjects objects a bucket in memory starts with, by key */
/** @typedef {{ store?: string, split?: number }} PutOptions where a target is stored, and the size of its parts if it is split */
/** @typedef {{ capture_sha: string, parts: TargetPart[] | null }} CaptureTarget a stored capture's target, as a request states it */
/** @typedef {{ published?: string, set?: string }} TestSetOptions when the test set was published, and its name */
/** @typedef {{ method?: string, body?: ReadableStream<Uint8Array | ArrayBuffer> | Uint8Array | string, duplex?: 'half' }} ImageInit a request to a local image: the Worker's streamed body, or the bytes or text a test sends */
/** @typedef {(path: string, init?: ImageInit) => Promise<Answer>} ImageFetch a local image's fetch, as the Worker and the tests call it */
/** @typedef {{ server: Server, base: string, sigs?: string, fetch: ImageFetch }} ImageServer one image's server, run locally */
/**
 * One request the recording network was sent, its body read whole.
 * @typedef {{ method: string, url: string, host: string, path: string, search: string, headers: { [name: string]: string },
 *   bytes: Uint8Array, text: string }} NetRecord
 */
/** @typedef {(rec: NetRecord, url: URL) => Answer} NetRoute a stub's answer to one request */
/** @typedef {{ [host: string]: NetRoute }} NetRoutes the stubs by host; a `*.` host stands for its subdomains */
/** @typedef {(input: OutgoingRequest | string, init?: ContainerInit) => Promise<Answer>} NetFetch the recording network's fetch */
/** @typedef {{ seen: NetRecord[], fetch: NetFetch }} RecordingNet a recording network: what it was sent, and its fetch */
/**
 * A request as the recording network reads it.
 * @typedef {{ url: string, method: string, body: unknown, headers: Iterable<[string, string], undefined, undefined>, arrayBuffer: () => Promise<ArrayBuffer> }} SeenRequest
 */
/**
 * The member's dependencies a test states in place of the defaults.
 * @typedef {Object} DepsOver
 * @property {Bucket | null} [bucket]
 * @property {ContainerFetch} [scanner]
 * @property {ContainerFetch} [updater]
 * @property {ContainerFetch} [renderer]
 * @property {(request: OutgoingRequest) => Promise<Answer>} [fetch]
 * @property {Connect | null} [connect]
 * @property {Vpc | null} [vpc]
 * @property {() => number} [now]
 * @property {string | undefined} [version]
 * @property {((p: Promise<unknown>) => void) | null} [waitUntil]
 */

/** @param {Uint8Array | string} b @returns {string} the SHA-256 of `b`, in hex */
export const sha = (b) => createHash('sha256').update(b).digest('hex');
/** @param {string} s @returns {Uint8Array} `s` as UTF-8 */
export const enc = (s) => new TextEncoder().encode(s);
export const NOW = Date.parse('2026-10-07T12:00:00Z');
const EICAR_PARTS = ['X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR', '-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'];
export const EICAR = enc(EICAR_PARTS.join(''));
export const toolsPresent = (() => { try { execFileSync('clamscan', ['--version']); execFileSync('sigtool', ['--version']); return true; } catch { return false; } })();
export const rendererPresent = (() => { try { execFileSync('soffice', ['--version']); execFileSync('pdftoppm', ['-v'], { stdio: 'ignore' }); return true; } catch { return false; } })();

/** An R2 bucket in memory: head, get, put, delete, list; every call recorded in `calls`. */
/** @param {InitialObjects} [initial] @returns {MemoryBucket} */
export function memoryBucket(initial = {}) {
  /** @type {Map<string, Uint8Array>} */
  const objects = new Map([]);
  /** @type {BucketCall[]} */
  const calls = [];
  /** @param {Uint8Array} bytes @returns {StoredObject} */
  const bodyOf = (bytes) => ({ size: bytes.length, body: new Response(bytes).body,
    text: async () => new TextDecoder().decode(bytes), arrayBuffer: async () => bytes.slice().buffer });
  /** @type {MemoryBucket} */
  const bucket = {
    calls, objects,
    async head(key) { calls.push(['head', key]); const b = objects.get(key); return b ? { size: b.length } : null; },
    async get(key) { calls.push(['get', key]); const b = objects.get(key); return b ? bodyOf(b) : null; },
    async put(key, value) {
      calls.push(['put', key]);
      const bytes = typeof value === 'string' ? enc(value) : value instanceof Uint8Array ? value
        : new Uint8Array(await new Response(value).arrayBuffer());
      objects.set(key, bytes);
      return { key, size: bytes.length };
    },
    async delete(key) { calls.push(['delete', key]); objects.delete(key); },
    async list({ prefix = '', delimiter } = {}) {
      calls.push(['list', prefix]);
      const keys = [...objects.keys()].filter((k) => k.startsWith(prefix));
      if (!delimiter) return { objects: keys.map((key) => ({ key })), delimitedPrefixes: [] };
      const pre = new Set(keys.map((k) => k.slice(prefix.length)).filter((r) => r.includes(delimiter)).map((r) => prefix + r.slice(0, r.indexOf(delimiter) + 1)));
      return { objects: keys.filter((k) => !k.slice(prefix.length).includes(delimiter)).map((key) => ({ key })), delimitedPrefixes: [...pre] };
    },
  };
  for (const [k, v] of Object.entries(initial)) objects.set(k, typeof v === 'string' ? enc(v) : v);
  return bucket;
}

/** Stores `bytes` as a capture (whole, or in parts of `split` bytes) and answers its target. */
/** @param {HeldObjects} bucket @param {Uint8Array} bytes @param {PutOptions} [options] @returns {CaptureTarget} */
export function putCapture(bucket, bytes, { store = 'bio', split } = {}) {
  const capture_sha = sha(bytes);
  if (!split) { bucket.objects.set(`${store}/captures/${capture_sha}`, bytes); return { capture_sha, parts: null }; }
  /** @type {TargetPart[]} */
  const parts = [];
  for (let i = 0; i < bytes.length; i += split) {
    const p = bytes.subarray(i, i + split);
    bucket.objects.set(`${store}/captures/${sha(p)}`, p);
    parts.push({ sha256: sha(p), bytes: p.length });
  }
  return { capture_sha, parts };
}

/** Stores `bytes` as a derived copy (a safe view file-safety wrote under `derived/`, rendered or rebuilt) and answers its
 *  target, `area: "derived"` (R2).
 *  @param {HeldObjects} bucket @param {Uint8Array} bytes @param {PutOptions} [options] @returns {Target} */
export function putDerived(bucket, bytes, { store = 'bio', split } = {}) {
  const capture_sha = sha(bytes);
  if (!split) { bucket.objects.set(`${store}/derived/${capture_sha}`, bytes); return { capture_sha, parts: null, area: 'derived' }; }
  /** @type {TargetPart[]} */
  const parts = [];
  for (let i = 0; i < bytes.length; i += split) {
    const p = bytes.subarray(i, i + split);
    bucket.objects.set(`${store}/derived/${sha(p)}`, p);
    parts.push({ sha256: sha(p), bytes: p.length });
  }
  return { capture_sha, parts, area: 'derived' };
}

/** The test signature set (EICAR's MD5 as an `.hdb`), placed in the bucket as the mirror's current set.
 *  @param {HeldObjects} bucket @param {TestSetOptions} [options] @returns {CurrentSet} */
export function mirrorTestSet(bucket, { published = new Date(NOW - 3_600_000).toISOString(), set = 'rtest1' } = {}) {
  const hdb = enc(`${createHash('md5').update(EICAR).digest('hex')}:${EICAR.length}:Eicar-Test-Signature\n`);
  const key = `clamav/sets/${set}/main.hdb`;
  bucket.objects.set(key, hdb);
  /** @type {CurrentSet} */
  const current = { set, files: { 'main.hdb': { key, version: '62', build_time: published, sigs: '1' } }, published,
    mirrored_at: published };
  bucket.objects.set('clamav/current.json', enc(JSON.stringify(current)));
  return current;
}

/** @type {ImageServer | null} */
let scannerServer = null;
/** @type {ImageServer | null} */
let rendererServer = null;
/** The ClamAV image's server, run locally once per process. @returns {Promise<ImageServer>} */
export async function scannerImage() {
  if (!scannerServer) {
    process.env.FILE_SCANNER_SIGS = join(mkdtempSync(join(tmpdir(), 'sigs-')), 'sigs');
    const { start } = await import('../container/scanner.mjs');
    const s = await start(0, '127.0.0.1');
    /** @type {ImageServer} */
    const image = { server: s, base: `http://127.0.0.1:${s.address().port}`, sigs: process.env.FILE_SCANNER_SIGS,
      fetch: (path, init) => fetch(`${image.base}${path}`, init) };
    scannerServer = image;
    s.unref();
  }
  return scannerServer;
}
/** The safe-view image's server, run locally once per process. @returns {Promise<ImageServer>} */
export async function rendererImage() {
  if (!rendererServer) {
    const { start } = await import('../container/renderer.mjs');
    const s = await start(0, '127.0.0.1');
    /** @type {ImageServer} */
    const image = { server: s, base: `http://127.0.0.1:${s.address().port}`,
      fetch: (path, init) => fetch(`${image.base}${path}`, init) };
    rendererServer = image;
    s.unref();
  }
  return rendererServer;
}

/** A recording network: `routes` maps `host` to `(request, url) => Response`; every request is recorded, its body
 *  read whole (`text`) so a test can search it; an unrouted host answers a refusal and is recorded too.
 *  @param {NetRoutes} [routes] @returns {RecordingNet} */
export function recordingNet(routes = {}) {
  /** @type {NetRecord[]} */
  const seen = [];
  /** @type {NetFetch} */
  const fetchFn = async (input, init) => {
    /** @type {SeenRequest} */
    const req = input instanceof Request ? input : new Request(input, init);
    const url = new URL(req.url);
    const bytes = req.body ? new Uint8Array(await req.arrayBuffer()) : new Uint8Array(0);
    /** @type {NetRecord} */
    const rec = { method: req.method, url: req.url, host: url.hostname, path: url.pathname, search: url.search,
      headers: Object.fromEntries(req.headers), bytes, text: new TextDecoder('latin1').decode(bytes) };
    seen.push(rec);
    const route = routes[url.hostname] || Object.entries(routes).find(([h]) => h.startsWith('*.') && url.hostname.endsWith(h.slice(1)))?.[1];
    if (!route) return new Response('no route', { status: 599 });
    return route(rec, url);
  };
  return { seen, fetch: fetchFn };
}

/** The member's dependencies for a test. @param {DepsOver} [over] @returns {Deps} */
export function depsWith(over = {}) {
  return { bucket: memoryBucket(), scanner: async () => { throw new Error('no scanner'); },
    updater: async () => { throw new Error('no updater'); }, renderer: async () => { throw new Error('no renderer'); }, fetch: async () => { throw new Error('no network'); },
    connect: null, vpc: null, now: () => NOW, version: '0.79.0', ...over };
}

/** @param {string} path @param {RequestBody} body @returns {IncomingRequest} a POST of `body` as JSON to the member's `path` */
export const post = (path, body) => new Request(`https://file-scanner${path}`, { method: 'POST', body: JSON.stringify(body),
  headers: { 'content-type': 'application/json' } });
/** @param {unknown} o @returns {Answer} `o` as a JSON answer, 200 */
export const json = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } });
