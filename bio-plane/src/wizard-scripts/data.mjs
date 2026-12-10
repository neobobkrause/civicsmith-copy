import { word } from "../setup-words/index.mjs";
/* wizard-scripts' frozen data from the design stream's files (requirements: `build/requirements/wizard-scripts.md`, R13,
 * R22; DEC-139 (5), DEC-148; K1565, K1785, K1790). Pure: the two readings below turn the design files
 * (`docs/development/ux-substrate/screens/registry.json` and `library.json`, at the commit the job's START names) into the
 * forms this module carries; `build-data.mjs` writes them into `screen-registry.mjs` and `civicsmith-library.mjs`, and
 * the tests hold the written data equal to these readings of the vendored files. */

/**
 * @typedef {Object} OwedAct R13: an act the registry marks owed, carried apart until its op is declared
 * @property {string} op the op it names
 * @property {string | null} dec the decision or ruling that owes it, or null where the file names none
 * @property {number} at how many of the screen's `acts` precede it
 * @bound at: whole number, zero to the number of the screen's acts
 */
/**
 * @typedef {Object} Screen R13: a screen of the registry, as `SCREEN_REGISTRY` carries it
 * @property {string} id
 * @property {string} name
 * @property {string} purpose
 * @property {string[]} acts the op of each act marked `declared` or `function`, in the file's order, each once
 * @property {OwedAct[]} owed
 */
/**
 * @typedef {Object} Draft R22: what a step prepares from: a template, by `@<handle>`
 * @property {string} template
 */
/**
 * @typedef {Object} Step R22: a step of a script's version
 * @property {string} screen
 * @property {string | null} act its op, or null where the step names none
 * @property {string} what
 * @property {string} why
 * @property {Draft} [draft]
 * @property {string} [via] the id of the script its side trip opens (R2)
 */
/**
 * @typedef {Object} Approval R22: who approved a version, when, and under which ruling
 * @property {string} by
 * @property {string} at the date, `YYYY-MM-DD`
 * @property {string} [ruling]
 */
/**
 * @typedef {Object} EarlierVersion R22 (R1, R7): a version a later one replaced
 * @property {number} version
 * @property {Step[]} steps
 * @property {string} author
 * @property {Approval} approved
 * @property {string | undefined} [source] the commit its steps come from
 */
/**
 * @typedef {Object} Script R22: a script of the Civicsmith library, as `CIVICSMITH_LIBRARY` carries it
 * @property {string} id
 * @property {string} name
 * @property {string | null} start the screen it starts on
 * @property {string} origin
 * @property {string} scope
 * @property {boolean} required
 * @property {number} version
 * @property {Step[]} steps
 * @property {string} author
 * @property {Approval} approved
 * @property {string | undefined} [source] the commit its steps come from
 * @property {EarlierVersion[]} [earlier] each earlier version, oldest first
 * @bound version: whole number, 1 or more
 */
/**
 * @typedef {Object} Door R33: a front door, naming script ids in the file's order
 * @property {string} door
 * @property {string[]} scripts
 */
/**
 * @typedef {Object} ElsewhereDoor R37: the sixth door, which names no script and opens a route
 * @property {string} door
 * @property {ReadonlyArray<string>} scripts
 * @property {string} opens
 */
/**
 * @typedef {Object} SourceOf R41, R42: the design file a carried file is generated from
 * @property {string} commit
 * @property {string} path
 * @property {string} sha256
 */
/**
 * @typedef {Object} RegistryFileAct an act as `registry.json` holds it
 * @property {string} op
 * @property {string} [status]
 */
/**
 * @typedef {Object} RegistryFileScreen a screen as `registry.json` holds it
 * @property {string} id
 * @property {string} name
 * @property {string} purpose
 * @property {RegistryFileAct[]} [acts]
 */
/**
 * @typedef {Object} RegistryFile the design stream's `registry.json`, as this module reads it
 * @property {RegistryFileScreen[]} [screens]
 */
/**
 * @typedef {Object} LibraryFileStep a step as `library.json` holds it
 * @property {string} screen
 * @property {string | null} [act]
 * @property {string} what
 * @property {string} why
 * @property {Draft | null} [draft]
 * @property {string | null} [via] the name of the script its side trip opens
 */
