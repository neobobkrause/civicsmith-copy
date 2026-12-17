# Civicsmith: the principles the architecture must keep

Written 17 December 2026 as a companion to `HARVEST-MAP.md`. Bob pointed out that the map had been drawn without the foundational principles being read, and that the relationship between AI and people in particular has been "rigorously considered, mostly decided, and recorded" in the old repository. This document is that reading. It states what the canon and Bob's rulings hold, where each is recorded, and what it corrects in the map.

It rules nothing. Every statement here is restated from a source, which stays the authority.

**How it was read.** I read `BIO_Assistant_and_AI_Roles_v0_1.md` and `build/rulings-product/ai.md` whole. A separate read-only investigation read `BIO_Design_Requirements_v2.md`, `BIO_Investigation_v0_1.md`, the AI design lane and the product-rulings files whole, and the rest of the canon by section and search. Section 7 lists what was not read.

**Standing of the sources.** The Design Requirements are finalised and govern on conflict. `BIO_Investigation_v0_1.md` is approved by Bob (9 October 2026). `BIO_Assistant_and_AI_Roles_v0_1.md`, `BIO_System_Design.md` and `BIO_Publication_v0_1.md` are drafts awaiting Bob's review, but each restates rulings made elsewhere and cites them. `BIO_Case_Making_v0_1.md` says of itself that it is no longer authoritative.

## 1. What the product is for

"Civicsmith exists to answer questions, make a case, tell a story, and take action to affect a living civic system" (Bob, 1 August 2026; System Design §1).

Its product is the trustworthiness of the record: "A defect that lets the record claim more than it can support is worse than a missing feature" (System Design §1). One of its four core values: "Accountability is built on credible facts. Nothing else holds up."

## 2. Founding principles

| Principle | In the canon's words | Source |
|---|---|---|
| The protocol is the authority | No single point of failure; sovereign instances, not a hosted service | Design Requirements 1, 14 |
| Useful to one person | "genuinely useful to one person with a few hours a week" | Design Requirement 2 |
| No gatekeepers | "No review board. No approval process." "No canonical source of truth." | Design Requirements 4, 5 |
| Policy-neutral | "We take no position on what the policies should be." | Operational Principle 1 |
| Tools are advisory | "All tools are advisory, transparent, and optional… No tool has authority to approve, reject, or gate any work product or action. No tool is required for participation." | Design Requirement 12 |
| Admission requires provenance, never relevance | "Relevance to a stated need is not an admission criterion." | Intake Doctrine §1a |
| No goal-directed collection | A goal "must never filter what is recorded, retained, or shown" | Content Framework, invariant 7 |
| Verification is mechanical | "only a mechanical check run against the written artifact" produces conformance | State Rules §8 |
| Derived informs; authored binds | "What blocks a state transition, commits the group, or changes doctrine is always a member's authored act." | Content Framework, invariant 8 |
| Absence is recorded | "The negative result is a finding." | Content Framework, invariant 9 |
| Undetermined is a first-class answer | It "must be stated", and "never appears without its reason" | System Design §1; Interaction Constructs |
| Strength is derived, never stated | "Progress toward the condition is computed from the record, never reported by a member." The weakest leg governs | Investigation §2; DEC-32 |
| Free outcomes are not evidence | "an equality or outcome that costs nothing to produce is not evidence" | System Design §1 |
| Bias is declared | "the most dangerous bias is the denied one… the honest system makes the lens part of the record." A hunch presented as support is disqualifying | Declared Bias; DEC-20 |
| Publication is one-way | "Publishing IS an irreversible act!" Correction is a new edition | DEC-19 |
| A supported case is easy; an unsupported one is hard | "make a supported case easy to build and an unsupported one hard to state" | Case Making §4a |
| Respect the member | "inform once at the act, never nag"; the weight of an act is felt in proportion to what it commits | DEC-69; K356 |

