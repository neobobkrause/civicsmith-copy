/* NEGATIVE CONTROL: (run 2026-07-31) stop stamping a session lease with the signed-in member (index.mjs: set the lease `actor` to `token:${cls}` unconditionally instead of `viaSession ? sessMember : ...`) -> 1 assertion fails ("session lease is stamped with the member, not the claimed actor"); restored, 55 pass. */
/* NEGATIVE CONTROL: (run 2026-08-03, D-157) restore the PRE-FIX projection — store.mjs Store.memberList, replace `const pairs = administer === true || administer === "1"` with `const pairs = true`, so cover is selected for every caller as it was before -> 6 assertions fail, NAMING both non-administrator callers that received the pairing: the ORDINARY MEMBER SESSION ("and receives NO cover field at all", "and the whole answer carries no cover value smuggled elsewhere", "a member cannot stamp itself an administrator") and the shared MEMBER_TOKEN ("the shared MEMBER_TOKEN receives NO cover field either", "no cover value reaches the machine member credential", "nor can the shared machine credential"); restored byte-identical, 71 pass. The probe assertions correctly do NOT fail: probe answers from the empty `scratch` roster, so there is no row to leak — an outcome that costs nothing to produce is not evidence, and it is the scratch confinement rather than this projection that holds there. */
/* NEGATIVE CONTROL, the other direction: (run 2026-08-03, D-157) delete the SERVER STAMP — index.mjs, disable the `if (op === "memberlist") inner.searchParams.set("administer", ...)` block -> 7 assertions fail. Two things are proved at once. FAIL CLOSED: every administrator assertion fails (root token, admin session, in-app administrator's session, and the "roster records a cover" block below), because an unstamped call yields handles and no cover — losing the stamp loses the pairing rather than leaking it. And THE IMPOSTOR RULE: "a member cannot stamp itself an administrator" fails, because with the server's `set` gone the caller's own `administer=1` survives the parameter copy and is honoured. Restored byte-identical, 71 pass. */
/* NEGATIVE CONTROL (REC-39, the refused sign-in's words), TWO arms, both RUN 2026-08-05, src/store.mjs restored BYTE-IDENTICAL after each (sha256 84801ad6… before and after both):
   (a) STRIP A DETAIL — in the sign-in's `login()` (then `store.mjs`; now `credentials`) drop `detail: Store.LOGIN_REFUSAL_DETAIL.BAD_PASSWORD` from the BAD_PASSWORD return, which is the state UI-24 measured and refused to paper over -> 2 FAIL (77/79 at the time) naming the bare code: "a refused login carries a SENTENCE, not only a code" and "BAD_PASSWORD says what the mechanism did". AND THE MEASUREMENT THAT MATTERS MORE: `civicos-ui/test/auth-surface.test.mjs` STAYS GREEN at all 62 under the same edit, because its `PLANE_WORDS` mock answers `{reason:"BAD_PASSWORD"}` by hand — a copy that agrees with the plane at zero cost. The UI harness cannot see this class at all; this suite is the only instrument for it, and tying that mock to the plane is routed as a delegation rather than done here.
   (a-instrument) THE FIRST RUN OF ARM (a) MADE THIS SUITE THROW rather than fail, because the assertions read `.detail.length` off an absent field — D-93's lesson (a chain that stops at the first failure hides everything after it) reproduced INSIDE a negative control, exactly as readingname.test.mjs's arm (a) hid 13 failures. Every detail read now goes through `det()`, which is why arm (a) reports 2 failures and lets the other 77 run.
   (b) GIVE THE WRAPPER ARM ITS OWN HONEST-LOOKING SENTENCE — in the DO dispatch's `login:` wrapper, replace the shared `Store.LOGIN_REFUSAL_DETAIL.NO_SUCH_ROLE` with "this role is registered here and its membership is no longer active, so it cannot sign in." (true of that branch, which is exactly what makes it dangerous) -> 3 FAIL (78/81) naming the two-arm byte-equality, the "no ACTIVE credential" content pin, and the both-possibilities pin. This is the failure the one-constant arrangement exists to prevent: the reason CODE still collapses revocation into never-existed while the SENTENCE announces it.
   (b-instrument) ARM (b)'s FIRST RUN EXPOSED A WRONG PIN AND IT WAS CORRECTED, NOT EXEMPTED: the byte-equality assertion had compared `member:nobody` against `member:meilan`, and BOTH are answered by the wrapper (it refuses an absent member row as well as an inactive one), so the two arms were never actually compared. `login()`'s own arm is reached by a role with no `member:` prefix; the pin now uses one. Before the correction arm (b) fired only 2.
   Restored -> 81/81. */
/* NEGATIVE CONTROL (REC-41, closing D-188 and revisiting REC-39's decision), THREE arms, ALL RUN 2026-08-05, `src/store.mjs` restored BYTE-IDENTICAL after each (sha256 40872e0e… before and after all three; `src/setup.mjs` 6aae2b79… and this file c5a24137… untouched by the controls):
   (a) THE ITEM'S OWN — RESTORE THE ROSTER. In `store.mjs bootstrapState()` put back `const roles = this.#rows("SELECT role, updated FROM credentials")` and the `roles,` key on the returned object -> 4 FAIL (89/93), and the failures NAME the disclosure rather than reporting a shape mismatch: `["$.roles.0.role = \"member:ruth\"","$.roles.1.role = \"admin\"","$.roles.2.role = \"member:meilan\""]` on the role sweep and `["$.roles.0.updated = \"2026-08-04T19:08:37.880Z\"", …]` on the date sweep, plus the no-nesting and exact-key-set arms. FOUR ARMS FIRE ON ONE DEFECT ON PURPOSE: the sweep is over the WHOLE response by CLASS OF FACT (any role name, any instant, any collection, any unexpected key) and not a check for the name `roles`, because REC-44's control (a) measured that a surface goes on answering correctly and ADDITIONALLY answers wrongly — a `"roles" in b === false` pin would have been satisfied by the identical leak under the name `credentials`, `members`, or nested inside `state`.
   (b) RE-SPLIT THE REFUSALS — return `NO_SUCH_ROLE` with its own sentence from `login()`'s no-credentials arm and `BAD_PASSWORD` with its own from the derivation arm, i.e. the shape REC-39 shipped -> 8 FAIL (85/93): the two code pins, the collapse pin, the retired-code pin, the four-arm equality, the counted-set pin and the shared-sentence content pin. This is the arm that proves the SECOND half of REC-41 is enforced and not merely commented.
   (c) NEUTER THE COST EQUALISER — make `Store.#payLoginCost` a no-op -> 2 FAIL (91/93), and this is the arm worth reading, because EVERY WIRE ASSERTION STAYS GREEN under it: the codes are identical, the sentences are byte-equal, the sweep is clean, and the enumeration oracle is wide open anyway. MEASURED: wrong-password 6.7ms · no-credential 0.6ms (0.09x) · no-such-member 0.6ms (0.08x) — an eleven-fold gap that answers "is this an active member" to anyone with a timer and any password at all, which is precisely the roster arm (a) removes. With the equaliser restored the three arms land within 4% of each other (7.5 / 7.3 / 7.2 ms). A collapse asserted only on the wire would have passed this suite completely.
   Restored -> 93/93. */
