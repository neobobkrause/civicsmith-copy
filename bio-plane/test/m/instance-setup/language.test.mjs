/* A member's language (R64; DEC-127 (1)) at the module's interface: the module over the real record-core and its
   routes through the frame control-plane joins them to. */
import test from "node:test";
import { TRANSLATIONS_CHECKS } from "../../../src/translations/checks.mjs";
import assert from "node:assert/strict";
import { boot, frame } from "./fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { INSTANCE_SETUP_CHECKS, INSTANCE_SETUP_TABLE_DECLARATIONS } from "../../../src/setup.mjs";
import * as S from "../../../src/setup.mjs";
import { isLocale } from "../../../../jurisdictions/index.mjs";

/** @import { InstanceSetup } from "../../../src/setup.mjs" */

/** The door's reply to op `path` (a POST of `body` when one is given), read as JSON: each op asked here is this module's.
 *  @param {InstanceSetup} m @param {string} path @param {unknown} [body] @returns {Promise<unknown>} */
const call = async (m, path, body) => {
  const res = await frame(m, new Request(`http://do/${path}`,
    body === undefined ? undefined : { method: "POST", body: JSON.stringify(body) }));
  assert.ok(res, path);
  return res.json();
};
/** The door's `result`, from an envelope that carries one: each route read here answers an object.
 *  @param {unknown} j @returns {object} */
const resultOf = (j) => {
  assert.ok(j && typeof j === "object" && "result" in j && j.result && typeof j.result === "object");
  return j.result;
};

test("R64 memberLanguageSet keeps any one well-formed BCP 47 tag as given, the member's own act: a machine or no member is MACHINE_CANNOT_SET_LANGUAGE (C-119.11), anything else LANGUAGE_MALFORMED (C-119.12); nothing written on a refusal", async () => {
  let t = Date.parse("2026-10-06T09:00:00Z");
  const w = await boot({ now: () => t });
  for (const by of [null, "", "  ", "class:ai", "class:admin", 7]) {
    const r = w.m.memberLanguageSet({ language: "es", by });
    assert.ok(r.ok === false, String(by));
    assert.deepEqual([r.ok, r.reason, r.check], [false, "MACHINE_CANNOT_SET_LANGUAGE", "C-119.11"], String(by));
    assert.equal(r.translation, INSTANCE_SETUP_CHECKS.MACHINE_CANNOT_SET_LANGUAGE.translation);
  }
  for (const bad of [undefined, "", "  ", "en US", "en,es", "e", "xx-YYYY-zzzzzzzzzzzz", "12", "en--US", 7, {}, ["en"],
                     "a".repeat(300)]) {
    const r = w.m.memberLanguageSet({ language: bad, by: "ruth" });
    assert.ok(r.ok === false, JSON.stringify(bad));
    assert.deepEqual([r.ok, r.reason, r.check], [false, "LANGUAGE_MALFORMED", "C-119.12"], JSON.stringify(bad));
    assert.equal(r.translation, TRANSLATIONS_CHECKS.LANGUAGE_MALFORMED.translation);
  }
  const none = w.st.db.prepare(`SELECT count(*) n FROM member_languages`).get();
  assert.ok(none);
  assert.equal(none.n, 0);
  /* any well-formed tag is kept, as given: a tag no translation is held for included */
  for (const tag of ["es", "zh-Hant", "pt-BR", "yue-Hant-HK", "tlh", "ase"]) {
    const r = w.m.memberLanguageSet({ language: ` ${tag} `, by: "ruth" });
    assert.ok(r.ok === true, tag);
    assert.deepEqual([r.ok, r.member, r.language], [true, "ruth", tag], tag);
  }
  const again = w.m.memberLanguageSet({ language: "es", by: "ruth" });
  assert.ok(again.ok === true);
  assert.equal(again.note, word("setup.note.screens_show_word"));
});

