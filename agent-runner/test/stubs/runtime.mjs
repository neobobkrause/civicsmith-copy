// The Workers runtime around the Worker bundle (R12), under Node: `cloudflare:workers` (through the loader), the
// globals the container library uses (`WebSocketPair`, `IdentityTransformStream`, a `Response` that carries
// `webSocket` and status 101), and a Durable Object `ctx` whose container's port is the real runner image's server,
// so every request the class passes on is answered by the image itself.
import * as nodeModule from 'node:module';
import { mock } from 'node:test';

const STUB = new URL('./cloudflare-workers.mjs', import.meta.url).href;
if (nodeModule.registerHooks) {
  nodeModule.registerHooks({
    /**
     * @param {string} specifier
     * @param {object} context what Node hands the hook, passed on unread
     * @param {(specifier: string, context: object) => object} next
     * @returns {object}
     */
    resolve: (specifier, context, next) => (specifier === 'cloudflare:workers' ? { url: STUB, shortCircuit: true } : next(specifier, context)),
  });
} else {
  nodeModule.register(new URL('./loader.mjs', import.meta.url));
}

/**
 * @typedef {Object} RuntimeEvent what a runtime WebSocket end hands its listeners: a message's `data`, a close's
 * `code` and `reason`
 * @property {string} [data]
 * @property {number} [code]
 * @property {string} [reason]
 */
/** @typedef {(ev: RuntimeEvent) => void} RuntimeListener */
/**
 * @typedef {Object} RuntimeSocket a runtime WebSocket end, as the Workers runtime gives one: accept(), send(),
 * close(), addEventListener()
 * @property {() => void} accept
 * @property {(type: string, f: RuntimeListener) => void} addEventListener
 * @property {(data: string) => void} send
 * @property {(code?: number, reason?: string) => void} close
 */
/**
 * @typedef {Object} WorkersResponseInit a Response's init as the Workers runtime takes it: status 101 and a webSocket
 * beside Node's
 * @property {number} [status]
 * @property {string} [statusText]
 * @property {Headers | Record<string, string> | readonly (readonly [string, string])[]} [headers]
 * @property {RuntimeSocket | null} [webSocket]
 */

const NodeResponse = globalThis.Response;
class WorkersResponse extends NodeResponse {
  /**
   * @param {string | Uint8Array | ArrayBuffer | ArrayBufferView | Blob | ReadableStream<unknown> | URLSearchParams | null} [body]
   * @param {WorkersResponseInit} [init]
   */
  constructor(body, init = {}) {
    const status = init && init.status;
    super(body, status === 101 ? { ...init, status: 200 } : init);
    if (status === 101) Object.defineProperty(this, 'status', { value: 101 });
    this.webSocket = (init && init.webSocket) ?? null;
  }
}

/**
 * The WebSocket a response built under the runtime carries (a 101's), or null.
 * @param {Response} res
 * @returns {RuntimeSocket | null}
 */
export function webSocketOf(res) {
  return res instanceof WorkersResponse ? res.webSocket : null;
}

/**
 * @typedef {Object} PairEnd one end of a WebSocketPair: a RuntimeSocket whose peer receives what it sends
 * @property {PairEnd | null} peer
 * @property {boolean} closed
 * @property {string[]} sent
 * @property {() => void} accept
 * @property {(type: string, f: RuntimeListener) => void} addEventListener
 * @property {(type: string, ev: RuntimeEvent) => void} emit
 * @property {(data: string) => void} send
 * @property {(code?: number, reason?: string) => void} close
 */
// A runtime WebSocket end: accept(), send(), close(), addEventListener(); its peer receives what it sends.
/** @returns {PairEnd} */
function end() {
  /** @type {Map<string, RuntimeListener[]>} */
  const listeners = new Map([['message', []], ['close', []], ['error', []]]);
  /** @type {PairEnd} */
  const e = {
    peer: null, closed: false, sent: [],
    accept() {},
    addEventListener(type, f) {
      const fs = listeners.get(type) ?? [];
      listeners.set(type, fs);
      fs.push(f);
    },
    emit(type, ev) { for (const f of listeners.get(type) ?? []) f(ev); },
    send(data) { if (e.closed) throw new Error('closed'); e.sent.push(data); queueMicrotask(() => e.peer?.emit('message', { data })); },
    close(code = 1000, reason = '') {
      if (e.closed) return;
      e.closed = true;
      queueMicrotask(() => { const p = e.peer; if (p) { p.closed = true; p.emit('close', { code, reason }); } });
    },
  };
  return e;
}
class WebSocketPair {
  constructor() {
    const a = end(), b = end(); a.peer = b; b.peer = a;
    /** @type {PairEnd} */
    this[0] = a;
    /** @type {PairEnd} */
    this[1] = b;
  }
}