/* Member credentials and the session write powers.
 *
 * Runs the full Worker (the plane's `src/plane/index.mjs`) under miniflare with the DO bound, so
 * every assertion crosses the real surface: op registry, classification,
 * session rules, author stamping. No R2 here; intake without evidence
 * storage must work, per the installer doctrine that R2 is optional.
 *
 * Negative-control detail: stop stamping a session lease with the signed-in member (index.mjs: set the lease `actor` to `token:${cls}` unconditionally instead of `viaSession ? sessMember : ...`) -> 1 assertion fails ("session lease is stamped with the member, not the claimed actor"); restored, 55 pass.
 *
 * D-157 (2026-08-03) added the section-3 block at the end: only administrators
 * see cover and handle TOGETHER. It is asserted HERE and not in
 * `test/m/membership/` deliberately — those suites drive the module directly,
 * and the whole rule turns on which credential authenticated,
 * which only the control plane knows. Its two negative controls are recorded
 * above: one restores the pre-fix projection and names the callers that leaked;
 * the other deletes the server stamp and proves the projection fails closed and
 * cannot be talked into opening by a caller who names the stamp himself.
 */
import "./stdio.mjs";                 /* D-282: a suite's own exit must not discard the suite's own output */
import "./sandbox.mjs"; /* D-186: owns $TMPDIR for this process and removes it on exit */
import { Miniflare } from "miniflare";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
const SRC = fileURLToPath(new URL("../src/plane/index.mjs", import.meta.url));

const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } },
  bindings: { ADMIN_TOKEN: "t-admin-1", MEMBER_TOKEN: "t-member-1", PROBE_TOKEN: "t-probe-1", VERSION: "test" },
});


/* ------------------------------------------------------------------ reading what the ops answer
 *
 * The ops' answers are this module's own (R2): read member by member, as the plain reads they replace read them. */
/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** A list read by item. @typedef {unknown[]} Items */
/** @param {unknown} v @returns {v is Items} */
const isList = (v) => Array.isArray(v);
/** One member of a value that is not null or undefined, as the language reads it for the values JSON holds: an
 *  object's member, a text's length or character, and nothing of a number or a boolean.
 *  @param {unknown} at @param {string | number} k @returns {unknown} */
const member = (at, k) => isMembers(at) ? at[k]
  : typeof at === "string" ? (k === "length" ? at.length : typeof k === "number" ? at[k] : undefined) : undefined;
/** `v.a.b`: a step from null or undefined throws a TypeError, as that read would.
 *  @param {unknown} v @param {...(string | number)} path @returns {unknown} */
const get = (v, ...path) => {
  let at = v;
  for (const k of path) {
    if (at === null || at === undefined) throw new TypeError(`Cannot read properties of ${at} (reading '${k}')`);
    at = member(at, k);
  }
  return at;
};
/** `v?.a?.b`: a step from null or undefined reads undefined. @param {unknown} v @param {...(string | number)} path
 *  @returns {unknown} */
const opt = (v, ...path) => {
  let at = v;
  for (const k of path) at = at === null || at === undefined ? undefined : member(at, k);
  return at;
};
/** A list the code below calls `what` on; anything else throws a TypeError, as calling it would.
 *  @param {unknown} v @param {string} what @returns {unknown[]} */
const list = (v, what) => {
  if (!isList(v)) throw new TypeError(`${what} is not a function`);
  return v;
};
/** A text the code below calls `what` on; anything else throws a TypeError, as calling it would.
 *  @param {unknown} v @param {string} what @returns {string} */
const text = (v, what) => {
  if (typeof v !== "string") throw new TypeError(`${what} is not a function`);
  return v;
};
/** `k in r`, as the language reads it: a value that is no object throws a TypeError. @param {unknown} r @param {string} k
 *  @returns {boolean} */
const has = (r, k) => {
  if (!isMembers(r)) throw new TypeError(`Cannot use 'in' operator to search for '${k}' in ${String(r)}`);
  return k in r;
};
/** `Object.entries(v)`, as the language reads it for the values JSON holds: null or undefined throws a TypeError, an
 *  object gives its own members, a text its characters, a number or a boolean none.
 *  @param {unknown} v @returns {Array<[string, unknown]>} */
const entriesOf = (v) => {
  if (v === null || v === undefined) throw new TypeError("Cannot convert undefined or null to object");
  if (isMembers(v)) return Object.entries(v);
  if (typeof v === "string") return Array.from({ length: v.length }, (_, i) => [String(i), v[i]]);
  return [];
};
/** `Object.keys(v)`, read as `entriesOf` reads it. @param {unknown} v @returns {string[]} */
const keysOf = (v) => entriesOf(v).map(([k]) => k);
/** `v`, where it is a number; else the TypeError calling `toFixed` on undefined throws. @param {number | undefined} v
 *  @returns {number} */
const must = (v) => { if (v === undefined) throw new TypeError("Cannot read properties of undefined (reading 'toFixed')"); return v; };

/** @param {string} s @returns {string} */
const sha = (s) => createHash("sha256").update(s).digest("hex");
/* admission R20 (T36-36, K2166): a credential is read only from the Authorization header or the body, never the
   address (`CREDENTIAL_IN_ADDRESS`). The suite still names its credential as `token=…` in each call, for readability;
   these helpers lift it out of the address into `Authorization: Bearer …` before the request is sent. */
/* A POST's method and body are handed to Miniflare beside the headers as members written out, the object the spread
   of `init` made, each a literal handed straight to dispatchFetch, so no value of an open kind is spread or
   handed into its request (R6); the headers are name-value pairs, the
   request the object made (R17). */
/** What a call hands Miniflare past the address: a POST's method and body. @typedef {{method: string, body: string}} Init */
/** @param {string} q @param {Init} [init] */
const send = (q, init) => {
  const params = new URLSearchParams(q);
  const token = params.get("token");
  params.delete("token");
  /** @type {Array<[string, string]>} the credential, as a name-value pair */
  const headers = token === null ? [] : [["authorization", `Bearer ${token}`]];
  const url = "http://x/api/?" + params;
  return init ? mf.dispatchFetch(url, { method: init.method, body: init.body, headers }) : mf.dispatchFetch(url, { headers });
};
/** @param {string} q @returns {Promise<unknown>} */
const GET = async (q) => (await send(q)).json();
/** @param {string} q @param {unknown} body @returns {Promise<unknown>} */
const POST = async (q, body) => (await send(q, { method: "POST", body: JSON.stringify(body) })).json();
/* T48-9 (N1052; credentials R67): a member signs in by her handle, `{handle, password}`, as the front screen does; the
   founder's handle is `admin`. The `{role}` form is no longer how anyone signs in. `login` answers the op's result, or
   `{}` when the answer carries none, so a missing envelope fails a pin rather than throwing. */
/** @param {string} handle @param {string} password @returns {Promise<unknown>} */
const login = async (handle, password) => get(await POST("op=login", { handle, password }), "result") ?? {};

