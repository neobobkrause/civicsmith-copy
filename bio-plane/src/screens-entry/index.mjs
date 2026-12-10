/* screens-entry (T47-86; N999, N1002, N1005; DEC-201 (1), (2), (5), (6), (12); DEC-202 (1)–(4); DEC-205 (5); K3052,
   K3053, K3060 D2, D4, D7, K3061 D3): the screens drawn without a member session, the way in. In the public frame
   `front` (the group's page, with members' sign-in), `tour`, `forgot` and `reset`; in the setup frame `setup` (the
   founder's claim and the group's first settings) and `join` (an invitation or the group's join link). Pure: every read
   and act is an op the plane serves, through `interface-shell`'s screen contract (its R21) and kit; nothing here reads
   a table, writes, or keeps anything in the browser (R8).

   `SCREENS`: per screen `{id, reads, render, acts, words}` as interface-shell R21 states them, every function
   self-contained. `words` lists the keys a screen reads (R21: keys only, no English; `words.mjs`). `SCREEN_WORDS`, the
   screen contract's own rows (interface-shell R5), is empty: this module holds no member-facing English. */
import { front } from "./front.mjs";
import { tour } from "./tour.mjs";
import { forgot } from "./forgot.mjs";
import { reset } from "./reset.mjs";
import { setup } from "./setup.mjs";
import { join } from "./join.mjs";
import { READS } from "./words.mjs";

/* ---- The kinds these screens state (interface-shell R21's contract, as this module's screens take and hand it): what a
   screen is handed (the kit `cs` and its `view`), and what it hands back (its reads, its drawing, its acts). Each states what
   these screens use, no more. ---- */

/**
 * A word's fill: text, escaped where it is drawn, or HTML already made (`{html}`).
 * @typedef {string | {html: string}} Fill
 */
/** Each fill by its placeholder's name; one left undefined is drawn empty. @typedef {{[name: string]: Fill | undefined}} Fills */
/**
 * A field's options as the kit's `field` takes them (interface-shell R22, R62).
 * @typedef {Object} FieldOptions
 * @property {string} [type] the input's type (`password`), else text
 * @property {string} [help] the help's word key
 * @property {string} [autocomplete]
 * @property {string} [value] the value drawn in it
 * @property {boolean} [area] a text area
 * @property {boolean} [rec] the record's own words
 * @property {Fills} [fills] the label's fills
 */
/**
 * An act's options as the kit's `act` takes them (interface-shell R11).
 * @typedef {Object} ActOptions
 * @property {string} [tone] `primary` or `quiet`
 * @property {string} [label] the label's word key, in place of the act's own
 * @property {{[name: string]: string}} [data] the button's `data-*`
 */
/**
 * A choice's option: by key, `[value, key]`, or record data, `{value, text}` (interface-shell R27).
 * @typedef {[string, string] | {value: string, text: string}} ChoiceOption
 */
/** A box or radio of the kit's `checks`: `[value, key, on]` (interface-shell R80). @typedef {[string, string, boolean]} CheckOption */
/** What a field the screen drew holds: its text, a box's or radio's state, or nothing (none drawn). @typedef {string | boolean | null} FieldValue */
/**
 * A read in one of its four states (interface-shell R10): `value` the op's answer when it answered.
 * @template T
 * @typedef {Object} Read
 * @property {"loading" | "ok" | "empty" | "failed"} state
 * @property {T | null} value
 * @property {Refused | null} [refusal] why it failed
 */
/** @typedef {{code?: string | null, words?: string}} Refused */
/**
 * A request's parts: the address's query and the JSON body.
 * @typedef {Object} Request
 * @property {OpBody} [body]
 * @property {{[name: string]: string}} [query]
 */
