/* screens-entry's tests at the module's interface: its `SCREENS` (interface-shell R21) driven through a stand-in of the
   shell's kit `cs` as interface-shell R21, R27 and R46 state it, over a fake plane that records every request with its
   op, query, body and whether it carried the session. `open(id, …)` draws a screen with its reads answered from a table
   (an answer, a refusal `{ok: false, code}`, `"none"` for no answer, `"pending"`), `press(op, …)` fills fields and runs
   the act as the shell runs it (`send`, the request, `refusals` or `done`, the re-reads), and `tree`/`text` read what
   was drawn. The words are the shell's: `WORD_ROWS` (interface-shell R5), this module holding none of its own (R21);
   `word` and `hasWord` are `setup-words`' (its R11, R12), which the tests read keys through, never English.
   The real page's frame (no header, no rail, the fragment taken from the address) is tested over the shell's harness
   in `page.test.mjs`.
   The plane behind a screen is `store-request`'s `storeWorld()` (K5054, op-tables §5.3): `open(id, {world, as})` sends every read
   and act through the world's door (R17), as the signed-in member `as` (R16) or as nobody, and the screen is shown what the real
   store answers; a test makes the state it needs by real acts (`act`). `table` holds only what the world cannot say: a read that is
   pending (`"pending"`), unanswered (`"none"`) or refused with no code of its own (`{ ok: false }`), the faults the harness owns. */
import { WORD_ROWS, word, hasWord } from "../../../src/setup-words/index.mjs";
import { OPS, SESSION_OPS, NEEDS } from "../../../src/op-declarations/index.mjs";
import { SCREENS, SCREEN_WORDS } from "../../../src/screens-entry/index.mjs";
import { toSource } from "../../../src/interface-shell/index.mjs";
import { storeWorld } from "../store-request/fixtures.mjs";
import { scanner } from "../file-safety/fixture.mjs";
export { SCREENS, SCREEN_WORDS, word, hasWord };
/* ---- The kinds this kit states, for every test file of the module: the stand-in's own (its kit, its view, its fault table and
   its records), written out here. What a screen hands the stand-in and what the plane answers are interface-shell's and
   store-request's kinds: they are left unstated until those modules state them. ---- */

/**
 * An element of the drawn HTML as `html` reads it: its tag (lower case; `#root` for the tree's root), its attributes by name
 * (each unescaped), its children in order, and the element it is in (none for the root).
 * @typedef {Object} HtmlElement
 * @property {string} tag
 * @property {{[name: string]: string}} attrs
 * @property {HtmlNode[]} children
 * @property {HtmlElement} [parent]
 * @property {undefined} [text] an element holds no text of its own
 */
/**
 * A run of text in the drawn HTML (unescaped), and the element it is in.
 * @typedef {Object} HtmlText
 * @property {string} text
 * @property {HtmlElement} parent
 * @property {undefined} [tag] text has no tag
 */
/** An element or a run of text. @typedef {HtmlElement | HtmlText} HtmlNode */
/** A word's fill as the stand-in's `w` takes it: text, escaped, or HTML already made (`{html}`). @typedef {string | {html: string}} Fill */
/** Each fill by its placeholder's name, as the stand-in's `w` takes them; one left undefined is drawn empty. @typedef {{[name: string]: Fill | undefined}} Fills */
/** What a field holds, as a test fills it or the stand-in reads it from the drawing: its text, a box's or radio's state, or none (a field filled with nothing is read from the drawing). @typedef {string | boolean | null | undefined} FieldValue */
/**
 * An answer a test's table gives an op in place of the world: a refusal `{ok: false, code}` (the code may be left out, or a
 * `reason` given in its place), or an envelope `{ok, result}`.
 * @typedef {{ok?: boolean, code?: string, reason?: string, result?: Answer}} Answer
 */
/**
 * A fault a test's table answers an op with, in place of the world: `"none"` (no answer), `"pending"` (never answered), a
 * refusal `{ok: false, code}` (the code may be left out), or an answer.
 * @typedef {"none" | "pending" | null | Answer} Fault
 */
/** A request's parts as the stand-in and the tests send them: the JSON body and the address's query, either left out. @typedef {{body?: {[name: string]: unknown} | undefined, query?: {[name: string]: string} | undefined}} Asked */
/** A table's entry: a fault, or a function of the request's body and query giving one. @typedef {Fault | ((body: Asked["body"], query: {[name: string]: string}) => Fault)} FaultEntry */
/** The faults by op (`open`'s `table`). @typedef {{[op: string]: FaultEntry}} FaultTable */
/**
 * A request the plane refused, as the shell reads it: its code, and the refusal's own members.
 * @typedef {Object} AnsweredRefused
 * @property {"refused"} kind
 * @property {string} code
 * @property fields the refusal's own members, as the plane (store-request's world) or the table answered them
 */
/**
 * A request the plane answered, as the shell reads it: the result, `value`, and the envelope, `json`.
 * @typedef {Object} AnsweredOk
 * @property {"ok"} kind
 * @property value the result, as the plane (store-request's world) or the table answered it
 * @property json the envelope, as the plane answered it
 */
/**
 * How the plane answered a request, as the shell reads it: no answer (`silent`), `pending`, `refused` or `ok`.
 * @typedef {{kind: "silent"} | {kind: "pending"} | AnsweredRefused | AnsweredOk} Answered
 */
/**
 * One request the screen made, as the plane saw it.
 * @typedef {Object} SentRequest
 * @property {string} op
 * @property {{[name: string]: string}} query the address's query (`{}` for none)
 * @property body the body, as the screen sent it
 * @property {boolean} header whether it carried the session's token
 * @property {string | null} token the token it carried
 * @property {Answered | null} answer how the plane answered (null until it has)
 */
