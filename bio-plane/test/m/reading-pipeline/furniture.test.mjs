/* reading-pipeline R32 (T51 fix round 3, C19; K4194, K4303, K4356: "More furniture") and R34 (the walker's page title, C25):
   the text units of a captured web page, at `read`'s interface, over stored captures. Each test names the requirement
   ids it checks in its title. The three saved pages in `fixtures/` are the walker's: nps.gov's Yosemite page, the
   Department of Justice's and Alameda County's home pages, saved as served. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fresh, hold, doc } from "./fixture.mjs";
/** @import { ReadAnswer } from '../../../src/reading-pipeline/index.mjs' */

/**
 * @param {string} body
 * @param {string} [locator]
 * @returns {Promise<ReadAnswer>}
 */
const readAs = async (body, locator = "https://a.example/x") => {
  const w = fresh();
  assert.ok(w.evidence);
  const d = await hold(w.evidence, body);
  return w.read(doc({ digest: d, bytes: Buffer.byteLength(body), ct: "text/html", format: "html", fromText: true, locator }));
};
/** @type {(markup: string) => Promise<string[]>} */
const words = async (markup) => ((await readAs(markup)).text_units || []).map((u) => u.text);
/** @type {(name: string) => string} */
const saved = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
/** @type {(inner: string) => string} */
const around = (inner) => `<!DOCTYPE html><html><head><title>Site</title></head><body><main><h1>Notice 2026-118</h1>
<p>The council adopted the shelter repair standard on 3 March 2025.</p>${inner}<p>Repairs follow within 30 days.</p></main></body></html>`;
const NOTICE = ["Notice 2026-118", "The council adopted the shelter repair standard on 3 March 2025.", "Repairs follow within 30 days."];

test("R32 (T51 fix round 3, C19; K4356): a dialog goes with its contents wherever it sits, inside the main element too: role dialog or alertdialog, aria-modal true, the dialog element", async () => {
  for (const furniture of [
    '<div role="dialog" aria-label="Leaving"><p>Exiting example.gov</p><button>Cancel</button></div>',
    '<div role="alertdialog"><p>Session warning words.</p></div>',
    '<section aria-modal="true"><p>Sign up for alerts words.</p></section>',
    "<dialog open><p>Dialog element words.</p></dialog>",
    '<div role="dialog"><div role="dialog"><p>Nested.</p></div><p>After the nested one.</p></div>',
  ]) assert.deepEqual(await words(around(furniture)), NOTICE, furniture);
  assert.deepEqual(await words(around('<div aria-modal="false"><p>Not modal words.</p></div>')),
    [...NOTICE.slice(0, 2), "Not modal words.", NOTICE[2]], "aria-modal that is not true is no dialog");
});

test("R32 (T51 fix round 3, C19; K4356): a government-site banner or a cookie or consent notice, named by its role, class or id, goes with its contents wherever it sits", async () => {
  for (const furniture of [
    '<section class="usa-banner" aria-label="Official website of the United States government"><p>Official websites use .gov</p><p>Secure .gov websites use HTTPS</p></section>',
    '<div class="gov-banner"><p>An official website of the state.</p></div>',
    '<div id="cookie-banner"><p>We use cookies words.</p><p>More about cookies.</p></div>',
    '<div class="site cookie-consent"><p>Consent words.</p></div>',
    '<div id="gdpr-notice"><p>Privacy choice words.</p></div>',
    '<div class="modal fade" id="m"><div class="modal-dialog"><p>Modal words.</p></div></div>',
  ]) assert.deepEqual(await words(around(furniture)), NOTICE, furniture);
});

test("R32 (T51 fix round 3, C19; K4356): a share bar, named by its role, class or id, goes with its contents wherever it sits", async () => {
  for (const furniture of [
    '<div class="share-bar"><span>Share</span><a href="https://fb.example/s">Facebook</a><a href="https://x.example/s">X</a></div>',
    '<div id="social-share"><p>Share this page words.</p></div>',
    '<ul class="social-links"><li>Social words.</li></ul>',
    '<div class="addthis_toolbox"><p>Toolbox words.</p></div>',
    '<div role="group" class="page-sharing"><p>Sharing words.</p></div>',
  ]) assert.deepEqual(await words(around(furniture)), NOTICE, furniture);
});