let pass = 0, fail = 0;
/** @param {string} label @param {unknown} got @param {unknown} want */
const t = (label, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : `\n         want ${JSON.stringify(want)}\n         got  ${JSON.stringify(got)}`}`);
  ok ? pass++ : fail++;
};

console.log("\n--- roster administration is admin-only ---");
/* Ruth is invited as an administrator, the group's second. (When this was written an ordinary member could not come
   before two administrators existed, Membership Architecture 4.2, 4.3; DEC-134 (1) retired that floor, membership R12,
   and the suite keeps her an administrator for the custodial checks below.) */
const add = await POST("op=memberadd&token=t-admin-1", { memberId: "ruth", cover: "the CPA from Tuesday", role: "admin" });
t("admin creates a member", get(add, "result", "ok"), true);
t("the invite appears exactly once", typeof get(add, "result", "invite"), "string");
t("duplicate member refused", get(await POST("op=memberadd&token=t-admin-1", { memberId: "ruth", cover: "the CPA from Tuesday", role: "admin" }), "result", "reason"), "EXISTS");
t("bad id refused", get(await POST("op=memberadd&token=t-admin-1", { memberId: "Not A Slug", cover: "x" }), "result", "reason"), "BAD_MEMBER_ID");
/* admission R5 (T36-36, K2166): the shared MEMBER_TOKEN is retired; it is refused before any act, so it creates nothing. */
t("the retired shared member token cannot create members", get(await POST("op=memberadd&token=t-member-1", { memberId: "x", name: "x" }), "reason"), "MEMBER_TOKEN_RETIRED");
t("public path cannot create members", get(await POST("op=memberadd", { memberId: "x", name: "x" }), "error"), "unauthenticated");

console.log("\n--- enrollment spends the invite ---");
/* An invitation is now identified by its TOKEN alone, and a wrong, spent or
   never-existent one all answer identically: a response that told them apart
   would confirm to whoever found an archived link that it once addressed
   somebody real (Membership Architecture 6). */
t("wrong invite refused", get(await POST("op=enroll", { invite: "nope", handle: "ruth", password: "long-enough-password" }), "result", "reason"), "NO_SUCH_INVITATION");
t("short password refused", get(await POST("op=enroll", { invite: get(add, "result", "invite"), handle: "ruth", password: "short" }), "result", "reason"), "PASSWORD_TOO_SHORT");
const en = await POST("op=enroll", { invite: get(add, "result", "invite"), handle: "ruth", password: "ruth-passphrase-1" });
t("enrollment succeeds", get(en, "result", "ok"), true);
t("the invite is spent, and says nothing about what it addressed", get(await POST("op=enroll", { invite: get(add, "result", "invite"), handle: "ruth2", password: "another-passphrase" }), "result", "reason"), "NO_SUCH_INVITATION");

console.log("\n--- member sign-in and the intake powers ---");
const lg = { result: await login("ruth", "ruth-passphrase-1") };
t("member logs in by her handle", [get(lg.result, "ok"), get(lg.result, "role"), typeof get(lg.result, "token")], [true, "member:ruth", "string"]);
const S = `token=${get(lg.result, "token")}`;
/* CORRECTED 2026-08-05 (REC-41): both were pinned to their own code —
   BAD_PASSWORD and NO_SUCH_ROLE. The codes are collapsed into one, so the pins
   assert the ONE code from both callers; the reason is at credentials'
   `Credentials.LOGIN_REFUSAL_DETAIL` and the inverted distinguishability assertion
   is below. */
/* T48-9 (N1052): each refusal DISCRIMINATES. It is pinned beside the acceptance it differs from by one thing, so a door
   that refused every sign-in (a body it no longer reads, an unknown field) fails here instead of passing both pins:
   the wrong password beside the same handle with her own password, accepted; the unknown handle beside a handle that
   is held, with its own password, accepted. */
{
  const right = await login("ruth", "ruth-passphrase-1");
  const wrong = await login("ruth", "wrong-passphrase-x");
  t("wrong password refused, where the same handle with her own password signs in",
    [get(right, "ok"), get(wrong, "ok"), get(wrong, "reason")], [true, false, "SIGN_IN_REFUSED"]);
  const held = await login("ruth", "ruth-passphrase-1");
  const unknown = await login("nobody", "ruth-passphrase-1");
  t("unknown member refused, where a held handle with its own password signs in",
    [get(held, "ok"), get(unknown, "ok"), get(unknown, "reason")], [true, false, "SIGN_IN_REFUSED"]);
}

/* REC-39 — THE REFUSED SIGN-IN'S WORDS, asserted AT THE OP because that is
   where a member meets them.
 *
 * WHAT WAS WRONG. Until this item `login()` answered `{ok:false, reason:
 * "BAD_PASSWORD"}` and nothing else, so the member surface's gate (`civicos-ui` then, retired with T51-126) — which renders the
 * plane's refusal rather than composing one (DEC-8) — had a bare reason code to
 * put in front of a member and nothing more honest to do with it. UI-24 measured
 * that and refused to invent the sentence, correctly. These are the sentences.
 *
 * D-57 IS THE RULE THEY ARE HELD TO, and it is asserted STRUCTURALLY rather
 * than by reading them. D-57 is a refusal whose basis was false about the
 * caller's own material, printed to a member verbatim; the rule it leaves is
 * that a detail states what the MECHANISM found and never makes a claim about
 * who is asking. So the instrument is: no second person anywhere in either
 * sentence. A wording that starts characterising the caller trips it before
 * anybody reads the diff. */
const badPw = await login("ruth", "wrong-passphrase-x");
const noRole = await login("nobody", "whatever-whatever");
/* EVERY READ OF A DETAIL BELOW GOES THROUGH THIS. The first version of this
   block read `.detail.length` directly, and the negative control that strips a
   detail made the SUITE THROW instead of fail — D-93's lesson (a chain that
   stops at the first failure hides everything after it) reproduced inside a
   negative control, which is precisely how readingname.test.mjs's arm (a) hid
   13 failures. A missing sentence must FAIL LOUDLY and let the rest run. */
/** @param {unknown} r @returns {string} */
const det = (r) => String(opt(r, "detail") ?? "");
t("a refused login carries a SENTENCE, not only a code, on both refusals",
  [typeof get(badPw, "detail"), det(badPw).length > 40, typeof get(noRole, "detail"), det(noRole).length > 40],
  ["string", true, "string", true]);
t("D-57: neither sentence addresses the caller — the detail is about the mechanism, never about who is asking",
  [/\byou\b|\byour\b|\byours\b/i.test(det(badPw)), /\byou\b|\byour\b|\byours\b/i.test(det(noRole))],
  [false, false]);
/* WHAT THE ONE SENTENCE MUST BE TRUE OF, pinned as the facts it states rather
   than as its prose, so the wording stays free to improve and the CLAIM does
   not.
 *
 * CORRECTED 2026-08-05 BY REC-41, NOT EXEMPTED, and the correction is the whole
 * point of the item rather than a knock-on. These were two assertions, one per
 * refusal: BAD_PASSWORD said a credential exists and the password did not derive
 * its stored hash, NO_SUCH_ROLE said there is no ACTIVE credential. THE OLD
 * ASSERTIONS WERE RIGHT ABOUT THE FACTS AND WRONG ABOUT THE ARRANGEMENT — the
 * facts are now carried by ONE sentence returned from every arm, so they are
 * asserted of that one sentence, reached through BOTH callers. Splitting them
 * back into two would re-open exactly what REC-41 closed. */
for (const [who, r] of [["the wrong-password caller", badPw], ["the unknown-handle caller", noRole]]) {
  t(`the one sentence says what the mechanism did, to ${who}: a stored credential and a derivation that did not match`,
    [/credential/i.test(det(r)), /derive/i.test(det(r))], [true, true]);
  t(`the one sentence says there is no ACTIVE credential, and SAYS it does not distinguish the ways that happens, to ${who}`,
    [/\bactive\b/i.test(det(r)), /deliberate/i.test(det(r))], [true, true]);
}
/* AND THE TWO REFUSALS ARE NOW IDENTICAL, WHICH IS THE DECISION REC-41 MADE.
 *
 * SUPERSEDED ASSERTION, CORRECTED WITH ITS REASON RATHER THAN DELETED. This
 * read `det(badPw) === det(noRole)` -> `false`: REC-39 kept the two refusals
 * distinguishable, and its ONLY ground was that `op=bootstrap` already answered
 * `roles` — every role holding a credential — to any stranger, so collapsing
 * them would defend nothing. The comment here and the one at
 * `LOGIN_REFUSAL_DETAIL` (then in `store.mjs`) both said, in writing, that closing that
 * roster is what reopens this. REC-41 closed it in the same turn as this edit.
 * With the wholesale disclosure gone, a distinguishable refusal IS the retail
 * one — `op=login` is `classes: null` and carries no rate limit, so it answers
 * "does this role hold a credential" once per request, forever. So the two are
 * now ONE code and ONE sentence, and this assertion is inverted. The reasoning,
 * the evidence and what it does NOT claim are recorded at the constant. */
t("REC-41: the two refusals are now IDENTICAL — one code, one sentence (see the reasoning at credentials' Credentials.LOGIN_REFUSAL_DETAIL)",
  [get(badPw, "reason"), get(noRole, "reason"), det(badPw) === det(noRole), det(badPw) === ""],
  ["SIGN_IN_REFUSED", "SIGN_IN_REFUSED", true, false]);
/* AND NEITHER OLD CODE MAY COME BACK BY THE SIDE DOOR. A caller that still
   matches on them must see them gone rather than see one of them survive on one
   arm, which is how a collapse half-lands. */
t("REC-41: neither retired code appears on either refusal",
  [get(badPw, "reason"), get(noRole, "reason")].filter((x) => x === "BAD_PASSWORD" || x === "NO_SUCH_ROLE"), []);

const aid = await GET(`op=allocid&prefix=INFO&year=2026&${S}`);
t("session allocates an id", typeof get(aid, "result", "id"), "string");
const id = get(aid, "result", "id");
const md = `---\nid: ${id}\nobject_type: information\ncurrent_state: collected\n---\n\n## Summary\n\nintake by ruth\n`;
const pr = await POST(`op=promote&${S}`, {
  bundleId: id, base: null, snapKey: "20260724T120000Z_aaaa1111", author: "IMPOSTOR",
  meta: { object_type: "information", group: "believe-in-oakland", title: "intake", current_state: "collected", created: "2026-07-24T00:00:00Z", last_updated: "2026-07-24T00:00:00Z" },
  files: [{ path: "bundle.md", text: md, bytes: md.length, sha256: sha(md) }], register: [] });