/** A request's JSON body. @typedef {{[name: string]: OpValue}} OpBody */
/** A value a body carries; one left undefined is left out of the JSON. @typedef {string | number | boolean | null | undefined | readonly string[] | {[name: string]: string}} OpValue */
/**
 * What these screens read of an op's answer, by `cs.call` or handed to an act's `done` (the plane's envelope `{ok, result}` or the
 * result itself): each member as the ops here answer it, any of them absent.
 * @typedef {Object} OpAnswer
 * @property {OpAnswer} [result] the envelope's result
 * @property {boolean} [ok] false where refused
 * @property {string} [code] a refusal's code
 * @property {string} [token] a session's token (`login`)
 * @property {string} [handle] the handle answered (`claim`, `enroll`, `handlecheck`, `founderhandleset`)
 * @property {string} [memberId] `enroll`'s member
 * @property {string} [state] `handlecheck`'s answer: `free`, `taken` or `not_allowed`
 * @property {string | null} [suggestion] `handlecheck`'s suggestion
 * @property {number | string} [retryAfter] seconds, `HANDLE_CHECK_PAUSED`
 * @property {string[]} [codes] the recovery codes (`recoverycodesissue`)
 * @property {number | string} [remaining] the codes left (`recover`)
 * @property {string} [invite] an invitation (`joinlinkinvite`, `memberadd`)
 * @property {string} [expires] until when it holds (`memberadd`)
 * @property {string} [tool_id] the tool added (`securitytooladd`)
 * @property {boolean} [passed] whether its test passed (`securitytooltest`)
 */
/**
 * A refusal an act's `refusals` is handed: its code and the refusal's own members.
 * @typedef {Object} Refusal
 * @property {string} code
 * @property {string | number} [stated] the bound a paused sign-in states (credentials R38)
 * @property {number | string} [retryAfter]
 */
/**
 * Who is signed in, as the shell read it (`whoami`).
 * @typedef {Object} Me
 * @property {boolean} [session] whether a member's session asked
 * @property {boolean} [rootOfTrust] the founder
 * @property {string | null} [handle]
 */
/** The session record's state as the shell reads it (interface-shell R32, R46). @typedef {{state?: string, handle?: string | null}} SessionView */
/** What the shell took from the address's fragment (interface-shell R36). @typedef {{boot?: string, reset?: string, invite?: string, join?: string}} Fragment */
/**
 * The kit a screen draws and acts with (interface-shell R21, R27, R46, R47), as these screens use it.
 * @typedef {Object} Kit
 * @property {(key: string, fills?: Fills) => string} w a word by key, escaped, its fills filled
 * @property {(text: string | null | undefined) => string} esc text made safe in HTML, nothing drawn for none
 * @property {(iso: string | null | undefined) => string} date a date in the member's words, nothing for none
 * @property {() => string} title the screen's name as its title
 * @property {(titleKey: string, inner: string, o?: {fills?: Fills}) => string} sec
 * @property {(id: string, labelKey: string, o?: FieldOptions) => string} field
 * @property {(id: string, labelKey: string, options: ChoiceOption[], o?: {value?: string}) => string} choice
 * @property {(id: string, legendKey: string, options: CheckOption[], o?: {radio?: boolean}) => string} checks
 * @property {(op: string, o?: ActOptions) => string} act the act's button, "" when the session may not do it
 * @property {<T>(r: Read<T> | undefined, inner: (value: T) => string) => string} state
 * @property {(id: string) => FieldValue} value
 * @property {(name: string, value: UiValue) => void} set the screen's page memory, `view.ui[name]`, and a redraw
 * @property {(id: string, value: string) => void} fill
 * @property {(op: string, o: Request) => Promise<OpAnswer | null>} call
 * @property {(answer: OpAnswer | null | undefined, o: SignIn) => Promise<boolean>} signin the session handed to the shell
 * @property {(o: {label: string}) => string} signout
 * @property {(name: string, text: string, o: {label: string}) => string} save
 * @property {(text: string, o: {label: string}) => string} copy
 * @property {(ms: number, fn: (cs: Kit, view: View) => void) => void} later
 * @property {(screen: string) => void} go
 * @property {(script: string, version: null, o: {joined: boolean}) => void} wizard
 * @property {Me | null} me
 */