test("R64 memberLanguage answers the viewer's own {language, set_at}, latest first, and nobody else's; null clears the choice and is appended with when; a viewer with none, or a machine, reads null", async () => {
  let t = Date.parse("2026-10-06T09:00:00Z");
  const w = await boot({ now: () => t });
  assert.deepEqual(w.m.memberLanguage({ viewer: "ruth" }), { ok: true, language: null, set_at: null });
  w.m.memberLanguageSet({ language: "es", by: "ruth" });
  t += 60_000;
  w.m.memberLanguageSet({ language: "fr", by: "ada" });
  assert.deepEqual(w.m.memberLanguage({ viewer: "ruth" }), { ok: true, language: "es", set_at: "2026-10-06T09:00:00.000Z" });
  assert.deepEqual(w.m.memberLanguage({ viewer: "ada" }), { ok: true, language: "fr", set_at: "2026-10-06T09:01:00.000Z" });
  t += 60_000;
  const cleared = w.m.memberLanguageSet({ language: null, by: "ruth" });
  assert.ok(cleared.ok === true);
  assert.deepEqual([cleared.ok, cleared.language], [true, null]);
  assert.equal(cleared.note, word("setup.note.language_chosen_screens"));
  assert.deepEqual(w.m.memberLanguage({ viewer: "ruth" }), { ok: true, language: null, set_at: "2026-10-06T09:02:00.000Z" });
  const ruths = w.st.db.prepare(`SELECT count(*) n FROM member_languages WHERE member='ruth'`).get();
  assert.ok(ruths);
  assert.equal(ruths.n, 2, "appended, never overwritten");
  for (const viewer of [null, "", "class:admin", "nobody"]) assert.equal(w.m.memberLanguage({ viewer }).language, null, String(viewer));
  /* a purge clears no member's choice */
  w.record.purge({});
  assert.equal(w.m.memberLanguage({ viewer: "ada" }).language, "fr");
  const declared = INSTANCE_SETUP_TABLE_DECLARATIONS.find((d) => d.name === "member_languages");
  assert.ok(declared);
  assert.deepEqual(declared.purge, "exempt");
});

test("R64 R29 over the routes: op=memberlanguageset takes the member from the control plane's stamp, never the body, so no one sets it for another; op=memberlanguage reads the stamped viewer's own", async () => {
  const w = await boot();
  const forged = resultOf(await call(w.m, "memberlanguageset?by=ruth", { language: "de", by: "ada", member: "ada" }));
  assert.ok("ok" in forged && "member" in forged);
  assert.deepEqual([forged.ok, forged.member], [true, "ruth"]);
  assert.equal(w.m.memberLanguage({ viewer: "ada" }).language, null);
  const own = resultOf(await call(w.m, "memberlanguage?viewer=ruth"));
  assert.ok("language" in own);
  assert.equal(own.language, "de");
  const stamped = resultOf(await call(w.m, "memberlanguage?viewer=ada", { viewer: "ruth" }));
  assert.ok("language" in stamped);
  assert.equal(stamped.language, null);
  const machine = resultOf(await call(w.m, "memberlanguageset?by=class:ai", { language: "de" }));
  assert.ok("reason" in machine);
  assert.equal(machine.reason, "MACHINE_CANNOT_SET_LANGUAGE");
});

test("R64 N700 jurisdictions.isLocale decides what a language tag is: a tag it refuses is refused LANGUAGE_MALFORMED and one it accepts is kept, over every case, and this module exports no reading of its own", async () => {
  const w = await boot();
  const cases = ["en", "es", "zh-Hant", "de-CH-1996", "x-private", "i-klingon", "en-US-u-ca-gregory", "sgn-BE-FR", "art-lojban",
                 "en_US", "en US", "en,es", "e", "12", "en--US", "-en", "en-", "root", "und", "a".repeat(9), "en-a-bbb-a-ccc",
                 "xx-YYYY-zzzzzzzzzzzz", "de-419-DE"];
  let accepted = 0, refused = 0;
  for (const tag of cases) {
    const r = w.m.memberLanguageSet({ language: tag, by: "ruth" });
    if (isLocale(tag)) { accepted++; assert.ok(r.ok === true, tag); assert.deepEqual([r.ok, r.language], [true, tag], tag); }
    else { refused++; assert.ok(r.ok === false, tag); assert.deepEqual([r.ok, r.reason, r.check], [false, "LANGUAGE_MALFORMED", "C-119.12"], tag); }
  }
  assert.ok(accepted > 0 && refused > 0, "the cases hold tags isLocale accepts and tags it refuses");
  assert.equal("isLanguageTag" in S, false, "no tag reading of this module's own");
});