t("session promotes a creation", get(pr, "result", "ok"), true);
const lease = await GET(`op=lease&id=${id}&actor=IMPOSTOR&${S}`);
t("session lease is stamped with the member, not the claimed actor", get(lease, "result", "actor"), "ruth");

console.log("\n--- the impostor check: authorship comes from the session ---");
const img = await GET(`op=image&id=${id}&token=t-admin-1`);
const man = JSON.parse(String(get(img, "result", "_history/manifest.json") ?? '{"entries":[]}'));
// creation writes no manifest entry; author lives on the next promotion
const md2 = md + "\nrevised\n";
const pr2 = await POST(`op=promote&${S}`, {
  bundleId: id, base: get(pr, "result", "bundleSha"), snapKey: "20260724T130000Z_bbbb2222", author: "IMPOSTOR",
  meta: { object_type: "information", group: "believe-in-oakland", title: "intake", current_state: "collected", created: "2026-07-24T00:00:00Z", last_updated: "2026-07-24T01:00:00Z" },
  files: [{ path: "bundle.md", text: md2, bytes: md2.length, sha256: sha(md2) }], register: [] });
t("session promotes an update", get(pr2, "result", "ok"), true);
const img2 = await GET(`op=image&id=${id}&token=t-admin-1`);
const man2 = JSON.parse(String(get(img2, "result", "_history/manifest.json")));
t("history records the session identity as author", get(man2, "entries", 0, "author"), "ruth");

console.log("\n--- a session can work the retrieval surface it is given ---");
/* These reads were missing from SESSION_OPS until 2026-07-25: a signed-in
   member could CREATE a selection and then neither search to build one nor
   resolve the one they had made, so the browser half of S-10 was unreachable
   from a session. Found when `cite` needed them. */
{
  const sr = await GET(`op=search&q=intake&${S}`);
  t("session can search", get(sr, "ok"), true);
  t("and gets the record it just wrote", list(get(sr, "result", "hits"), "sr.result.hits.map").map((h) => get(h, "bundle_id")), [id]);
  /* The gate compiled for the SESSION's identity, not for a class. */
  /* `participant` since D-15 landed: an identified session now compiles to a
     real predicate over project participation rather than the flat `member`
     scope search shipped at. A machine credential still compiles to `member`,
     because it has no participation to check. */
  t("compiled against the participation scope", get(sr, "result", "gate", "scope"), "participant");
  t("session can read the query vocabulary",
    typeof get(await GET(`op=searchfields&${S}`), "result", "fields", "title"), "object");
}
{
  const sel = await POST(`op=select&${S}`, { ids: [id] });
  t("session creates a selection", get(sel, "result", "ok"), true);
  const h = get(sel, "result", "handle");
  t("and can resolve the selection it just made",
    get(await GET(`op=selection&handle=${h}&${S}`), "result", "ok"), true);
  t("and can list its own selections", get(await GET(`op=selectionlist&${S}`), "result", "ok"), true);
  /* Ownership is the server's stamp, so one member cannot resolve another's
     handle even knowing it. The admin session is a different owner. */
  /* cross-owner refusal is asserted in cite.test.mjs, where both owners exist */
}

console.log("\n--- a session cites, and the record says who did it ---");
{
  /* CORRECTED 2026-09-18 (REC-141, IC-158): a project's id is MINTED by the plane (Membership v2 §7) and a
     creation naming one is refused PROJECT_ID_SUPPLIED (C-59.1), or PROJECT_ID_IN_BYTES (C-59.2) for an
     `id:` line; the creation names neither and `pid` is read from the answer. */
  const pmd = `---\nobject_type: project\nobjective: "Fixture objective."\ncurrent_state: forming\ncreated: "2026-07-24T00:00:00Z"\nlast_updated: "2026-07-24T00:00:00Z"\n---\n\n## Session Log\n\n### Session 2026-07-24T00:00:00Z | Formation | interactive_agentic\nTrigger: elevation\nChanges: created.\n`;
  const cr = await POST(`op=promote&${S}`, {
    base: null, snapKey: "20260724T130000Z_bbbb2222", author: "ruth",
    meta: { object_type: "project", group: "believe-in-oakland", title: "session project",
            current_state: "forming", created: "2026-07-24T00:00:00Z", last_updated: "2026-07-24T00:00:00Z" },
    files: [{ path: "bundle.md", text: pmd, bytes: pmd.length, sha256: sha(pmd) }], register: [] });
  t("the project exists", get(cr, "result", "ok"), true);
  const pid = get(cr, "result", "bundleId");

  const sel = await POST(`op=select&${S}`, { ids: [id] });
  /* author is supplied and must be IGNORED, the same impostor rule promote and
     lease already follow. */
  const c = await POST(`op=cite&project=${pid}&handle=${get(sel, "result", "handle")}&author=IMPOSTOR&${S}`, {});
  t("session cites", get(c, "result", "ok"), true);
  t("into a bundle that had no references key at all", get(c, "result", "cited"), [id]);

  const doc = get(await GET(`op=file&id=${pid}&path=bundle.md&token=t-admin-1`), "result", "text");
  t("the edge is in the document", /rel: cites/.test(String(doc)), true);
  t("the Session Log names the session's member", /\| ruth$/m.test(text(doc, "doc.split").split("\n").find((l) => l.startsWith("### Session ") && l.includes("Cited")) ?? ""), true);
  t("and not the claimed author", text(doc, "doc.includes").includes("IMPOSTOR"), false);
}