/**
 * @typedef {Object} LibraryFileVersion a version as `library.json` holds it
 * @property {number} [version]
 * @property {LibraryFileStep[]} [steps]
 */
/**
 * @typedef {Object} LibraryFileScript a script as `library.json` holds it
 * @property {string} id
 * @property {string} name
 * @property {string | null} [start]
 * @property {LibraryFileVersion[]} [versions]
 */
/**
 * @typedef {Object} LibraryFileDoor a front door as `library.json` holds it
 * @property {string} door
 * @property {string[]} [scripts]
 * @property {string} [opens]
 */
/**
 * @typedef {Object} LibraryFile the design stream's `library.json`, as this module reads it
 * @property {LibraryFileScript[]} [scripts]
 * @property {LibraryFileDoor[]} [doors]
 */
/**
 * @typedef {Object} Adoption R22 (K2241): newer versions BOB adopts, from the library at `source`
 * @property {ReadonlyArray<string>} ids the scripts, by id
 * @property {number} version the version each becomes
 * @property {string} source the commit of the library they are taken from
 * @property {Approval} approved
 * @bound version: whole number, 2 or more
 */
/**
 * @typedef {Object} Addition R30 (K2241): scripts BOB adds at version 1, from the library at `source`
 * @property {ReadonlyArray<string>} ids the scripts, by id
 * @property {string} source the commit of the library they are taken from
 * @property {Approval} approved
 */
/**
 * @typedef {Object} Retaking R42: the library re-taken from the file's content at `source`
 * @property {string} source
 * @property {Approval} approved
 */
/**
 * @typedef {Object} ActGap R41: a registry act with no declaration
 * @property {string} screen
 * @property {string} act
 * @property {boolean} owed
 */

/** R13: an act the file marks owed: `owed:<op> DEC-n`, or `owed:<op> Kn` when a BOB ruling owes it (since PR #13). */
export const OWED_ACT = /^owed:([a-z][a-z0-9]*)(?:\s+(DEC-\d+|K\d+))?$/;
/** R22: who authored the Civicsmith library, and who approved its first version and when (DEC-148). */
export const LIBRARY_AUTHOR = "civicsmith";
/** @type {Approval} */
const FIRST_APPROVAL = { by: "Bob", at: "2026-10-06" };
/** @type {Approval} */
export const LIBRARY_APPROVED = deepFreeze(FIRST_APPROVAL);
/** R22 (T37, T41; K2241): the newer versions BOB adopts from the design stream's library (Bob: "I don't need to approve
 *  wizard scripts"), each script by name, the version it becomes, the commit of the library it is taken from, and who
 *  adopted it when under which ruling: T37's four from PR #14's merge (`e08cd35ecb`), T41's two from PR #19's
 *  (`3660c18803`; DEC-188 (8), DEC-184; K2484). */