## 3. The machine and the member, and the two parties that outrank both

### 3.0 Four parties, not two

Bob's correction of 17 December: the relationship is not only between the AI and the person. There are four parties, and the third and fourth are **evidence** and **reasoning**.

> Humans tend to insert and overly weight their own bias and narrative into investigations… the system allows those elements to be part of an investigation because sometimes an unproven hunch or bias not yet supported by evidence turns out to be true. But Civicsmith only grades it as true when the evidence supports it through solid reasoning.

So the rules that follow should not be read as "the machine is fenced and the member is trusted". Both are fenced, by different things:

| Party | Its part | What it may never do |
|---|---|---|
| The machine | Looks, finds, proposes, prepares, points | Conclude, vouch, accept, attest |
| The member | Asks the question, authors, concludes, stands behind | Make something true by saying so |
| Evidence | What a conclusion must rest on: captured, with provenance, cited to the passage | It cannot be asserted into being; it is captured or it is absent |
| Reasoning | How support is computed from evidence: derived, mechanical, the weakest leg governing | It is not a matter of anyone's opinion |

The canon already carries this, in rules that bind members as much as machines:

- **Strength is derived, never stated.** "Progress toward the condition is computed from the record, never reported by a member… No member act declares an objective met" (Investigation §2).
- **Judgment has a limited object.** "Judgement applies to what a finding signifies and whether to act on it, never to what the facts are" (Investigation §1).
- **A hunch is admitted and never counted.** "Hunches and hypothesis have a place in the system. But they're not treated as facts nor in any way influence findings" (Bob, K1467). A hunch presented as support is disqualifying (DEC-20), and "an unsupported claim is never relabelled as bias".
- **Bias is declared so it can be weighed.** "The most dangerous bias is the denied one."
- **The check is mechanical.** Only a check run against the written artifact produces conformance.
- **The aim:** "make a supported case easy to build and an unsupported one hard to state."

What a member's conclusion is, then: an authored act that someone stands behind. What grade it carries is not theirs to choose. The record computes it from the evidence the conclusion cites and the reasoning that connects them.

### 3.1 The boundary between machine and member

Bob's ruling of 3 August 2026 (DEC-24) made AI part of the system's definition and drew the line:

> AI is part of the system definition now, and the boundary is: the machine may do the looking; the member does the concluding.

Two further statements fix what kind of thing the assistant is (DEC-27):

- It is **not a trust boundary**. It holds a credential of its own class and never a member's. The endpoint it calls is the fence.
- It is **not an author**. "The line is authorship, not writing." It may write, capture on request, propose, structure and check. It may never vouch.

The canon's own summary: "The machine looks, finds, proposes and prepares; a member declares, adopts, determines, files and sends" (Capability Ladders). And on judgment: "the human evaluates every flagged discrepancy and makes every determination… the determination itself is a human responsibility" (Functional Architecture, layer 2).

### 3.2 What the machine may do

Four roles, on the path's own verbs (DEC-24):

| Role | What it is |
|---|---|
| FIND | Search content and claims at all four levels, naming the level searched and the level at which nothing was found |
| PURSUE | Treat an unsupported claim as a standing objective: find material that bears on it, supporting and cutting against |
| EXTRACT | Turn a document into content: propose passages, readings and structure |
| CHECK | Read the record adversarially and raise what it finds. "The role most worth building." |

Two acts sit beside the roles. The assistant may **request a capture**, which the substrate then performs. And it may **initiate an act**, which then runs with the member acting: "the assistant conducts and the member acts."

### 3.3 What only a member does

