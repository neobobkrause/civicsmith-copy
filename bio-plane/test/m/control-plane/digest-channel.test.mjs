/* control-plane R64 (N761; F1's rule for digests; plan T37 rule 4): a secret's digest reaches the store only in the body of
   the store's internal request, never its query. Driven through `makeFetch(hooks)` over a fake env whose store answers
   each route through its OWNER's own ops map (`reviewOps`, `caseInputsOps`, `filingTemplatesOps`, `credentialsOps`),
   each over a stand-in instance that records what the map handed it: so "the owner admits it as before" is the owner's
   own reading of the request, and a digest the door put anywhere but the body would reach the owner as null. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, call, opCalls, sha, hex64, FORGED, at, obj } from "./harness.mjs";
/** @import { Json, StoreCall, World } from "./harness.mjs" */
/** @import { Review } from "../../../src/review/index.mjs" */
/** @import { CaseInputs } from "../../../src/case-inputs/index.mjs" */
/** @import { TemplatesActs } from "../../../src/filing-templates/index.mjs" */
/** @import { Credentials, MovedServices } from "../../../src/credentials/index.mjs" */
const { reviewOps } = await import("../../../src/review/index.mjs");
const { caseInputsOps } = await import("../../../src/case-inputs/index.mjs");
const { filingTemplatesOps } = await import("../../../src/filing-templates/index.mjs");
const { credentialsOps } = await import("../../../src/credentials/index.mjs");

/** What a stand-in reads of the args an owner's map hands it. @typedef {{readonly secretSha?: unknown, readonly act?: unknown}} SeenArgs */
/** What a stand-in recorded: the route, and the digest the map handed it (null: none). @typedef {{route: string, secretSha: unknown}} Seen */
/** The four stand-in instances, each in the kind its owner's map takes (a stand-in, as the map asks it).
 *  @typedef {{review: Review, inputs: CaseInputs, templates: TemplatesActs, credentials: Credentials & MovedServices}} StandIns */

/** The first of a list, which the test relies on there being. @template T @param {readonly T[]} list @returns {T} */
function first(list) {
  const x = list[0];
  assert.ok(x !== undefined, "the list has a first");
  return x;
}

/** The ten routes' arms, each from its owner's own map over one request (each route is served by that owner's map alone).
 *  @param {StandIns} s @param {URL} url @param {unknown} body @returns {Map<string, () => unknown>} */
function armsOf(s, url, body) {
  const review = reviewOps(s.review, url, body), inputs = caseInputsOps(s.inputs, url, body),
        templates = filingTemplatesOps(s.templates, url, body), credentials = credentialsOps(s.credentials, url, body, {});
  /** @type {Array<[string, () => unknown]>} */
  const arms = [["reviewcopy", review.reviewcopy], ["reviewcomment", review.reviewcomment], ["reviewgrant", review.reviewgrant],
                ["statementack", inputs.statementack],
                ["templateread", templates.templateread], ["templatecomments", templates.templatecomments],
                ["templatereview", templates.templatereview], ["templatecomment", templates.templatecomment],
                ["templatereviewgrant", templates.templatereviewgrant],
                ["aicredentialmint", credentials.aicredentialmint]];
  return new Map(arms);
}

const SENTINEL = "rv1_SENTINEL-secret-for-R64";
const PRESENTED = ["reviewcopy", "reviewcomment", "statementack", "templateread", "templatecomments", "templatereview", "templatecomment"];
const MINTED = ["reviewgrant", "templatereviewgrant", "aicredentialmint"];

/* The store: each route answered by its owner's map, the instance recording the `secretSha` the map read. */
/** @returns {{seen: Seen[], answer: (c: StoreCall) => Response | null}} */
function owners() {
  /** @type {Seen[]} */
  const seen = [];
  /** @param {string} route */
  const rec = (route) => /** @param {SeenArgs | undefined} args */ (args) => { seen.push({ route, secretSha: args?.secretSha ?? null }); return { ok: true, route, admitted: !!args?.secretSha }; };
  const review = { act: /** @param {SeenArgs} a */ (a) => rec(`review:${a.act}`)(a), copy: rec("reviewcopy"), comment: rec("reviewcomment"), list: rec("casedrafts") };
  const authoring = { acknowledgeStatement: rec("statementack") };
  const templates = { templateRead: rec("templateread"), templateComments: rec("templatecomments"), templateReview: rec("templatereview"),
                      templateComment: rec("templatecomment"), templateReviewGrant: rec("templatereviewgrant") };
  const credentials = { aiCredentialMint: /** @param {SeenArgs} a */ (a) => { seen.push({ route: "aicredentialmint", secretSha: a.secretSha ?? null }); return { ok: true, tokenId: "agent-1" }; } };
  /** @type {StandIns} */
  const standIns = {
    review: /** @type {Review} a stand-in, as the map asks it */ (/** @type {unknown} */ (review)),
    inputs: /** @type {CaseInputs} a stand-in, as the map asks it */ (/** @type {unknown} */ (authoring)),
    templates: /** @type {TemplatesActs} a stand-in, as the map asks it */ (/** @type {unknown} */ (templates)),
    credentials: /** @type {Credentials & MovedServices} a stand-in, as the map asks it */ (/** @type {unknown} */ (credentials)),
  };
  /** @param {StoreCall} c */
  const answer = (c) => {
    const arm = armsOf(standIns, c.url, c.body).get(c.route);
    return arm && [...PRESENTED, ...MINTED].includes(c.route) ? new Response(JSON.stringify({ ok: true, result: arm() })) : null;
  };
  return { seen, answer };
}