/** @type {ReadonlyArray<Adoption>} */
export const LIBRARY_ADOPTED = Object.freeze([
  Object.freeze({ ids: Object.freeze(["WIZ-c887066cc553dd41", "WIZ-426b9c2e8b128b6b", "WIZ-33b5887790b7561b", "WIZ-a15d174f7a2c1dc5"]), version: 2,
                  source: "e08cd35ecb", approved: Object.freeze({ by: "BOB", at: "2026-10-08", ruling: "K2241" }) }),
  Object.freeze({ ids: Object.freeze(["WIZ-74328804ddae3503", "WIZ-8e7e2fac33d069f8"]), version: 2,
                  source: "3660c18803", approved: Object.freeze({ by: "BOB", at: "2026-10-10", ruling: "K2241" }) }),
  /* T46 (R30; DEC-194 (4); N913): Start and send's step on `communicationprepare` names no template */
  Object.freeze({ ids: Object.freeze(["WIZ-a8c349d7d71b6bb0"]), version: 2,
                  source: "3f40899950", approved: Object.freeze({ by: "BOB", at: "2026-10-12", ruling: "K2241" }) }),
  /* T47 (R32; DEC-198 (2); N992): Connect sends the code by `subscriptionsignin`, an API key by `accountreferenceset`, and
     disconnects by `subscriptiondisconnect`, from PR #31's merge */
  Object.freeze({ ids: Object.freeze(["WIZ-74328804ddae3503"]), version: 3,
                  source: "a0fab7abf0", approved: Object.freeze({ by: "BOB", at: "2026-10-14", ruling: "K2241" }) }),
  /* T47 (R36; DEC-205 (3), DEC-207 (10), DEC-208 (2), DEC-213 (1); K3062, K3127): the newest of the two required flows at
     PR #33's head as merged into `tranche/T47` at L11's START (6f0d88d8d5): Set up and claim's step 1 on the Workers Paid
     plan and step 14 on `hostingaccessset`; the ceremony's steps 9–11 re-worded */
  Object.freeze({ ids: Object.freeze(["WIZ-c887066cc553dd41", "WIZ-426b9c2e8b128b6b"]), version: 3,
                  source: "f90b187c7b", approved: Object.freeze({ by: "BOB", at: "2026-10-14", ruling: "K2241" }) }),
  /* T48 (R38; DEC-220, DEC-221; K3190, K3192 D1): the newest of the two at PR #34's merge (`4664e8efd4`): Set up and claim's
     step 3 with no act (the self-test runs within install) and Start and send in DEC-221's spelling */
  Object.freeze({ ids: Object.freeze(["WIZ-c887066cc553dd41"]), version: 4,
                  source: "4664e8efd4", approved: Object.freeze({ by: "BOB", at: "2026-10-14", ruling: "K2241" }) }),
  Object.freeze({ ids: Object.freeze(["WIZ-a8c349d7d71b6bb0"]), version: 3,
                  source: "4664e8efd4", approved: Object.freeze({ by: "BOB", at: "2026-10-14", ruling: "K2241" }) }),
]);
/** R33, R41 (T47, T50; DEC-198 (4), DEC-266; N992, N1130): the commit of the library whose `doors` are carried as the front
 *  doors: the design commit named at T50's START, whose file holds the sixth door. */
export const DOORS_SOURCE = "1cc4a957f0";
/** R42 (T50; N1130; DEC-266, DEC-279, DEC-281; K2241, which needs no approval from Bob): the library re-taken from the
 *  design file's content at the design commit named at T50's START (`7be06eb4cb`, the design branch's last merge into
 *  `tranche/T50`, K3750): every script whose name or steps differ from its latest carried version gains the file's
 *  content as its next version, approved as the entry records, the earlier version kept (R1, R7). */
/** @type {ReadonlyArray<Retaking>} */
export const LIBRARY_RETAKEN = Object.freeze([
  Object.freeze({ source: "2a64c5ae77", approved: Object.freeze({ by: "BOB", at: "2026-10-17", ruling: "K2241" }) }),
  /* T51 fix round (R45; DEC-384; K4197): the welcome wizard's step 4, reworded */
  Object.freeze({ source: "1cc4a957f0", approved: Object.freeze({ by: "BOB", at: "2026-10-20", ruling: "K2241" }) }),
]);
/** R30 (T46; DEC-194 (5); N913; K2241): the scripts BOB adds to the library from a newer design file, each by name, at
 *  version 1, from the commit of the library it is taken from, approved by BOB on the date of the adoption; none
 *  required (R22's three stay the only required ones). */
/** @type {ReadonlyArray<Addition>} */
export const LIBRARY_ADDED = Object.freeze([
  Object.freeze({ ids: Object.freeze(["WIZ-f06504b9133b8d61", "WIZ-bd7bde2c61b6badb", "WIZ-33cece8a68e76f58",
                                        "WIZ-d0cdcee9437b213b", "WIZ-a17835c4d8235f65"]),
                  source: "3f40899950", approved: Object.freeze({ by: "BOB", at: "2026-10-12", ruling: "K2241" }) }),
  /* T48 (R38; DEC-226 (5); K3190): the update wizard, at version 1, from PR #34's merge */
  Object.freeze({ ids: Object.freeze(["WIZ-7de505135a9ecd4f"]),
                  source: "4664e8efd4", approved: Object.freeze({ by: "BOB", at: "2026-10-14", ruling: "K2241" }) }),
]);
/** R22: the three required scripts, by name (DEC-148). */
/** @type {ReadonlyArray<string>} */
export const REQUIRED_NAMES = Object.freeze([word("wizard.WIZ-c887066cc553dd41.name"), word("wizard.WIZ-7db08189cc0e58c3.name"), word("wizard.WIZ-426b9c2e8b128b6b.name")]);

