// A stubbed Agent SDK: `query` records the options it was given at the SDK boundary, plays a script against the real
// relay MCP server (as Claude Code would, through an MCP client), and yields the result the script names.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { mkdtempSync, mkdirSync, rmSync, readdirSync, readFileSync, statSync, writeFileSync, chmodSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { agentRunnerOf } from '../src/entry.mjs';
import { signinOf } from '../src/signin.mjs';
/** @import { Tool, CompatibilityCallToolResult } from '@modelcontextprotocol/sdk/types.js' */
/** @import { RunnerLine } from '../src/entry.mjs' */
/** @import { Usage } from '../src/runner.mjs' */
/** @import { Signin, SigninBody, SigninWaits } from '../src/signin.mjs' */

/**
 * @typedef {Object} SdkUsage a result's token counts, as the SDK states them (each may be missing)
 * @property {number} [input_tokens]
 * @property {number} [output_tokens]
 * @property {number} [cache_read_input_tokens]
 * @property {number} [cache_creation_input_tokens]
 */
/**
 * @typedef {Object} SdkMessage a message the stubbed SDK yields, as the Agent SDK's stream carries one: the fields
 * the runner reads, and those the tests write
 * @property {string} type
 * @property {string} [subtype]
 * @property {boolean} [is_error]
 * @property {string} [result]
 * @property {number} [num_turns]
 * @property {string | undefined} [stop_reason]
 * @property {number | undefined} [total_cost_usd]
 * @property {SdkUsage} [usage]
 * @property {string[]} [errors]
 * @property {string} [error]
 * @property {unknown} [message]
 * @property {number} [attempt]
 * @property {number} [max_retries]
 * @property {number} [retry_delay_ms]
 * @property {number} [error_status]
 */
/**
 * @typedef {Object} SuccessMessage a query's result message as `success` builds it (each field stated, undefined where
 * a test leaves it unstated)
 * @property {string} type
 * @property {string} subtype
 * @property {boolean} is_error
 * @property {string} result
 * @property {string | undefined} stop_reason
 * @property {number} num_turns
 * @property {number | undefined} total_cost_usd
 * @property {SdkUsage} usage
 */
/** @typedef {SuccessMessage | SdkMessage} StubMessage a message the stubbed SDK yields */
/**
 * @typedef {Object} RelayServerEntry the relay MCP server as the runner hands it to the SDK (src/runner.mjs `relayServer`)
 * @property {McpServer} instance
 */
/**
 * @typedef {Object} QueryOptions the options the runner gives the SDK's `query` (src/runner.mjs), as tests read them
 * @property {string} [model]
 * @property {string} systemPrompt
 * @property {string[]} tools
 * @property {string[]} settingSources
 * @property {boolean} persistSession
 * @property {boolean} strictMcpConfig
 * @property {string[]} skills
 * @property {string[]} plugins
 * @property {number} maxTurns
 * @property {string} [effort]
 * @property {{ relay: RelayServerEntry }} mcpServers
 * @property {string[]} allowedTools
 * @property {string} permissionMode
 * @property {string} cwd
 * @property {Record<string, string | undefined>} env
 * @property {{ signal: AbortSignal }} abortController the query's abort, whose signal a script sees
 * @property {(s: string) => void} stderr
 */
/**
 * @typedef {Object} QueryArgs what the runner hands the SDK's `query`
 * @property {string} prompt
 * @property {QueryOptions} options
 */
/**
 * @typedef {Object} StubCall one query the stubbed SDK received: its prompt and options, the tools the relay listed,
 * and each tool call's result
 * @property {string} prompt
 * @property {QueryOptions} options
 * @property {Tool[] | null} listed
 * @property {CompatibilityCallToolResult[]} results
 */
/**
 * @typedef {Object} ScriptTools what a script may do: call a relay tool as Claude Code would, and see the query's abort
 * @property {(name: string, args: Record<string, unknown>) => Promise<CompatibilityCallToolResult>} callTool
 * @property {AbortSignal} signal
 */
/**
 * @typedef {(call: StubCall, tools: ScriptTools) => Promise<StubMessage | null | undefined>} Script a query's script:
 * what it does through the relay, and the message it ends with (none: the query yields no result)
 */
/**
 * @typedef {Object} StubSdk the SDK and the MCP server classes, as `agentRunnerOf` takes them, with `query` stubbed
 * @property {(args: QueryArgs) => AsyncIterable<StubMessage>} query
 * @property {typeof McpServer} McpServer
 * @property {typeof ListToolsRequestSchema} ListToolsRequestSchema
 * @property {typeof CallToolRequestSchema} CallToolRequestSchema
 */