/**
 * A read as the stand-in records it (`readAll`): its state, the answer, and why it failed.
 * @typedef {Object} ReadRecord
 * @property {"loading" | "ok" | "empty" | "failed"} state
 * @property value the answer, as the plane answered it (null where none)
 * @property {{code: string | null, words: string} | null} refusal why it failed
 */
/** The reads' answers by name, as `readAll` writes them. @typedef {{[name: string]: ReadRecord}} Data */
/** The screen's page memory by name, as the stand-in's `set` writes it: whatever the screen keeps. @typedef {{[name: string]: unknown}} UiStore */
/** The session record's state, as a test gives it (`open`'s `session`). @typedef {{state?: string, handle?: string | null}} SessionGiven */
/** What the shell took from the address's fragment, as a test gives it (`open`'s `fragment`). @typedef {{boot?: string, reset?: string, invite?: string, join?: string}} FragmentGiven */
/**
 * The view the stand-in shell hands a screen: the reads' answers, the page memory, who is signed in as the shell reads it, the
 * session record, the fragment, the address's subject, the page's origin, and the shell's parts (none here).
 * @typedef {Object} ShellView
 * @property {Data} data
 * @property {UiStore} ui
 * @property me who is signed in, as the plane's `whoami` answered it (null for none)
 * @property {SessionGiven} session
 * @property {FragmentGiven} fragment
 * @property {string | null} subject
 * @property {string} origin
 * @property {{[part: string]: string}} parts
 */
/** How a session was handed to the shell (`cs.signin`'s options as given). @typedef {{device?: string, handle?: string, stay?: boolean}} SignInGiven */
/**
 * A session handed to the shell: the answer handed on, and the options given.
 * @typedef {Object} SignInHanded
 * @property answer the answer the screen handed on, as the plane answered it
 * @property {SignInGiven} opts
 */
/** A field's options, as the stand-in's `field` reads them. @typedef {{type?: string, help?: string, autocomplete?: string, value?: string, area?: boolean, rec?: boolean, fills?: Fills}} FieldGiven */
/** An act's options, as the stand-in's `act` reads them. @typedef {{tone?: string, label?: string, data?: {[name: string]: string}, fills?: Fills}} ActGiven */
/** A choice's option, as the stand-in's `choice` reads it: by key, `[value, key, fills]`, or record data, `{value, text}`. @typedef {[string, string, Fills?] | {value: string, text: string}} ChoiceGiven */
/** What a timer runs (`cs.later`): handed the stand-in's kit and view. @typedef {(cs: StandInKit, view: ShellView) => void | Promise<void>} TimerFn */
/**
 * The stand-in kit a screen is handed (the shell's `cs`, interface-shell R21, R27, R46, R47, as the stand-in answers it), and
 * what the stand-in adds (the shell's gate, `can`, and the page clock, `now`).
 * @typedef {Object} StandInKit
 * @property {(key: string | undefined, fills?: Fills) => string} w
 * @property {(s: string | number | boolean | null | undefined) => string} esc
 * @property {(iso: string | null | undefined) => string} date
 * @property me who is signed in, as the plane's `whoami` answered it
 * @property {(op: string) => boolean} can
 * @property {(id: string) => FieldValue} value
 * @property {(name: string, value: unknown) => void} set
 * @property {(id: string, value: FieldValue) => void} fill
 * @property {(screen: string, sub?: string) => void} go
 * @property {(ms: number, fn: TimerFn) => void} later
 * @property {() => number} now
 * @property {(op: string, req?: Asked) => Promise<AnsweredOk["json"]>} call answers what the plane answered
 * @property {(answer: SignInHanded["answer"], opts?: SignInGiven) => Promise<boolean>} signin
 * @property {(script: string, version: null, o: {joined: boolean}) => void} wizard
 * @property {(name: string, text: string, o?: {label?: string}) => string} save
 * @property {(text: string, o?: {label?: string}) => string} copy
 * @property {(o?: {label?: string}) => string} signout
 * @property {(r: ReadRecord | string | undefined, inner: (value: ReadRecord["value"]) => string, o?: {empty?: string}) => string} state
 * @property {(op: string, o?: ActGiven) => string} act
 * @property {(t?: string | null) => string} title
 * @property {(key: string, inner: string, o?: {fills?: Fills}) => string} sec
 * @property {(id: string, key: string, o?: FieldGiven) => string} field
 * @property {(id: string, key: string, options: ChoiceGiven[], o?: {value?: string}) => string} choice
 * @property {(id: string, key: string, options: [string, string, boolean][], o?: {radio?: boolean}) => string} checks
 */
/** A timer a screen set (`cs.later`): when it is due, and what it runs (none once run). @typedef {{at: number, fn: TimerFn | null}} Timer */
/** What was drawn beside a refused act: the key a screen refused with itself, or the plane's code, and the words drawn. @typedef {{key?: string, code?: string | undefined, text: string}} RefusedShown */
/** `press`'s options: the button's `data-*` to match, the fields to fill. @typedef {{data?: {[name: string]: string | number | boolean}, values?: {[id: string]: FieldValue}}} PressOptions */
/** `press`'s answer: the requests the act made, and whether it was refused. @typedef {{sent: SentRequest[], refused: boolean}} Pressed */
/**
 * `open`'s options.
 * @typedef {Object} OpenOptions
 * @property {FaultTable} [table] the faults only, by op
 * @property {SessionGiven} [session] the session record's state (`view.session`)
 * @property {FragmentGiven} [fragment] what the shell took from the address
 * @property [me] who is signed in, as `whoami` answers it (else read from the world as `as`)
 * @property {string | null} [subject] the address's subject
 * @property {unknown} [world] the plane behind the screen: store-request's world (its `storeWorld()`)
 * @property {{token: string | null} | null} [as] the member signed in: her token
 * @property {boolean} [page] the screen as the served page holds it (`served`)
 */
