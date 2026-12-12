/* journey-check R1 (b), R2: the registry's screens, read from the design stream's registry file (data, never imported),
   and whether the interface drew one. `site` (civicsmith.org, walked by `walkSite`, not a screen of the copy) alone is excepted (R22: `dash-action` and
   `dash-project` are drawn and walked; `dash-home` is no longer a registry screen); `install` and `update` are the installer's own pages, walked in the local arm's journey. */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { INTERFACE_MARK } from "./walker.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
export const REGISTRY_FILE = join(ROOT, "docs", "development", "ux-substrate", "screens", "registry.json");
export const EXCEPTED = Object.freeze(["site"]);
export const INSTALLER_SCREENS = Object.freeze(["install", "update"]);

/** @param {string} [file] */
export function registryScreens(file = REGISTRY_FILE) {
  const r = JSON.parse(readFileSync(file, "utf8"));
  return r.screens.map((s) => ({ id: s.id, frame: s.frame, name: s.name }));
}

/* The screens a sweep opens on the copy: every registry screen but the excepted and the installer's. */
/** @param {string} [file] */
export function sweepScreens(file) {
  return registryScreens(file).filter((s) => !EXCEPTED.includes(s.id) && !INSTALLER_SCREENS.includes(s.id));
}

/* The address a screen opens at (interface-shell R9; the dock's panel is drawn over its question). */
/** @type {(id: string) => string} */
export const addressOf = (id) => (id === "home" ? "/app" : `/app/${id}`);

/* Whether the page drew screen `id`, read from the page as it stands: `{drawn, why}`. When the frame marks the screen it
   drew (`data-screen`, interface-shell R48), that mark decides. A page that is not the interface draws no screen.
   Otherwise the shell's own fallbacks are read: a failed draw, a draw still loading, the "Nothing here" it draws for a
   screen it does not hold (its path a single unlinked step and one empty state), or the page saying a place comes
   later (a title and one empty state). */
/**
 * @typedef {Object} DrawnState
 * @property {boolean} drawn
 * @property {string} why
 */
/**
 * @param {string} id
 * @returns {Promise<DrawnState>}
 */
export async function drawnState(page, id) {
  return page.evaluate(([id, mark]) => {
    if (!document.querySelector(`link[rel="stylesheet"][href="${mark}"]`)) return { drawn: false, why: "the page is not the interface" };
    const marked = document.querySelector("[data-screen]");
    if (marked) {
      const at = document.querySelector(`[data-screen="${CSS.escape(id)}"]`);
      return at ? { drawn: true, why: "marked" } : { drawn: false, why: `the frame marks ${marked.getAttribute("data-screen")}, not ${id}` };
    }
    const main = document.getElementById("cs-main") || document.querySelector("main") || document.body;
    if (!main || !main.textContent.trim()) return { drawn: false, why: "the page is blank" };
    if (main.querySelector('[data-state="failed"]')) return { drawn: false, why: "the screen failed to draw" };
    if (main.querySelector('[data-state="loading"]')) return { drawn: false, why: "the screen is still loading" };
    const kids = [...main.children].filter((k) => k.textContent.trim());
    const crumbs = main.querySelector("nav.cs-crumbs");
    const steps = crumbs ? crumbs.querySelectorAll("li").length : 0;
    const empty = (k) => k.matches('.cs-state[data-state="empty"]');
    if (kids.length === 2 && kids[0] === crumbs && steps === 1 && empty(kids[1]))
      return { drawn: false, why: "the shell drew \"Nothing here\": it holds no such screen" };
    if (kids.length === 3 && kids[0] === crumbs && kids[1].matches("h1.t-title") && empty(kids[2]))
      return { drawn: false, why: "the shell says this place comes later" };
    return { drawn: true, why: "drawn" };
  }, [id, INTERFACE_MARK]);
}

/* R7 (N1072; K3265; DEC-230 (3)): `admin` drawn as a person's name or handle. The word `admin` standing alone in a
   screen's drawn text names a person (an owner, an author, who is signed in); "administrator" and its kin are other
   words, an address holding it is an address, and a handle is written in lower case, so `Admin` opening a sentence is not one. DEC-230's own step for a founder with no handle says she signs in as admin until she chooses: its two words
   (`ADMIN_WORDS`, read through `word`) are excepted wherever drawn, and nothing else is. Answers each place it is
   drawn, `[{at}]`, with the text around it. */
export const ADMIN_WORDS = Object.freeze(["founder.handle.says", "founder.handle.later.help"]);
/**
 * @param {string} text
 * @param {{ except?: readonly RegExp[] }} [options]
 * @returns {{ at: string }[]}
 */
export function adminAsName(text, { except = [] } = {}) {
  let t = String(text).replace(/\s+/g, " ");
  for (const re of except) t = t.replace(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"), " ");
  /** @type {{ at: string }[]} */
  const out = [];
  for (const m of t.matchAll(/(?<![\w\-/.@])admin(?![\w\-/@])/g)) out.push({ at: t.slice(Math.max(0, m.index - 40), m.index + 45).trim() });
  return out;
}