test("R32 (T51 fix round 3, C19; K4356): a block whose only visible content is controls, or only links, goes with its contents; a block with words of its own beside a link is kept", async () => {
  for (const furniture of [
    '<div><button type="button">Cancel</button><button>Close</button></div>',
    '<form><label>Search</label><input type="text" name="q"><button>Go</button></form>',
    '<p><select><option>One</option><option>Two</option></select></p>',
    '<div><a href="/a">Facebook</a> <a href="/b">Twitter</a></div>',
    '<div><div><a href="/a">Deep link</a></div></div>',
  ]) assert.deepEqual(await words(around(furniture)), NOTICE, furniture);
  /* R51 (fix round 9; amends R32): a list of links, and a table of links, in the page's content are the page's own words, kept; a bar of links is furniture */
  assert.deepEqual(await words(around('<ul><li><a href="/a">Quick Links</a></li><li><a href="/b">Contact Us</a></li></ul>')),
    [...NOTICE.slice(0, 2), "Quick Links", "Contact Us", NOTICE[2]], "a list of links is kept");
  assert.deepEqual(await words(around('<div><ul><li><a href="/a">Minutes</a></li><li><a href="/b">Agendas</a></li></ul></div>')),
    [...NOTICE.slice(0, 2), "Minutes", "Agendas", NOTICE[2]], "a list of links in a div is kept");
  assert.deepEqual(await words(around('<div><table><tr><td><a href="/a">Row A</a></td><td><a href="/b">Row B</a></td></tr></table></div>')),
    [...NOTICE.slice(0, 2), "Row A\tRow B", NOTICE[2]], "a table of links is kept, its row one paragraph");
  assert.deepEqual(await words(around('<p>Read the <a href="/r">full report</a> before 1 May.</p><ul><li>Item with words <a href="/i">and a link</a></li></ul>')),
    [...NOTICE.slice(0, 2), "Read the full report before 1 May.", "Item with words and a link", NOTICE[2]], "words of its own keep a block");
  assert.deepEqual(await words(around('<h2><a href="/s">Heading that is a link</a></h2><table><tr><td><a href="/c">Cell link</a></td></tr></table>')),
    [...NOTICE.slice(0, 2), "Heading that is a link", "Cell link", NOTICE[2]], "a heading and a table cell are not blocks of links");
});

test("R32 (T51 fix round 3, C19; K4356): a notice that only tells the reader to skip ahead or that they are leaving the site goes; an article that merely speaks of leaving is kept", async () => {
  for (const furniture of [
    "<p>Skip to main content</p>", "<div>Skip navigation</div>", "<span>Skip ahead to the results</span>",
    "<h2>Exiting nps.gov</h2>", "<p>You are leaving this site.</p>", "<p>You are now leaving the County website.</p>",
    "<div>You are about to leave the Department of Justice website.</div>",
  ]) assert.deepEqual(await words(around(furniture)), NOTICE, furniture);
  const kept = "Exiting the lease early requires thirty days notice, and a tenant leaving the unit must return the keys to the landlord in person.";
  assert.deepEqual(await words(around(`<p>${kept}</p>`)), [...NOTICE.slice(0, 2), kept, NOTICE[2]]);
});

test("R32 (T51 fix round 3, C19; K4356) (control): the landmark rule still selects main, else article, for what else is read; the new furniture goes inside the article as well; script, style, template and head stay dropped", async () => {
  const page = `<html><head><title>T</title><style>.x{}</style></head><body><p>Outside words.</p>
<article><p>Article words.</p><div class="cookie-banner"><p>Cookie words.</p></div></article>
<template><p>Template words.</p></template><script>var s = "<p>Script words.</p>";</script></body></html>`;
  assert.deepEqual(await words(page), ["Article words."]);
  assert.deepEqual(await words(page.replace("<article>", "<main><p>Main words.</p><article>").replace("</article>", "</article></main>")),
    ["Main words.", "Article words."], "a main is the region when the page has one, and the furniture inside it is dropped");
  assert.deepEqual(await words('<body><p>One.</p><div class="usa-banner"><p>Banner.</p></div><dialog><p>Dialog.</p></dialog><p>Two.</p></body>'),
    ["One.", "Two."], "with no region the furniture is dropped from the whole page");
});