console.log("\n--- what a session may never do ---");
/* CORRECTED 2026-09-19 BY D-270, NEVER EXEMPTED, AND THE REASON IS THAT TWO OF
   THESE FOUR WERE PINNING A FALSE SENTENCE IN PLACE.
   All four asserted the ONE sentence the session gate used to send. That
   sentence answered three different facts and was true of one of them:
     · `purge` — TRUE, and it keeps the byte-identical sentence. A decision is on
       record that it is not for a person, and the refusal now cites it.
     · `livefire` — the refusal is real but the RATIONALE was invented: nothing on
       record says this verb is not for a person. It now says so and stops.
     · `memberadd` and `signeradd` — THE SENTENCE WAS SIMPLY FALSE. An
       administrator's own session performs both. The old assertions were pinning
       that falsehood, which is why they had to be corrected rather than relaxed:
       a test asserting a wrong answer is the mechanism by which a wrong answer
       survives review.
   WHAT IS ASSERTED NOW is the same fact these lines existed for — the session is
   REFUSED — plus the code, so a future collapse back to one sentence fails here
   too rather than only in D-270's own suite. */
t("session cannot purge, and the sentence is the byte-identical one, because a decision IS on "
+ "record for this verb", get(await GET(`op=purge&confirm=bio&${S}`), "error"),
  "this operation requires a machine credential, not a signed-in session");
t("session cannot purge, under the code that carries that recorded decision",
  get(await GET(`op=purge&confirm=bio&${S}`), "reason"), "MACHINE_CREDENTIAL_REQUIRED");
/* CORRECTED 2026-09-25 BY REC-155, NEVER EXEMPTED. This pinned SESSION_ROUTE_NOT_RECORDED, true while no
   decision about `livefire` was on record. BOB #19 RULED it unattended by decision
   (`BIO_Membership_Architecture_v2.md` §4.10), recorded in `UNATTENDED_BY_DECISION`, so the session is
   still refused and the plane now cites the record — as it does for `purge` above. */
t("session cannot livefire — still refused, under the code that carries §4.10's recorded decision "
+ "(REC-155)", get(await GET(`op=livefire&${S}`), "reason"), "MACHINE_CREDENTIAL_REQUIRED");
/* CORRECTED 2026-09-23 (REC-159), NEVER EXEMPTED. These two pinned SESSION_ROLE_CANNOT_REACH_OP for
   ruth's session, and that answer was itself false of her: ruth is an ENROLLED ADMINISTRATOR (her
   invitation above is `role: "admin"`), and Membership v2 §4.9 gives adding a member and registering a
   key to EVERY administrator. REC-159 moved the four custodial ops into both session sets, so her
   session now reaches the op and the STORE answers: `memberadd` by 4.2/4.3's floor (she is the only
   administrator of this unclaimed store, and an ordinary member cannot come first), and `signeradd`
   by registering the key AS HER — the server's stamp, not anything she sent. A non-administrator's
   refusal, NOT_AN_ADMIN, is credentials' to grade (`test/m/credentials/keys.test.mjs`; it was `adminvote.test.mjs` §9
   until T20). */
/* CORRECTED 2026-10-06 (T34-10, DEC-134 (1)), NEVER EXEMPTED: this pinned ADMINS_FIRST, the floor DEC-134 retired
   (one administrator is enough, membership R12). The fact it existed for stands: the session REACHES the op and the
   STORE answers by its own rule, here R97's expiry (an invitation lasts 1 to 30 days), so nothing is written. */
t("an enrolled administrator's session REACHES memberadd, and the store answers by its own rule (R97's "
+ "expiry) rather than the gate calling the op somebody else's",
  opt(get(await POST(`op=memberadd&${S}`, { memberId: "xo", cover: "xo", expiresInDays: 0 }), "result"), "reason"), "BAD_EXPIRY");
{
  const k = await POST(`op=signeradd&${S}&by=nobody`, { keyB64: "AAAAtest", memberId: "ruth", by: "nobody" });
  t("an enrolled administrator's session registers a key, attributed to HER by the server's stamp "
  + "and not to the `by` she sent",
    [opt(get(k, "result"), "ok"), opt(get(k, "result"), "by")], [true, "ruth"]);
}

/* op=signerlist is the READ over the signer roster and, before this, no suite
   reached it through the control plane — a real caller's only route (D-43). The
   claim is reachability: the op answers with a structured roster rather than a
   crash. The public name differs from the DO's internal path, so this also
   exercises the DO_PATH rename the control plane owns. */
const sl = await GET("op=signerlist&token=t-admin-1");
t("op=signerlist is reached through the control plane", get(sl, "ok"), true);
t("and answers with a signer roster rather than an exception", Array.isArray(get(sl, "result", "signers")), true);

console.log("\n--- admin session manages the roster ---");
await POST("op=claim", { bootstrapToken: "t-admin-1", password: "steward-passphrase-1" });
const alg = { result: await login("admin", "steward-passphrase-1") };
t("admin logs in", get(alg.result, "ok"), true);
const A = `token=${get(alg.result, "token")}`;
const add2 = await POST(`op=memberadd&${A}`, { memberId: "meilan", cover: "Meilan" });
t("admin session invites a member", get(add2, "result", "ok"), true);
t("admin session still cannot purge", get(await GET(`op=purge&confirm=bio&${A}`), "error"), "this operation requires a machine credential, not a signed-in session");
/* D-270: and THIS is the arm that makes the line above mean what it says. `purge`
   is refused to a REAL administrator's session — `op=claim` + `op=login` with
   the founder's handle `admin`, not an enrolled member whose roster row reads administrator —
   so it is genuinely on the unattended path rather than merely role-gated, and
   the code says which of those two facts refused the caller. Until D-270 the
   plane could not tell them apart and neither could this suite. */
t("and it is the RECORDED-DECISION refusal rather than the role one, which is what distinguishes "
+ "a verb no person reaches from one only an administrator reaches",
  get(await GET(`op=purge&confirm=bio&${A}`), "reason"), "MACHINE_CREDENTIAL_REQUIRED");
t("and the refusal CITES the decision that licenses the claim, so a member can check the plane's "
+ "design claim at its source instead of taking it on trust",
  /index\.mjs/.test(String(get(await GET(`op=purge&confirm=bio&${A}`), "recorded") || "")), true);

console.log("\n--- revocation closes every door ---");
/* Revocation is demonstrated on an ORDINARY member. Ruth is an administrator
   here (invited as one, above), and an administrator
   cannot be revoked by another administrator at all: that takes the section 4.7
   vote, and at two administrators it is impossible by design. This suite used
   to revoke Ruth directly, which the rule now correctly refuses. */
t("an administrator cannot be revoked directly (4.4)",
  get(await POST(`op=memberset&${A}`, { memberId: "ruth", status: "revoked" }), "result", "reason"), "ADMIN_REQUIRES_VOTE");
const men = await POST("op=enroll", { invite: get(add2, "result", "invite"),
  handle: "meilan", password: "meilan-passphrase-1" });
t("the ordinary member enrols", get(men, "result", "ok"), true);
const mlg = { result: await login("meilan", "meilan-passphrase-1") };
const M = `token=${get(mlg.result, "token")}`;
t("and holds a live session", Array.isArray(get(await GET(`op=list&${M}`), "result")), true);   /* T47-82 (P8): a check that can fail */
t("revoke", get(await POST(`op=memberset&${A}`, { memberId: "meilan", status: "revoked" }), "result", "ok"), true);
t("revoked member's session is dead", get(await GET(`op=list&${M}`), "error"), "unauthenticated");
const revoked = await login("meilan", "meilan-passphrase-1");
/* CORRECTED 2026-08-05 (REC-41): was NO_SUCH_ROLE. One code now. */
t("revoked member cannot log in", get(revoked, "reason"), "SIGN_IN_REFUSED");
/* WHICH ARM ANSWERED, measured rather than assumed. T48-9 (N1052; credentials R67): a handle names its role. A handle a
   member holds names `member:<id>`, judged by her standing first (meilan, revoked, above); a handle nobody holds names a
   role under which no credential is ever held, judged by the derivation arm (`nobody`, and `operator` here). So the
   revoked member and the unheld handle still come from two different arms, and comparing them still proves the one
   answer. Corrected, not exempted. */
