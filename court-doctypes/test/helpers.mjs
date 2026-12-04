/* Test support for court-doctypes: the captured fixtures, and the views the readers are tested under.
 *
 * R15: the tests use the test profile and the first profile, each as `jurisdictions.combine` gives it, on
 * the profiles' own facts: the three publishing systems under this module's keys and the `proceeding`
 * forms (added by JURISDICTIONS, K1514). A view may only have facts REMOVED here, to show what a reader
 * answers without them; nothing is supplied. */
/** @import { View } from "../../jurisdictions/types.mjs" */
/** @import { CaptureOrigin, Locate, RegisterCtx } from "../common.mjs" */
/**
 * Where one profile's pages are: the CourtListener docket's page `p`, the CPUC card and documents report, and the eCourt case.
 * @typedef {Object} Locators
 * @property {(p: number) => string} courtlistener
 * @property {string} card
 * @property {string} documents
 * @property {string} ecourt
 */
/**
 * What a test knows about a capture beside its text.
 * @typedef {Object} CtxOptions
 * @property {View | null | undefined} [view]
 * @property {string | null | undefined} [locator]
 * @property {CaptureOrigin | undefined} [origin]
 * @property {string | null | undefined} [at]
 * @property {Locate | undefined} [locate]
 */
/**
 * Which of a profile's facts a view keeps.
 * @typedef {Object} ViewOptions
 * @property {boolean} [systems]
 * @property {boolean} [forms]
 */
import { readFileSync } from "node:fs";
import { combine } from "../../jurisdictions/index.mjs";

/** A captured fixture's text, by its file name in `test/fixtures` (each path written out under this folder).
 *  @param {string} name
 *  @returns {string}
 *  @throws {Error} when no fixture has that name */
export function fixture(name) {
  switch (name) {
    case "courtlistener-404.html": return readFileSync(new URL("./fixtures/courtlistener-404.html", import.meta.url), "utf8");
    case "courtlistener-4214664-p2.html": return readFileSync(new URL("./fixtures/courtlistener-4214664-p2.html", import.meta.url), "utf8");
    case "courtlistener-4214664-p4.html": return readFileSync(new URL("./fixtures/courtlistener-4214664-p4.html", import.meta.url), "utf8");
    case "courtlistener-sign-in.html": return readFileSync(new URL("./fixtures/courtlistener-sign-in.html", import.meta.url), "utf8");
    case "cpuc-A2106021-card.html": return readFileSync(new URL("./fixtures/cpuc-A2106021-card.html", import.meta.url), "utf8");
    case "cpuc-A2106021-documents-p1.html": return readFileSync(new URL("./fixtures/cpuc-A2106021-documents-p1.html", import.meta.url), "utf8");
    case "cpuc-search.html": return readFileSync(new URL("./fixtures/cpuc-search.html", import.meta.url), "utf8");
    case "ecourt-login.html": return readFileSync(new URL("./fixtures/ecourt-login.html", import.meta.url), "utf8");
    case "ecourt-roa-FICTIONAL.html": return readFileSync(new URL("./fixtures/ecourt-roa-FICTIONAL.html", import.meta.url), "utf8");
    case "ecourt-search.html": return readFileSync(new URL("./fixtures/ecourt-search.html", import.meta.url), "utf8");
    default: throw new Error(`no fixture is named ${name}`);
  }
}

/** The first profile. */
export const FIRST = "oakland-alameda";
/** The test profile. */
export const TEST = "test-port-ellery";
const KEYS = ["courtlistener_docket", "cpuc_proceeding", "ecourt_roa"];

/** The combined view of one profile; `systems: false` removes its entries under this module's keys,
 *  `forms: false` its proceeding space.
 *  @param {string} id a profile's id
 *  @param {ViewOptions} [options]
 *  @returns {View}
 *  @throws {Error} when the profile does not combine */
export function viewFor(id, { systems = true, forms = true } = {}) {
  const r = combine([id]);
  if (!r.ok || !r.view) throw new Error(`combine ${id}: ${JSON.stringify(r.errors)}`);
  const v = structuredClone(r.view);
  if (!systems) v.systems = (Array.isArray(v.systems) ? v.systems : []).filter((s) => !KEYS.includes(s.origin));
  if (!forms) { v.spaces = { ...(v.spaces || {}) }; delete v.spaces.proceeding; }
  return v;
}

/** Where each fixture was captured, and a locator of the test profile's fictional systems for the same page.
 *  @type {{ readonly "oakland-alameda": Locators, readonly "test-port-ellery": Locators }} */
export const LOCATORS = {
  [FIRST]: {
    courtlistener: (p) => `https://www.courtlistener.com/docket/4214664/national-veterans-legal-services-program-v-united-states/?page=${p}`,
    card: "https://apps.cpuc.ca.gov/apex/f?p=401:56:0::NO:RP,57,RIR:P5_PROCEEDING_SELECT:A2106021",
    documents: "https://apps.cpuc.ca.gov/apex/f?p=401:57:0::NO:RP,57,RIR:P5_PROCEEDING_SELECT:A2106021",
    ecourt: "https://eportal.alameda.courts.ca.gov/?q=node/410&case=24CV000123",
  },
  [TEST]: {
    courtlistener: (p) => `https://dockets.registry.example/case/${p}`,
    card: "https://board.marlow-county.example/proceeding/UB-2021-06/card",
    documents: "https://board.marlow-county.example/proceeding/UB-2021-06/documents",
    ecourt: "https://court.marlow-county.example/case/MC-24-0123",
  },
};

/** A ctx as docprofile hands a type: the text, the locator, the view, and what the caller knows.
 *  @param {string} text
 *  @param {CtxOptions} [options]
 *  @returns {RegisterCtx} */
export function ctxFor(text, { view, locator, origin, at, locate } = {}) {
  /** @type {RegisterCtx} */
  const c = { text, view, locator };
  if (origin !== undefined) c.origin = origin;
  if (at !== undefined) c.at = at;
  if (locate) c.locate = locate;
  return c;
}