/**
 * A screen opened: what it was drawn from, what it asked and did, and what it drew.
 * @typedef {Object} Opened
 * @property spec the screen, as the module holds it
 * @property {SentRequest[]} requests every request, in order
 * @property {SignInHanded[]} signins each session handed to the shell
 * @property {string[]} gone each screen it went to (`screen/sub`)
 * @property {[string, null, {joined: boolean}][]} wizards each wizard started
 * @property {{name: string, text: string}[]} saves each file offered
 * @property {string[]} copies each text offered to copy
 * @property {Timer[]} timers
 * @property {number} now the page clock
 * @property {RefusedShown | null} refused the last act's refusal
 * @property {string | null} token the session's token
 * @property {ShellView} view
 * @property {{[id: string]: FieldValue}} fields what the fields hold (filled by a test or the screen)
 * @property {string} html the last drawing
 * @property {HtmlElement} tree the last drawing, read
 * @property {string} text the last drawing's text
 * @property {boolean} [notFound] a read of the subject was refused as not found
 * @property {(names: string[] | null) => Promise<void>} readAll the reads named (all for null) read again, and a redraw
 * @property {(op: string, o?: PressOptions) => Promise<Pressed>} press
 * @property {(ms: number) => Promise<void>} tick the page clock moved on
 * @property {() => string} drawn every drawing, joined
 */
/** A screen drawn in one of its states (`scenes`). @typedef {{label: string, id: string, o: Opened}} Scene */

/** A screen as the served page holds it (interface-shell R21, "self-contained"): every function by its own text, evaluated outside the
 *  module, so a name the module declares at its own scope is not there (a `ReferenceError` when the function runs, as in the page).
 *  @param spec the screen, as the module holds it */
export function served(spec) {
  /** @param {unknown} v */
  const back = (v) => {
    if (typeof v === "function") return (0, eval)("(" + toSource(v) + ")");
    if (Array.isArray(v)) {
      /** @type {readonly unknown[]} */
      const list = v;
      return list.map(back);
    }
    if (v && typeof v === "object") {
      /** @type {[string, unknown][]} */
      const pairs = Object.entries(v);
      return Object.fromEntries(pairs.map(([k, x]) => [k, back(x)]));
    }
    return v;
  };
  // the page's own text evaluated has no type: the screen it was made from is what it holds, a kind interface-shell states (listed)
  return back(spec);
}

/** A fresh world over the real store (store-request R16–R19): claimed by the founder, or unclaimed when a test walks the claim.
 *  `env` the platform's bindings the world is given.
 *  @param {{claimed?: boolean, env?: {[name: string]: unknown}}} [o]
 */
export const worldOf = ({ claimed = true, ...o } = {}) => storeWorld({ claimed, ...o });
/** The binding `FILE_SCANNER` as a platform double: file-safety's own scanner stand-in (its `fixture.mjs`, answering as `file-scanner`'s
 *  Provides state), reached by an address or a `Request` as a service binding is. `script` is that double's (`signatures`, `test`, ...). */
export function scannerBinding(script = {}) {
  const s = scanner(script);
  return {
    calls: s.calls,
    /**
     * @param {Request | string | URL} input
     * @param {{method?: string, headers?: Headers | {[name: string]: string} | readonly (readonly [string, string])[], body?: NodeBodyInit, signal?: AbortSignal, redirect?: string}} [init]
     */
    fetch: (input, init) => s.fetch(input instanceof Request ? input : new Request(input, init)),
  };
}
/** The sealing secret a team's keys are kept under (a binding of the platform, which a world is given when a test keeps a key). */
export const SEAL = "a-long-seal-secret-for-the-test-only";
/** A member made by the founder's real acts on a team the page itself claimed (a world's own `signIn` needs a team the world claimed): her
 *  `memberadd` (an administrator's, with the password asked again first), the invitation's `enroll` with a password of her own, then
 *  `login`. Answers `{handle, token, password}`.
 *  @param world store-request's world
 *  @param {{token: string | null} | null} founder
 *  @param {string} founderPassword
 *  @param {string} handle
 *  @param {{admin?: boolean}} [o] */
export async function enrol(world, founder, founderPassword, handle, { admin = false } = {}) {
  await act(world, founder, "reauth", { body: { password: founderPassword } });
  const added = await act(world, founder, "memberadd", { body: { memberId: handle, cover: `the world's member ${handle}`, ...(admin ? { role: "admin" } : {}) } });
  const password = `${handle}-world-passphrase`;
  await act(world, null, "enroll", { body: { invite: added.invite, handle, password } });
  const login = await act(world, null, "login", { body: { handle, password, device: "own" } });
  return { handle, token: login.token, password };
}

/** The founder's session on a team she claimed before the handle was asked (credentials R1: a claim with no handle holds none; she signs in as `admin`).
 *  @param {{env?: {[name: string]: unknown}, password?: string}} [o] */
export async function oldFounder({ env = {}, password = "founder long password" } = {}) {
  const world = await worldOf({ claimed: false, env: { ACCOUNT_SEAL_SECRET: SEAL, ...env } });
  await world.claim({ password });
  const login = await act(world, null, "login", { body: { handle: "admin", password, device: "own" } });
  return { world, as: { token: login.token }, password };
}
/** The password asked again before an act that keeps a key or changes administrators (credentials R66), as the shell asks it.
 *  @param world store-request's world
 *  @param {{token: string | null} | null} as
 *  @param {string} [password] */
export const reauth = (world, as, password) => act(world, as, "reauth", { body: { password: password ?? world.password } });

// ---- every screen in its states, over a team with everything set and a team with nothing ----
/**
 * A function of `(full, page)` that runs once for each pair, its answer kept.
 * @template T
 * @param {(full: boolean, page: boolean) => T} build
 * @returns {(full: boolean, page?: boolean) => T}
 */
