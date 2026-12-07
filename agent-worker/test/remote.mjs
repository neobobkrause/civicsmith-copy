/* R109, R110 — THE `REMOTE` AND `CHECKS` BINDINGS AS THE SUITES STAND THEM UP.
 *
 * `REMOTE` is a Durable Object namespace that names instances (the member's, or `version`) and answers the one route the
 * readiness gate asks of the remote class (`GET /remote/version`) itself, passing every other request to the recording
 * namespace it wraps. The wrapped namespace sees the conversation's and the sign-in's requests only, never the gate's, so a
 * suite that counts the instances named or the frames sent counts what the member's act did.
 *
 * `CHECKS` stands for this member's own `CheckRecord` (BOB's K3693): `GET /check` states `{ok, checked, version}`; with
 * `passed: false` the member's check has not passed, and `checkedVersion` is the version it passed at.
 * `remoteBindings(ns, opts)` is both, to be spread into an `env`. */
export const REMOTE_VERSION = "remote-test-1";

/** A stub's request, as the member sends it. @typedef {{method?: string, headers?: {[name: string]: string}, body?: string}} StubInit */
/** A socket upgrade, as a stub runner answers one. @typedef {{status: number, webSocket: unknown}} StubUpgrade */
/** An instance of a stub namespace. @typedef {{fetch: (url: string | URL | Request, init?: StubInit) => Promise<Response | StubUpgrade>}} StubInstance */
/** A namespace that names instances, as the suites record one. @typedef {{idFromName: (name: string) => unknown, get: (id: unknown) => StubInstance}} StubNamespace */
/** The gate's instance id: the name asked for, and the wrapped namespace's id once a request passes through. @typedef {{name: string, inner: unknown}} GatedId */
/** What the stand-ins answer. @typedef {{version?: string, passed?: boolean, checkedVersion?: string}} RemoteOpts */

/** `REMOTE` as the suites stand it up. @typedef {{idFromName: (name: string) => GatedId, newUniqueId: () => GatedId, get: (id: GatedId) => StubInstance}} GatedNamespace */
/** `CHECKS` as the suites stand it up, with the checks it recorded. @typedef {{recorded: {instance: string, body: unknown}[], idFromName: (name: string) => {name: string}, get: (id: {name: string}) => StubInstance}} ChecksNamespace */
/** The two bindings, to be spread into an `env`. @typedef {{REMOTE: GatedNamespace, CHECKS: ChecksNamespace}} RemoteBindings */

/** @param {StubNamespace} ns @param {RemoteOpts} [opts] @returns {GatedNamespace} */
export function gated(ns, { version = REMOTE_VERSION } = {}) {
  return {
    /** @param {string} name @returns {GatedId} */
    idFromName: (name) => ({ name, inner: null }),
    /** @returns {GatedId} */
    newUniqueId: () => ({ name: "<unique>", inner: null }),
    /** @param {GatedId} id @returns {StubInstance} */
    get: (id) => ({
      fetch: async (url, init) => {
        const path = new URL(String(url)).pathname;
        if (path === "/remote/version") return Response.json({ ok: true, name: "agent-runner", version, capabilities: ["image"] });
        id.inner ??= ns.idFromName(id.name);
        return ns.get(id.inner).fetch(url, init);
      },
    }),
  };
}

/** @param {RemoteOpts} [opts] @returns {ChecksNamespace} */
export function checks({ version = REMOTE_VERSION, passed = true, checkedVersion = version } = {}) {
  /** @type {{instance: string, body: unknown}[]} */
  const recorded = [];
  return { recorded,
    /** @param {string} name @returns {{name: string}} */
    idFromName: (name) => ({ name }),
    /** @param {{name: string}} id @returns {StubInstance} */
    get: (id) => ({ fetch: async (url, init = {}) => {
      if ((init.method ?? "GET") === "POST") { recorded.push({ instance: id.name, body: JSON.parse(String(init.body)) }); return Response.json({ ok: true }); }
      return Response.json({ ok: true, checked: passed, version: passed ? checkedVersion : null });
    } }) };
}

/** @param {StubNamespace} ns @param {RemoteOpts} [opts] @returns {RemoteBindings} */
export const remoteBindings = (ns, opts = {}) => ({ REMOTE: gated(ns, opts), CHECKS: checks(opts) });