- **Concludes.** "The machine never concludes, determines or attests" (Investigation §1).
- **Authors the reason.** "The machine never writes the member's reason, and it never hides why it thought there was one." Show the reasoning; never the sentence. "No templates, no 'suggested reason', no LLM-drafted default" (K1841).
- **Chooses the question.** "The machine may not choose the question." An objective is a member's.
- **Accepts.** The AI holds no operation that accepts. "The machine may not accept the object" (DEC-60). A checker raises and never resolves.
- **Attests and ratifies.** "No machine credential performs the attested act." An attested act is delivered only by a person's own signed-in session, never by a bearer token or machine credential, even one carrying a member's valid signature. The record names both who authorised and who delivered (D-421).
- **Confirms.** "The assistant proposes, a member confirms." A machine never approves a reading guide or a wizard script.
- **Captures.** Nothing the assistant reads on the open web enters the record. Whatever enters is fetched by the substrate's capture at a member's or the record's request (K1880). "A capture is not evidence" until a member stands behind it.

### 3.4 How machine work reaches the record

- **Every machine write is a suggestion.** It is held apart until "a member's act decides": the member takes it as proposed, takes it up edited, or writes their own, and the record keeps which (Investigation §5).
- **It is labelled and graded as machine work.** Machine-read text is never presented as the publisher's. A machine-proposed connection carries only the grade the record can earn for it, and the machine never mints the top grade. A quote the machine proposes keeps the document's grade only when code has verified the words are in the document.
- **A machine-minted row is part of a finding only when a member cites it.** An uncited one is a proposal, never counted as coverage. The ratio of minted to cited is published so that a machine manufacturing citable-looking passages is found out.
- **A fact the AI found loses no strength for that.** "The machine only pointed."
- **Drafts are allowed where they are labelled.** A draft of a case's account may be composed from the evidence, labelled as the system's, and published only after every sentence passes the check against the evidence it cites. It becomes the member's only by the member's own act.

### 3.5 Identity and fences

- **An AI never travels on a member's token** (DEC-55). One `ai` credential class, carrying a task scope declared in the record. Minting one is a member's act.
- The assistant is a **named non-member**: "the assistant did this, at Anna's request." A machine credential "has no member behind it and therefore holds no capabilities", and sees no more than its principal member.
- **The endpoint surface is the fence.** "A skill is instructions; a fence is code." "A skill may never hold a gate." Refusals are by class and by name.
- It **holds no copy of the rules**: it asks the plane.
- Transcripts are internal notes, kept on the device, deleted at publication, never in the record (DEC-61). The observation log records where a search went; it is never a transcript.

### 3.6 Starting, paying and limits

- **A run starts at a member's act.** The exceptions are a member's own standing question and exploring that an account owner has enabled (K1481, K2350). The system "never explores a person on its own."
- **A run is an object, and it is bounded.** It records the conditions it was formed under, its bounds allowed and consumed, and where it stopped and why. "Control flow is deterministic; judgement is inside a step": the model decides what to search for and what a report means, and code decides how many passes, when the loop stops and every fence.
- **Which account pays:** the project's if it has one, else the member's own, else the group's. One at its limit refuses and never passes the act on (K2352, K4443).
- **Material can be kept from AI** by the group or a project, and that binds every account (DEC-172).
- **A member is told before first use** that questions and the material read go to the provider (D311), and sees an estimate before and the actual cost after.
- **Anthropic is one provider** of the multi-AI design (Bob, K4421, confirmed 17 December 2026).

### 3.6a Published cases, imports and confidential sources

Restated from the canon (Publication §5) and confirmed by Bob on 17 December:

- **A published case stands by itself,** like a scientific paper. It carries its claims, each finding's chain down to the passages relied on, every document with its fingerprint, what was searched, and the grading method, "so a grade can be recomputed by hand". "Everything a conclusion rests on must be presentable."
- **Another group may import a case,** into a new read-only project, and it can then be an evidentiary basis for that group's work. On import the system confirms each finding by recreating it from the case file: signatures and fingerprints check, each passage is found where it is said to be, each grade recomputes. A finding is "Recreated", "Recreated in part" or "Did not recreate". "Recreating is not endorsing: it shows the case intact and consistent, not true." The importing group accepts an edition by its own reasoned act.
- **A confidential source is graded as one.** Bob (17 December): the grade given to a confidential source vouched for by a member or project in a published case cannot be the same as a named source's. The canon already holds this (DEC-112, DEC-119): only the source's identity is withheld, "the grade of that material reflects an unnamed source and those attestations", and a relied-on finding resting on an anonymous member's testimony "cannot be signed without an independent corroborating leg" (DEC-102).