/** R41 (T50; K3471): the installer's four routes. The registry owes them (`owed:installupdate` and the others), but they are
 *  the installer's routes, not plane ops: the check that every registry act has a declaration excludes them by name. */
/** @type {ReadonlyArray<string>} */
export const INSTALLER_ROUTES = Object.freeze(["installupdate", "installalongside", "installremove", "installremoveconfirm"]);

/** R41 (pure): the acts of the registry (`screensFromFile`'s form, as `SCREEN_REGISTRY` carries it) that have no declaration.
 *  `declared` is what the member op table holds, aliases included (a Set, a list of names or an object keyed by name). Each
 *  gap is `{screen, act, owed}`, in the registry's order: an act the file marks `declared` or `function` that `declared` lacks
 *  (`owed: false`), and an owed act whose op `declared` lacks (`owed: true`: R13 registers it once its op is declared), but
 *  never one of `INSTALLER_ROUTES`. `[]` when every registry act has its declaration. Writes nothing; never throws.
 *  @param {{screens?: ReadonlyArray<Screen> | null, declared?: Set<string> | string[] | {[name: string]: unknown} | null}} [arg]
 *  @returns {ActGap[]} */
export function registryActGaps({ screens = [], declared = [] } = {}) {
  const have = declared instanceof Set ? declared : new Set(Array.isArray(declared) ? declared : declared && typeof declared === "object" ? Object.keys(declared) : []);
  /** @type {ActGap[]} */
  const gaps = [];
  for (const s of listOf(screens)) {
    for (const act of listOf(s.acts)) if (!have.has(act)) gaps.push({ screen: s.id, act, owed: false });
    for (const o of listOf(s.owed)) if (!have.has(o.op) && !INSTALLER_ROUTES.includes(o.op)) gaps.push({ screen: s.id, act: o.op, owed: true });
  }
  return gaps;
}

/** R13 (DEC-139 (5)): the registry's screens as `[{id, name, purpose, acts, owed}]`: `acts` the op of each act marked
 *  `declared` or `function`, in the file's order; `owed` each act marked `owed`, `{op, dec, at}`, `at` the number of
 *  `acts` that precede it, so an owed act whose op is declared is registered in the file's order (R13; DEC-148).
 *  @param {RegistryFile | null | undefined} file
 *  @returns {Screen[]} */
export function screensFromFile(file) {
  /** @type {Screen[]} */
  const out = [];
  for (const s of listOf(file && file.screens)) {
    /** @type {string[]} */
    const acts = [];
    /** @type {OwedAct[]} */
    const owed = [];
    for (const a of listOf(s.acts)) {
      /* R45: an op the file lists for two acts of one screen (members: confirm and withdraw an expertise) is one act here */
      if (a.status === "declared" || a.status === "function") { if (!acts.includes(a.op)) acts.push(a.op); }
      else if (a.status === "owed") {
        const m = OWED_ACT.exec(String(a.op ?? "").trim());
        if (m) owed.push({ op: m[1] ?? "", dec: m[2] ?? null, at: acts.length });
      }
    }
    out.push({ id: s.id, name: s.name, purpose: s.purpose, acts, owed });
  }
  return out;
}

/** R22 (DEC-148): the library's scripts in R1's form, each `{id, name, start, origin, scope, required, version, steps,
 *  author, approved}`: the file's id, name, start, steps and order; one version, 1, approved by Bob on 6 October 2026
 *  and authored by the Civicsmith library; required exactly for the three DEC-148 names; a step's side trip, named in
 *  the file by the script's name, carried as that script's id (R2's `via`); an owed act as its op (R13). The file's
 *  `note`, `journeys` and `approved` are design notes and are not carried.
 *  @param {LibraryFile | null | undefined} file
 *  @param {string | null} [commit] the commit each script's `source` names; none where null
 *  @returns {Script[]} */
