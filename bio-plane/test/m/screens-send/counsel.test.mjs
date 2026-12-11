/* screens-send R60: `counsel` lists the packets assembled for the action, each version read again or saved as a file (the Screens
 * page deciding-and-acting, counsel C8, A2, A3; the registry's `counsel` acts; `filings` R11, R13). Every sentence is asserted by
 * its key, never by its English. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { counsel } from "../../../src/screens-action/counsel.mjs";
import { open, text, ops, drew, last, press, button, beside, tipOf, main, listed, versionBlock, day, norm, word, ok, refused,
  FILINGS, VERSION, PACKET, READ, EXPORTED, BYTES, ACTION, PACKET_ID, COUNSEL, READER } from "./kit.mjs";

test("R60: the counsel screen's acts are exactly the registry's three, each with its send", () => {
  assert.deepEqual(counsel.acts.map((a) => a.op), ["counselpacket", "counselpacketread", "counselpacketexport"]);
  for (const a of counsel.acts) assert.equal(typeof a.send, "function", a.op);
});

test("R60: with no version made, the section and its lead are drawn and neither act is offered", async () => {
  const p = await open();
  assert.ok(drew(p, "screen.counsel.made.head") && drew(p, "screen.counsel.made.lead"));
  assert.deepEqual(listed(p), []);
  assert.deepEqual(ops(p), ["counselpacket"]);
  assert.deepEqual(last(p, "filingsfor")?.query.action, ACTION, "the versions are read for this action");
});

test("R60: after `counselpacket` the list is read again and the new version is listed with both acts", async () => {
  let made = false;
  const p = await open({ filingsfor: () => ok(FILINGS(made ? [VERSION()] : [])), counselpacket: () => { made = true; return ok(PACKET()); } });
  assert.deepEqual(listed(p), []);
  await press(p, "counselpacket", { "cp-reason": "We may bring a claim." });
  assert.deepEqual(listed(p), [PACKET_ID + "~1"]);
  assert.deepEqual(ops(p), ["counselpacket", "counselpacketread", "counselpacketexport"]);
  assert.ok(drew(p, "act.counselpacketread.label.counsel", {}, versionBlock(p, 1)) && drew(p, "act.counselpacketexport.label.counsel", {}, versionBlock(p, 1)));
});

test("R60: each version is headed by its number, never by the packet's machine reference", async () => {
  const p = await open({ filingsfor: ok(FILINGS([VERSION(), VERSION({ version: 2, at: "2026-11-04T10:00:00Z" })])) });
  assert.ok(drew(p, "screen.counsel.made.version", { n: "1" }, versionBlock(p, 1)) && drew(p, "screen.counsel.made.version", { n: "2" }, versionBlock(p, 2)));
  assert.ok(!text(p).includes(PACKET_ID), "the machine reference is not drawn");
});

test("R60: the versions are listed newest first, each with who assembled it, when and for whom, and its reason", async () => {
  const older = VERSION({ at: "2026-11-01T10:00:00Z", reason: "First look." });
  const newer = VERSION({ version: 2, at: "2026-11-03T10:00:00Z", reason: "After the reply.", counsel: { name: "B. Advocate" } });
  const p = await open({ filingsfor: ok(FILINGS([older, newer])) });
  assert.deepEqual(listed(p), [PACKET_ID + "~2", PACKET_ID + "~1"]);
  assert.ok(drew(p, "screen.counsel.made.by", { who: "mai", date: day(older.at), counsel: COUNSEL.name, organization: COUNSEL.organisation }, versionBlock(p, 1)));
  assert.ok(drew(p, "screen.counsel.made.by.noorg", { who: "mai", date: day(newer.at), counsel: "B. Advocate" }, versionBlock(p, 2)), "no organization named, none drawn");
  assert.ok(text(p, versionBlock(p, 1)).includes("First look.") && text(p, versionBlock(p, 2)).includes("After the reply."));
  assert.equal(main(p).querySelectorAll('button[data-act="counselpacketread"]').length, 2);
  assert.equal(main(p).querySelectorAll('button[data-act="counselpacketexport"]').length, 2);
});

test("R60: two versions assembled at the same moment are listed by number, the higher first; a row that names no packet is not listed", async () => {
  const at = "2026-11-03T10:00:00Z";
  const p = await open({ filingsfor: ok(FILINGS([VERSION({ at }), VERSION({ version: 3, at }), VERSION({ version: 2, at }), { version: 9, at }, null])) });
  assert.deepEqual(listed(p), [PACKET_ID + "~3", PACKET_ID + "~2", PACKET_ID + "~1"]);
});

test("R60: a version assembled with no counsel named is worded for the team's own review, and no counsel is invented for it", async () => {
  const bare = VERSION({ counsel: null, exports: [{ exported_by: "mai", at: "2026-11-04T09:00:00Z", counsel: null, sha: "ab" }] });
  const p = await open({ filingsfor: ok(FILINGS([bare])) });
  const one = versionBlock(p, 1);
  assert.ok(drew(p, "screen.counsel.made.by.nocounsel", { who: "mai", date: day("2026-11-03") }, one));
  assert.ok(drew(p, "screen.counsel.made.exported.nocounsel", { who: "mai", date: day("2026-11-04") }, one));
  assert.ok(!text(p, one).includes(COUNSEL.name));
});

test("R60: where the record changed since a version, every cause is said in its own words, joined in one sentence", async () => {
  const causes = [{ cause: "determination_superseded", determination: "DET-2026-0004" },
    { cause: "determination_flagged", determination: "DET-2026-0005", causes: [] },
    { cause: "finding_later_edition", finding: "FND-2026-0009", case: "CASE-1", edition: 1, later: 3 },
    { cause: "standard_superseded", standard: "STD-2026-0002" }];
  const p = await open({ filingsfor: ok(FILINGS([VERSION({ basis_changed: { causes } })])) });
  const what = [word("filings.determination_superseded", { determination: "DET-2026-0004", then: "" }), word("filings.determination_flagged", { determination: "DET-2026-0005" }),
    word("filings.finding_later_edition", { finding: "FND-2026-0009", later: "3" }), word("filings.standard_superseded", { standard: "STD-2026-0002" })].join("; ");
  assert.ok(drew(p, "screen.counsel.made.changed", { n: "1", what }, versionBlock(p, 1)));
});

test("R60: a version the record has not changed since says nothing of a change; a cause the answer does not state whole is left out, never drawn as bare data", async () => {
  const same = await open({ filingsfor: ok(FILINGS([VERSION()])) });
  assert.equal(main(same).querySelector("[data-changed]"), null, "nothing changed, nothing said");
  const causes = [{ cause: "determination_superseded", determination: "DET-2026-0004" }, { cause: "finding_later_edition", finding: "FND-2026-0009" },
    { cause: "something_new", determination: "DET-2026-0006" }, null, { cause: "determination_flagged" }];
  const p = await open({ filingsfor: ok(FILINGS([VERSION({ basis_changed: { causes } })])) });
  assert.ok(drew(p, "screen.counsel.made.changed", { n: "1", what: word("filings.determination_superseded", { determination: "DET-2026-0004", then: "" }) }));
  assert.ok(!text(p).includes("FND-2026-0009") && !text(p).includes("DET-2026-0006") && !text(p).includes("something_new"));
  const none = await open({ filingsfor: ok(FILINGS([VERSION({ basis_changed: { causes: [{ cause: "something_new" }] } })])) });
  assert.equal(main(none).querySelector("[data-changed]"), null, "no cause it can word, nothing said");
});

test("R60: \"Read this version\" sends `counselpacketread` for that version, shows its text on the same screen as it was made, and changes nothing", async () => {
  const p = await open({ filingsfor: ok(FILINGS([VERSION(), VERSION({ version: 2, at: "2026-11-04T10:00:00Z" })])), counselpacketread: ok(READ()) });
  const asked = p.byOp("filingsfor").length;
  await press(p, "counselpacketread", {}, { nth: 1 });
  const sent = last(p, "counselpacketread");
  assert.deepEqual([sent?.query.id, sent?.query.version], [PACKET_ID, "1"], "the older version, drawn second, is the one asked for");
  const shown = main(p).querySelector("[data-read]");
  assert.ok(shown && versionBlock(p, 1)?.contains(shown), "the version is drawn in its own place");
  assert.equal(versionBlock(p, 2)?.querySelector("[data-read]"), null, "and under no other version");
  assert.ok(text(p, shown).includes("The matters") && text(p, shown).includes("One matter, not determined.") && text(p, shown).includes("Prepared for review by A. Lawyer."));
  assert.ok(drew(p, "screen.counsel.sections.marking", { counsel: "A. Lawyer, Lawyers LLP" }, shown));
  assert.equal(p.byOp("counselpacketexport").length + p.byOp("counselpacket").length, 0, "reading writes nothing");
  assert.equal(p.byOp("filingsfor").length, asked, "and reads nothing again");
});

test("R60: a version with no counsel named, read again, marks each section for the team's own review, never with the record's raw marking", async () => {
  const p = await open({ filingsfor: ok(FILINGS([VERSION({ counsel: null })])),
    counselpacketread: ok(READ({ marking: "RAW MARKING", sections: { facts: { title: "The matters", marking: "RAW SECTION MARKING", text: "One matter, not determined." } } })) });
  await press(p, "counselpacketread");
  const shown = main(p).querySelector("[data-read]");
  assert.ok(shown && drew(p, "filings.prepared_group_review", {}, shown.querySelector("[data-section]")));
  assert.ok(!text(p, shown).includes("RAW"), "the record's raw marking is not drawn");
});

test("R60: a version that cannot be read is refused by its words and nothing is drawn in its place", async () => {
  const p = await open({ filingsfor: ok(FILINGS([VERSION()])), counselpacketread: refused("NO_SUCH_PACKET", "Nothing is here.") });
  const b = await press(p, "counselpacketread");
  assert.equal(p.byOp("counselpacketread").length, 1);
  assert.equal(main(p).querySelector("[data-read]"), null);
  assert.ok(drew(p, "refusal.NO_SUCH_PACKET", {}, beside(p, b)), "the refusal's words are drawn beside the act");
});

test("R60: \"Save as a file\" says what it does before it is done, sends `counselpacketexport` with the version, has the browser save the marked file, and shows the saved line", async () => {
  let saved = false;
  const line = { exported_by: "mai", at: "2026-11-05T09:00:00Z", counsel: COUNSEL, sha: "cd" };
  const p = await open({ filingsfor: () => ok(FILINGS([VERSION({ exports: saved ? [line] : [] })])), counselpacketexport: () => { saved = true; return ok(EXPORTED()); } });
  assert.equal(main(p).querySelector("[data-exported]"), null, "not saved yet, no saved line");
  const b = button(p, "counselpacketexport");
  assert.ok(tipOf(b).includes(norm(word("act.counselpacketexport.does"))), "what saving does is said on the act before it is done");
  await press(p, "counselpacketexport");
  assert.deepEqual(last(p, "counselpacketexport")?.body, { id: PACKET_ID, version: 1 });
  assert.ok(drew(p, "screen.counsel.made.exported", { who: "mai", date: day(line.at), counsel: COUNSEL.name }, versionBlock(p, 1)), "the saved line is shown on that version");
  const save = versionBlock(p, 1)?.querySelector("[data-saved] button");
  assert.ok(save, "the file is handed to the member beside the version");
  await p.click(save);
  const file = p.files.at(-1);
  assert.equal(file?.name, PACKET_ID + "-1.md");
  assert.equal(await file?.blob.text(), BYTES, "the file is the version's bytes, its marking on every page, unchanged");
  assert.ok(drew(p, "screen.counsel.export.note"));
});

test("R60: a saving the plane refuses saves nothing and shows no saved line", async () => {
  const p = await open({ filingsfor: ok(FILINGS([VERSION()])), counselpacketexport: refused("MACHINE_CANNOT_EXPORT", "Only a member hands a packet to counsel.") });
  const b = await press(p, "counselpacketexport");
  assert.equal(p.byOp("counselpacketexport").length, 1);
  assert.equal(main(p).querySelector("[data-saved]"), null);
  assert.equal(main(p).querySelector("[data-exported]"), null);
  assert.equal(p.files.length, 0);
  assert.ok(drew(p, "refusal.MACHINE_CANNOT_EXPORT", {}, beside(p, b)), "the refusal's words are drawn beside the act");
});

test("R60: a member who may read and not act may read a version, and is offered no assembling and no saving", async () => {
  const p = await open({ whoami: ok(READER), filingsfor: ok(FILINGS([VERSION()])) });
  assert.deepEqual(ops(p), ["counselpacketread"]);
});

test("R60: with the list not read, the packet can still be assembled and no version is drawn", async () => {
  const p = await open({ filingsfor: refused("NO_SUCH_ACTION", "Nothing is here.") });
  assert.ok(ops(p).includes("counselpacket"));
  assert.deepEqual(listed(p), []);
});