test("R32 (T51 fix round 3, C19; K4356) (control): a page with none of this furniture keeps all its text; the element and attribute names that are not furniture are kept; two readings of the same page are identical", async () => {
  const page = `<html><body class="share-page cookie-policy modal-open"><h1>Title words</h1><p class="lead">First.</p><div id="content" class="shared-notes">Second.</div>
<p>Terms: <a href="/t">the terms</a> apply.</p><ul><li>Plain one</li><li>Plain two</li></ul><span class="social-impact">Impact words.</span>
<div class="notice">Cookies are a kind of biscuit, said the recipe.</div></body></html>`;
  assert.deepEqual(await words(page), ["Title words", "First.", "Second.", "Terms: the terms apply.", "Plain one", "Plain two",
    "Impact words.", "Cookies are a kind of biscuit, said the recipe."]);
  const a = await readAs(page), b = await readAs(page);
  assert.deepEqual(a.text_units, b.text_units);
  assert.deepEqual(a.reading, b.reading);
});

test("R32 (T51 fix round 3, C19; K4356) (control): the reader still gets the whole decoded text, so the counts and the provenance are those of the whole page, furniture included", async () => {
  const page = around('<div class="usa-banner"><p>Official websites use .gov</p></div>');
  const out = await readAs(page);
  assert.ok(out.reading);
  assert.equal(out.reading.text_chars, page.length);
  assert.ok(Number(out.reading.words_total) >= Number(out.reading.words_read), "the counts speak of the units drawn");
  assert.ok(out.text_units);
  assert.deepEqual(out.text_units.map((u) => u.text), NOTICE);
});

/* The case for each saved page: its file, the walker's furniture it holds, and content it still yields. */
/**
 * @param {string} file
 * @param {string[]} furniture
 * @param {string[]} content
 * @returns {() => Promise<void>}
 */
const savedPageCase = (file, furniture, content) => async () => {
  const page = saved(file);
  for (const f of furniture) assert.ok(page.includes(f), `the saved page holds ${f}`);
  const out = await readAs(page);
  assert.ok(out.text_units);
  const a = out.text_units.map((u) => u.text);
  for (const f of furniture) assert.ok(!a.some((t) => t.includes(f)), `no unit holds ${f}`);
  for (const c of content) assert.ok(a.some((t) => t.includes(c)), `a unit still holds ${c}`);
  const again = await readAs(page);
  assert.ok(again.text_units);
  assert.deepEqual(a, again.text_units.map((u) => u.text));
  assert.deepEqual(out.text_units.map((u) => u.seq), a.map((_, i) => i), "seq and para count the passages kept, from 0");
  assert.deepEqual(out.text_units.map((u) => u.extent.para), a.map((_, i) => i));
};
test("R32 (T51 fix round 3, C19; K4194, K4356): the saved nps.gov page yields units without the walker's furniture (Official websites use .gov, Secure .gov websites use HTTPS, Exiting nps.gov, Cancel) and still yields its content; the same page read twice gives the same units",
  savedPageCase("nps-gov-yose-index.htm", ["Official websites use .gov", "Secure .gov websites use HTTPS", "Exiting nps.gov", "Cancel"],
    ["What is there to do in Yosemite? A lot!", "Camping is extremely popular in Yosemite", "Wilderness permits are required for all overnight hikes"]));
test("R32 (T51 fix round 3, C19; K4194, K4356): the saved justice.gov page yields units without the walker's furniture (Official websites use .gov, Secure .gov websites use HTTPS) and still yields its content; the same page read twice gives the same units",
  savedPageCase("justice-gov-home.html", ["Official websites use .gov", "Secure .gov websites use HTTPS"],
    ["Our Mission", "Our Values", "By the Numbers"]));
test("R32 (T51 fix round 3, C19; K4194, K4356): the saved acgov.org page yields units without the walker's furniture (Translate, Cancel, Close, Skip to) and still yields its content; the same page read twice gives the same units",
  savedPageCase("acgov-org-home.html", ["Translate", "Cancel", "Close", "Skip to"],
    ["Digital Counties Award Winner", "Vision 2036", "ACGOV Cares"]));