/**
 * Puts the runtime's globals in place: `Response` (mocked), `WebSocketPair` and `IdentityTransformStream`.
 * @returns {() => void} puts back what was there before
 */
export function installRuntime() {
  const saved = { WebSocketPair: globalThis.WebSocketPair, IdentityTransformStream: globalThis.IdentityTransformStream };
  const response = mock.property(globalThis, 'Response', WorkersResponse);
  globalThis.WebSocketPair = WebSocketPair;
  globalThis.IdentityTransformStream = TransformStream;
  return () => {
    response.mock.restore();
    globalThis.WebSocketPair = saved.WebSocketPair;
    globalThis.IdentityTransformStream = saved.IdentityTransformStream;
  };
}

/** @returns {Promise<typeof import('../../dist/agent-runner.bundled.mjs')>} the Worker bundle, loaded */
export const loadWorker = () => import('../../dist/agent-runner.bundled.mjs');

// A Node WebSocket to the image, seen as the runtime's: what the container's port answers an upgrade with.
/**
 * @param {string} url
 * @returns {Promise<RuntimeSocket>}
 */
function imageSocket(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.onerror = () => reject(new Error('the image refused the connection'));
    ws.onopen = () => resolve({
      accept() {},
      addEventListener: (type, f) => ws.addEventListener(type, f),
      send: (d) => ws.send(d),
      close: (code, reason) => ws.close(code === 1005 || code === 1006 ? 1000 : code, reason),
    });
  });
}

/**
 * @typedef {Object} SeenRequest a request the class passed on to the container's port
 * @property {number} port
 * @property {string} url
 * @property {Request} request
 */
/**
 * @typedef {Object} SeenIntercept an outbound interception the class asked the container for
 * @property {string} scheme "http" or "https"
 * @property {string} host the host, or "*" for every host
 * @property {unknown} props the props the library built its proxy with, as it gave them
 */
/**
 * @typedef {Object} Seen what the container was asked: each start's configuration (the library's, as it gave it),
 * each request passed on, each interception
 * @property {unknown[]} starts
 * @property {SeenRequest[]} requests
 * @property {SeenIntercept[]} intercepts
 */
/**
 * @typedef {Object} ProxyStub what the fake `ctx.exports.ContainerProxy` hands back: the init it was given
 * @property {{ props: unknown }} init
 */
/**
 * @typedef {Object} FakeStorage the Durable Object storage, in memory
 * @property {(k: string) => Promise<unknown>} get
 * @property {(k: string, v: unknown) => Promise<void>} put
 * @property {(k: string) => Promise<boolean>} delete
 * @property {{ get: (k: string) => unknown, put: (k: string, v: unknown) => Map<string, unknown>, delete: (k: string) => boolean }} kv
 * @property {() => Promise<void>} setAlarm
 * @property {() => Promise<null>} getAlarm
 * @property {() => Promise<void>} deleteAlarm
 * @property {() => Promise<void>} sync
 * @property {{ exec: () => never[] }} sql
 */
/**
 * @typedef {Object} FakePort a container port: `fetch(url, request)` answered by the image
 * @property {(url: string, request: unknown) => Promise<WorkersResponse>} fetch
 */
/**
 * @typedef {Object} FakeContainer the Durable Object's container, whose port is the runner image
 * @property {boolean} running
 * @property {(config: unknown) => void} start
 * @property {() => Promise<never>} monitor
 * @property {(port: number) => FakePort} getTcpPort
 * @property {(host: string, f: ProxyStub) => Promise<void>} interceptOutboundHttp
 * @property {(host: string, f: ProxyStub) => Promise<void>} interceptOutboundHttps
 * @property {(f: ProxyStub) => Promise<void>} interceptAllOutboundHttp
 * @property {() => Promise<void>} destroy
 * @property {() => void} signal
 */
/**
 * @typedef {Object} FakeCtx the Durable Object state `fakeCtx` makes, with what its container saw (`seen`)
 * @property {Seen} seen
 * @property {{ toString: () => string }} id
 * @property {FakeStorage} storage
 * @property {(f: () => unknown) => Promise<unknown>} blockConcurrencyWhile
 * @property {() => void} waitUntil
 * @property {() => void} abort
 * @property {{ ContainerProxy: (init: { props: unknown }) => ProxyStub }} exports
 * @property {FakeContainer} container
 */

// The Durable Object state: storage in memory, and a container whose port `port` is the runner at `base`.
/**
 * @param {string} base the runner image's host and port, `127.0.0.1:<port>`
 * @returns {FakeCtx}
 */
