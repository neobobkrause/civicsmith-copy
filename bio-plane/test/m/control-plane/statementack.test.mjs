/* control-plane R20 and DEC-88's caller (case-inputs R1, was case-authoring R19, C-82.8; `build/plan/t22-dec88-callers.md`): `op=statementack`
   reaches the store through the review door, on either of its two doors, carrying the acknowledger's `reason` as
   case-inputs' `statementack` arm reads it and nothing else of the caller's. The store behind the door is a stand-in
   answering through case-inputs' own ops map (T47: moved from case-authoring, N908 §5) (`caseInputsOps`), whose `acknowledgeStatement` refuses a reasonless
   act with case-inputs' row and answers the review module's one dead answer for a door it does not admit. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, call, opCalls, sha, FORGED, at, obj } from "./harness.mjs";
/** @import { CallOptions, Json, Named, StoreCall } from "./harness.mjs" */
/** @import { AckArgs } from "../../../src/case-inputs/index.mjs" */
const { caseInputsOps, STATEMENT_ACK_CHECKS } = await import("../../../src/case-inputs/index.mjs");
const { noReviewCopy } = await import("../../../src/review/index.mjs");
/* case-inputs' own published fixture (K4990): the answers its real `statementack` gives, so the stand-in states no shape of its own */
const { statementAck } = await import("../case-inputs/fixtures.mjs");
const REAL = statementAck();
/* A stand-in handed where a provider states a kind the test cannot meet (case-inputs' map is handed its `CaseInputs`; here
   an object with the one act its arm calls): left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet
   take"); it waits on case-inputs. */
/** @param v */
const unstated = (v) => v;
/** A member of a JSON value that may be missing, read as `?.` reads it (none of null or nothing).
 *  @param {Json | undefined} v @param {string} k @returns {Json | undefined} */
const atMaybe = (v, k) => (v === null || v === undefined ? undefined : at(v, k));

/* The stand-in: case-inputs' own route reads the inner request; its act refuses as case-authoring's R19 does. */
function standIn() {
  /** @type {AckArgs[]} */
  const seen = [];
  /** @param {StoreCall} c @returns {Response | null} */
  const answer = (c) => {
    if (c.route !== "statementack") return null;
    const act = { acknowledgeStatement(/** @type {AckArgs} */ args) {
      seen.push(args);
      if (args.draft === "D-DEAD" || (!args.bySecret && !String(args.viewer ?? "").startsWith("member:"))) return noReviewCopy();
      if (typeof args.reason !== "string" || !args.reason.trim()) {
        return REAL.noReason;
      }
      return { ...REAL.ok, acknowledgement: { ...REAL.ok.acknowledgement, reason: args.reason } };
    } };
    return new Response(JSON.stringify({ ok: true, result: caseInputsOps(unstated(act), c.url, c.body).statementack() }));
  };
  return { seen, answer };
}

test("R20 (DEC-88; case-inputs R1, was case-authoring R19): op=statementack carries the acknowledger's `reason` to the store on both doors — a recipient's secret and a member's session — as case-inputs' arm reads it, verbatim; the recipient's inner request holds the door's own keys and that, nothing else of the caller's (a member's is `store-request`'s whole, R138)", async () => {
  const s = standIn();
  const { env, S } = world({ answer: s.answer });
  const reason = "  I read it: the case leaves out the 2019 audit, and says so.  ";
  /** @type {[string, CallOptions, Named][]} */
  const doors = [
    ["secret", { op: "statementack", params: { secret: "sekret", reason, draft: "D1", by: FORGED, viewer: FORGED, extra: "x" } },
     { draft: "D1", bySecret: "1", reason }],
    ["session", { op: "statementack", token: S.ann, params: { draft: "D1", reason, author: FORGED, viewer: FORGED, extra: "x" } },
     { draft: "D1", viewer: "member:ann", reason, extra: "x" }],
    ["session, a case document", { op: "statementack", token: S.ann, params: { case: "CASE-1", edition: "2", reason, extra: "x" } },
     { case: "CASE-1", edition: "2", viewer: "member:ann", reason, extra: "x" }],
    /* a POST body's reason, where the query names none */
    ["session, POST", { op: "statementack", token: S.ann, params: { draft: "D1" }, method: "POST", body: { reason, by: FORGED, extra: "x" } },
     { draft: "D1", viewer: "member:ann", reason }],
  ];
  for (const [name, drive, want] of doors) {
    env.calls.length = 0; s.seen.length = 0;
    const r = await call(env, drive);
    assert.equal(r.status, 200, `${name}: ${r.text.slice(0, 200)}`);
    assert.deepEqual([at(r.json, "ok"), atMaybe(at(r.json, "acknowledgement"), "reason")], [true, reason], name);
    assert.equal("acknowledged" in obj(r.json), false, `${name}: the real answer states \`acknowledgement\`, never \`acknowledged\``);
    const [inner] = opCalls(env);
    assert.ok(inner);
    assert.deepEqual(inner.params, want, name);
    /* R64 (N761; case-inputs R5, was case-authoring R62): the secret door's digest in the internal request's body alone */
    assert.deepEqual(atMaybe(inner.body, "secretSha"), name === "secret" ? sha("sekret") : undefined, name);
    const [read] = s.seen;
    assert.ok(read);
    assert.equal(read.reason, reason, `${name}: the arm reads the reason`);
  }
  /* the query's reason wins over a body's */
  env.calls.length = 0;
  await call(env, { op: "statementack", token: S.ann, params: { draft: "D1", reason: "the query's" }, method: "POST", body: { reason: "the body's" } });
  assert.equal(opCalls(env)[0]?.params.reason, "the query's");
});