const once = (build) => {
  /** @type {Map<string, T>} */
  const memo = new Map();
  return (full, page = false) => {
    const key = full + ":" + page;
    let got = memo.get(key);
    if (got === undefined) { got = build(full, page); memo.set(key, got); }
    return got;
  };
};
/** `scenes(full)`: each screen drawn in the states the module draws it, once (the pages are read-only; a test that presses opens its own),
 *  over the real store: a team with every part the founder can set already set (`full`), or with nothing set. Answers
 *  `{pages: [{label, id, o}], acted: [{label, id, o}] (after an act), places}`; `places` the plane's own place names, record data.
 *  (Its answer also holds the team's `world` and its founder `admin`, store-request's.) */
export const scenes = once(buildScenes);
/** @param {boolean} full @param {boolean} [served] */
async function buildScenes(full, served = false) {
  const env = { ACCOUNT_SEAL_SECRET: SEAL, FILE_SCANNER: scannerBinding() };
  const FPW = "a founder long password";
  const mk = async () => {
    const world = await worldOf({ env });
    const admin = await world.signIn("admin");
    if (full) {
      await act(world, admin, "groupnameset", { body: { name: "River Town" } });
      await act(world, admin, "groupdescriptionset", { body: { kinds: [], focus: "Leases", purpose: "Checking terms.", visibility: "public" } });
      await act(world, admin, "grouplanguagesset", { body: { languages: ["en", "es"] } });
      await act(world, admin, "profilesset", { body: { profiles: ["oakland-alameda"] } });
      await act(world, admin, "entitycreate", { body: { kind: "office", label: "City Clerk", note: "Takes our requests" } });
      await act(world, admin, "courtnoticeset", { body: { choice: "tell" } });
      await act(world, admin, "hostingaccessset", { body: { holders: "Someone", note: null } });
      await act(world, admin, "reauth", { body: { password: world.password } });
      await act(world, admin, "groupkeyset", { body: { key: "sk-held-key-1234567890" } });
      const cat = (await act(world, admin, "securitytoolcatalogue", {})).offered[0];
      await act(world, admin, "securitytooladd", { body: { providerId: cat.provider_id, config: { region: "eu1" }, credentials: { api_key: "k", api_secret: "s" }, handlingDigest: cat.handling_digest, confirmRetention: true, use: "on_request" } });
    }
    return { world, admin };
  };
  const { world, admin } = await mk();
  const mai = await world.signIn("mai");
  const dev = await world.signIn("dev", { admin: true });
  const invite = (await act(world, admin, "memberadd", { body: { memberId: "ann", cover: "Ann K." } })).invite;
  const link = (await act(world, admin, "joinlinkenable", { body: { capabilities: ["contribute"], dailyCap: 20 } })).link;
  const reset = (await act(world, admin, "passwordresetlink", { body: { member: "mai" } })).link;
  const unclaimed = await worldOf({ claimed: false, env });
  const old = await oldFounder({ env });
  /** @type {Scene[]} */
  const pages = [];
  /** @type {Scene[]} */
  const acted = [];
  /** @param {string} label @param {string} id @param {OpenOptions} opts */
  const page = async (label, id, opts) => { pages.push({ label, id, o: await open(id, { ...opts, page: served }) }); };
  await page("front", "front", { world });
  await page("front signedout", "front", { world, session: { state: "signedout", handle: "mai" } });
  await page("front ended", "front", { world, session: { state: "ended", handle: "mai" } });
  for (let n = 1; n <= 6; n++) await page("tour " + n, "tour", { subject: String(n), world });
  await page("forgot", "forgot", { world });
  await page("reset live", "reset", { world, fragment: { reset } });
  await page("reset none", "reset", { world });
  await page("setup unclaimed", "setup", { world: unclaimed, fragment: { boot: "otp" } });
  await page("setup founder", "setup", { world, as: admin });
  await page("setup old founder", "setup", { world: old.world, as: old.as });
  await page("setup member", "setup", { world, as: mai });
  await page("setup administrator", "setup", { world, as: dev });
  await page("setup claimed", "setup", { world, fragment: { boot: "otp" } });
  await page("join invitation", "join", { world, fragment: { invite } });
  await page("join link", "join", { world, fragment: { join: link } });
  await page("join none", "join", { world });
  // a session the plane has locked: an own-device session idle for thirty minutes, on a team of its own (its clock moves)
  const lockedTeam = await mk();
  const lou = await lockedTeam.world.signIn("lou");
  await lockedTeam.world.tick(31 * 60e3);
  await page("front locked", "front", { world: lockedTeam.world, as: lou, session: { state: "locked", handle: "lou" } });
  // the states only an act reaches: the codes shown, a handle chosen, an administrator invited, a password set, a member enrolled
  /** @param {string} label @param {string} id @param {OpenOptions} opts @param {string} op @param {{[id: string]: FieldValue}} values */
  const press = async (label, id, opts, op, values) => { const o = await open(id, { ...opts, page: served }); await o.press(op, { values }); acted.push({ label: id + " after " + op, id, o }); };
  const fresh = await worldOf({ claimed: false, env });
  await press("claim", "setup", { world: fresh, fragment: { boot: "otp" } }, "claim", { "su-handle": "rivera", "su-pw": "a long password!", "su-pw2": "a long password!" });
  const old2 = await oldFounder({ env });
  await press("handle", "setup", { world: old2.world, as: old2.as }, "founderhandleset", { "su-fh": "rivera" });
  const t3 = await mk();
  await reauth(t3.world, t3.admin);
  await press("invite", "setup", { world: t3.world, as: t3.admin }, "memberadd", { "su-adm-id": "dev2", "su-adm-cover": "Dev" });
  const t4 = await mk();
  const codes = (await act(t4.world, t4.admin, "recoverycodesissue", { body: {} })).codes;
  await press("recover", "forgot", { world: t4.world }, "recover", { "fg-handle": "founder", "fg-code": codes[0], "fg-pw": "a long password!", "fg-pw2": "a long password!" });
  const t5 = await mk();
  const inv5 = (await act(t5.world, t5.admin, "memberadd", { body: { memberId: "bob", cover: "Bob" } })).invite;
  await press("enroll", "join", { world: t5.world, fragment: { invite: inv5 } }, "enroll", { "jn-handle": "bob", "jn-pw": "a long password!", "jn-pw2": "a long password!" });
  const choices = (await act(world, admin, "profiles", {})).choices || [];
  return { pages, acted, world, admin, places: choices.flatMap((c) => [c.name, c.id, ...(c.covers || [])]) };
}

