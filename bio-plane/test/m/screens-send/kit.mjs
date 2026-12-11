/* screens-send's tests' kit: the `counsel` screen booted alone on interface-shell's served page (its tests' harness), signed in as
 * a member, over a scripted plane. Each answer is in its owner's documented shape (filings' `filingsfor`, `counselpacket`,
 * `counselpacketread` and `counselpacketexport`, actions' `action`); a test overrides any op. A sentence is asserted by its key
 * (`drew`), never by its English. */
import { word, WORD_ROWS } from "../../../src/setup-words/index.mjs";
import { counsel } from "../../../src/screens-action/counsel.mjs";
import { boot, ok, refused, MEMBER } from "../interface-shell/harness.mjs";

/** @import { Page, WhoAmI } from "../interface-shell/harness.mjs" */
/** @import { Element } from "../interface-shell/dom.mjs" */

export { ok, refused, word };

/* The words the page carries for the screen. In the product the list a screen carries is `screens-action`'s, which registers
   the screens; here the screen is booted alone, so the page is given every row the words table holds under the families the
   screen draws from, and a test proves which key the screen draws, never the list. */
const FAMILIES = ["screen.counsel.", "act.counselpacket", "refusal.NO_SUCH_PACKET", "refusal.MACHINE_CANNOT_EXPORT", "shell.readonly.noun.counsel", "filings.prepared_group_review", "filings.determination_superseded",
  "filings.determination_flagged", "filings.finding_later_edition", "filings.standard_superseded", "state.loading", "state.empty", "state.failed", "shell.unread"];
const WORDS = WORD_ROWS.map((r) => r[0]).filter((k) => FAMILIES.some((f) => k.startsWith(f)));
export const SCREENS = Object.freeze([Object.freeze({ ...counsel, words: WORDS })]);

/** The member who may read and not act: no capability.
 *  @type {WhoAmI} */
export const READER = Object.freeze({ ...MEMBER, capabilities: [] });

export const PROJECT = "PRJ-2026-0007";
export const ACTION = "ACT-2026-0031";
export const PACKET_ID = "CPK-2026-0001";
/** The screen's address for `ACTION`. */
export const PATH = "/app/counsel/" + ACTION;
export const COUNSEL = Object.freeze({ name: "A. Lawyer", organisation: "Lawyers LLP" });

/** actions' `action` answer: a request for comment in `PROJECT`, at tier 2; `o` over it.
 *  @param {Readonly<{ [member: string]: unknown }>} [o] */
export const ACT = (o = {}) => ({ id: ACTION, kind: "request_for_comment", title: "Why the lease was renewed", project: PROJECT, risk_tier: 2,
  current_state: "planned", counterparty: { state: "named", role: "Town Clerk", body: "Town of Port Ellery" }, ...o });
/** One packet version as filings' `filingsfor` lists it (filings R13); `o` over it.
 *  @param {Readonly<{ [member: string]: unknown }>} [o] */
export const VERSION = (o = {}) => ({ packet: PACKET_ID, version: 1, purpose: "claim", counsel: COUNSEL, assembled_by: "mai", at: "2026-11-03T10:00:00Z",
  reason: "We may bring a claim.", template: null, basis_changed: null, exports: [], ...o });
/** filings' `filingsfor` answer for `ACTION`: no draft, and the packet versions `packets`.
 *  @param {readonly unknown[]} [packets] */
export const FILINGS = (packets = []) => ({ ok: true, action: ACTION, drafts: [], drafts_truncated: false, packets, packets_truncated: false });
/** filings' `counselpacket` answer: a claim packet whose one matter is not determined; `o` over it.
 *  @param {Readonly<{ [member: string]: unknown }>} [o] */
export const PACKET = (o = {}) => ({ ok: true, id: PACKET_ID, version: 1, action: ACTION, purpose: "claim",
  marking: "Prepared for review by A. Lawyer, Lawyers LLP. Not legal advice. Not for filing.",
  sections: { facts: { title: "Facts", items: [{ claim: { conclusion: "The lease was renewed without a vote." }, determined: false }] } }, fileable: false, ...o });
/** filings' `counselpacketread` answer: version 1 as it was made, one section; `o` over it.
 *  @param {Readonly<{ [member: string]: unknown }>} [o] */
export const READ = (o = {}) => ({ ok: true, id: PACKET_ID, version: 1, action: ACTION, marking: "Prepared for review by A. Lawyer, Lawyers LLP. Not legal advice. Not for filing.",
  sections: { facts: { title: "The matters", marking: "Prepared for review by A. Lawyer.", text: "One matter, not determined." } }, exports: [], ...o });
/** The bytes filings' `counselpacketexport` hands back for version 1: marked on every page. */
export const BYTES = "# Counsel packet, version 1\n\nPrepared for review by A. Lawyer, Lawyers LLP. Not legal advice. Not for filing.\n";
/** filings' `counselpacketexport` answer for version 1; `o` over it.
 *  @param {Readonly<{ [member: string]: unknown }>} [o] */