/**
 * @param {Script} script
 * @returns {{ calls: StubCall[], sdk: StubSdk }}
 */
export function stubSdk(script) {
  /** @type {StubCall[]} */
  const calls = [];
  /** @type {(args: QueryArgs) => AsyncIterable<StubMessage>} */
  const query = ({ prompt, options }) => (/** @returns {AsyncGenerator<StubMessage, void, undefined>} */ async function* () {
    /** @type {StubCall} */
    const call = { prompt, options, listed: null, results: [] };
    calls.push(call);
    const [a, b] = InMemoryTransport.createLinkedPair();
    const server = options.mcpServers.relay.instance;
    await server.connect(a);
    const client = new Client({ name: 'stub-claude-code', version: '1' });
    await client.connect(b);
    try {
      call.listed = (await client.listTools()).tools;
      const out = await script(call, {
        callTool: async (name, args) => {
          const r = await client.callTool({ name, arguments: args });
          call.results.push(r);
          return r;
        },
        signal: options.abortController.signal,
      });
      yield { type: 'system', subtype: 'init' };
      if (out) yield out;
    } finally {
      await client.close().catch(() => {});
    }
  })();
  return { calls, sdk: { query, McpServer, ListToolsRequestSchema, CallToolRequestSchema } };
}

/**
 * @typedef {Object} SuccessOver a successful result's fields a test changes; `undefined` leaves one unstated
 * @property {string} [subtype]
 * @property {boolean} [is_error]
 * @property {string} [result]
 * @property {string | undefined} [stop_reason]
 * @property {number} [num_turns]
 * @property {number | undefined} [total_cost_usd]
 * @property {SdkUsage} [usage]
 */
/**
 * A successful query's result message, with `over`'s fields in place of the defaults.
 * @param {SuccessOver} [over]
 * @returns {SuccessMessage}
 */
export const success = (over = {}) => ({
  type: 'result', subtype: 'success', is_error: false, result: 'done', stop_reason: 'end_turn', num_turns: 2,
  total_cost_usd: 0.0123,
  usage: { input_tokens: 100, output_tokens: 20, cache_read_input_tokens: 5, cache_creation_input_tokens: 7 },
  ...over,
});

// The member a conversation names; the token `credentials` holds for that member, handed down as the credential's
// `secret` (R28); and a sentinel token no other kind of credential may bring in (R2, R8).
export const MEMBER = 'member-7d1e';
export const HELD = 'sk-ant-oat01-HELD-TOKEN-SENTINEL-5e2b';
export const SENTINEL = 'sk-ant-oat01-SENTINEL-7f3a9c';

/**
 * @typedef {Object} TestCredential a request's credential as a test writes it, a malformed one included
 * @property {string} kind
 * @property {string} member
 * @property {string} [secret]
 */
/**
 * @typedef {Object} TestTool a request's tool as a test writes it, a malformed one included
 * @property {string} name
 * @property {string} [description]
 * @property {object} [input_schema]
 */
/**
 * @typedef {Object} RequestOver the fields a test changes in the default conversation request; a test may write a
 * value the runner refuses
 * @property {TestCredential | null} [credential]
 * @property {string} [model]
 * @property {string} [system]
 * @property {string} [prompt]
 * @property {TestTool[]} [tools]
 * @property {number} [max_turns]
 * @property {unknown} [effort]
 */
/**
 * @typedef {Object} TestRequest a conversation's first frame, as a test writes it
 * @property {TestCredential | null} credential
 * @property {string} model
 * @property {string} system
 * @property {string} prompt
 * @property {TestTool[]} tools
 * @property {number} max_turns
 * @property {unknown} [effort]
 */
/**
 * The default conversation request, with `over`'s fields in place of the defaults.
 * @param {RequestOver} [over]
 * @returns {TestRequest}
 */
export const request = (over = {}) => ({
  credential: { kind: 'signin', member: MEMBER, secret: HELD },
  model: 'claude-sonnet-5-5', system: 'You answer from the record only.', prompt: 'What was filed?',
  tools: [{ name: 'search', description: 'Search the record', input_schema: { type: 'object', properties: { q: { type: 'string' } } } }],
  max_turns: 4, ...over,
});

/**
 * @typedef {Object} StubRun one run of the stubbed binary, as it logs it: its mode, arguments and environment names
 * @property {string} mode
 * @property {string[]} args
 * @property {string[]} env
 * @property {boolean} tty
 * @property {number | null} columns
 */