export function fakeCtx(base) {
  /** @type {Map<string, unknown>} */
  const store = new Map([]);
  /** @type {Map<string, unknown>} */
  const kv = new Map([]);
  let running = false;
  /** @type {Seen} */
  const seen = { starts: [], requests: [], intercepts: [] };
  /** @type {FakeCtx} */
  const ctx = {
    seen,
    id: { toString: () => 'agent-runner-test-instance' },
    storage: {
      get: async (k) => store.get(k), put: async (k, v) => { store.set(k, v); }, delete: async (k) => store.delete(k),
      kv: { get: (k) => kv.get(k), put: (k, v) => kv.set(k, v), delete: (k) => kv.delete(k) },
      setAlarm: async () => {}, getAlarm: async () => null, deleteAlarm: async () => {}, sync: async () => {},
      sql: { exec: () => [] },
    },
    blockConcurrencyWhile: async (f) => f(), waitUntil: () => {}, abort: () => {},
    exports: { ContainerProxy: (init) => ({ init }) },
    container: {
      get running() { return running; },
      start(config) { seen.starts.push(config); running = true; },
      monitor: () => new Promise(() => {}),
      getTcpPort: (port) => ({
        fetch: async (url, request) => {
          if (!(request instanceof Request)) {               // the library's readiness probe
            const r = await fetch(`http://${base}/version`); await r.arrayBuffer();
            return new WorkersResponse(null, { status: 200 });
          }
          seen.requests.push({ port, url, request });
          const u = new URL(url);
          if (/\bwebsocket\b/i.test(request.headers.get('upgrade') || '')) {
            const ws = await imageSocket(`ws://${base}${u.pathname}${u.search}`).catch(() => null);
            if (!ws) return new WorkersResponse('{"ok":false,"code":"UNKNOWN"}', { status: 404 });
            return new WorkersResponse(null, { status: 101, webSocket: ws });
          }
          const r = await fetch(`http://${base}${u.pathname}${u.search}`,
            { method: request.method, headers: request.headers, body: request.body, duplex: 'half' });
          return new WorkersResponse(await r.arrayBuffer(), { status: r.status, headers: r.headers });
        },
      }),
      interceptOutboundHttp: async (host, f) => { seen.intercepts.push({ scheme: 'http', host, props: f.init.props }); },
      interceptOutboundHttps: async (host, f) => { seen.intercepts.push({ scheme: 'https', host, props: f.init.props }); },
      interceptAllOutboundHttp: async (f) => { seen.intercepts.push({ scheme: 'http', host: '*', props: f.init.props }); },
      destroy: async () => { running = false; }, signal() {},
    },
  };
  return ctx;
}

/**
 * @typedef {Object} ThroughResult how a conversation through the class went: the upgrade's status, every frame
 * received, the close code, and the final frame (the one with `ok`)
 * @property {number} status
 * @property {Frame[]} frames
 * @property {number | undefined} [code]
 * @property {Frame | undefined} final
 */
/** @import { Frame, RelayAnswer, ToolUse } from '../helpers.mjs' */

// A conversation through the class: the caller's side of the WebSocket the binding answers with.
/**
 * @param {{ fetch: (request: Request) => Promise<Response> }} runner the class's instance
 * @param {string | object} req the first frame: a request, or text sent as it is
 * @param {(toolUse: ToolUse) => RelayAnswer | Promise<RelayAnswer>} [onRelay]
 * @returns {Promise<ThroughResult>}
 */
export async function conversationThrough(runner, req, onRelay = () => ({ content: 'ok' })) {
  const res = await runner.fetch(new Request('https://agent-runner/conversation', { headers: { Upgrade: 'websocket' } }));
  const ws = webSocketOf(res);
  if (!ws) return { status: res.status, frames: [], final: undefined };
  return new Promise((resolve, reject) => {
    /** @type {Frame[]} */
    const frames = [];
    ws.accept();
    ws.addEventListener('message', async (ev) => {
      const f = /** @type {Frame} the class's frame: the image's own, passed through */ (JSON.parse(ev.data ?? ''));
      frames.push(f);
      if (f.tool_use) ws.send(JSON.stringify({ tool_result: { id: f.tool_use.id, ...(await onRelay(f.tool_use)) } }));
    });
    ws.addEventListener('close', (ev) => resolve({ status: res.status, frames, code: ev.code, final: frames.find((f) => 'ok' in f) }));
    ws.send(typeof req === 'string' ? req : JSON.stringify(req));
    setTimeout(() => reject(new Error('conversation timed out')), 5000);
  });
}