test("R32 (T51 fix round 3, C19; K4194, K4303): a passage already cited keeps resolving to the same words: a page with none of the new furniture reads unit for unit as it did, and the furniture's removal leaves the page's other units in their order", async () => {
  const old = [["Notice 2026-118", 0], ["The council adopted the shelter repair standard on 3 March 2025.", 1], ["Repairs follow within 30 days.", 2]];
  const plainRead = await readAs(around(""));
  assert.ok(plainRead.text_units);
  const plain = plainRead.text_units.map((u) => [u.text, u.extent.para]);
  assert.deepEqual(plain, old);
  const furnished = (await readAs(around('<div class="cookie-banner"><p>Cookies.</p></div><dialog><p>Dialog.</p></dialog>'))).text_units;
  assert.ok(furnished);
  assert.deepEqual(furnished.map((u) => u.text), old.map(([t]) => t), "the units are those of the page read without the furniture");
  assert.deepEqual(furnished, (await readAs(around(""))).text_units);
});

test("R34 C25 (T51 fix round 3; the walker's page): a captured page whose address names a file (index.htm) reads its own <title>, else its first heading, never the file name; a page with neither carries none; the passages and extents are identical with and without the title", async () => {
  const at = "https://www.nps.gov/yose/index.htm";
  const titled = await readAs(saved("nps-gov-yose-index.htm"), at);
  assert.ok(titled.reading);
  assert.equal(titled.reading.title, "Yosemite National Park (U.S. National Park Service)");
  const body = "<p>Housing words one.</p><p>Housing words two.</p>";
  const withTitle = await readAs(`<html><head><title>Notice 2026-118</title></head><body>${body}</body></html>`, "https://a.example/docs/index.htm");
  const withHeading = await readAs(`<html><body><h1>Notice 2026-118</h1>${body}</body></html>`, "https://a.example/docs/index.html");
  const neither = await readAs(`<html><body>${body}</body></html>`, "https://a.example/docs/index.htm");
  assert.ok(withTitle.reading);
  assert.equal(withTitle.reading.title, "Notice 2026-118");
  assert.ok(withHeading.reading);
  assert.equal(withHeading.reading.title, "Notice 2026-118");
  assert.ok(neither.reading);
  assert.equal(neither.reading.title, null);
  assert.ok(Object.prototype.hasOwnProperty.call(neither.reading, "title"), "the key is present and null");
  /** @param {ReadAnswer} u @returns {string[]} */
  const strip = (u) => {
    assert.ok(u.text_units);
    return u.text_units.filter((x) => x.text !== "Notice 2026-118").map((x) => x.text);
  };
  assert.deepEqual(strip(withTitle), strip(neither));
  assert.ok(neither.text_units);
  assert.deepEqual(neither.text_units.map((u) => u.text), strip(neither));
  assert.ok(withTitle.text_units);
  assert.ok(neither.text_units);
  assert.deepEqual(withTitle.text_units.map((u) => u.extent), neither.text_units.map((u) => u.extent));
});

test("R34 (K4363): a PDF reads the Title its structure reader states beside its text (the /Info Title), cleaned as a title; one with none, a blank one or a non-string reads null", async () => {
  const { withEntry, i2 } = await import("./fixture.mjs");
  const w = fresh();
  /** @param {unknown} metadata */
  const run = (metadata) => withEntry({ format: "pdf", structure: async () => ({ ok: true, pages: 1, notes: [], text: i2([{ page: 0, text: "alpha words" }]),
      ...(metadata === undefined ? {} : { metadata }) }) },
    async () => {
      assert.ok(w.evidence);
      const d = await hold(w.evidence, `%PDF-1.7 ${Math.random()}`);
      const reading = (await w.read(doc({ digest: d, ct: "application/pdf", format: "pdf" }))).reading;
      assert.ok(reading);
      return reading;
    });
  assert.equal((await run({ title: "  Notice\n 2026-118 ", source: "/Info" })).title, "Notice 2026-118");
  assert.equal((await run({ source: "/Info" })).title, null);
  assert.equal((await run({ title: "   " })).title, null);
  assert.equal((await run({ title: 5 })).title, null);
  assert.equal((await run(null)).title, null);
  const none = await run(undefined);
  assert.equal(Object.hasOwn(none, "title"), true);
  assert.equal(none.title, null);
});