export function libraryFromFile(file, commit = null) {
  const scripts = listOf(file && file.scripts);
  const byName = new Map(scripts.map((s) => [s.name, s.id]));
  return scripts.map((s) => {
    const v = listOf(s.versions).find((x) => x.version === 1) || (s.versions || [])[0] || { steps: [] };
    const steps = stepsOf(s, v, byName);
    /** @type {Script} */
    const script = { id: s.id, name: s.name, start: s.start ?? (steps[0] ? steps[0].screen : null), origin: "civicsmith", scope: "group",
                     required: REQUIRED_NAMES.includes(s.name), version: 1, steps, author: LIBRARY_AUTHOR, approved: { ...LIBRARY_APPROVED } };
    if (commit) script.source = commit;
    return script;
  });
}

/** R22 (T37, T41, T46, T47; K2241), R30, R32, R36: the library with BOB's adopted and added versions: each script of
 *  `base` (its version 1, at `baseCommit`) that an entry of `adopted` names takes the steps of the newer file at that
 *  entry's `source` commit (`newer`, `[{file, commit}]`; the design file keeps its latest steps as its own version) as
 *  the adopted version, approved as the entry records, the version it replaces kept in `earlier` (R1: a version's steps
 *  never change; R7: the earlier version then `updated`). Entries apply in their order, so a script adopted twice
 *  (Connect: version 2 at T41, version 3 at T47) keeps every earlier version, oldest first. The newer file's id, name,
 *  start and required are the script's (R22: kept unless the file changes them). Each script an entry of `added` names
 *  joins the library from that entry's file as its version 1, approved as the entry records, never required, at its
 *  place in that file's order (before the first script that follows it there and is already held; else last). Last,
 *  each entry of `retaken` (R42, T50) brings every script of its file to the file's content, as a next version.
 *  @param {LibraryFile | null | undefined} baseFile
 *  @param {string | null} baseCommit
 *  @param {ReadonlyArray<{file: LibraryFile, commit: string}>} [newer]
 *  @param {ReadonlyArray<Adoption>} [adopted]
 *  @param {ReadonlyArray<Addition>} [added]
 *  @param {ReadonlyArray<Retaking>} [retaken]
 *  @returns {Script[]}
 *  @throws {Error} when an entry names a commit not given, a script its file does not hold, a version that does not
 *  follow the one held, or a script added twice; or a re-taken file holds a script the library does not */
export function adoptedLibrary(baseFile, baseCommit, newer = [], adopted = LIBRARY_ADOPTED, added = LIBRARY_ADDED, retaken = LIBRARY_RETAKEN) {
  const base = libraryFromFile(baseFile, baseCommit);
  const read = new Map(listOf(newer).map((n) => [n.commit, libraryFromFile(n.file, n.commit)]));
  const files = new Map([...read].map(([c, list]) => [c, new Map(list.map((e) => [e.id, e]))]));
  /** @type {(source: string, id: string, what: string) => Script} */
  const fileAt = (source, id, what) => {
    const from = files.get(source);
    if (!from) throw new Error(`library: '${id}' is ${what} from ${source}, which is not given`);
    const n = from.get(id);
    if (!n) throw new Error(`library: '${id}' is ${what} but the file at ${source} does not hold it`);
    return n;
  };
  const out = base.map((e) => adopted.filter((x) => x.ids.includes(e.id)).reduce((held, a) => {
    if (a.version <= held.version) throw new Error(`library: '${e.id}' version ${a.version} does not follow version ${held.version}`);
    const n = fileAt(a.source, e.id, "adopted");
    const { version, steps, author, approved, source } = held;
    return { ...n, version: a.version, approved: { ...a.approved }, earlier: [...(held.earlier || []), { version, steps, author, approved, source }] };
  }, e));
  for (const a of listOf(added)) {
    for (const id of a.ids) {
      if (out.some((e) => e.id === id)) throw new Error(`library: '${id}' is added but the library already holds it`);
      const n = fileAt(a.source, id, "added");
      const order = (read.get(a.source) ?? []).map((e) => e.id);
      const next = order.slice(order.indexOf(id) + 1).map((x) => out.findIndex((e) => e.id === x)).find((i) => i >= 0);
      out.splice(next === undefined ? out.length : next, 0, { ...n, required: false, version: 1, approved: { ...a.approved } });
    }
  }
  /* R42 (T50): the library re-taken from the file's content. Each entry of `retaken` reads the whole file at its `source`:
     a script it holds (by id) whose name, start or steps differ from the latest version carried gains the file's content
     as the next version, approved as the entry records, the latest kept in `earlier`; `required` stays what the script
     was (R22: the three), the file's id, name, start and steps are the script's. A script the file holds and the library
     does not is an error: the library holds every script of the file. */
  for (const r of listOf(retaken)) {
    const file = read.get(r.source);
    if (!file) throw new Error(`library: the library is re-taken from ${r.source}, which is not given`);
    for (const n of file) {
      const i = out.findIndex((e) => e.id === n.id);
      if (i < 0) throw new Error(`library: the file at ${r.source} holds '${n.name}', which the library does not`);
      const held = out[i];
      if (held === undefined) continue;
      if (held.name === n.name && held.start === n.start && JSON.stringify(held.steps) === JSON.stringify(n.steps)) continue;
      const { version, steps, author, approved, source } = held;
      out[i] = { ...n, required: held.required, version: version + 1, approved: { ...r.approved },
                 earlier: [...(held.earlier || []), { version, steps, author, approved, source }] };
    }
  }
  return out;
}