/** A 1×1 PNG, the logo a team sets. */
export const LOGO_PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAHnOcQAAAAABJRU5ErkJggg==";
/** The world's team as the founder's real acts make it: a name, a public description, a logo (each only when asked), the founder
 *  signed in (`admin`).
 *  @param {{name?: string | null, description?: {focus: string, purpose: string} | null, logo?: boolean, visibility?: string, claimed?: boolean}} [o] */
export async function team({ name = "River Town Tenants", description = { focus: "Leases on public land", purpose: "We check the public body's own terms." }, logo = true, visibility = "public", claimed = true } = {}) {
  const world = await worldOf({ claimed });
  const admin = claimed ? await world.signIn("admin") : null;
  if (name) await act(world, admin, "groupnameset", { body: { name } });
  if (description) await act(world, admin, "groupdescriptionset", { body: { kinds: [], ...description, visibility } });
  if (logo) await act(world, admin, "grouplogoset", { body: { raw: LOGO_PNG, rawType: "image/png" } });
  return { world, admin };
}
/** The page's request to the world's door, as the shell sends it (interface-shell `send`): the op and query in the address, a
 *  body as JSON, the bearer token only when the request is not public. Answers the door's answer (store-request's).
 *  @param world store-request's world
 *  @param {string} op
 *  @param {Asked} [req]
 *  @param {string | null} [token] */
export async function viaDoor(world, op, req = {}, token = null) {
  const qs = new URLSearchParams({ op, ...Object.fromEntries(Object.entries(req.query || {}).filter(([, v]) => v !== undefined && v !== null)) });
  const init = req.body === undefined ? { method: "GET" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(req.body) };
  return world.door({ url: `/api/?${qs}`, init }, token ? { token } : null);
}
/** An act or read made by real means, answered as the result it gave: `act(world, as, op, body)` (a refused one throws, naming the op).
 *  @param world store-request's world
 *  @param {{token: string | null} | null} as
 *  @param {string} op
 *  @param {Asked} [req] */
export async function act(world, as, op, { body, query } = {}) {
  const a = await viaDoor(world, op, { body, query }, as ? as.token : null);
  const r = a.json && a.json.result !== undefined ? a.json.result : a.json;
  if (a.status >= 400 || !a.json || a.json.ok === false || (r && r.ok === false)) throw new Error(`${op} was refused: ${JSON.stringify(a.json).slice(0, 300)}`);
  return r;
}

// ---- the words: WORD_ROWS, as the shell carries them to the page (interface-shell R5) ----
const WORDS = new Map(WORD_ROWS.map(/** @returns {[string, string]} */ (r) => [r[0], r[1]]));
export { WORDS };
/** A key's sentence read through `word`, each placeholder given as its own `{name}`. */
const NAMES = new Proxy({}, {
  get: (t, n) => (typeof n === "string" ? "{" + n + "}" : undefined),
  has: () => true,
  getOwnPropertyDescriptor: (t, n) => ({ value: "{" + String(n) + "}", writable: false, enumerable: true, configurable: true }),
});
/** @param {string} key @returns {string} */
export const sentence = (key) => word(key, NAMES);