/* R32 (fix round 4, C19; K4429; RC-R11): furniture by name, over the walker's page (nps.gov's Grand Canyon, saved as served). */
const grca = () => saved("nps-gov-grca-index.htm");
/** @type {(inner: string) => string} */
const withMain = (inner) => `<html><body><main><h1>Notice 2026-118</h1><p>The council adopted the shelter repair standard on 3 March 2025.</p>${inner}</main></body></html>`;

test("R32 (fix round 4, C19; K4429): the saved nps.gov Grand Canyon page yields no unit for 'Explore Grand Canyon', 'Park footer', 'Contact Info', 'Mailing Address:' or 'Search', its body passages are unchanged, and two readings are identical", async () => {
  const page = grca(), out = await readAs(page);
  assert.ok(out.text_units);
  const a = out.text_units.map((u) => u.text);
  for (const f of ["Explore Grand Canyon", "Park footer", "Contact Info", "Mailing Address:", "Search"]) {
    assert.ok(page.includes(f), `the saved page holds ${f}`);
    assert.ok(!a.includes(f), `no unit is ${f}`);
  }
  assert.ok(!a.some((t) => t.includes("Explore subjects")), "the subject gallery goes");
  for (const c of ["What pass should you pick?", "Know before you go!", "A special use permit is required for certain filming"])
    assert.ok(a.some((t) => t.includes(c)), `a unit still holds ${c}`);
  const again = await readAs(page);
  assert.ok(again.text_units);
  assert.deepEqual(a, again.text_units.map((u) => u.text));
  assert.deepEqual(out.text_units.map((u) => u.extent.para), a.map((_, i) => i));
});

test("R32 (fix round 4, C19; K4429): a block named furniture by a token of its class or id (split at - _ and camel humps) and holding no prose goes, beside a main, an article or a role=main region", async () => {
  for (const f of ['<div class="ParkFooter"><h2>Park footer</h2><p>PO Box 129</p></div>', '<div id="contact-info"><h3>Contact Info</h3></div>',
    '<div class="breadcrumb"><span>Home</span><span>Parks</span></div>',
    '<div class="Sidebar"><h3>Related pages</h3></div>', '<div class="ContentPromos"><h2>Explore Grand Canyon</h2></div>',
    '<div class="site-search"><h3>Search</h3></div>', '<div class="CarouselGallery"><h2>Explore subjects and stories related to this park</h2></div>'])
    assert.deepEqual(await words(withMain(f)), NOTICE.slice(0, 2), f);
  const roleMain = `<html><body><div role="main"><p>The council adopted the shelter repair standard on 3 March 2025.</p></div><div class="page-footer"><h3>Contact Info</h3></div></body></html>`;
  assert.deepEqual(await words(roleMain), ["The council adopted the shelter repair standard on 3 March 2025."]);
});

test("R32 (fix round 4, C19; K4429) (control): a named block holding a sentence of prose is kept; a page with no main, article or role=main region is read as before; names that are not tokens are kept", async () => {
  const prose = "Our offices are closed on holidays, so please call ahead.";
  assert.deepEqual(await words(withMain(`<div class="footer-note"><p>${prose}</p></div>`)), [...NOTICE.slice(0, 2), prose]);
  assert.deepEqual(await words(withMain(`<div class="sidebar"><h3>Heading</h3><div class="share-x"><p>x</p></div><p>${prose}</p></div>`)), [...NOTICE.slice(0, 2), "Heading", prose]);
  assert.deepEqual(await words("<html><body><p>One.</p><div class=\"footer\"><h3>Contact Info</h3></div></body></html>"), ["One.", "Contact Info"]);
  assert.deepEqual(await words(withMain('<div class="footnotes-x"><h3>Kept heading</h3></div><div class="researcher"><h3>Also kept</h3></div>')),
    [...NOTICE.slice(0, 2), "Kept heading", "Also kept"]);
});