const noCred = await login("operator", "whatever-whatever");
/* CORRECTED 2026-08-05 (REC-41): was NO_SUCH_ROLE. One code now. */
t("a role with no credential row at all is refused by login() itself", get(noCred, "reason"), "SIGN_IN_REFUSED");
/* REC-39 — THE TWO-ARM PIN, and it is the whole reason the sentence says "no
 * ACTIVE credential" rather than the obvious "no such role".
 *
 * The refusal is returned from TWO PLACES: `login()` itself, where no
 * credentials row exists, and the DO dispatch's `login:` wrapper, where a
 * credential DOES exist and the member is no longer active. The shared reason
 * code is deliberate — it is the enrollment rule (a wrong, a spent and a
 * never-existent invitation answer alike) applied to the front door, so
 * revocation is not announced to whoever is trying the handle.
 *
 * A DETAIL SENTENCE IS THE EASIEST WAY TO UNDO THAT, because the honest-looking
 * sentence for each arm is a different sentence, and writing them separately
 * would have re-opened in prose exactly what the shared code closes. So the
 * arms are held BYTE-EQUAL here, and the sentence is worded to be true of all of
 * them rather than true of any one in particular.
 *
 * WIDENED 2026-08-05 BY REC-41 from three arms to FOUR: the wrong-password
 * caller now meets the same sentence too, so `badPw` joins the equality below
 * rather than being the one deliberate exception to it. */
t("REC-39: the revoked member and the no-credential role meet the SAME sentence, byte for byte, from the TWO arms",
  det(revoked) === det(noCred) && det(revoked) !== "", true);
/* And the third caller — a `member:` handle that was never registered — meets it
   too, so all three ways to arrive at the refusal are one answer. */
t("REC-39: and the never-registered handle meets the same one",
  det(noRole) === det(revoked), true);
/* REC-41's FOURTH ARM. A wrong password on a LIVE, ACTIVE member is the one
   caller REC-39 deliberately answered differently, on the ground that the
   roster was open anyway. It is not different any more. */
t("REC-41: and so does a wrong password on a live member — four arms, one answer",
  [det(badPw) === det(revoked), get(badPw, "reason") === get(revoked, "reason")], [true, true]);
/* THE WHOLE SET AT ONCE, so a fifth arm added later cannot quietly answer its
   own way: every refusal this suite can produce collapses to ONE distinct
   (reason, detail) pair. A value comparison between two chosen arms would pass
   while a third went its own way — REC-44's lesson. */
t("REC-41: every login refusal in this suite is ONE distinct answer, counted rather than compared pairwise",
  [...new Set([badPw, noRole, revoked, noCred].map((r) => JSON.stringify([get(r, "reason"), det(r)])))].length, 1);
/* AND THE SENTENCE IS COMPLETE RATHER THAN SELECTIVE: it names BOTH ways a role
   can have no active credential and then says the record does not report which
   one happened. That is the shape that leaks nothing — an answer that named one
   possibility would be picking, and picking is the disclosure. */
t("REC-39: the shared sentence names both possibilities and states that it does not say which",
  [/never (been )?registered/i.test(det(revoked)), /no longer active/i.test(det(revoked)),
   /(does not say|deliberate)/i.test(det(revoked))], [true, true, true]);
/* No refusal echoes the role that was tried. A detail that repeated it back
   would be the one place a per-caller string could get into the record's own
   words, which is D-57's failure mode exactly. */
t("REC-39: no login refusal echoes the role string it was handed",
  [det(revoked).includes("meilan"), det(noRole).includes("nobody"),
   det(badPw).includes("ruth")], [false, false, false]);
t("reinstate", get(await POST(`op=memberset&${A}`, { memberId: "meilan", status: "active" }), "result", "ok"), true);
const mlg2 = { result: await login("meilan", "meilan-passphrase-1") };
t("reinstated member logs in again", get(mlg2.result, "ok"), true);

console.log("\n--- REC-41: what a STRANGER is told by op=bootstrap ---");
/* THE UNAUTHENTICATED SURFACE, SWEPT STRUCTURALLY (REC-41, closing D-188).
 *
 * `op=bootstrap` is `classes: null`: no token, no session, any caller on the
 * internet. Until this item it answered `roles` — every role holding a
 * credential, each with the date its password was last set. A roster and a set
 * of per-person dates, handed to a stranger in one call, consumed by NOTHING
 * (re-measured 2026-08-05: setup.mjs reads five other fields, newgroup reads
 * `version`, civicos-ui never calls the op, no suite asserted on it).
 *
 * WHY THIS IS A SWEEP OVER THE WHOLE RESPONSE AND NOT A CHECK FOR `roles`.
 * REC-44's control (a) measured the failure mode directly: a surface goes on
 * answering correctly and ADDITIONALLY answers wrongly, so a value comparison
 * against the fields you expected passes while the leak sits in a field you did
 * not think to name. `t("no roles key", "roles" in b, false)` is exactly that
 * assertion, and it would be satisfied by `credentials`, `members`, `passwords`
 * or a nested `state.roles`. So the instrument below walks EVERY key and EVERY
 * leaf of the whole answer and fails on the CLASS of fact — any role name, any
 * timestamp — wherever it appears and whatever it is called.
 *
 * This suite is the right home for it because this is the fixture that HAS a
 * roster: an `admin` credential from op=claim plus `member:ruth` and
 * `member:meilan` from two enrollments, with three distinct password-set dates
 * behind them. bootstrap.test.mjs claims a single admin and could not tell a
 * closed roster from an empty one — an outcome that costs nothing to produce is
 * not evidence. */
/* FIRST, THE SWEEP IS NOT PASSING BECAUSE THE FIXTURE IS EMPTY. If this
   instance held no credentials the assertions below would pass on a store
   with nothing to leak, which is the equality-that-costs-nothing trap. The
   roster is proved to EXIST, through the gated op that is entitled to show it,
   before the anonymous answer is asserted to withhold it. */
const rosterNow = list(get(await GET(`op=memberlist&token=t-admin-1`), "result", "members"), "members.map").map((m) => get(m, "member_id")).sort();
t("R132 REC-41: the instance really does hold the roster the stranger was not shown",
  rosterNow, ["admin", "meilan", "ruth"]);   // R147: the founder is listed beside the members
const anon = await GET("op=bootstrap");
/* R132 (T47-7; N989, K3027): REC-41 stated as membership's requirement. The arms below are one function, so the
   same instrument that judges the live answer is run on mutants of it (K874's negative control): an arm that passed a
   mutant would be testing nothing. Every (path, value) leaf and every key path in the answer, so nesting cannot hide a
   disclosure from a top-level check. */
/** @param {unknown} v @param {string} path @param {Array<[string, unknown]>} out @returns {Array<[string, unknown]>} */
const walk = (v, path, out) => {
  if (isMembers(v)) {
    for (const k of Object.keys(v)) {
      const at = path + "." + k;
      out.push([at, "«key»"]);   /* the NAME is swept too: a key can disclose */
      walk(v[k], at, out);
    }
  } else out.push([path, v]);
  return out;
};
/** @param {unknown} x @returns {string} */
const flat = (x) => String(x).toLowerCase();
/* (1) NO ROLE NAME, ANYWHERE. Every credentialled role this fixture created,
   plus the member ids and handles behind them, searched as a SUBSTRING of every
   key and every value — so `roles`, `credentials:["member:ruth"]`, a key named
   `member:ruth`, or a bare `ruth` inside some summary string all fail alike. */