### 3.7 Hunches and signals

- "Hunches and hypothesis have a place in the system. But they're not treated as facts nor in any way influence findings" (Bob, K1467).
- "It's important not to judge facts or analysis, but it's equally important that they not be ignored or devalued as signals on which hunches and hypotheses might be founded" (Bob, K1473).
- The system's hunches are kept apart from members'. A machine score is a signal, "shown only after a false-alarm test… never cited by a claim, never moving a grade or a finding", never stored as a label on a person, and never used to hide or rank what members see.
- Cause is never inferred by the machine.

### 3.8 The product without AI

- "We'll support a version of the UX that doesn't use AI" (Bob, K1547).
- "The capability to pull from these data sources with and without the assistant should be in the design today… a system without it isn't really usable" (Bob, DEC-406).
- A group may run with no AI at all; a member no account reaches has an assistant that says so.
- No AI part reaches members before it passes test investigations (Investigation §6).

## 4. What this corrects in the harvest map

| The map said | The principle | Corrected to |
|---|---|---|
| A work router hands a piece of work to a member or an AI, and "the answer returns the same way either time" | A machine's output is a proposal; a member's is an authored act. They are different kinds of thing | Only looking is routed. The assistant's result is a labelled proposal, and a member's act decides. The asking package can always tell a proposal from an act. Figure 9 is redrawn |
| The interface and the assistant are "two clients of the same ops" | The assistant is a distinct, narrower, named non-member class: it reaches operations that look or propose, and none that accepts, attests, ratifies or captures | One set of ops and no private path, with the assistant's class fenced by the kernel. Figure 5 is relabelled |
| Understanding is what a judgment is made from, and an AI may optionally provide the judgment | Members judge. The machine looks, finds, proposes, prepares and points | The AI helps assemble the understanding. The judgment is the member's |
| Routing "removes the need" for lower modules to test for a machine caller | The distinction is structural and must stay visible in the record | Packages declare which of their ops look or propose and which are authored. The kernel enforces the class; packages do not test identity themselves |
| I asked whether an AI's judgment may stand on its own | Ruled since DEC-24 | It may not |
| After reading the canon I summarised it as "members judge" | There are four parties. A member's bias and narrative are fenced by evidence and reasoning, as the machine is fenced by the member | No caller of any class, member or machine, has an op that sets a grade or a strength. Both are computed |

## 5. Tensions between the principles and what is now proposed

These are mine to raise and Bob's to settle.

1. **Design Requirement 12 and the evidence gate (settled).** The requirement says "No tool has authority to approve, reject, or gate any work product or action." Bob's view (17 December) is that it may need to evolve: only conclusions and findings supported by evidence through sound reasoning go into a work product; narrative cannot be inserted except as bias; and bias is factored out of the published case and the action options. "That's a gate."

   The two are reconcilable if the requirement is read for what it protects. It was written against gatekeepers: no board, no approver, no tool that decides whose work is worthy or who may take part. The evidence gate is of another kind. It does not judge a member's work; it checks, mechanically, that what a work product claims is what its cited evidence supports. A wording that keeps both, **approved by Bob on 17 December** as the requirement's new form. The canon's own text in the old repository is not edited; the new repository's product brief carries this wording:

   > All tools are advisory, transparent, and optional. No tool, and no person, has authority to approve or reject a member's work or to gate who takes part. The one gate is the record's own: a work product carries only what its evidence supports through reasoning the record can show, and that check is mechanical, the same for everyone, and open to inspection.

   The capture gate agreed earlier is a second gate of a narrower kind, a safety hold on unsafe bytes. It fits the same reading if members, not the scanner, have the last word on releasing a hold, which the old requirements already provide.