export const EXPORTED = (o = {}) => ({ ok: true, id: PACKET_ID, version: 1, action: ACTION, format: "text/markdown", bytes: BYTES, sha: "cd", fileable: false, ...o });

/** The plane behind the screen, keyed by op: the action, its project, and no packet yet; `o` over it.
 *  @param {Readonly<{ [op: string]: unknown }>} [o] */
export const plane = (o = {}) => ({
  action: ok(ACT()),
  list: ok({ bundles: [{ bundle_id: PROJECT, title: "The Coliseum lease" }] }),
  filingsfor: ok(FILINGS()),
  ...o,
});

/** The served page at the counsel screen, signed in as the harness's member, over `plane(o)`.
 *  @param {Readonly<{ [op: string]: unknown }>} [o] the ops a test answers itself
 *  @returns {Promise<Page>} */
export async function open(o = {}) {
  const p = await boot({ screens: SCREENS, plane: plane(o), path: PATH });
  await p.settle();
  return p;
}

/** @param {Page} p @returns {Element} the screen's own part of the page */
export const main = (p) => p.doc.getElementById("cs-main") || p.root();
/** @param {unknown} s */
export const norm = (s) => String(s).replace(/\s+/g, " ").trim();
/** @param {Page} p @param {Element | null} [el] @returns {string} the text drawn, spaces collapsed */
export const text = (p, el = main(p)) => norm(el ? el.textContent : "");
/** Whether the page draws the word for `key` (with `vars`), compared as text.
 *  @param {Page} p @param {string} key @param {Readonly<{ [name: string]: string }>} [vars] @param {Element | null} [el] */
export const drew = (p, key, vars = {}, el = main(p)) => text(p, el).includes(norm(word(key, vars)));
/** @param {Page} p @param {string} op the last request the page sent for `op` */
export const last = (p, op) => p.byOp(op).at(-1);
/** @param {Page} p @returns {(string | null)[]} the ops of the acts the screen offers, in the order drawn */
export const ops = (p) => [...main(p).querySelectorAll("button[data-act]")].map((b) => b.getAttribute("data-act"));
/** @param {Page} p @param {string} op @param {number} [nth] @returns {Element | null} the `nth` button of `op` */
export const button = (p, op, nth = 0) => [...main(p).querySelectorAll(`button[data-act="${op}"]`)][nth] || null;
/** @param {Page} p @returns {(string | null)[]} the versions listed, in the order drawn, each as `<packet>~<version>` */
export const listed = (p) => [...main(p).querySelectorAll("[data-packet-version]")].map((e) => e.getAttribute("data-packet-version"));
/** @param {Page} p @param {number} n @returns {Element | null} the block of version `n` */
export const versionBlock = (p, n) => main(p).querySelector(`[data-packet-version="${PACKET_ID}~${n}"]`);

/** @param {Page} p @param {Element} b an act's button @returns {Element | null} where the shell draws that act's refusal or answer */
export const beside = (p, b) => p.root().querySelector(`[data-slot="${b.getAttribute("data-ai")}"]`);

/** What the shell says an act does, as the act's button carries it for the member (interface-shell R90): the tip's text, its
 *  escapes read back.
 *  @param {Element | null} b */
export const tipOf = (b) => norm(b ? b.getAttribute("data-tip") : "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** The day as the page draws a date (`cs.date`, interface-shell R6).
 *  @param {string} iso */
export const day = (iso) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return word("date.daymonthyear", { day: String(d), month: word("date.month." + MONTHS[(m || 1) - 1]), year: String(y) });
};

/** Fills the fields `values` names, then presses the act `op` (its `nth` button). Where the shell asks a reason first (a reasoned
 *  act, interface-shell R11), `reason` answers it; where it asks a confirmation, it is confirmed. Answers the button.
 *  @param {Page} p @param {string} op @param {Readonly<{ [id: string]: string }>} [values]
 *  @param {{ nth?: number, reason?: string }} [o]
 *  @returns {Promise<Element>} */
export async function press(p, op, values = {}, { nth = 0, reason = "Because the record needs it." } = {}) {
  for (const [id, v] of Object.entries(values)) {
    const el = p.doc.getElementById(id);
    if (!(el instanceof Object) || !("value" in el)) throw new Error(`no field ${id}`);
    el.value = v;
  }
  const b = button(p, op, nth);
  if (!b) throw new Error(`no act ${op}`);
  await p.click(b);
  const ai = b.getAttribute("data-ai") || "";
  const ta = p.doc.getElementById("cs-reason-" + ai.replace(":", "-"));
  if (ta && "value" in ta) { ta.value = reason; await p.click(p.root().querySelector(`[data-shell="reason-send"][data-for="${ai}"]`)); }
  const confirm = p.root().querySelector(`[data-shell="confirm"][data-for="${ai}"]`);
  if (confirm) await p.click(confirm);
  await p.settle();
  return b;
}