/** R37 (T48; DEC-227 (1)): the sixth front door, the way out, `{door, scripts: [], opens}`: carried as this frozen data unless
 *  `library.json`'s `doors` holds a door of that name at the commit the job's START names (then the file's, normalised to
 *  this form). It names no script and opens the `elsewhere` route; its words are `door.front.elsewhere.*`, read by the
 *  interface. */
export const ELSEWHERE = "elsewhere";
/** @type {ElsewhereDoor} */
export const ELSEWHERE_FROZEN = deepFreeze({ door: ELSEWHERE, scripts: [], opens: ELSEWHERE });

/** R33 (T47; DEC-198 (4)): the file's front doors, each `{door, scripts}` in the file's order, `scripts` the script ids
 *  it names in its order, each a script the file holds (a door naming one it does not hold is an error, as a side trip
 *  is). Nothing else of a door is carried: its words are `words.json`'s `door.front.*`, read by the interface.
 *  @param {LibraryFile | null | undefined} file
 *  @returns {Door[]}
 *  @throws {Error} when a door names a script the file does not hold */
export function doorsFromFile(file) {
  const ids = new Set(listOf(file && file.scripts).map((s) => s.id));
  return listOf(file && file.doors).map((d) => {
    const scripts = listOf(d.scripts).map((id) => {
      if (!ids.has(id)) throw new Error(`library: the door '${d.door}' names a script '${id}' the library does not hold`);
      return id;
    });
    return { door: d.door, scripts };
  });
}

/**
 * @param {LibraryFileScript} s
 * @param {LibraryFileVersion} v
 * @param {Map<string, string>} byName
 * @returns {Step[]}
 */
function stepsOf(s, v, byName) {
    return (v.steps || []).map((t) => {
      const owed = typeof t.act === "string" ? OWED_ACT.exec(t.act.trim()) : null;
      /** @type {Step} */
      const step = { screen: t.screen, act: owed ? owed[1] ?? null : t.act ?? null, what: t.what, why: t.why };
      if (t.draft !== undefined && t.draft !== null) step.draft = t.draft;
      if (t.via !== undefined && t.via !== null) {
        if (!byName.has(t.via)) throw new Error(`library: '${s.name}' names a side trip '${t.via}' the library does not hold`);
        const via = byName.get(t.via);
        if (via !== undefined) step.via = via;
      }
      return step;
    });
}

/** The list `x` is, or an empty one where it is none: the readings take only what the file holds as a list.
 *  @template T
 *  @param {ReadonlyArray<T> | null | undefined} x
 *  @returns {ReadonlyArray<T>} */
function listOf(x) {
  /** @type {unknown} */
  const probe = x;
  return Array.isArray(probe) && x ? x : [];
}

/** Freezes a value deeply, for the carried data, and hands it back.
 *  @template T
 *  @param {T} v
 *  @returns {T} */
export function deepFreeze(v) {
  if (v && typeof v === "object" && !Object.isFrozen(v)) { for (const k in v) if (Object.hasOwn(v, k)) deepFreeze(v[k]); Object.freeze(v); }
  return v;
}