/** @type {{[c: string]: string}} */
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** @param {string | number | boolean | null | undefined} s @returns {string} */
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ESC[c] ?? c);
/** @type {{[name: string]: string}} */
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'" };
/** @param {string} s @returns {string} */
export const unescape = (s) => String(s).replace(/&(amp|lt|gt|quot|#39|apos);/g, (m) => ENT[m.slice(1, -1)] ?? m);
/** @param {string} s @returns {string} */
export const squash = (s) => String(s).replace(/\s+/g, " ").trim();
/** @type {Set<string | undefined>} */
const usedKeys = new Set();
/** The keys drawn so far (none for a save, copy or sign-out drawn with no label). @returns {Set<string | undefined>} */
export const used = () => new Set(usedKeys);
/** The shell's `w(key, fills)`: escaped, each `{name}` filled (a `{html}` fill inserted as it is); an unknown key draws
 *  as itself (interface-shell R5's fallback).
 *  @param {string | undefined} key
 *  @param {Fills} [fills]
 *  @returns {string} */
export function w(key, fills) {
  usedKeys.add(key);
  const t = key !== undefined && WORDS.has(key) ? WORDS.get(key) : key;
  return esc(t).replace(/\{(\w+)\}/g, (m) => {
    const n = m.slice(1, -1);
    if (!fills || !(n in fills)) return m;
    const v = fills[n];
    return v && typeof v === "object" && "html" in v ? v.html : esc(v);
  });
}
/** A word's text as the member reads it. @param {string} key @param {Fills} [fills] @returns {string} */
export const said = (key, fills) => squash(unescape(w(key, fills)));
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** @param {string | null | undefined} iso @returns {string} */
export function date(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!m) return "";
  return w("date.daymonthyear", { day: String(+(m[3] ?? "")), month: { html: w("date.month." + MONTHS[+(m[2] ?? "") - 1]) }, year: m[1] });
}
/** @param {string | null | undefined} iso @returns {string} */
export const day = (iso) => squash(unescape(date(iso)));

// ---- reading HTML (as screens-settings' kit reads it) ----
const VOID = new Set(["area", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
/** @param {string} s @returns {HtmlElement} */
export function html(s) {
  /** @type {HtmlElement} */
  const root = { tag: "#root", attrs: {}, children: [] };
  let cur = root;
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)|(<)/g;
  /** @type {RegExpExecArray | null} */
  let m;
  while ((m = re.exec(s))) {
    if (m[1]) {
      const tag = m[1].toLowerCase();
      let c = cur;
      // every element but the root is in one: the root is never passed
      while (c !== root && c.tag !== tag) c = c.parent ?? root;
      if (c === root) throw new Error(`a closing </${tag}> with no element open`);
      cur = c.parent ?? root;
    } else if (m[2]) {
      const tag = m[2].toLowerCase();
      /** @type {{[name: string]: string}} */
      const attrs = {};
      for (const a of (m[3] ?? "").matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[(a[1] ?? "").toLowerCase()] = unescape(a[2] ?? a[3] ?? a[4] ?? "");
      /** @type {HtmlElement} */
      const el = { tag, attrs, children: [], parent: cur };
      cur.children.push(el);
      if (!VOID.has(tag) && !m[4]) cur = el;
    } else if (m[5] !== undefined) cur.children.push({ text: unescape(m[5]), parent: cur });
    else if (m[6]) throw new Error("a bare '<' in the drawn HTML");
  }
  if (cur !== root) throw new Error(`<${cur.tag}> left open`);
  return root;
}
/** Every node under `n`, in document order. @param {HtmlElement} n @returns {Generator<HtmlNode, void, undefined>} */
export function* walk(n) { for (const c of n.children || []) { yield c; if (c.tag) yield* walk(c); } }
/** @param {HtmlElement} n @param {(e: HtmlElement) => unknown} pred @returns {HtmlElement[]} */
export const all = (n, pred) => [...walk(n)].flatMap((c) => (c.tag && pred(c) ? [c] : []));
/** @param {HtmlNode} n @returns {string} */
export const textOf = (n) => (n.text !== undefined ? n.text : (n.children || []).map(textOf).join(""));
/** @param {HtmlElement} n @returns {string[]} */
export const texts = (n) => [...walk(n)].flatMap((c) => (c.text !== undefined && c.text.trim() ? [squash(c.text)] : []));
/** @param {HtmlElement} n @returns {HtmlElement[]} */
export const acts = (n) => all(n, (e) => e.tag === "button" && e.attrs["data-act"]);
/** @param {HtmlElement} n @returns {string[]} */
export const actOps = (n) => [...new Set(acts(n).flatMap((e) => { const op = e.attrs["data-act"]; return op === undefined ? [] : [op]; }))].sort();
/** @param {HtmlElement} n @returns {(string | undefined)[]} */
export const links = (n) => all(n, (e) => e.tag === "a").map((e) => e.attrs.href);

// ---- the plane ----
/** @param {Fault} a @returns {Answered} */
const answerOf = (a) => {
  if (a === "none" || a === null) return { kind: "silent" };
  if (a === "pending") return { kind: "pending" };
  if (a && a.ok === false) return { kind: "refused", code: String(a.code || a.reason), fields: a };
  // the shell's reading: an `ok: true` answer whose result carries `ok: false` is refused (interface-shell R13; D29)
  if (a && a.result && typeof a.result === "object" && a.result.ok === false) return { kind: "refused", code: String(a.result.code || a.result.reason), fields: a.result };
  return { kind: "ok", value: a && a.result !== undefined ? a.result : a, json: a && a.result !== undefined ? a : { ok: true, result: a } };
};
const NOT_FOUND = /^NO_SUCH_|_NOT_FOUND$|^NOT_FOUND$/;
/** One turn of the event loop. @returns {Promise<void>} */
const turn = () => new Promise((r) => setImmediate(r));

/**
 * Draws screen `id` as the shell would: `session` the record's state (`view.session`), `fragment` what the shell took
 * from the address (`view.fragment`), `world` the plane behind it and `as` the member signed in (her whoami is `view.me`),
 * `table` the faults only (op → `"pending"`, `"none"`), `subject` the address's subject.
 * @param {string} id
 * @param {OpenOptions} [options]
 * @returns {Promise<Opened>}
 */
export async function open(id, { table = {}, session = { state: "none" }, fragment = {}, me = null, subject = null, world = null, as = null, page = false } = {}) {
  const found = SCREENS.find((s) => s.id === id);
  if (!found) throw new Error("no screen " + id);
  const spec = page ? served(found) : found;
  /** @type {UiStore} */
  const ui = {};
  /** @type {Data} */
  const data = {};
  if (world && as && !me) me = (await viaDoor(world, "whoami", {}, as.token)).json.result;
  /** @type {ShellView} */
  const view = { subject, data, ui, me, session, fragment: { ...fragment }, origin: "https://group.example", parts: {} };
  /** @type {Opened} */
  const o = { spec, requests: [], signins: [], gone: [], wizards: [], saves: [], copies: [], timers: [], now: 0, refused: null, token: as ? as.token : session.state === "live" || session.state === "locked" ? "tok-locked" : null,
    view, fields: {}, html: "", tree: { tag: "#root", attrs: {}, children: [] }, text: "", readAll, press, tick, drawn: () => drawn.join("\n") };
  /** @type {string[]} */
  let drawn = [];
  /** @param {string} op @returns {boolean | undefined} */
  const isPublic = (op) => OPS[op] && OPS[op].classes === null;
  // interface-shell R12, R46: before a session only public ops are drawn; with one, R12's gate
  /** @param {string} op @returns {boolean} */
  const can = (op) => {
    if (!OPS[op]) return false;
    if (!view.me) return isPublic(op) || (op === "unlock" && session.state === "locked");
    if (isPublic(op)) return true;
    const need = NEEDS[op];
    if (need && !(view.me.capabilities || []).includes(need)) return false;
    const set = view.me.tokenClass === "admin" ? SESSION_OPS.admin : SESSION_OPS.member;
    return set.has(op) || op === "unlock";
  };
  let inflight = 0;
  /** @param {string} op @param {Asked} [req] @returns {Promise<Answered>} */
  async function request(op, req = {}) {
    inflight++;
    try { return await send(op, req); } finally { inflight--; }
  }
  /** @param {string} op @param {Asked} [req] @returns {Promise<Answered>} */
  async function send(op, req = {}) {
    const header = !!(o.token && !isPublic(op));
    /** @type {SentRequest} */
    const rec = { op, query: req.query || {}, body: req.body, header, token: header ? o.token : null, answer: null };
    o.requests.push(rec);
    const given = table[op];
    const a = typeof given === "function" ? given(req.body, req.query || {}) : given;
    if (a === undefined) {
      if (!world) throw new Error(`${id}: ${op} asked, and no plane behind the screen (open it with a world)`);
      return (rec.answer = answerOf((await viaDoor(world, op, req, header ? o.token : null)).json));
    }
    return (rec.answer = answerOf(a));
  }
  /** @returns {StandInKit} */
  const kitOf = () => {
    /** @type {StandInKit} */
    const cs = {
      w, esc, date: (iso) => date(iso),
      get me() { return view.me; },
      can,
      value(fid) {
        const f = o.fields[fid];
        if (f === undefined) { const el = all(o.tree, (e) => e.attrs.id === fid)[0]; if (!el) return null; if (el.attrs.type === "checkbox" || el.attrs.type === "radio") return el.attrs.checked !== undefined; return el.attrs.value ?? ""; }
        return f;
      },
      set(k, v) { ui[k] = v; draw(); },
      fill(fid, v) { o.fields[fid] = v; },
      /** @param {string} screen @param {string} [sub] */
      go(screen, sub) { o.gone.push(screen + (sub ? "/" + sub : "")); },
      later(ms, fn) { o.timers.push({ at: o.now + ms, fn }); },
      now: () => o.now,
      async call(op, req = {}) { const a = await request(op, req); return a.kind === "ok" ? a.json : a.kind === "refused" ? a.fields : null; },
      async signin(answer, opts = {}) {
        o.signins.push({ answer, opts }); if (!(answer && answer.token)) return false; o.token = answer.token;
        // the member the shell reads once the session is handed over (whoami, interface-shell R32): the world's own answer
        const r = await viaDoor(world, "whoami", {}, o.token);
        view.me = r.json && r.json.result ? r.json.result : null;
        return true;
      },
      wizard(...a) { o.wizards.push(a); },
      // interface-shell R47: each answers its own control, bound by the shell
      /** @param {string} name @param {string} text @param {{label?: string}} [opt] */
      save(name, text, opt = {}) { o.saves.push({ name, text }); return `<button type="button" class="cs-btn" data-shell="save" data-name="${esc(name)}">${w(opt.label)}</button>`; },
      /** @param {string} text @param {{label?: string}} [opt] */
      copy(text, opt = {}) { o.copies.push(text); return `<button type="button" class="cs-btn" data-shell="copy">${w(opt.label)}</button>`; },
      /** @param {{label?: string}} [opt] */
      signout(opt = {}) { return `<button type="button" class="cs-btn" data-shell="signout">${w(opt.label)}</button>`; },
      // `r` a read, or a read's name
      state(r, inner, opt = {}) {
        // a read by name: the kit's own record, whose answer is the one that read's (the stand-in's wider form; no screen of this module uses it)
        if (typeof r === "string") r = data[r];
        if (!r || r.state === "loading") return `<p class="cs-state" data-state="loading">${w("state.loading")}</p>`;
        if (r.state === "failed") return `<p class="cs-state" data-state="failed">${w("state.failed", { reason: { html: r.refusal ? r.refusal.words ?? "" : "" } })}</p>`;
        const value = r.value;
        // an answer of none is drawn empty (`readAll` records it so)
        if (r.state === "empty" || value === null) return `<p class="cs-state" data-state="empty">${w(opt.empty || "state.empty")}</p>`;
        return inner(value);
      },
      act(op, opt = {}) {
        const a = spec.acts.find((x) => x.op === op);
        if (!a || !can(op)) return "";
        const dat = Object.entries(opt.data || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join("");
        const own = "label" in a && typeof a.label === "string" ? a.label : undefined;
        return `<button type="button" class="cs-btn" data-act="${op}"${dat}>${w(opt.label || own || "act." + op + ".label." + id, opt.fills)}</button>`;
      },
      /** @param {string | null} [t] */
      title(t) { return `<h1 class="t-title">${t === undefined || t === null ? w("screen." + id + ".name") : esc(t)}</h1>`; },
      sec(k, inner, opt = {}) { return `<section class="cs-section"><h2>${w(k, opt.fills)}</h2>${inner}</section>`; },
      field(fid, k, opt = {}) {
        const type = opt.type || (opt.area ? null : "text");
        const input = opt.area ? `<textarea id="${esc(fid)}" class="cs-input">${esc(opt.value || "")}</textarea>`
          : `<input id="${esc(fid)}" class="cs-input" type="${esc(type)}"${type === "password" ? "" : ` value="${esc(opt.value || "")}"`}>`;
        return `<div class="cs-field"><label for="${esc(fid)}">${w(k, opt.fills)}</label>${opt.help ? `<span class="help">${w(opt.help)}</span>` : ""}${input}</div>`;
      },
      // interface-shell R27 (N986): options by key `[value, key]`, or record data `{value, text}` drawn escaped
      choice(fid, k, options, opt = {}) {
        /** @param {ChoiceGiven} x @returns {[string, string]} */
        const opt1 = (x) => (Array.isArray(x) ? [x[0], w(x[1], x[2])] : [x.value, esc(x.text)]);
        return `<div class="cs-field"><label for="${esc(fid)}">${w(k)}</label><select id="${esc(fid)}" class="cs-input">${options.map((x) => { const [v, t] = opt1(x); return `<option value="${esc(v)}"${opt.value === v ? " selected" : ""}>${t}</option>`; }).join("")}</select></div>`;
      },
      checks(fid, k, options, opt = {}) {
        return `<fieldset class="cs-field" id="${esc(fid)}"><legend>${w(k)}</legend>${options.map(([v, kk, on], i) => `<label><input type="${opt.radio ? "radio" : "checkbox"}" name="${esc(fid)}" id="${esc(fid)}-${i}" value="${esc(v)}"${on ? " checked" : ""}> ${w(kk)}</label>`).join("")}</fieldset>`;
      },
    };
    return cs;
  };
  function draw() {
    o.html = spec.render(kitOf(), view);
    o.tree = html(o.html);
    o.text = squash(textOf(o.tree));
    drawn.push(o.html);
  }
  /** @param {string[] | null} names */
  async function readAll(names) {
    const specs = spec.reads ? spec.reads(view) || {} : {};
    for (const [n, r] of Object.entries(specs)) {
      if (names && !names.includes(n)) continue;
      const a = await request(r.op, { query: r.query, body: r.body });
      if (a.kind === "pending") { data[n] = { state: "loading", value: null, refusal: null }; continue; }
      if (a.kind === "ok") {
        const v = a.value;
        const empty = r.empty ? !!r.empty(v) : v === null || v === undefined || (Array.isArray(v) && !v.length);
        data[n] = { state: empty ? "empty" : "ok", value: v, refusal: null };
      } else if (a.kind === "refused") { const code = a.code; data[n] = { state: "failed", value: null, refusal: { code, get words() { return WORDS.has("refusal." + code) ? w("refusal." + code) : esc(code); } } }; }   // read, so drawn, only by a screen that draws the failure
      else data[n] = { state: "failed", value: null, refusal: { code: null, words: w("state.failed", { reason: "" }) } };
      if ("subject" in r && r.subject && a.kind === "refused" && NOT_FOUND.test(a.code)) o.notFound = true;
    }
    draw();
  }
  draw();
  await readAll(null);
  /** Runs act `op` as the shell does: the fields filled (`values`), the button's `data-*` matched (`data`). Answers the
   *  requests it made, and whether it was refused (`o.refused` the words drawn beside it).
   *  @param {string} op @param {PressOptions} [options] @returns {Promise<Pressed>} */
  async function press(op, { data = {}, values = {} } = {}) {
    Object.assign(o.fields, values);
    const btn = acts(o.tree).find((b) => b.attrs["data-act"] === op && Object.entries(data).every(([k, v]) => b.attrs["data-" + k] === String(v)));
    if (!btn) throw new Error(`${id}: no ${op} drawn for ${JSON.stringify(data)}`);
    const a = spec.acts.find((x) => x.op === op);
    if (!a) throw new Error(`${id}: ${op} is drawn, and is none of the screen's acts`);
    const before = o.requests.length;
    o.refused = null;
    const el = { dataset: Object.fromEntries(Object.entries(btn.attrs).filter(([k]) => k.startsWith("data-") && k !== "data-act").map(([k, v]) => [k.slice(5).replace(/-([a-z])/g, (m) => m.slice(1).toUpperCase()), v])) };
    const cs = kitOf();
    let req;
    try { req = a.send ? await a.send(view, el, cs) : { body: {} }; } catch (e) { throw new Error(`${id}: ${op}'s send threw: ${e instanceof Error ? e.message : undefined}`); }
    if (!req) return { sent: o.requests.slice(before), refused: false };
    if ("refuse" in req && req.refuse) { o.refused = { key: req.refuse, text: said(req.refuse, "fills" in req ? req.fills : undefined) }; draw(); return { sent: o.requests.slice(before), refused: true }; }
    const ans = await request(op, "body" in req ? req : {});
    if (ans.kind !== "ok") {
      const code = ans.kind === "refused" ? ans.code : undefined;
      const fields = ans.kind === "refused" ? ans.fields : undefined;
      const own = code !== undefined && a.refusals ? a.refusals[code] : undefined;
      const words = typeof own === "function" && code !== undefined ? own({ code, ...(fields || {}) }, cs) : typeof own === "string" ? w(own) : code !== undefined && WORDS.has("refusal." + code) ? w("refusal." + code) : esc(code);
      o.refused = { code, text: squash(unescape(String(words))) };
      draw();
      return { sent: o.requests.slice(before), refused: true };
    }
    // interface-shell R21 (K3009): every password field cleared after a successful act
    for (const e of all(o.tree, (x) => x.tag === "input" && x.attrs.type === "password")) delete o.fields[String(e.attrs.id)];
    let after = null;
    if (a.done) after = await a.done(view, ans.value, cs);
    if (after && after.stay) draw(); else await readAll(a.rereads || null);
    return { sent: o.requests.slice(before), refused: false };
  }
  /** The page clock moved on: `cs.later` timers due run in order. @param {number} ms */
  async function tick(ms) {
    const end = o.now + ms;
    for (;;) {
      const due = o.timers.filter((t) => t.fn && t.at <= end).sort((x, y) => x.at - y.at)[0];
      if (!due) break;
      o.now = due.at; const fn = due.fn; due.fn = null;
      if (!fn) break;   // never: only a timer not yet run is due
      await fn(kitOf(), view);
      // the real plane answers over several turns: wait until every request this timer made has been answered
      for (let i = 0; i < 5 || inflight > 0; i++) await turn();
    }
    o.now = end;
    draw();
  }
  return o;
}

/** @param {Opened} o @param {string} key @param {Fills} [fills] */
export const has = (o, key, fills) => { if (!o.text.includes(said(key, fills))) throw new Error(`not drawn: ${key} "${said(key, fills)}"\nin: ${o.text.slice(0, 600)}`); };
/** @param {Opened} o @param {string} key @param {Fills} [fills] */
export const lacks = (o, key, fills) => { if (o.text.includes(said(key, fills))) throw new Error(`drawn: ${key}`); };
