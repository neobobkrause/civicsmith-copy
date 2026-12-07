// The copy's own log of a remote conversation and sign-in (R39; K3608, K1874): one JSON line per step, none missing,
// written by the code that makes the step, so what the copy sent and received is known from its own lines and not from
// the plane's log, which has no sizes and missed calls (HAND S9). A line is built only from the closed list of fields
// below: the step's name, its outcome and refusal code, its status, its time and byte counts, and a digest prefix of the
// session's id; a credential, code, conversation credential, prompt, tool content, answer text or header has no field
// and so is never logged. It runs under Node and in a Worker (Web Crypto only).
/** @typedef {'ok' | 'refused' | 'failed'} RemoteOutcome */
/**
 * @typedef {Object} StepAnswer what a step's `run` answers; each field is checked before it is logged
 * @property {number} [status]
 * @property {number} [bytes_in]
 * @property {number} [bytes_out]
 * @property {string} [outcome] `ok`, `refused` or `failed`; any other is logged `failed`
 * @property {string} [code] a refusal code, logged unless the outcome is `ok`
 * @property {string} [session] the session's id, logged only as its `session_ref`
 */
/**
 * @typedef {Object} RemoteLine one line of the log (R39), built only from these fields
 * @property {string} event always `remote.runner`
 * @property {string} trace
 * @property {string | null} member_ref
 * @property {string} conv
 * @property {string} step
 * @property {RemoteOutcome} outcome
 * @property {string} [code]
 * @property {number | null} status
 * @property {number} ms
 * @property {number} bytes_in
 * @property {number} bytes_out
 * @property {string} [session_ref]
 */
/**
 * @typedef {Object} RemoteLineExtra a line's members present only on some lines
 * @property {string} [code]
 * @property {string} [session_ref]
 */
/**
 * @typedef {Object} RemoteLogArgs
 * @property {string} [trace] the caller's trace header; one is minted when it is not safe
 * @property {string | null} [memberRef] the caller's member reference header
 * @property {string} [conv] the conversation's name; one is minted when it is not safe
 * @property {(line: RemoteLine) => void} [log] takes each line
 * @property {() => number} [now] the clock, in ms
 */
/**
 * @typedef {Object} RemoteLog
 * @property {string} trace
 * @property {string | null} member_ref
 * @property {string} conv
 * @property {<T extends StepAnswer>(name: string, run: () => Promise<T>) => Promise<T>} step
 */
/**
 * @typedef {Object} ThrownFields what a step threw, read as `e && e.<name>` reads it
 * @property {unknown} code
 * @property {unknown} status
 * @property {unknown} bytes_in
 * @property {unknown} bytes_out
 * @property {unknown} session
 */
export const REMOTE_EVENT = 'remote.runner';
export const REMOTE_STEPS = Object.freeze(['signin.start', 'signin.code', 'create', 'prompt', 'tool', 'answer', 'end']);
export const SESSION_REF_HEX = 12;
const SAFE = /^[A-Za-z0-9._:-]{1,128}$/;
const CODE = /^[A-Z][A-Z0-9_]{0,63}$/;

/** @type {(x: unknown) => number} */
const count = (x) => (typeof x === 'number' && Number.isInteger(x) && x >= 0 ? x : 0);
/** @type {(v: unknown) => string | null} */
const safe = (v) => (typeof v === 'string' && SAFE.test(v) ? v : null);

// The first 12 hex characters of the SHA-256 of a session's id: enough to join lines, never the id itself.
/**
 * @param {unknown} id the session's id; anything but a non-empty string has no reference
 * @returns {Promise<string | null>}
 */
export async function sessionRef(id) {
  if (typeof id !== 'string' || id.length === 0) return null;
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, SESSION_REF_HEX);
}

// One conversation's or sign-in's log. `trace` and `memberRef` are the caller's headers (R29), a trace minted here when
// none is safe; `conv` names the conversation, minted when none is given. `step(name, run)` runs `run()`, which answers
// `{status, bytes_in, bytes_out, outcome?, code?, session?}`, and writes exactly one line for it, also when it throws
// (outcome `failed`, the error's own `code` when it is a code, else `REMOTE_UNAVAILABLE`, and the error's byte counts
// when it carries them); it answers what `run` answered, or rethrows.
/**
 * What a step threw, read as `e && e.<name>` reads it: the error itself where it is falsy, a primitive's member never
 * (none of these names is a member of one), else the member, undefined where it has none.
 * @param {unknown} e
 * @returns {ThrownFields}
 */
const thrownFields = (e) => {
  if (!e) return { code: e, status: e, bytes_in: e, bytes_out: e, session: e };
  if (typeof e !== 'object' && typeof e !== 'function') return { code: undefined, status: undefined, bytes_in: undefined, bytes_out: undefined, session: undefined };
  return { code: 'code' in e ? e.code : undefined, status: 'status' in e ? e.status : undefined,
    bytes_in: 'bytes_in' in e ? e.bytes_in : undefined, bytes_out: 'bytes_out' in e ? e.bytes_out : undefined,
    session: 'session' in e ? e.session : undefined };
};

/**
 * @param {RemoteLogArgs} [args]
 * @returns {RemoteLog}
 */
export function remoteLog({ trace, memberRef = null, conv, log = (line) => console.log(JSON.stringify(line)), now = Date.now } = {}) {
  const ids = { trace: safe(trace) || crypto.randomUUID(), member_ref: safe(memberRef), conv: safe(conv) || crypto.randomUUID() };
  /** @type {(step: string, ms: number, r: { status?: unknown, bytes_in?: unknown, bytes_out?: unknown, outcome?: unknown, code?: unknown, session?: unknown }) => Promise<void>} */
  const write = async (step, ms, r) => {
    const outcome = r.outcome === 'ok' || r.outcome === 'refused' || r.outcome === 'failed' ? r.outcome : 'failed';
    const code = typeof r.code === 'string' && CODE.test(r.code) ? r.code : undefined;
    const ref = await sessionRef(r.session).catch(() => null);
    /** @type {RemoteLineExtra} */
    let coded = {};
    if (code && outcome !== 'ok') coded = { code };
    /** @type {RemoteLineExtra} */
    let referenced = {};
    if (ref) referenced = { session_ref: ref };
    log({ event: REMOTE_EVENT, trace: ids.trace, member_ref: ids.member_ref, conv: ids.conv, step, outcome, ...coded,
      status: typeof r.status === 'number' && Number.isInteger(r.status) ? r.status : null, ms, bytes_in: count(r.bytes_in), bytes_out: count(r.bytes_out),
      ...referenced });
  };
  return {
    trace: ids.trace, member_ref: ids.member_ref, conv: ids.conv,
    /**
     * @template {StepAnswer} T
     * @param {string} name
     * @param {() => Promise<T>} run
     * @returns {Promise<T>}
     */
    async step(name, run) {
      if (!REMOTE_STEPS.includes(name)) throw new TypeError(`no remote step named ${String(name).slice(0, 40)}`);
      const t0 = now();
      /** @type {T} */
      let r;
      try { r = await run(); } catch (e) {
        const t = thrownFields(e);
        await write(name, now() - t0, { outcome: 'failed', code: e && CODE.test(`${t.code || ''}`) ? t.code : 'REMOTE_UNAVAILABLE',
          status: t.status, bytes_in: t.bytes_in, bytes_out: t.bytes_out, session: t.session });
        throw e;
      }
      await write(name, now() - t0, { outcome: 'ok', ...(r || {}) });
      return r;
    },
  };
}
