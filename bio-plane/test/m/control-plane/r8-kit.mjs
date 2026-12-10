/* control-plane (fix round 8, K4427; R-SEAM, R-ONE): THE SEAM KIT. The helpers the round's through-the-door tests share, taken from `t51-round7-seam.test.mjs` as they stand (a member made by the
   founder's `memberadd` and her own `enroll` and `login`; a project and a question by the screens' own acts; a prepared case edition and its sitting; a fetch served at a scripted pace),
   over a Miniflare plane of its own: `makeKit({tag, counting, bindings, outbound})` answers `{mf, plane, ...helpers}`. `counting: true` runs the counting door (`wrap-entry.mjs`) in place of the
   plane's entry, so every answer carries `x-wrap-calls`. The caller disposes `mf` (`after(() => kit.mf.dispose())`). Inputs are made by the member's acts, never by a hand-written answer. */
import "../../sandbox.mjs";
import { createHash, webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { Miniflare } from "miniflare";
import { CAPTURE_SCREEN } from "../../../src/screens-intake/capture.mjs";
import { PARTS } from "../../../src/screens-publish/parts.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import "./register-declared.mjs";
import { wrapScript } from "./wrap-entry.mjs";
/** @import { Headers as MfHeaders, Request as MfRequest, RequestInit as MfRequestInit, Response as MfResponse, WorkerOptions } from "miniflare" */

/** A value JSON text parses to. @typedef {null | boolean | number | string | JsonList | JsonObject} Json */
/** A JSON object, member by member. @typedef {{readonly [member: string]: Json}} JsonObject */
/** A JSON list. @typedef {Json[]} JsonList */
/** A value sent as JSON text: a JSON value whose members may be absent (undefined, which the text leaves out).
 *  @typedef {null | boolean | number | string | undefined | SendList | SendObject} Sendable */
/** An object sent as JSON. @typedef {{readonly [member: string]: Sendable}} SendObject */
/** A list sent as JSON. @typedef {Sendable[]} SendList */
/** A query's parameters, each sent as its text. @typedef {{readonly [name: string]: Json | undefined}} QueryArgs */
/** The headers a caller's acts carry: a signed-in member's bearer, or none. @typedef {{readonly authorization?: string}} Auth */
/** A signed-in member's headers. @typedef {{authorization: string}} SignedIn */
/** A member who may create projects and publish, as `ownerOf` makes one: her headers and her password. @typedef {{auth: SignedIn, password: string}} Owner */
/** How a scripted file is served: bytes a second (null: at once), with its Content-Length or without, its type, and its
 *  content-disposition. @typedef {{rate?: number | null, length?: boolean, type?: string, disposition?: string | null}} ServeOptions */
/** A file the network serves, by its last path segment. @typedef {{bytes: Uint8Array, rate: number | null, length: boolean, type: string, disposition: string | null}} Served */
/** What a screen's act sends: the query's parameters and, for a POST, its JSON body. @typedef {{query?: QueryArgs, body?: Sendable}} CallArgs */
/**
 * The screens' kit `cs` over the real plane, as far as the kit makes it: the clock, the digest, and an act's call (a GET
 * with no body, else a POST), answering the door's JSON.
 * @typedef {Object} ScreenCall
 * @property {() => number} now
 * @property {(s: string | Uint8Array) => Promise<string>} digest
 * @property {(op: string, args?: CallArgs) => Promise<Json>} call
 */
/** A POST's answer: its status, its JSON body, and its headers. @typedef {{status: number, body: Json, headers: MfHeaders}} Posted */
/** An `acquire`'s answer: the ms it took, its status, and its JSON body. @typedef {{ms: number, status: number, body: Json}} Acquired */
/** An Ed25519 SSH key: its private key, its raw public key, and the public key as an SSH blob in base64. @typedef {{priv: CryptoKey, raw: Uint8Array, keyB64: string}} SshKey */
/** What `preparedEdition` is asked: whether the document is vouched for, whether the edition is prepared, and whether the
 *  document is first revised under an unnamed snap key (G60). @typedef {{vouch: boolean, prepare?: boolean, spoil?: boolean}} EditionOptions */
/**
 * An owner's chain to a case edition: her headers, password and screen kit, her project, the question she opened, the
 * document she filed, the case draft's id, and the prepared edition (null where it was not prepared).
 * @typedef {Object} Edition
 * @property {SignedIn} auth
 * @property {string} password
 * @property {ScreenCall} cs
 * @property {string} project
 * @property {string} question
 * @property {string} bundle
 * @property {string} draft
 * @property {Json} prepared
 */
/** The Sign step's sitting: the `caseratify` answer, and the case document it signed. @typedef {{res: Posted, doc: Json}} Sitting */
/** An answer as `gateLine` prints it. @typedef {{readonly status: number, readonly body: unknown}} GateAnswer */
/** The network's answer to the plane's outbound fetch. @typedef {(req: MfRequest) => MfResponse | Response | Promise<MfResponse | Response>} Outbound */
/** A service binding: a worker by name, or a fetch answered in the test. @typedef {string | Outbound} ServiceBinding */
/**
 * What `makeKit` is given: the tag that makes its names its own, whether the counting door runs, further bindings, the
 * network (the kit's scripted files when none), service bindings, and other workers hosted beside the plane.
 * @typedef {Object} KitOptions
 * @property {string} [tag]
 * @property {boolean} [counting]
 * @property {{readonly [name: string]: string}} [bindings]
 * @property {Outbound | null} [outbound]
 * @property {{readonly [binding: string]: ServiceBinding} | null} [serviceBindings]
 * @property {WorkerOptions[] | null} [workers]
 */
/**
 * The kit: the Miniflare plane (`mf`, its options, and `plane(url, init)`, a fetch of it), the founder's token and
 * password, and the helpers the through-the-door tests share.
 * @typedef {Object} Kit
 * @property {Miniflare} mf
 * @property {WorkerOptions} OPTIONS
 * @property {(url: string, init?: MfRequestInit) => Promise<MfResponse>} plane
 * @property {string} ADM
 * @property {string} PASSWORD
 * @property {() => Promise<SignedIn>} founder
 * @property {(handle: string, role?: string, capabilities?: string[] | null) => Promise<SignedIn>} person
 * @property {(auth: Auth) => ScreenCall} screenCall
 * @property {(auth: Auth, query: QueryArgs) => Promise<Json>} get
 * @property {(auth: Auth, op: string, body: Sendable, query?: QueryArgs) => Promise<Posted>} post
 * @property {<T>(fn: () => Promise<T>, ms: number, every?: number) => Promise<T>} until
 * @property {(ms: number) => Promise<void>} later
 * @property {(b: string | Uint8Array) => string} sha
 * @property {(t: string) => Uint8Array} te
 * @property {(name: string, bytes: Uint8Array, options?: ServeOptions) => void} serve
 * @property {(bytes: Uint8Array, rate: number) => ReadableStream} slowBody
 * @property {Map<string, Served>} upstream
 * @property {(words: string, bytes: number) => Uint8Array} pdfOf
 * @property {(auth: Auth, body: Sendable) => Promise<Acquired>} acquire
 * @property {(auth: Auth, title: string) => Promise<string>} projectOf
 * @property {(handle: string) => Promise<Owner>} ownerOf
 * @property {(auth: Auth, project: string, question: string) => Promise<string>} questionOf
 * @property {(handle: string, tag: string, options: EditionOptions) => Promise<Edition>} preparedEdition
 * @property {(e: Edition) => Promise<Sitting>} sitAndSign
 * @property {(res: GateAnswer) => string} gateLine
 * @property {(cs: ScreenCall, bundle: string, size: number) => Promise<void>} reviseUnnamed
 * @property {(ids: string[]) => Promise<void>} profileSet
 * @property {(answer: Json) => JsonObject} signStepOf
 * @property {(e: Edition, options: {tied: boolean}) => Promise<Json>} ceremonyPreflight
 * @property {() => Promise<SshKey>} newKey
 * @property {(key: SshKey, message: string, namespace: string) => Promise<string>} signText
 * @property {(a: Json) => Json} R
 * @property {number} MB
 */

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
/** @type {number} */
export const MB = 1024 * 1024;
/** @type {string} */
export const BIAS = "This group holds that contracts should be adopted in public session.";

/** A member of a JSON value as a plain read gives it: an object's own member, and none of a text, number, flag or list
 *  (a list's members are read through `listOf`); a read of null or nothing throws, as a plain read does.
 *  @param {Json | undefined} v @param {string} k @returns {Json | undefined} */
export function at(v, k) {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${k}')`);
  return typeof v === "object" && !Array.isArray(v) ? v[k] : undefined;
}
/** A JSON value read as the object a test relies on it being. @param {Json | undefined} v @returns {JsonObject} */
export function obj(v) {
  assert.ok(v !== null && typeof v === "object" && !Array.isArray(v), `an object: ${JSON.stringify(v)}`);
  return v;
}
/** A JSON value read as the list a test relies on it being. @param {Json | undefined} v @returns {JsonList} */
export function listOf(v) {
  assert.ok(Array.isArray(v), `a list: ${JSON.stringify(v)}`);
  return v;
}
/** A JSON value read as the text a test relies on it being. @param {Json | undefined} v @returns {string} */
export function str(v) {
  assert.ok(typeof v === "string", `a text: ${JSON.stringify(v)}`);
  return v;
}
/** The door's own answer (R2, case 6: this module's own channel), read as the JSON it writes.
 *  @param {{json: () => Promise<unknown>}} res @returns {Promise<Json>} */
export const answerOf = async (res) => /** @type {Json} the door's own answer, JSON as it writes it */ (await res.json());
/** A query's text, each parameter's value as its text (as `URLSearchParams` takes a record). @param {QueryArgs} query @returns {URLSearchParams} */
const queryOf = (query) => new URLSearchParams(Object.fromEntries(Object.entries(query).map(([k, v]) => [k, String(v)])));

/** @param {KitOptions} [options] @returns {Kit} */
export function makeKit({ tag = "r8kit", counting = false, bindings = {}, outbound = null, serviceBindings = null, workers = null } = {}) {
  const ADM = `adm-${tag}-0123456789abcdef`, PASSWORD = `the founder's long password, ${tag}`, ORIGIN = "https://group.example";
  /** @param {string | Uint8Array} b @returns {string} */
  const sha = (b) => createHash("sha256").update(b).digest("hex");
  /** @param {number} ms @returns {Promise<void>} */
  const later = (ms) => new Promise((r) => setTimeout(r, ms));
  /** @param {string} t @returns {Uint8Array} */
  const te = (t) => new TextEncoder().encode(t);
  /* the network: a file by its last path segment, served at once or throttled, with its Content-Length or without */
  /** @type {Map<string, Served>} */
  const upstream = new Map();
  /** @param {string} name @param {Uint8Array} bytes @param {ServeOptions} [options] */
  function serve(name, bytes, { rate = null, length = true, type = "application/pdf", disposition = null } = {}) { upstream.set(name, { bytes, rate, length, type, disposition }); }
  /** @param {Uint8Array} bytes @param {number} rate @returns {ReadableStream} */
  function slowBody(bytes, rate) {
    const chunk = 64 * 1024;
    let at = 0;
    return new ReadableStream({
      /** @param {ReadableStreamDefaultController<Uint8Array>} c */
      async pull(c) {
        if (at >= bytes.length) { c.close(); return; }
        const end = Math.min(at + chunk, bytes.length);
        c.enqueue(bytes.subarray(at, end));
        at = end;
        await later((chunk / rate) * 1000);
      },
    }, new CountQueuingStrategy({ highWaterMark: 0 }));
  }
  /** @type {SignedIn | null} */
  let founderOnce = null;
  /** @returns {Promise<SignedIn>} */
  async function founder() {
    if (founderOnce) return founderOnce;
    await (await plane("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) })).arrayBuffer();
    const signed = await answerOf(await plane("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) }));
    assert.equal(at(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
    return (founderOnce = { authorization: `Bearer ${at(at(signed, "result"), "token")}` });
  }
  /* a member made as the screens make one: the founder invites (`memberadd`), the person enrols with the invitation, then signs in */
  /** @type {Map<string, SignedIn>} */
  const people = new Map();
  /** @param {string} handle @param {string} [role] @param {string[] | null} [capabilities] @returns {Promise<SignedIn>} */
  async function person(handle, role = "member", capabilities = null) {
    const had = people.get(handle);
    if (had) return had;
    const adm = await founder();
    /* making an administrator is "changing administrators", which asks for the password again (C-29.42): the founder
       gives it first, as the screens do (`reauth`) */
    if (role === "admin") {
      const ra = await answerOf(await plane("/api/?op=reauth", { method: "POST", headers: { ...adm, "content-type": "application/json" }, body: JSON.stringify({ password: PASSWORD }) }));
      assert.equal(at(ra, "ok"), true, "the founder's password again: " + JSON.stringify(ra).slice(0, 300));
    }
    const added = await answerOf(await plane("/api/?op=memberadd", { method: "POST", headers: { ...adm, "content-type": "application/json" },
      body: JSON.stringify({ memberId: handle, cover: `cover of ${handle}`, role, capabilities }) }));
    const result = at(added, "result");
    const invite = result && (at(result, "invite") || (at(result, "invitation") && at(at(result, "invitation"), "invite")));
    assert.ok(invite, "an invitation: " + JSON.stringify(added).slice(0, 400));
    const pw = `${handle}-long-passphrase-r7`;
    const enrolled = await answerOf(await plane("/api/?op=enroll", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ invite, handle, password: pw }) }));
    assert.equal(at(enrolled, "ok"), true, "enrolled: " + JSON.stringify(enrolled).slice(0, 400));
    const signed = await answerOf(await plane("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ handle, password: pw, device: "own" }) }));
    assert.equal(at(signed, "ok"), true, "signed in: " + JSON.stringify(signed).slice(0, 400));
    const auth = { authorization: `Bearer ${at(at(signed, "result"), "token")}` };
    people.set(handle, auth);
    return auth;
  }
  /** @param {Auth} auth @returns {ScreenCall} */
  const screenCall = (auth) => ({ now: () => Date.now(), digest: async (s) => createHash("sha256").update(s).digest("hex"),
    call: async (op, { query = {}, body } = {}) => answerOf(await plane(`/api/?${queryOf({ op, ...query })}`, { method: body === undefined ? "GET" : "POST",
      headers: { ...auth, "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })) });
  /** @param {Auth} auth @param {QueryArgs} query @returns {Promise<Json>} */
  const get = async (auth, query) => answerOf(await plane(`/api/?${queryOf(query)}`, { headers: auth }));
  /** @param {Auth} auth @param {string} op @param {Sendable} body @param {QueryArgs} [query] @returns {Promise<Posted>} */
  const post = async (auth, op, body, query = {}) => {
    const res = await plane(`/api/?${queryOf({ op, ...query })}`, { method: "POST", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify(body) });
    return { status: res.status, body: await answerOf(res), headers: res.headers };
  };
  /** @template T @param {() => Promise<T>} fn @param {number} ms @param {number} [every] @returns {Promise<T>} */
  async function until(fn, ms, every = 3000) {
    const end = Date.now() + ms;
    let v = await fn();
    while (Date.now() < end && !v) { await later(every); v = await fn(); }
    return v;
  }
  /* a PDF of `bytes` bytes whose one page of text says `words`, filled out by a stream no page names */
  /** @param {string} words @param {number} bytes @returns {Uint8Array} */
  function pdfOf(words, bytes) {
    const pad = new Uint8Array(Math.max(0, bytes - 1500));
    let x = 0x9e3779b9;
    for (let i = 0; i < pad.length; i++) { x = (x * 1664525 + 1013904223) >>> 0; pad[i] = 0x41 + ((x >>> 24) % 26); }
    /** @param {number} n @param {string} dict @param {Uint8Array} data @returns {Uint8Array[]} */
    const stream = (n, dict, data) => [te(`${n} 0 obj\n<< ${dict} /Length ${data.length} >>\nstream\n`), data, te("\nendstream\nendobj\n")];
    /** @param {number} n @param {string} body @returns {Uint8Array[]} */
    const plain = (n, body) => [te(`${n} 0 obj\n${body}\nendobj\n`)];
    const toUni = "/CIDInit /ProcSet findresource begin 1 begincodespacerange <00> <FF> endcodespacerange 1 beginbfrange <20> <7E> <0020> endbfrange end";
    const parts = [te("%PDF-1.7\n"), ...plain(1, "<< /Type /Catalog /Pages 2 0 R >>"), ...plain(2, "<< /Type /Pages /Kids [100 0 R] /Count 1 >>"),
      ...plain(10, `<< /Type /Font /Subtype /TrueType /BaseFont /Plain /FirstChar 32 /Widths [${Array(95).fill(500).join(" ")}] /ToUnicode 11 0 R >>`), ...stream(11, "", te(toUni)),
      ...plain(100, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 10 0 R >> >> /Contents 101 0 R >>"),
      ...stream(101, "", te(`BT /F1 12 Tf 72 700 Td (${words}) Tj ET`)), ...stream(500, "", pad), te("trailer\n<< /Root 1 0 R >>\n%%EOF\n")];
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }
  /** @param {Auth} auth @param {Sendable} body @returns {Promise<Acquired>} */
  const acquire = async (auth, body) => {
    const t = Date.now();
    const res = await plane("/api/?op=acquire", { method: "POST", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify(body) });
    return { ms: Date.now() - t, status: res.status, body: await answerOf(res) };
  };
  /** @param {Auth} auth @param {string} title @returns {Promise<string>} */
  async function projectOf(auth, title) {
    const cs = screenCall(auth);
    const iso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    const made = await cs.call("promote", { body: { base: null, snapKey: iso.replace(/[-:]/g, "") + "_00c0ffee", meta: { object_type: "project", title, current_state: "forming", created: iso, last_updated: iso },
      files: [{ path: "bundle.md", text: `---\nobject_type: project\ntitle: "${title}"\nobjective: "${title}"\ncurrent_state: forming\ncreated: "${iso}"\nlast_updated: "${iso}"\n---\n\n## Session Log\n\n### Session ${iso} | Formation | interactive\nTrigger: the seam test\nChanges: created.\n` }], register: [], visibility: "hidden" } });
    const result = at(made, "result");
    const id = (result && at(result, "bundleId")) || at(made, "bundleId");
    assert.ok(id, "the project is made: " + JSON.stringify(made).slice(0, 300));
    return str(id);
  }
  /* ---- the owner's chain: project, upload, vouch, question, citation, conclusion, case edition ---- */

  /* a member who may create projects and publish (the vocabulary the whoami lists), made as `person` makes one */
  /** @type {Map<string, Owner>} */
  const owners = new Map();
  /** @param {string} handle @returns {Promise<Owner>} */
  async function ownerOf(handle) {
    const had = owners.get(handle);
    if (had) return had;
    const adm = await founder();
    const added = await post(adm, "memberadd", { memberId: handle, cover: `cover of ${handle}`, role: "member", capabilities: ["contribute", "publish", "create_projects"] });
    const result = at(added.body, "result");
    const invite = result && (at(result, "invite") || (at(result, "invitation") && at(at(result, "invitation"), "invite")));
    assert.ok(invite, "an invitation: " + JSON.stringify(added.body).slice(0, 400));
    const pw = `${handle}-long-passphrase-r7`;
    const enrolled = await post({}, "enroll", { invite, handle, password: pw });
    assert.equal(at(enrolled.body, "ok"), true, "enrolled: " + JSON.stringify(enrolled.body).slice(0, 400));
    const signed = await post({}, "login", { handle, password: pw, device: "own" });
    assert.equal(at(signed.body, "ok"), true, "signed in: " + JSON.stringify(signed.body).slice(0, 400));
    const auth = { authorization: `Bearer ${at(at(signed.body, "result"), "token")}` };
    const owner = { auth, password: pw };
    owners.set(handle, owner);
    return owner;
  }
  /* an Ed25519 SSH signer (PROTOCOL.sshsig), as the signer kit signs a sitting; as test/m/ratification/fixture.mjs makes one */
  /** @param {...Uint8Array} parts @returns {Uint8Array} */
  const u8 = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
  /** @param {number} n @returns {Uint8Array} */
  const u32 = (n) => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  /** @param {string | Uint8Array} v @returns {Uint8Array} */
  const sstr = (v) => { const b = typeof v === "string" ? te(v) : v; return u8(u32(b.length), b); };
  /** @param {Uint8Array} blob @returns {string} */
  const armor = (blob) => `-----BEGIN SSH SIGNATURE-----\n${Buffer.from(blob).toString("base64").replace(/(.{70})/g, "$1\n")}\n-----END SSH SIGNATURE-----\n`;
  /** @returns {Promise<SshKey>} */
  async function newKey() {
    const kp = await webcrypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
    const raw = new Uint8Array(await webcrypto.subtle.exportKey("raw", kp.publicKey));
    return { priv: kp.privateKey, raw, keyB64: Buffer.from(u8(sstr("ssh-ed25519"), sstr(raw))).toString("base64") };
  }
  /** @param {SshKey} key @param {string} message @param {string} namespace @returns {Promise<string>} */
  async function signText(key, message, namespace) {
    const h = new Uint8Array(await webcrypto.subtle.digest("SHA-512", te(message)));
    const sig = new Uint8Array(await webcrypto.subtle.sign("Ed25519", key.priv, u8(te("SSHSIG"), sstr(namespace), sstr(new Uint8Array(0)), sstr("sha512"), sstr(h))));
    return armor(u8(te("SSHSIG"), u32(1), sstr(u8(sstr("ssh-ed25519"), sstr(key.raw))), sstr(namespace), sstr(new Uint8Array(0)), sstr("sha512"), sstr(u8(sstr("ssh-ed25519"), sstr(sig)))));
  }
  /** An act's answer: its `result` where it has one, else the answer itself. @param {Json} a @returns {Json} */
  const R = (a) => (a !== null && typeof a === "object" && !Array.isArray(a) && a.result !== undefined ? a.result : a);

  /* "Open a question" on the project page: `allocid`, `promote` of the inquiry document, then `drawquestion` (src/screens-inquiry/project.mjs `promote`) */
  /** @param {Auth} auth @param {string} project @param {string} question @returns {Promise<string>} */
  async function questionOf(auth, project, question) {
    const cs = screenCall(auth);
    const title = question.replace(/\s+/g, " ").slice(0, 120);
    const now = new Date().toISOString().split(".")[0] + "Z";
    const a = R(await cs.call("allocid", { query: { prefix: "INQ", year: String(new Date().getUTCFullYear()) } }));
    assert.ok(a && at(a, "id"), "an id: " + JSON.stringify(a));
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-+$/, "");
    const id = String(at(a, "id")) + (slug ? "-" + slug : "");
    const lines = ["---", "id: " + id, "object_type: inquiry", "schema: inquiry@1", "title: " + JSON.stringify(title), "current_state: open", "prior_state: null",
      "created: " + now, "last_updated: " + now, "project: " + project, "produced_by:", "  mode: assisted", "  capability_tier: session", "references: []", "state_history: []",
      "annotations_open: 0", "reeval_pending:", "  flag: false", "  since: null", "  source: null", "visuals: []", "surfaced_by: human", "recheck_triggers:",
      "  - text: " + JSON.stringify(word("file.recheck.revisit")), "    description: " + JSON.stringify(word("file.recheck.none")), "---", ""];
    ["## Question", word("conformance.rests"), "## Conclusion", word("conformance.falsify"), "## Session Log", "## Review Notes"].forEach((h, i) => { lines.push(h, ""); if (i === 0) lines.push(question, ""); });
    const stamp = now.replace(/[-:]/g, "") + "_" + Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, "0");
    const p = await cs.call("promote", { body: { bundleId: id, base: null, snapKey: stamp, meta: { object_type: "inquiry", title, current_state: "open", created: now, last_updated: now }, files: [{ path: "bundle.md", text: lines.join("\n") }] } });
    assert.ok(at(p, "ok") !== false && at(R(p), "ok") !== false, "the question is filed: " + JSON.stringify(p).slice(0, 400));
    const d = await cs.call("drawquestion", { query: { project, inquiry: id, note: "" } });
    assert.ok(at(d, "ok") !== false && at(R(d), "ok") !== false, "the project draws on it: " + JSON.stringify(d).slice(0, 400));
    return id;
  }

  /* the owner's own chain to a prepared case edition: a text uploaded and filed in her project, vouched or not, one sentence of it cited in a question she opened and
     concluded, the case drafted in the editor and prepared by the ceremony's `publish` (src/screens-publish/case-editor.mjs, ceremony.mjs) */
  const BIAS = "This group holds that contracts should be adopted in public session.";
  /** @param {string} handle @param {string} tag @param {EditionOptions} options @returns {Promise<Edition>} */
  async function preparedEdition(handle, tag, { vouch, prepare = true, spoil = false }) {
    const { auth, password } = await ownerOf(handle);
    const cs = screenCall(auth);
    const project = await projectOf(auth, `Round seven ${tag} project`);
    /* a 356-byte text, two paragraphs, made distinct by the tag (its upload's own snapshot file is `snapshots/upload-<sha>`, dotless) */
    const first = "The clerk stamped the amended contract RECEIVED before the council voted on it.";
    const body = [first, `The minutes of the meeting were filed on Tuesday morning, and the register ${tag} was signed by the deputy clerk, the city attorney and the chair of the council.`];
    let text = body.join("\n\n");
    text += " ".repeat(Math.max(0, 356 - te(text).length));
    const bytes = te(text);
    const up = at(await answerOf(await plane(`/api/?op=captureupload&statement=${encodeURIComponent(tag)}&name=${encodeURIComponent(tag + "-minutes")}&type=text%2Fplain`, { method: "POST", headers: auth, body: bytes })), "result");
    assert.equal(at(up, "ok"), true, JSON.stringify(up).slice(0, 400));
    assert.equal(at(at(up, "document"), "file"), "snapshots/upload-" + sha(bytes), "the upload's own snapshot file is dotless");
    const filed = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: at(up, "document"), title: `${tag}-minutes`, locator: at(at(up, "document"), "locator"), project });
    assert.equal(filed.refused, undefined, JSON.stringify(filed).slice(0, 400));
    const bundle = "bundleId" in filed ? filed.bundleId : undefined;
    if (vouch) {
      /* the Document screen's "Confirm": `select` the document, then `release` with the handle, her acknowledgment and her mitigation (document.mjs `release`) */
      const sel = R(await cs.call("select", { body: { ids: [bundle] } }));
      assert.ok(sel && at(sel, "handle"), "a selection: " + JSON.stringify(sel).slice(0, 300));
      const rel = await cs.call("release", { query: { handle: at(sel, "handle"), acknowledgment: "I checked this file is the minutes as filed.", mitigation: "Nothing in it names a private person." } });
      assert.ok(at(rel, "ok") !== false && at(R(rel), "ok") !== false && listOf(at(R(rel), "released")).includes(bundle), "vouched: " + JSON.stringify(rel).slice(0, 400));
    }
    if (spoil) await reviseUnnamed(cs, bundle, bytes.length);
    const question = await questionOf(auth, project, "Did the clerk stamp the contract before the vote?");
    /* Find in this document (a term), then "Cite in the question" the one sentence found (document.mjs `cite`: project = the question, role, found) */
    const found = R(await cs.call("findin", { body: { scope: { capture: sha(bytes) }, kinds: ["term"], term: "stamped the amended contract" } }));
    const item = listOf(at(listOf(at(found, "kinds"))[0], "items"))[0];
    assert.equal(at(item, "words"), first, "one sentence of the document is found: " + JSON.stringify(item).slice(0, 300));
    const cited = R(await cs.call("cite", { body: { project: question, role: "supports", found: item } }));
    assert.deepEqual(at(cited, "cited"), [bundle], "the question rests on the document: " + JSON.stringify(cited).slice(0, 300));
    const concl = R(await cs.call("conclude", { query: { target: question, project, reading: "The clerk stamped the contract before the vote.",
      falsifier: "A received-log showing a later stamp would overturn this.", reason: "The minutes say so." } }));
    assert.equal(at(concl, "ok"), true, "concluded: " + JSON.stringify(concl).slice(0, 400));
    /* the case editor's "Prepare the draft", then the ceremony's Ties step: `publish` with `tieAttested` */
    const draft = R(await cs.call("casedraft", { body: { project, targets: [question], scope: "Whether the contract was stamped before the vote, on the documents in hand.",
      statement: "This case covers the stamp only; it leaves out the later amendments.", subjectPosition: "sought_and_answered",
      subjectJustification: "We put the question to the Clerk and printed the answer.", roles: { [question]: "load_bearing" }, excluded: [] } }));
    assert.ok(at(draft, "draftId"), "a draft: " + JSON.stringify(draft).slice(0, 300));
    const draftId = str(at(draft, "draftId"));
    if (!prepare) return { auth, password, cs, project, question, bundle, draft: draftId, prepared: null };
    const prepared = R(await cs.call("publish", { body: { draft: draftId, project, tieAttested: true, biasAcknowledgement: BIAS } }));
    assert.equal(at(prepared, "ok"), true, "the edition is prepared: " + JSON.stringify(prepared).slice(0, 600));
    return { auth, password, cs, project, question, bundle, draft: draftId, prepared };
  }

  /* the Sign step's sitting, as the ceremony's `caseratify` send makes it: `casedocument`, the sitting list (`PARTS.sitting`), one signature a statement by her own key */
  /** @param {Edition} e */
  async function sitAndSign(e) {
    const { cs, prepared: p } = e;
    const key = await newKey();
    const reg = R(await cs.call("signerregisterown", { body: { keyB64: key.keyB64 } }));
    assert.equal(at(reg, "ok"), true, "her signing key is registered: " + JSON.stringify(reg).slice(0, 300));
    const doc = R(await cs.call("casedocument", { query: { case: at(p, "caseId"), edition: String(at(p, "edition")) } }));
    const list = PARTS.sitting(doc, { findings: listOf(at(p, "findings")).map((f) => ({ target: at(f, "target"), bundleSha: at(f, "bundleSha") })) });
    assert.ok(list && list.length >= 2, "a sitting: " + JSON.stringify(doc).slice(0, 300));
    /** @type {string[]} */
    const sigs = [];
    for (const x of list) sigs.push(await signText(key, x.text, x.namespace));
    /* the password again, as the ceremony asks it before a signature */
    const ra = R(await cs.call("reauth", { body: { password: e.password } }));
    assert.equal(at(ra, "ok"), true, "re-authenticated: " + JSON.stringify(ra).slice(0, 200));
    const res = await post(e.auth, "caseratify", { caseId: at(p, "caseId"), edition: Number(at(p, "edition")), expectedSha: at(doc, "doc_sha"), sig: sigs[0],
      members: list.slice(1).map((x, i) => ({ id: x.id, sha: x.sha, signature: sigs[i + 1] })) });
    return { res, list, doc };
  }
  /** @param {GateAnswer} res @returns {string} */
  const gateLine = (res) => `${res.status} ${JSON.stringify(res.body).slice(0, 700)}`;

  /* G60: a member's own revision of her filed document under a snap key the history cannot name (a promotion's `snapKey` is any non-blank string; the history
     files it writes are named by it, and C-12.2 maps each back to a manifest entry by the stamp's shape). The record keeps it; the case gate, which reads each
     cited member's image at signing, finds it. The revision carries the document's stored bytes by their address, as the screens carry them. */
  /** @param {ScreenCall} cs @param {string} bundle @param {number} size @returns {Promise<void>} */
  async function reviseUnnamed(cs, bundle, size) {
    const img = obj(R(await cs.call("image", { query: { id: bundle } })));
    const row = listOf(R(await cs.call("list", {}))).find((b) => at(b, "bundle_id") === bundle);
    assert.ok(row && at(row, "bundle_sha"), "the document's head: " + JSON.stringify(row));
    const files = Object.keys(img).filter((k) => !k.startsWith("_history/")).map((path) => ({ path,
      ...(path === "bundle.md" ? { text: String(img[path]) + "\n" } : path.startsWith("snapshots/upload-") ? { blobSha: path.slice(17), sha256: path.slice(17), bytes: size } : { text: img[path] }) }));
    const done = R(await cs.call("promote", { body: { bundleId: bundle, base: at(row, "bundle_sha"), snapKey: "not-a-stamp", meta: { object_type: "information" }, files } }));
    assert.equal(at(done, "ok"), true, "the revision is kept: " + JSON.stringify(done).slice(0, 400));
  }
  /* the instance's active profiles, set the way instance setup sets them (`profilesset`, the administrator's act) */
  /** @param {string[]} ids @returns {Promise<void>} */
  async function profileSet(ids) {
    const set = await post(await founder(), "profilesset", { profiles: ids });
    assert.equal(at(R(set.body), "ok"), true, "the profile is chosen: " + JSON.stringify(set.body).slice(0, 300));
  }
  /* what the ceremony's Sign step reads: `publishpreflight`'s step that carries `publish_at` (ceremony.mjs `stepWith("publish_at")`) */
  /** @param {Json} x @returns {x is JsonObject} */
  const carriesPublishAt = (x) => x !== null && typeof x === "object" && !Array.isArray(x) && "publish_at" in x;
  /** @param {Json} answer @returns {JsonObject} */
  const signStepOf = (answer) => listOf(at(R(answer), "steps") || []).find(carriesPublishAt) || {};

  /* the Sign step's pre-flight body as the ceremony builds it (ceremony.mjs: `P.caseArgs(copy, draft)` from the draft's `reviewcopy`, the declared bias the member attested, and
     `tieAttested: true` once the Ties step is confirmed, that is once the edition is prepared) */
  /** @param {Edition} e @param {{tied: boolean}} options @returns {Promise<Json>} */
  async function ceremonyPreflight(e, { tied }) {
    const copy = R(await e.cs.call("reviewcopy", { query: { draft: e.draft } }));
    assert.ok(copy && at(copy, "case"), "the draft's copy: " + JSON.stringify(copy).slice(0, 300));
    const body = Object.assign({}, PARTS.caseArgs(copy, e.draft), { biasAcknowledgement: BIAS }, tied ? { tieAttested: true } : {});
    return e.cs.call("publishpreflight", { body });
  }
  const entry = counting ? wrapScript() : { scriptPath: SRC, script: readFileSync(SRC, "utf8") };
  /** @type {WorkerOptions} */
  const OPTIONS = {
    modules: true, modulesRoot: "/", ...entry,
    modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
    compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
    durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
    bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: `mem-${tag}-0123456789abcdef`, PROBE_TOKEN: `prb-${tag}-0123456789abcdef`, VERSION: "4.8.0",
                INSTANCE_NAME: `${tag}-town`, GOVERNOR_APPETITE_PER_MIN: "600000", GOVERNOR_SUBRESOURCE_STAGGER_MS: "0", ...bindings },
    ...(serviceBindings ? { serviceBindings } : {}),
    outboundService: outbound ?? ((req) => {
      const name = new URL(req.url).pathname.split("/").pop();
      const f = name === undefined ? undefined : upstream.get(name);
      if (!f) return new Response("not scripted", { status: 404 });
      const headers = { "content-type": f.type, ...(f.disposition ? { "content-disposition": f.disposition } : {}), ...(f.length ? { "content-length": String(f.bytes.length) } : {}) };
      return new Response(f.rate ? slowBody(f.bytes, f.rate) : f.bytes, { headers });
    }),
  };
  /* `workers`: other workers hosted beside the plane under the one Miniflare (a fleet member from its committed bundle, bound by name in `serviceBindings`) */
  const mf = new Miniflare(workers ? { workers: [{ name: "plane", ...OPTIONS }, ...workers] } : OPTIONS);
  /** @param {string} url @param {MfRequestInit} [init] @returns {Promise<MfResponse>} */
  const plane = (url, init = {}) => mf.dispatchFetch(new URL(url, ORIGIN).href, init);
  return { mf, OPTIONS, plane, ADM, PASSWORD, founder, person, screenCall, get, post, until, later, sha, te, serve, slowBody, upstream, pdfOf, acquire, projectOf, ownerOf, questionOf,
           preparedEdition, sitAndSign, gateLine, reviseUnnamed, profileSet, signStepOf, ceremonyPreflight, newKey, signText, R, MB };
}
