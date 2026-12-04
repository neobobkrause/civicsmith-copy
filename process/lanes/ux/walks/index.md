Length: 76 lines. Last section: "8. Changes".

# civicsmith: the walks' documents — index

The Screens document and the journeys, against which the walks measure the product (Process4 design part 3, section 3; build text 3, section 2). Kept by the UX lane; its design decisions rank 5 on `process/ranking.md`, below the mission, principles, standards and requirements, which it never overrides. During a tranche these pages change only to correct an error a walk has shown, as ARCH passes it to the lane, and each change is named in the account after the round.

Written 22 Nov 2026 by civicsmith ux lane #1 from the earlier material in `docs/development/ux-substrate/` (the screen registry, the mockups, the word table and the three journey lists), reconciled in the lane's research (`process/lanes/ux/research/02-earlier-screens-and-journeys.md`). That folder is now history: where it and these pages differ, these pages are the Screens document and the journeys.

## 1. How the pages are kept

- **One page for each group of screens, one page for each journey, and this index** (build text 3, section 2). A group's name is its page's name. Every page stays under the single-text maximum (60,000 bytes); a walking session reads the pages of its areas in full, plus the page "Every screen", and nothing else.
- **Areas.** For the internal walk an area is a screen group page, or one screen on it, named `screen <page> / <screen>`. For the external walk an area is one journey page.
- **Names that do not change.** A screen is named by its registry id (for example `question`), which is also its address: `/app/<id>`, with Home at `/app` and the team's page `front` at `/` (research 03, section 9). A screen's parts are numbered on its page: content lines `C1…`, states `S1…`, actions `A1…`, form messages `V1…`. A journey is named `J01`…`J35`; its steps are numbered and never renumbered (a removed step's number is not reused).
- **What a step header follows** (build text 3, section 3): `follows: screen <page> / <screen> / <part>` for an internal step, for example `follows: screen daily-work / queue / S2`; `follows: journey j19-the-daily-queue / step 3` for an external one.
- **Words.** The exact words a screen shows are quoted on its screen page only, from the interface word table (`words.json`, built into the product's `setup-words`), each with its key. A journey page names the screen part it expects, and does not repeat the words.
- **Marks on a screen or a step.** `not built`: designed, with no code yet; a walk records it as a flaw only once a module's requirement names it as met. `AI`: needs a connected AI account; until the owner connects one, such a step or journey is recorded not walked (build text 3, section 5; the owner's decision A, 20 Nov 2026). `waiting <question>`: the design is not settled; the step is walked as written and a difference is an observation, not a flaw.

## 2. The rules every page keeps

1. Every line states one thing that can be seen: on the screen, after an act, or after a reload. No "works", "correct", "properly" or "nice".
2. Controls are named by their role and their words (`button "Vouch for it"`), never by colour, position or code.
3. Every screen lists its states, or says why it has only one.
4. Every action names where it leads, by screen id, or what changes on the same screen.
5. Every journey has one goal, its actors, what must be so before it starts, numbered steps with numbered expected results, the end state checked after a reload, and the ways it can turn aside.
6. A journey that changes data starts from what earlier journeys made on the same copy (its "Follows" line), never from a hidden seed. The test data in section 5 is used by every journey.
7. A step that uses AI never expects exact words. It states what must be present in any proper result, what must never be present, and what a member without the assistant sees instead (build text 3, section 5; the owner's decision of 20 Nov 2026). Every journey with an AI step also gives its path without the assistant, which is walked first: the alpha ships without the assistant (DEC-405), and the assistant is "absent, not greyed" (DEC-139).
8. What binds every screen is said once, on the page "Every screen", and not repeated.

## 3. The Screens document: eleven pages, 91 screens

The Screens document — one page for each group of screens — is kept in its area index, read on demand: [`../areas/walks-screens.md`](../areas/walks-screens.md). A new screen page joins that index.

## 4. The journeys: 35

The journeys — one page each — are kept in their area index, read on demand: [`../areas/walks-journeys.md`](../areas/walks-journeys.md). A new journey joins that index.

## 5. The test data every journey uses

One made-up team in one made-up city, the same the product's own walker and mockups use (research 03, section 3.3; research 02, section 1):

| Item | Value |
|---|---|
| City | Lakeshore |
| Team | "Lakeshore Tenants", short name `lakeshore-tenants` |
| Founder and first administrator | Rosa, handle `rosa-l` |
| Members | Mai, handle `mai-k` (made a member by J28); Teo, handle `teo-r` (made a member by J03); Dev, Ana (an accountant, who lends expertise) |
| Projects | "Roof repairs" (made by J06); "Roof repairs at 14 Lakeshore Row" (made by J15, and by J29 on its own copy) |
| Question used across journeys | "Has the landlord been ordered to repair the roof of 14 Lakeshore Row?" |
| The city's document it rests on | Housing notice 2026-118, which orders the roof repair |

A journey page names any further data it creates, in its own "Test data" table. Where a document must be captured from an address, the journey names the document; which address serves it on a development copy is ARCH's to say.

## 6. The order of walking

Each journey's page names the journeys it follows. On one copy, from a fresh install:

1. J28 makes the team, Rosa and Mai. Then J02, J03 (Teo), J33, J35, J34, J05, J30, J27.
2. J31, then J06 (the project "Roof repairs"), then J07, J08, J09, J16, J10, J11, J12, J13, J14, J19; with an AI account, J04, J17, J18.
3. J15 to its step 17, then J21, then J15 from step 18; then J26, J22, J23, J24.
4. J20 and J25 need what their pages name: a visitor at the doorbell; a second team's copy with a published case.

J01 and J29 each install, so each needs a fresh copy of its own. J32 needs two AI providers' accounts.

## 7. What a walk needs that the pages cannot give

For ARCH, who deploys and names the areas:

1. An address on the development copy's reach serving each document a journey captures: Housing notice 2026-118 (J06, J15, J29), an amended notice at the same address (J23), and the budget, report, court order and register J07, J09, J12, J14 name.
2. A second team's copy with a published case (J25), and two AI providers' accounts (J32).
3. Time passing: J18's scheduled re-run, J19's passed due date and ready release, have no designed way to happen within a walk.
4. The three installing journeys (J01, J28, J29) use the one development account, which must hold no Civicsmith before each install.

## 8. Changes

- 22 Nov 2026: written, with all eleven screen pages and all 35 journey pages. 
- 22 Nov 2026: every line the first writing left "design silent" settled (`../decisions.md` section 3); the earlier open questions decided as U3 to U9, or put to the owner as Q1 and Q2 (steps marked `waiting Q1`, `waiting Q2`).