/**
 * @typedef {Object} StubClaude a stubbed binary: its wrapper's path, its log's path, and the runs logged so far
 * @property {string} binary
 * @property {string} log
 * @property {() => StubRun[]} runs
 */

// A stubbed Claude Code binary (stubs/claude.mjs) in `mode`, as an executable wrapper in `dir`; its runs are logged
// to `log` (arguments and environment names only).
/**
 * @param {string} dir
 * @param {string} [mode]
 * @returns {StubClaude}
 */
export function stubClaude(dir, mode = 'ok') {
  const binary = join(dir, `claude-${mode}`), log = join(dir, `claude-${mode}.log`);
  const stub = fileURLToPath(new URL('./stubs/claude.mjs', import.meta.url));
  writeFileSync(binary, `#!/bin/sh\nexec '${process.execPath}' '${stub}' '${mode}' '${log}' "$@"\n`);
  chmodSync(binary, 0o755);
  const runs = () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').filter(Boolean)
    .map((l) => /** @type {StubRun} a line the stubbed binary wrote */ (JSON.parse(l))) : []);
  return { binary, log, runs };
}

/**
 * @typedef {Object} TraceDetail the runner's facts about answering a sign-in step (R31)
 * @property {number} ms
 * @property {boolean} cold
 * @property {number} uptime_s
 * @property {number} [waiting_age_s]
 */
/**
 * @typedef {Object} AnswerFacts what the runner adds to a sign-in step's answer, and what `/version` answers
 * @property {string} [trace]
 * @property {TraceDetail} [trace_detail]
 * @property {string} [name]
 * @property {string} [version]
 * @property {string[]} [capabilities]
 */
/** @typedef {SigninBody & AnswerFacts} RunnerAnswer the JSON body the runner answers a POST or GET with (src/entry.mjs) */
/**
 * @typedef {Object} PostAnswer a POST's answer: its status, its JSON body, and its `x-signin-waiting` header
 * @property {number} status
 * @property {RunnerAnswer} body
 * @property {string | null} waiting
 */
/**
 * @typedef {Object} StartOptions
 * @property {string} [mode] the stubbed binary's mode (stubs/claude.mjs)
 * @property {SigninWaits} [waits]
 */

/**
 * @typedef {Object} RunnerHandle a runner listening on a port of 127.0.0.1, and what a test reaches it by
 * @property {string} base its host and port
 * @property {string} tmpRoot where it makes each conversation's directory
 * @property {string} signinRoot where its sign-in makes each attempt's directory
 * @property {Signin} signin its instance's sign-in
 * @property {StubClaude} claude the stubbed binary its sign-in runs
 * @property {(path: string, body: string | object, headers?: Record<string, string>) => Promise<PostAnswer>} post
 * @property {RunnerLine[]} lines every line it has logged, parsed
 * @property {() => Promise<void>} stop signs out any attempt waiting, closes it and removes its directories
 */

// The runner over `sdk` (or a promise of it), its instance's sign-in making each attempt's directory under its own
// root (`signinRoot`) over a stubbed binary in `mode`. Every line it logs is kept in `lines` (R29), parsed.
/**
 * @param {StubSdk | Promise<StubSdk>} sdk
 * @param {StartOptions} [options]
 * @returns {Promise<RunnerHandle>}
 */
export async function startRunner(sdk, { mode = 'ok', waits } = {}) {
  const tmpRoot = mkdtempSync(join(tmpdir(), 'agent-runner-test-'));
  const outside = mkdtempSync(join(tmpdir(), 'agent-runner-instance-'));
  const signinRoot = join(outside, 'signin'), claude = stubClaude(outside, mode);
  mkdirSync(signinRoot);
  const signin = signinOf({ root: signinRoot, binary: claude.binary, waits: waits ?? {} });
  /** @type {RunnerLine[]} */
  const lines = [];
  const server = agentRunnerOf({ sdk, tmpRoot, signin,
    log: (l) => lines.push(/** @type {RunnerLine} the runner's own line, as it logs it */ (JSON.parse(JSON.stringify(l)))) });
  await new Promise((/** @type {(value: void) => void} */ r) => server.listen(0, '127.0.0.1', () => r()));
  const address = server.address();
  assert.ok(address !== null && typeof address === 'object', 'the runner listens on a port');
  const base = `127.0.0.1:${address.port}`;
  /**
   * @param {string} path
   * @param {string | object} body sent as it is when text, else as JSON
   * @param {Record<string, string>} [headers]
   * @returns {Promise<PostAnswer>}
   */
  const post = async (path, body, headers = {}) => {
    const res = await fetch(`http://${base}${path}`, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });
    return { status: res.status, body: /** @type {RunnerAnswer} the runner's own answer */ (await res.json()), waiting: res.headers.get('x-signin-waiting') };
  };
  return {
    base, tmpRoot, signinRoot, signin, claude, post, lines,
    stop: async () => {
      if (signin.waiting) await signin.signout(signin.waiting.member).catch(() => {});
      server.closeAllConnections?.(); await new Promise((/** @type {(value: void) => void} */ r) => server.close(() => r()));
      rmSync(tmpRoot, { recursive: true, force: true }); rmSync(outside, { recursive: true, force: true });
    },
  };
}