const NAMES = ["admin", "ruth", "meilan", "member:ruth", "member:meilan"];
/* (2) NO PASSWORD DATE, ANYWHERE. Any ISO-8601 instant reaching a stranger is a
   failure EXCEPT the one that is not a password date: `consumedAt` is when this
   INSTANCE was claimed — one fact about this copy of the software, naming
   nobody, however many members the group has — and the setup screen shows it to
   its operator. It is allowed BY PATH, not by value, so a password date that
   happens to equal it is still caught somewhere else. */
const ISO = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
/* (4) THE KEY SET, exactly R132's: the pre-auth question's eight (`storeVersion` moved in by D-116, 2026-09-23, through
   its IC) and, by name (N989, K3027), `test_instance` and the three flat parts, each a scalar. A NEW key fails by name
   rather than being swept under the other arms. */
const R132_KEYS = ["bootstrapConfigured", "claimed", "consumedAt", "ok", "rearmed", "service", "storeVersion", "version",
  "test_instance", "part_signin", "part_scanner", "part_safe_view"];
const R132_SCALARS = ["test_instance", "part_signin", "part_scanner", "part_safe_view"];
/** A value the scalar arm accepts: true, false or null. @param {unknown} v @returns {boolean} */
const isScalar = (v) => v === true || v === false || v === null;
/** What each of R132's arms finds in an answer. @typedef {{names: string[], dates: string[], nested: string[], keys: string[], scalars: string[]}} R132Found */
/** @param {unknown} answer @returns {R132Found} */
const r132 = (answer) => {
  const leaves = walk(answer, "$", []);
  return {
    names: leaves.filter(([p, v]) => NAMES.some((n) => flat(p).includes(n) || flat(v).includes(n)))
      .map(([p, v]) => p + " = " + JSON.stringify(v)),
    dates: leaves.filter(([p, v]) => ISO.test(String(v)) && p !== "$.consumedAt")
      .map(([p, v]) => p + " = " + JSON.stringify(v)),
    /* (3) THE SHAPE ITSELF IS FLAT. A roster is a collection, so an answer with no collections in it cannot carry one.
       Judged on the value at every key, so an EMPTY array or object fails as surely as a full one. */
    nested: entriesOf(answer).filter(([, v]) => v !== null && typeof v === "object").map(([k]) => "$." + k),
    keys: JSON.stringify(keysOf(answer).sort()) === JSON.stringify([...R132_KEYS].sort()) ? [] : keysOf(answer).sort(),
    scalars: R132_SCALARS.filter((k) => !has(answer, k) || !isScalar(member(answer, k)))
      .map((k) => k + " = " + JSON.stringify(member(answer, k))),
  };
};
const seen = r132(anon);
t("R132 REC-41: an anonymous op=bootstrap names NO credentialled role, member id or handle, at any key, at any depth",
  seen.names, []);
t("R132 REC-41: and NO password date — the only instant it may carry is the instance's own claim time",
  seen.dates, []);
t("R132 REC-41: the answer carries no nested object or array at any key, empty or not", seen.nested, []);
t("R132 REC-41: and its key set is exactly R132's: the pre-auth question's keys, test_instance and the three flat parts",
  seen.keys, []);
t("R132: test_instance, part_signin, part_scanner and part_safe_view are each present and a scalar (true, false or null)",
  seen.scalars, []);
/* K874's negative control: each arm refuses a mutant of a compliant answer that breaks it, and passes the compliant one
   (so the live answer's red or green is the answer's, never the instrument's). */
{
  const good = { bootstrapConfigured: true, claimed: true, consumedAt: "2026-10-12T00:00:00.000Z", ok: true,
    rearmed: false, service: "bio-plane", storeVersion: "x", version: "test", test_instance: false,
    part_signin: true, part_scanner: null, part_safe_view: null };
  const clean = r132(good);
  t("R132 negative control: the instrument passes a compliant answer on every arm",
    [clean.names, clean.dates, clean.nested, clean.keys, clean.scalars], [[], [], [], [], []]);
  /** @param {unknown} mutant @param {"names" | "dates" | "nested" | "keys" | "scalars"} arm @returns {boolean} */
  const fires = (mutant, arm) => r132(mutant)[arm].length > 0;
  /* `good` without its part_scanner, its other members in their order (as the filter over its entries made it). */
  const sansScanner = () => { const { part_scanner, ...rest } = good; return rest; };
  t("R132 negative control: each arm fires on its own breach — a handle in a value, a password date, an empty "
  + "nested array, a nested parts object, an extra key, a missing part, a part that is not a scalar",
    [fires({ ...good, service: "bio for ruth" }, "names"),
     fires({ ...good, rearmed: "2026-08-04T19:08:37.880Z" }, "dates"),
     fires({ ...good, test_instance: [] }, "nested"),
     fires({ ...good, parts: [{ part: "signin", present: true }] }, "nested"),
     fires({ ...good, members: 2 }, "keys"),
     fires(sansScanner(), "keys"),
     fires(sansScanner(), "scalars"),
     fires({ ...good, part_signin: "yes" }, "scalars")],
    [true, true, true, true, true, true, true, true]);
}

console.log("\n--- REC-41: and the refusals COST the same, or a stopwatch undoes them ---");
/* IDENTICAL WORDS ARE NOT AN IDENTICAL ANSWER IF ONE ARRIVES IN A MILLISECOND
   AND THE OTHER IN A HUNDRED.
 *
 * A wrong password on a LIVE member runs PBKDF2 at 100,000 iterations. The two
 * arms that refuse without ever checking a password — `login()`'s no-credentials
 * row, and the DO dispatch wrapper's absent-or-inactive member — used to return
 * straight away. So before REC-41 a stranger could enumerate the live roster
 * with any password at all and a timer, recovering exactly what closing
 * op=bootstrap's roster had just taken away. credentials' `Credentials.#payLoginCost` makes those
 * arms pay what an acceptance pays.
 *
 * PINNED AS A RATIO, NOT A DURATION, and measured from the MEDIAN of several
 * probes: an absolute millisecond threshold would be a machine-speed assertion
 * that reddens on a slow runner, and a single sample is noise. The band is
 * deliberately generous — the defect it must catch is a TENFOLD gap, so half is
 * far inside it and far outside the jitter. MEASURED 2026-08-05 on this
 * machine: the arms land within a few percent of each other, and with the
 * equaliser removed the no-credential arm runs ~50x faster. */
/** @param {number[]} xs @returns {number} */
const median = (xs) => must(xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)]);
/** @param {string} handle @param {string} password @returns {Promise<number>} */
const timeLogin = async (handle, password) => {
  /** @type {number[]} */
  const runs = [];
  for (let i = 0; i < 5; i++) {
    const t0 = performance.now();
    await POST("op=login", { handle, password });
    runs.push(performance.now() - t0);
  }
  return median(runs);
};
const tBadPw   = await timeLogin("ruth", "wrong-passphrase-x");          /* live member, real derivation */
const tNoCred  = await timeLogin("operator", "whatever-whatever");       /* an unheld handle: no credential row */
const tNoMember= await timeLogin("nobody", "whatever-whatever");         /* a handle no member holds */
/** @param {number} x @returns {number} */
const ratio = (x) => tBadPw > 0 ? x / tBadPw : 0;
t("REC-41: a role with no credential row costs what a wrong password costs (no stopwatch oracle)",
  ratio(tNoCred) > 0.5, true);
t("REC-41: and so does a member id that is not on the roster — the arm that enumerated the live members",
  ratio(tNoMember) > 0.5, true);
/* The measurement itself is printed, because a ratio assertion that passes tells
   the next session nothing about the margin it passed by. */
console.log(`         measured: wrong-password ${tBadPw.toFixed(1)}ms · no-credential ${tNoCred.toFixed(1)}ms `
          + `(${ratio(tNoCred).toFixed(2)}x) · no-such-member ${tNoMember.toFixed(1)}ms (${ratio(tNoMember).toFixed(2)}x)`);