/** How a session is handed to the shell: `stay` keeps the screen open, without opening the page kept. @typedef {{device: string, handle: string} | {device: string, handle: string, stay: boolean}} SignIn */
/**
 * What a screen holds in the page's memory (`view.ui`), each part only on the screen named.
 * @typedef {Object} Ui
 * @property {{remaining?: number, handle?: string}} [done] forgot: the codes left; reset: for whom the password was set
 * @property {true | string} [dead] reset: the link is dead; join: the refusal's code
 * @property {string | InviteShown} [invite] join: the invitation read; setup: the administrator's invitation shown
 * @property {{handle: string, signed: boolean}} [joined] join
 * @property {string[]} [codes] the recovery codes, shown once
 * @property {HandleCheck} [check] join: the handle as last checked
 * @property {string | Pending | null} [pending] setup: the claim's password; join: the password and language, until signed in
 * @property {boolean} [watching] join, setup: a field or choice watched on the page's clock
 * @property {string} [checked] join: the handle last checked
 * @property {boolean} [welcomed] join
 * @property {{handle: string}} [claimed] setup
 * @property {boolean} [taken] setup: already claimed
 * @property {string} [handleDone] setup: the founder's handle chosen
 * @property {boolean} [nocodes] setup
 * @property {boolean} [claimedHere] setup
 * @property {string} [at] setup: the part kept open
 * @property {Choices} [choices] setup: the choices as changed since drawn
 * @property {Choices} [shown] setup: the choices as last drawn
 * @property {{[part: string]: boolean}} [skipped] setup: the parts skipped (R23, R25)
 * @property {number} [keyGen] setup: the key field's generation
 * @property {boolean} [limit] setup
 * @property {string} [office] setup: the office added
 * @property {{name: string, passed: boolean}} [tool] setup: the tool added, tested
 * @property {string} [toolName] setup
 */
/** @typedef {{expires?: string | undefined, link: string}} InviteShown */
/** @typedef {{password?: string, language?: string | true | null}} Pending */
/** @typedef {{handle: string | undefined, state?: string | undefined, suggestion?: string | null, paused?: boolean, minutes?: number}} HandleCheck */
/** @typedef {{[name: string]: string}} Choices */
/** A value the screens set in page memory. @typedef {string | boolean | null | string[] | Choices | HandleCheck | {remaining: number} | {handle: string} | {handle: string, signed: boolean}} UiValue */
/**
 * What a screen is handed (interface-shell R21): its reads' answers, its page memory, who is signed in, the session record's
 * state, the fragment, the address's subject and the page's origin.
 * @typedef {Object} View
 * @property {EntryData} data
 * @property {Ui} ui
 * @property {Me | null} [me]
 * @property {SessionView} [session]
 * @property {Fragment} [fragment]
 * @property {string | null} [subject]
 * @property {string} [origin]
 */
/**
 * A read a screen asks for: its op, query and body; `empty` says when an answer is drawn as empty.
 * @typedef {Object} ReadSpec
 * @property {string} op
 * @property {{[name: string]: string}} [query]
 * @property {OpBody} [body]
 * @property {(value: EntryValue) => boolean} [empty]
 */
/** @typedef {{[name: string]: ReadSpec}} Reads */
/**
 * What an act's `send` answers: the request, a refusal by key (with its fills), or nothing to send.
 * @typedef {{body: OpBody} | {refuse: string} | {refuse: string, fills: Fills} | null} Sent
 */
/** What an act's `done` answers: `stay` keeps the screen as drawn, without its re-reads; nothing reads them again. @typedef {{stay: boolean} | void} After */
/**
 * An act of a screen (interface-shell R21): its op, the reads it reads again, its request, what follows its answer, and its
 * refusals, each a word key or a function drawing the words.
 * @typedef {Object} Act
 * @property {string} op
 * @property {string[]} [rereads]
 * @property {string} [reasonField]
 * @property {(view: View, el: {dataset: {[name: string]: string | undefined}}, cs: Kit) => Sent} send
 * @property {(view: View, answer: OpAnswer | null, cs: Kit) => After | Promise<After>} [done]
 * @property {{[code: string]: string | ((r: Refusal, cs: Kit) => string)}} [refusals]
 */
/**
 * A screen (interface-shell R21): its id, its reads, its drawing, its acts, the keys it reads (`words`), and what it does when
 * the member leaves it.
 * @typedef {Object} Screen
 * @property {string} id
 * @property {(view: View) => Reads} reads
 * @property {(cs: Kit, view: View) => string} render
 * @property {readonly Act[]} acts
 * @property {(cs: Kit, view: View) => void} [closed]
 */
/** @typedef {Screen & {words: readonly string[]}} EntryScreen */

