/* R100 (T51 fix round; C11, DEC-374; K4164): the answers of `groupdomainset` and `groupidentity` carry the exact website file the
   verifier accepts for the claim, or the stated reason there is none. The file is read back through the verifier itself: it is
   planted at the domain and the check is run, never compared with a copy of the module's rule. */
import test from "node:test";
import assert from "node:assert/strict";
import { boot } from "./fixture.mjs";
import { GROUP_WELL_KNOWN_PATH } from "../../../src/setup.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { SetupEnv, WellKnownFile } from "../../../src/setup.mjs" */
/** @import { TestAnswer, TestConsumer } from "./fixture.mjs" */

const ADDR = "https://river.example";
const DOMAIN = "river.example.org";
/** @param {SetupEnv} [env] the Worker's bindings (absent: the team river-town) */
const world = async (env = { INSTANCE_NAME: "river-town" }) => {
  const w = await boot({ env });
  w.prov.answer = () => new Response("", { status: 404 });
  return w;
};
/** What the helpers below use of a world: the domain's answer, and the scheduler's consumers this module registered.
 *  @typedef {{prov: {answer: TestAnswer, consumers: TestConsumer[]}}} Planted */
/* The domain publishes exactly `body` at the path the answer names, and nothing else. */
/** @param {Planted} w @param {WellKnownFile} wk @param {unknown} [body] */
const plant = (w, wk, body = wk.body) => {
  w.prov.answer = (url) => (url === `https://${DOMAIN}${wk.path}` ? new Response(JSON.stringify(body), { status: 200 }) : new Response("", { status: 404 }));
};
/** @param {Planted} w @param {WellKnownFile} wk @param {unknown} [body] @returns {Promise<string>} */
const verdictAfterPlanting = async (w, wk, body) => {
  plant(w, wk, body);
  const consumer = w.prov.consumers[0];
  assert.ok(consumer);
  const t = await consumer.tick(Date.now());
  /* the consumer's tick answers this module's `groupDomainTick`, read as the object it is (scheduler states no kind) */
  assert.ok(t && typeof t === "object" && "groupdomain" in t);
  assert.ok(t.groupdomain);
  assert.ok(typeof t.groupdomain === "object" && "verdict" in t.groupdomain && typeof t.groupdomain.verdict === "string");
  return t.groupdomain.verdict;
};

test("R100 groupdomainset answers the website file the verifier accepts: its path is the one the verifier fetches and its body, planted there, verifies (control: another instance or another group is mismatched)", async () => {
  const w = await world();
  const r = await w.m.groupDomainSet({ domain: DOMAIN, by: "admin", origin: "HTTPS://River.Example/some/path" });
  assert.equal(r.ok, true);
  assert.ok(r.well_known);
  assert.equal(r.well_known.path, GROUP_WELL_KNOWN_PATH);
  const fetched = w.prov.fetched[0];
  assert.ok(fetched);   /* the verifier's request, read next */
  assert.equal(fetched.url, `https://${DOMAIN}${r.well_known.path}`, "the verifier fetches the path the answer names");
  assert.deepEqual(r.well_known.body, { instance: ADDR, group: "river-town" });
  assert.deepEqual(Object.keys(r.well_known).sort(), ["body", "path"]);
  assert.equal("well_known_detail" in r, false, "a file stated states no reason");
  assert.equal(await verdictAfterPlanting(w, r.well_known), "verified");
  /* the control: the same file with another instance, or another group, is not accepted */
  assert.equal(await verdictAfterPlanting(w, r.well_known, { ...r.well_known.body, instance: "https://other.example" }), "mismatched");
  assert.equal(await verdictAfterPlanting(w, r.well_known, { ...r.well_known.body, group: "other-town" }), "mismatched");
  assert.equal(await verdictAfterPlanting(w, r.well_known), "verified", "and the file as answered verifies again");
});

test("R100 groupidentity carries the same file for the current claim, and the file of the claim now current after a new one", async () => {
  const w = await world();
  assert.equal(w.m.groupIdentity().domain_claim, null, "no claim, no file");
  const first = await w.m.groupDomainSet({ domain: DOMAIN, by: "admin", origin: ADDR });
  const id = w.m.groupIdentity();
  assert.ok(id.domain_claim && first.ok);
  assert.deepEqual(id.domain_claim.well_known, first.well_known);
  assert.equal("well_known_detail" in id.domain_claim, false);
  assert.ok(id.domain_claim.well_known);
  assert.equal(await verdictAfterPlanting(w, id.domain_claim.well_known), "verified");
  /* a claim made from another address is answered with that address */
  const second = await w.m.groupDomainSet({ domain: DOMAIN, by: "admin", origin: "https://river-two.example" });
  assert.ok(second.ok && second.well_known);
  assert.deepEqual(second.well_known.body, { instance: "https://river-two.example", group: "river-town" });
  const current = w.m.groupIdentity().domain_claim;
  assert.ok(current);
  assert.deepEqual(current.well_known, second.well_known);
  assert.notDeepEqual(second.well_known, first.well_known);
  /* the public projection carries no file (R10) */
  assert.equal("well_known" in w.m.groupIdentityPublic(), false);
});

test("R100 with no producing slug, or no recorded address, well_known is null and the answer states why by key (control: with both, no reason)", async () => {
  const noSlug = await world({});
  const a = await noSlug.m.groupDomainSet({ domain: DOMAIN, by: "admin", origin: ADDR });
  assert.ok(a.ok);
  assert.equal(a.well_known, null);
  assert.equal(a.well_known_detail, word("instance-setup.domain.detail.no_team_name"));
  assert.ok(a.check);
  assert.equal(a.check.detail, a.well_known_detail, "the reason is the verdict's own");
  const claim = noSlug.m.groupIdentity().domain_claim;
  assert.ok(claim);
  assert.equal(claim.well_known, null);
  assert.equal(claim.well_known_detail, word("instance-setup.domain.detail.no_team_name"));

  const noAddr = await world();
  const b = await noAddr.m.groupDomainSet({ domain: DOMAIN, by: "admin", origin: "not an origin" });
  assert.ok(b.ok);
  assert.equal(b.well_known, null);
  assert.equal(b.well_known_detail, word("instance-setup.domain.detail.no_address"));
  assert.ok(b.check);
  assert.equal(b.check.detail, b.well_known_detail);
  const noAddrClaim = noAddr.m.groupIdentity().domain_claim;
  assert.ok(noAddrClaim);
  assert.equal(noAddrClaim.well_known, null);
  const noAddrClaimAgain = noAddr.m.groupIdentity().domain_claim;
  assert.ok(noAddrClaimAgain);
  assert.equal(noAddrClaimAgain.well_known_detail, word("instance-setup.domain.detail.no_address"));
  assert.equal(noAddr.prov.fetched.length, 0, "nothing is fetched for a claim with no file to look for");

  const both = await world();
  const c = await both.m.groupDomainSet({ domain: DOMAIN, by: "admin", origin: ADDR });
  assert.notEqual("well_known" in c ? c.well_known : undefined, null);
  assert.equal("well_known_detail" in c, false);
});