test("R20 (DEC-88; case-inputs R1, was case-authoring R19, C-82.8): an acknowledgement with no reason reaches the store without one and is refused STATEMENT_ACK_NO_REASON at 400 with case-inputs' row, on both doors; a reason that is not a string in a body is not carried (negative control: the same act with a reason is admitted)", async () => {
  const s = standIn();
  const { env, S } = world({ answer: s.answer });
  const row = STATEMENT_ACK_CHECKS.STATEMENT_ACK_NO_REASON;
  /** @type {CallOptions[]} */
  const unreasoned = [{ op: "statementack", params: { secret: "sekret", draft: "D1" } },
                       { op: "statementack", token: S.ann, params: { draft: "D1" } },
                       { op: "statementack", token: S.ann, params: { draft: "D1", reason: "   " } },
                       { op: "statementack", token: S.ann, params: { draft: "D1" }, method: "POST", body: { reason: 7 } },
                       { op: "statementack", token: S.ann, params: { draft: "D1" }, method: "POST", body: "not json" }];
  for (const drive of unreasoned) {
    env.calls.length = 0;
    const r = await call(env, drive);
    assert.deepEqual([r.status, at(r.json, "ok"), at(r.json, "reason"), at(r.json, "check"), at(r.json, "translation")], [400, false, "STATEMENT_ACK_NO_REASON", row.check, row.translation],
                     JSON.stringify(drive));
    assert.equal(row.check, "C-82.8");
    const [inner] = opCalls(env);
    assert.ok(inner);
    const got = inner.params.reason;
    assert.ok(got === undefined || got === "   ", JSON.stringify(drive));
  }
  assert.equal((await call(env, { op: "statementack", token: S.ann, params: { draft: "D1", reason: "read" } })).status, 200);
});

test("R20: the dead answer for a door the store does not admit is byte-identical whether or not the caller sent a reason, on both doors and from reviewcopy — 404 NO_REVIEW_COPY, the same bytes", async () => {
  const s = standIn();
  const { env, S } = world({ answer: (c) => (c.route === "reviewcopy" ? new Response(JSON.stringify({ ok: true, result: noReviewCopy() })) : s.answer(c)) });
  const texts = new Set();
  /** @type {CallOptions[]} */
  const dead = [{ op: "statementack", params: { secret: "x", draft: "D-DEAD" } },
                       { op: "statementack", params: { secret: "x", draft: "D-DEAD", reason: "words" } },
                       { op: "statementack", token: S.ann, params: { draft: "D-DEAD" } },
                       { op: "statementack", token: S.ann, params: { draft: "D-DEAD", reason: "words" } },
                       { op: "statementack", params: { draft: "D1", reason: "words" } },   /* no caller at all */
                       { op: "reviewcopy", params: { secret: "x", draft: "D-DEAD" } }];
  for (const drive of dead) {
    const r = await call(env, drive);
    assert.equal(r.status, 404, JSON.stringify(drive));
    assert.equal(at(r.json, "reason"), "NO_REVIEW_COPY");
    texts.add(r.text);
  }
  assert.equal(texts.size, 1, "one dead answer, byte for byte");
});