/* The reads' answers, as these screens read them. */
/** `groupidentity`. @typedef {{display_name?: string | null, logo?: boolean, group?: string, domain?: string | null, domain_verified_at?: string | null, domain_claim?: DomainClaim | null}} Identity */
/** @typedef {{domain?: string, well_known?: {path: string, body: unknown} | null, latest?: {verdict?: string} | null}} DomainClaim */
/** `groupdescription`. @typedef {{description?: {focus?: string, purpose?: string} | null}} Description */
/** `publishedlist`. @typedef {{cases?: PublishedCase[], bundles?: PublishedBundle[]}} Published */
/** @typedef {{case_id: string, edition?: number | string, title?: string, signer?: string, attestor_member?: string, signed_at?: string, ratified_at?: string, published_at?: string, withheld?: boolean, findings?: string[]}} PublishedCase */
/** @typedef {{bundle_id: string, title?: string, attestor_member?: string, ratified_at?: string}} PublishedBundle */
/** `passwordresetlook` (reset) and `invitelook` (join). @typedef {{handle?: string, expiresAt?: string, live?: boolean, cover?: string}} Look */
/** `grouplanguages`: the team's languages, or the list itself. @typedef {{languages?: string[]} | string[]} Languages */
/** `bootstrap`. @typedef {{claimed?: boolean, bootstrapConfigured?: boolean, part_scanner?: boolean}} Boot */
/** `profiles`. @typedef {{profiles?: Place[], choices?: Place[]}} Profiles */
/** @typedef {{id: string, name?: string, covers?: string[]}} Place */
/** `factstatus`. @typedef {{governs?: {value?: string, origin?: string} | null}} ZoneStatus */
/** `entitieskind`. @typedef {{entities?: {id?: string, label?: string, name?: string}[]}} Offices */
/** `securitytoolcatalogue`. @typedef {{offered?: Tool[], held?: Tool[], refused?: Tool[]}} Catalogue */
/** @typedef {{provider_id?: string, vendor?: string, product?: string, handling_digest?: string, config?: {name: string, label?: string, required?: boolean}[], credentials?: string[]}} Tool */
/** `scanstatus`. @typedef {{no_signatures?: NoSignatures | null, scanner?: {unreachable?: boolean, bound?: boolean} | null}} ScanStatus */
/** @typedef {{key?: string, words?: string, since?: string, reason?: string, reason_key?: string, reason_words?: string}} NoSignatures */
/** `hostingaccess`. @typedef {{current?: {holders?: string, recorded_by?: string, at: string} | null}} Hosting */
/** `memberlist`. @typedef {{members?: {role?: string, founder?: boolean, status?: string}[]}} Members */
/**
 * Every read's answer, by name.
 * @typedef {Object} EntryData
 * @property {Read<Identity>} [identity]
 * @property {Read<Description>} [description]
 * @property {Read<Published>} [published]
 * @property {Read<Look>} [look]
 * @property {Read<Languages>} [languages]
 * @property {Read<Boot>} [boot]
 * @property {Read<{held?: boolean}>} [codes] `recoverycodesstate`
 * @property {Read<Profiles>} [profiles]
 * @property {Read<ZoneStatus>} [zone]
 * @property {Read<{name?: string}>} [place] `placewantedstate`
 * @property {Read<Offices>} [offices]
 * @property {Read<{on?: boolean, reason?: string}>} [keepaway] `aikeepawaystate`
 * @property {Read<{held?: boolean, on?: boolean}>} [groupkey] `groupkeystate`
 * @property {Read<{choice?: string | null}>} [court] `courtnotice`
 * @property {Read<Hosting>} [hosting]
 * @property {Read<ScanStatus>} [scan]
 * @property {Read<Members>} [members]
 * @property {Read<Catalogue>} [catalogue]
 * @property {Read<{tools?: Tool[]}>} [tools] `securitytools`
 */
/** An answer a read's `empty` is handed. @typedef {Description & Published & Offices & {tools?: Tool[]}} EntryValue */

/** interface-shell R5's own rows: none (R21). @type {readonly [string, string][]} */
export const SCREEN_WORDS = Object.freeze([]);

/** @param {Screen} s @returns {Readonly<EntryScreen>} */
const freeze = (s) => Object.freeze({
  ...s,
  acts: Object.freeze(s.acts.map((a) => Object.freeze({ ...a }))),
  words: Object.freeze([...new Set(READS[s.id])]),
});

/** The six screens, each with the keys it reads (interface-shell R21). @type {readonly Readonly<EntryScreen>[]} */
export const SCREENS = Object.freeze([front, tour, forgot, reset, setup, join].map(freeze));