2. **The global record and confidentiality.** Bob's direction (17 December) has two parts, and an earlier draft of this item kept only the first. The record is to be as global as it can be. And Civicsmith supports confidential sources and confidential projects, so that a member or a project may choose to keep its work confidential until publication. So the record is global by default, and confidentiality is a choice that a project or a source's holder makes, lasting until publication. The old code's hiding of a bundle that belongs to a hidden project is that choice at work, and it is carried forward, not removed. I had wrongly called it contrary to intent.
3. **A check that passes before publication.** A drafted case account is published only after every sentence passes a check against its evidence. Under the reading above this is the evidence gate at work, not an exception to anything.
4. **Bias and the published case (settled).** Bob's statement: "Bias is a powerful though temporary tool used in support of investigations. Bias is not an element of a published case." A published case, like a scientific paper, stands by itself on its evidence and reasoning.

   The canon, by Bob's own rulings, distinguishes two things (DEC-20; Declared Bias, "Bias debt, and HUNCH DEBT"):

   - **A hunch** is a connection graded ahead of its evidence. It "must be cleared before publication". Nothing in a published case rests on one. Bob's statement matches this exactly.
   - **The declared lens** is a standing position that frames interpretation. The canon has it disclosed: "a lens a reader can apply or discount for themselves, and it costs the reader nothing to be told." The bias manifest is "stamped into the signed case document and frozen" (D-84), and the complete edition lists "the declared bias" among its contents (Publication §5).

   So on hunches there is no conflict. On the declared lens, the statement and the canon differ: the canon prints it in the case as a disclosure; the statement has it absent. The document itself records that this text has been misread before, by Bob, in the other direction. **Settled by Bob, 17 December: show it as a disclosure.** The canon stands. The declared lens is printed in a published case as a disclosure a reader can apply or discount; nothing in the case rests on it; every hunch is cleared before publication.

## 6. Decided, and still open

**Decided:** the boundary (DEC-24), the assistant as one way in (DEC-27), the credential class (DEC-55), the suggestion fence (DEC-60), transcripts (DEC-61), one session (DEC-62), who delivers an attested act (D-421), capture by the substrate only (K1880), runs start at a member's act (K1481, K2350), the account order (K2352, K4443), keep-away (DEC-172), hunches and signals (K1467, K1473, K1491), the product without AI (K1547, DEC-406), and the Investigation document.

**Provisional or open, as the repository records them:**

- The multi-provider requirements (AIR1 to AIR10) are a provisional working bar (K3735).
- Four AI policy choices are Bob's own research and not to be raised: connection ways, providers in certain jurisdictions, free tiers, consumer subscriptions (K3804).
- Provider terms on an application holding a customer's key.
- Whether a standing CHECK over a project is designed: it is not.
- Whether a published case must say that AI was used. The record keeps that a text began as a machine draft and whether it was edited; I found no rule requiring disclosure at publication.

## 7. What was not read

- `build/plan/lane-ai-design/NOTES.md`, and the later lane posts that are on a branch not present in this copy.
- Most of `build/rulings.md` beyond targeted searches. It is the full log of rulings and very large.
- The level-2 documents under the assistant: `INVESTIGATIVE-SESSION.md`, `ASSISTANT-PILOT.md`, `EXTRACTION-BREADTH-DESIGN.md`, the skill pack.
- `BIO_Membership_Architecture_v2.md`, `BIO_Content_Framework_v0_10.md` and `BIO_State_Rules_Consistency_v1_5.md` beyond the sections and lines cited.

Before any contract touching the assistant, authority or publication is written, the documents in this list that bear on it should be read whole.