/**
 * @typedef {Object} ToolUse a relay the runner sends: the tool call the model made
 * @property {string} id
 * @property {string} name
 * @property {Record<string, unknown>} input
 */
/**
 * @typedef {Object} Frame one frame the runner sends on a conversation (src/runner.mjs): a relay (`tool_use`), or the
 * end, `ok` with its result or a refusal's `code` and `detail`
 * @property {ToolUse} [tool_use]
 * @property {boolean} [ok]
 * @property {string} [code]
 * @property {string} [detail]
 * @property {string} [result]
 * @property {string | null} [stop_reason]
 * @property {number} [num_turns]
 * @property {Usage} [usage]
 */
/**
 * @typedef {Object} RelayAnswer a caller's answer to a relay, sent back as the `tool_result` with the relay's id
 * @property {unknown} [content]
 * @property {boolean} [is_error]
 */
/**
 * @typedef {Object} ConversationOptions
 * @property {boolean} [closeAfterRelay] close the connection at the first relay instead of answering it
 * @property {Record<string, string>} [headers] the upgrade request's headers
 */
/**
 * @typedef {Object} ConversationResult every frame received, the close code, and the final frame (the one with `ok`)
 * @property {Frame[]} frames
 * @property {number} code
 * @property {Frame | undefined} final
 */

// Opens a conversation, sends `req`, answers each relay with `onRelay(tool_use)` and resolves with every frame
// received and how the connection closed.
/**
 * @param {string} base
 * @param {string | object} req the first frame: a request, or text sent as it is
 * @param {(toolUse: ToolUse) => RelayAnswer | Promise<RelayAnswer>} [onRelay]
 * @param {ConversationOptions} [options]
 * @returns {Promise<ConversationResult>}
 */
export function conversation(base, req, onRelay = () => ({ content: 'ok' }), { closeAfterRelay = false, headers } = {}) {
  return new Promise((resolve, reject) => {
    const ws = headers ? new WebSocket(`ws://${base}/conversation`, { headers }) : new WebSocket(`ws://${base}/conversation`);
    /** @type {Frame[]} */
    const frames = [];
    ws.onopen = () => ws.send(typeof req === 'string' ? req : JSON.stringify(req));
    ws.onmessage = async (ev) => {
      const f = /** @type {Frame} the runner's own frame */ (JSON.parse(ev.data));
      frames.push(f);
      if (f.tool_use) {
        if (closeAfterRelay) { ws.close(); return; }
        const r = await onRelay(f.tool_use);
        ws.send(JSON.stringify({ tool_result: { id: f.tool_use.id, ...r } }));
      }
    };
    ws.onclose = (ev) => resolve({ frames, code: ev.code, final: frames.find((f) => 'ok' in f) });
    ws.onerror = () => {};
    setTimeout(() => reject(new Error('conversation timed out')), 5000);
  });
}

/**
 * @typedef {Object} FileUnder a file and its bytes, read as latin1
 * @property {string} path
 * @property {string} text
 */
// Every file under `dir`, with its bytes.
/**
 * @param {string} dir
 * @returns {FileUnder[]}
 */
export function filesUnder(dir) {
  /** @type {FileUnder[]} */
  const out = [];
  /** @param {string} d */
  const walk = (d) => {
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) walk(p); else out.push({ path: p, text: readFileSync(p, 'latin1') });
    }
  };
  walk(dir);
  return out;
}

/**
 * Resolves once `pred()` holds, checking every 10 ms; throws when it has not within `ms`.
 * @param {() => unknown} pred
 * @param {number} [ms]
 * @returns {Promise<void>}
 */
export const until = async (pred, ms = 2000) => {
  const end = Date.now() + ms;
  while (!pred()) { if (Date.now() > end) throw new Error('condition not met'); await new Promise((/** @type {(value: void) => void} */ r) => setTimeout(r, 10)); }
};