/** @param {World} w @param {string} op */
const drive = (w, op) => {
  const secretDoor = PRESENTED.includes(op);
  return call(w.env, {
    op, method: "POST",
    token: secretDoor ? undefined : op === "reviewgrant" ? w.S.founder : w.S.ann,
    /* a caller's own digest and mark, in the address and the body, never reach the owner */
    params: { draft: "D1", version: "TPL-1@1", secretSha: hex64(), bySecret: "0", ...(secretDoor ? { secret: SENTINEL } : {}) },
    body: { draft: "D1", version: "TPL-1@1", text: "words", reason: "read", writes: [], secretSha: hex64(), bySecret: "1", viewer: FORGED },
  });
};

test("R64 (N761): for every op whose secret's digest the door sets — the seven grant doors' presented secrets and the three mints — the digest reaches the store in the internal request's body alone, in no address and no header of any request the plane makes, and the owner's own map admits it as before; a caller's own `secretSha` and `bySecret` never reach the owner", async () => {
  for (const op of [...PRESENTED, ...MINTED]) {
    const o = owners();
    const w = world({ answer: o.answer });
    const r = await drive(w, op);
    assert.equal(r.status, 200, `${op}: ${r.text.slice(0, 300)}`);
    const want = PRESENTED.includes(op) ? sha(SENTINEL)
      : sha(op === "aicredentialmint" ? at(at(r.json, "result"), "token") : at(at(r.json, "result"), "secret"));
    /* the owner read the door's digest, from the body */
    const read = o.seen.filter((s) => s.route === op || s.route === "review:grant");
    assert.equal(read.length, 1, op);
    assert.equal(first(read).secretSha, want, `${op}: the owner admits the door's digest`);
    const inner = opCalls(w.env).filter((c) => c.route === op);
    assert.equal(inner.length, 1, op);
    const one = first(inner);
    assert.equal(one.method, "POST", op);
    assert.equal(at(one.body, "secretSha"), want, op);
    assert.equal(Object.hasOwn(one.params, "secretSha"), false, `${op}: no digest in the query`);
    if (PRESENTED.includes(op)) assert.equal(one.params.bySecret, "1", `${op}: the door's mark`);
    else assert.equal(Object.hasOwn(one.params, "bySecret") || Object.hasOwn(obj(one.body), "bySecret"), false, op);
    /* no address and no header of any request the plane made carries the digest or the secret */
    for (const c of [...w.env.calls, ...w.env.windowCalls, ...w.env.countCalls]) {
      assert.equal(c.url.href.includes(want) || c.url.href.includes(SENTINEL), false, `${op}: address of ${c.route}`);
      assert.equal(JSON.stringify(c.headers).includes(want), false, `${op}: headers of ${c.route}`);
    }
  }
});

test("R64 (negative control): an owner's map reads no digest from the query — the same owners, asked with the digest in the address alone, see none and admit nothing — so a door that put it there would not be admitted", () => {
  const o = owners();
  const digest = sha(SENTINEL);
  for (const op of [...PRESENTED, ...MINTED]) {
    const url = new URL(`http://do/${op}?draft=D1&version=TPL-1@1&bySecret=1&secretSha=${digest}`);
    /** @param {unknown} a */
    const echo = (a) => ({ a });
    const standIns = {
      review: /** @type {Review} a stand-in, as the map asks it */ (/** @type {unknown} */ ({ act: /** @param {unknown} a */ (a) => ({ ok: true, a }), copy: echo, comment: echo })),
      inputs: /** @type {CaseInputs} a stand-in, as the map asks it */ (/** @type {unknown} */ ({ acknowledgeStatement: echo })),
      templates: /** @type {TemplatesActs} a stand-in, as the map asks it */ (/** @type {unknown} */ (Object.fromEntries(["templateRead", "templateComments", "templateReview", "templateComment",
                                                         "templateReviewGrant"].map((k) => [k, echo])))),
      credentials: /** @type {Credentials & MovedServices} a stand-in, as the map asks it */ (/** @type {unknown} */ ({ aiCredentialMint: echo })),
    };
    const arm = armsOf(standIns, url, {}).get(op);
    assert.ok(arm, `${op}: an owner's map serves it`);
    /* what the stand-in echoed, read as the plain data it is (the first test's store sends it as JSON, as here) */
    const got = /** @type {Json} the stand-in's own echo, as JSON */ (JSON.parse(JSON.stringify(arm())));
    assert.equal(at(at(got, "a") ?? got, "secretSha") ?? null, null, `${op}: a query digest is never read`);
  }
  assert.equal(o.seen.length, 0);
});