/* An ORDINARY member's live session (administer: false), which is one of the two
   callers D-157 measured receiving the pairing. */
const M2 = `token=${get(mlg2.result, "token")}`;

console.log("\n--- the roster is visible, invites are not ---");
/* The shared MEMBER_TOKEN that used to read the roster here is retired (admission R5, K2166); an ordinary member's own
   session reads it instead, and the retired token reads nothing (section 3). */
const ml = await GET(`op=memberlist&${M2}`);
t("an ordinary member's session reads the roster (the founder's row, R147, and two members)", get(ml, "result", "members", "length"), 3);
t("no invite material in the roster", JSON.stringify(get(ml, "result")).includes(String(get(add2, "result", "invite"))), false);

console.log("\n--- section 3: only administrators see cover and handle TOGETHER (D-157) ---");
{
  /* WHY THE ASSERTION ABOVE WAS NOT ENOUGH, and why the one that used to stand
     alone here was wrong. "machine member token reads the roster" is still
     TRUE and still belongs: §3 says "Members and the public see handles", so a
     member reading the roster is the design, not the defect. What the old
     assertion did was count the rows and stop — it confirmed the member token
     received an answer and never looked at its SHAPE, so for as long as it
     stood, `handle` and `cover` arrived together for every non-administrator
     and the suite reported green. MEASURED 2026-08-02 on the live store: an
     ordinary member session and the shared MEMBER_TOKEN each received a view
     byte-identical to the administrator's. A test that asserts a caller gets an
     answer, on an op whose whole rule is about what may be IN the answer, is a
     test of the wrong thing; it is corrected here rather than exempted, because
     the row count is worth keeping and it is the omission that was the defect.

     THE STAKE is not tidiness. The cover↔handle split exists precisely so that
     a roster seized or subpoenaed does not deanonymise the group: handles are
     already public, covers are the administrator's private labels, and only the
     PAIR maps the public record back to the people in it. */
  /** @param {string} q @returns {Promise<unknown>} */
  const rowsFor = async (q) => get(await GET(`op=memberlist&${q}`), "result", "members");
  /* R147: the founder's row has no cover (she holds none), so the pairing is asked of the members' rows */
  /** @param {unknown} rs @param {string} k @returns {boolean} */
  const hasKey = (rs, k) => list(rs, "rs.filter").filter((r) => get(r, "founder") !== true).every((r) => has(r, k));
  /** @param {unknown} rs @param {string} k @returns {boolean} */
  const anyKey = (rs, k) => list(rs, "rs.some").some((r) => has(r, k));

  /* The administrator half: the pairing is SERVED, not merely permitted — the
     fix must not have turned a projection into a refusal. */
  const asRootToken = await rowsFor("token=t-admin-1");
  t("the ADMIN_TOKEN root of trust receives cover and handle together",
    [hasKey(asRootToken, "cover"), hasKey(asRootToken, "handle")], [true, true]);
  t("and the pairing is the real one, not an empty field",
    get(list(asRootToken, "asRootToken.find").find((m) => get(m, "member_id") === "ruth"), "cover"), "the CPA from Tuesday");
  const asAdminSession = await rowsFor(A);
  t("an administrator's SESSION receives the pairing too",
    [hasKey(asAdminSession, "cover"), get(list(asAdminSession, "asAdminSession.find").find((m) => get(m, "member_id") === "meilan"), "cover")],
    [true, "Meilan"]);
  /* Ruth is an in-app administrator (role admin, not the root token), so her
     session's `administer` right is what carries the pairing — the same field
     op=whoami publishes, never a second rule. */
  t("ruth is an in-app administrator, not the root of trust",
    get(await GET(`op=whoami&${S}`), "result", "administer"), true);
  t("and her session receives the pairing on that right",
    hasKey(await rowsFor(S), "cover"), true);

  /* The non-administrator half. ABSENT, not null and not blank: a key that is
     present and empty still confirms that a pairing exists to be asked for. */
  const asMember = await rowsFor(M2);
  t("an ordinary member's session does not administer",
    get(await GET(`op=whoami&${M2}`), "result", "administer"), false);
  t("and receives NO cover field at all — absent, not null, not empty",
    anyKey(asMember, "cover"), false);
  t("while still receiving the handle roster it is entitled to (§3)",
    [hasKey(asMember, "handle"), get(asMember, "length")], [true, 3]);
  t("and the whole answer carries no cover value smuggled elsewhere",
    JSON.stringify(asMember).includes("the CPA from Tuesday"), false);

  /* The shared MEMBER_TOKEN is retired (admission R5, T36-36, K2166): refused before any read, so it receives no
     roster at all, and so no cover. */
  const asMemberToken = await GET(`op=memberlist&token=t-member-1`);
  t("the retired shared MEMBER_TOKEN is refused the roster",
    [get(asMemberToken, "reason"), has(asMemberToken, "result")], ["MEMBER_TOKEN_RETIRED", false]);
  t("no cover value reaches the retired machine member credential",
    JSON.stringify(asMemberToken).includes("Meilan") || JSON.stringify(asMemberToken).includes("the CPA from Tuesday"), false);

  /* PROBE was measured NOT exposed before this change — scopeFor confines it to
     the `scratch` namespace, a different Durable Object with its own member
     table — and re-verified here, because this build changed what a
     non-administrator receives and a reachability claim is worth nothing
     unchecked. It answers from scratch (an empty roster, never the live one)
     and carries no cover even so. */
  const asProbe = await rowsFor("token=t-probe-1");
  t("the probe class answers from scratch, not from the live roster",
    [get(asProbe, "length"), JSON.stringify(asProbe).includes("ruth")], [0, false]);
  t("and probe does not administer, so it could not receive a pairing either",
    anyKey(asProbe, "cover"), false);

  /* The impostor rule: the stamp is the SERVER's. A caller who names it is
     overwritten, not honoured — the same discipline viewer/author/by/owner
     follow, and the reason the projection cannot be talked out of. */
  t("a member cannot stamp itself an administrator",
    anyKey(await rowsFor(`${M2}&administer=1`), "cover"), false);
  t("nor can the retired shared machine credential: it is refused, administer named or not",
    get(await GET("op=memberlist&token=t-member-1&administer=true"), "reason"), "MEMBER_TOKEN_RETIRED");
}

/* Miniflare holds a live workerd child process. Without dispose the suite
   prints its result and then hangs forever, which costs minutes per run and
   teaches nothing. Dispose, then exit on the result. */

console.log("\n--- the roster records a cover, not a name ---");
{
  /* The word is the mitigation. A field called "name" invites an administrator
     to type a legal name, and the cover-and-handle split exists precisely so a
     roster seized or subpoenaed does not deanonymise the group. */
  const rs = get(await GET("op=memberlist&token=t-admin-1"), "result", "members");
  const ruth = list(rs, "rs.find").find((m) => get(m, "member_id") === "ruth");
  t("the roster field is called cover", has(ruth, "cover"), true);
  t("and there is no name field to mistake for one", has(ruth, "name"), false);
  t("it holds whatever the administrator chose", get(ruth, "cover"), "the CPA from Tuesday");
  t("a member with no cover is refused",
    get(await POST("op=memberadd&token=t-admin-1", { memberId: "nobody" }), "result", "reason"), "NO_COVER");
  t("and the refusal says it need not be a real name",
    /does not have to be|need not be|not be a legal name/.test(
      String(get(await POST("op=memberadd&token=t-admin-1", { memberId: "nobody" }), "result", "detail") || "")), true);
}

await mf.dispose();
console.log(`\nmembers: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
