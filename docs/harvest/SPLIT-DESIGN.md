# Splitting the record: a design pass

Written 17 December 2026, as a companion to `HARVEST-MAP.md` and `STORAGE-ASSESSMENT.md`. Bob asked for a short design pass on splitting the record across objects, before the kernel contracts are written. This is that pass: a proposal on paper. Nothing is built, and every part of it is Bob's to accept, change or strike.

It rests on a read-only study of how the old code scopes data. That study read schemas and requirements, not every code path; section 8 lists what is inferred.

## 0. Bob's direction, 17 December

Given after reading this document's first version:

- **The record is to be as global as it can be,** from documents through to understanding. People use the whole of their past experience to act in the moment; a group's record should serve it the same way. What is strictly per project should be small.
- **A tension is named and kept:** a global context has great value, and the task in front of a member needs focus. Finding the balance is part of project-based research and case development.
- **Commits in the owning scope** are favoured for the write path.
- Bob does not recall the October decisions on what is global and what is per project, so they carry no weight against this.

- **Confidentiality is a choice.** Civicsmith supports confidential sources and confidential projects, so that a member or a project may keep its work confidential until publication. Existing decisions on confidential sources and secrets stand.
- **A project is a focus on the record, not a container for part of it.** Agreed by Bob.

This confirms the cut by kind of data and settles questions 2 and 3 in section 7.

## 1. The finding that changes the plan

The October design split the record "per project". The old code and the canon both say that is the wrong cut.

- **The bulk of the record is group-wide.** No capture or text table carries a project: the register of receipts, captured text, readings and content are all keyed by the capture itself. A capture has one home and is never duplicated; a second project that uses it holds a reference, "a reference and not a second home".
- **The meaning layer is group-wide too.** Entities, resolutions, connections, events, money facts, standards, duties and lines carry no project.
- **Questions are shared.** Several projects draw on one question, and each holds its own stance toward it: "one project's deferral or dismissal never moves the question for another project."
- **The canon intends this:** "Why the evidence corpus stays shared… What project participation scopes is the group's thinking" (Membership Architecture).
- **What is strictly per project is small:** working material, stances, milestones, drafts, plans, workbooks, determinations, escalations.

So a split by project would move the small data into many objects, leave the large data in one, and break the write path on every project write. The cut the data supports is by kind of data.

## 2. Five scopes

**Figure 11. Five scopes of the record, and the path a call takes through them.**

![A call enters at the door, the Worker, and goes first to the head, which says who is asking and what they may see, and holds ids, the list of bundles and their projects, the feed and the schedule. The call then goes to the scope that owns the data, carrying that answer: the corpus, holding captures, text, readings, content and the text index, group-wide and the bulk of the record; meaning, holding dimensions, norms, questions and findings, group-wide; a project scope, one per project, holding stances, working material, drafts, plans and determinations; or published, holding signed editions pinned by hash and read-only, which is all the public door reads. File bytes and bulk tables are in R2. No transaction spans two scopes. At level 1 all five scopes are in one object; at level 2 each has its own object, with one per project; at level 3 corpus and meaning split further.](figures/fig-11-scopes.svg)

| Scope | Holds | Why it is its own scope | Old tables |
|---|---|---|---|
| **Head** | Members, participation and sight; the list of bundles with their type, project and state; the id ledger; settings; the schedule; AI spend; the members' feed | Every call needs it first. It is small and must be fast | `project_participants`, `project_sight`, the heads of `bundles`, `minted_ids`, `ai_usage` |
| **Corpus** | Receipts, held files and their history, extracted text, readings, content, and the full-text index | It is the bulk. It grows with capture, not with project work, and it is append-only | `register`, `captured_locators`, `files`, `history`, `capture_text`, `readings`, `content` |
| **Meaning** | The dimensions, norms, and the questions and findings that projects share | Group-wide, cross-referenced, and where traversal happens | `entities`, `resolutions`, `connections`, `events`, `money_facts`, `standards`, `duties`, `lines`, the inquiry tables |
| **Project** | One per project: its stance on each question, working material, milestones, drafts, plans, workbooks, determinations | Private to its participants, small, and busy while a project is active | the `inv_*` tables, `case_drafts`, `plans`, `workbook_*`, the determination and escalation tables |
| **Published** | Signed editions, pinned by hash, read-only | The public door reads only this. Keeping it apart means an unauthenticated caller never touches the working record | the `published_*` tables |

A sixth place, R2, holds file bytes and any bulk tables, as the storage assessment describes.

**How the scopes map to the service levels:**

| | Head | Corpus | Meaning | Project | Published |
|---|---|---|---|---|---|
| Level 1, Team | one object holds all five | | | | |
| Level 2, Organization | its own object | its own object | its own object | one object per project | its own object |
| Level 3, Coalition | its own object, reads cached | split further, by intake period or by digest | split further, by dimension | one object per project | its own object |

The corpus is the scope that outgrows one object first, and it is the easiest to split again: captures are immutable and keyed by digest, so shards never need to agree with each other about anything.

## 2a. A project is a focus, not a container

The data lives globally. A project owns only what is its own thinking. What a project adds beyond that is focus:

- **A selection by reference.** A project holds which captures, findings, entities and questions bear on its objective, as references into the corpus and meaning scopes. The old code has the seed of this in the table that records a capture as "seen in" a project: "a reference and not a second home".
- **Work happens inside the focus first.** Search, traversal and the assistant's looking start within the project's selection.
- **The step outside is deliberate and visible.** A member can always widen to the whole record, and the record of the look says that they did. The wider context informs the work without flooding it.
- **The focus is not a fence.** It decides what is shown first, never what a member is allowed to see. Sight is still decided by the head.
- **Confidentiality is separate from focus.** A confidential project's material is outside other members' sight until it is published. That is a fence, set by the project's choice, and the head enforces it.

This is where the tension Bob named is managed. It is an interface and search design question more than a storage one, and it should be tuned on real investigations.

## 3. Rules across scopes

1. **No transaction spans two scopes.**
2. **A reference across scopes is by id**, resolved through the owning package's contract. This is already the canon's rule: "No substrate locator… ever appears as a link between objects."
3. **Anything that gathers across scopes is a read model** fed by the change feed, never a join.
4. **A table is exposed only within its scope.** The exposure test Bob set applies between packages that share a scope. Across scopes there is nothing to expose a table to.
5. **Every call starts at the head**, which answers who is asking and what they may see. The call carries that answer to the scope it goes on to.

## 4. The five hard parts, and a proposal for each

### 4.1 The write path

Today a promotion is one transaction in which 28 modules run their checks and projections, group-wide and project-scoped together. That cannot survive a split.

**Proposal:** a commit, then projections.

- The commit happens in the scope that owns the record being written, as one transaction: the package's own refusals, the checks registered for that scope, the write, and a row in an outbox saying what changed.
- The outbox is delivered to other scopes at least once. Each projection is idempotent, keyed by the event's id.
- A check that needs another scope's state reads it before the commit and records what it relied on: this version of that finding, this state of that capture.

The last point is where the product's own doctrine helps. Civicsmith already holds that strength is derived, that what a finding rests on can change, and that re-evaluation says which findings are affected when it does. A commit that records what it relied on, and a re-evaluation that fires when that changes, is the same machinery applied to the system's own writes. The cost is that projections lag the commit by a moment. At level 1, where all scopes share an object, the commit and its projections can still run in one transaction; the contract simply does not promise it.

### 4.2 Visibility

Today the member's visibility check is part of every search query, and it must stay there: done any other way it measured over fifty times slower, and a ranking computed over rows a member cannot see would leak them.

A member's sight is small: the projects they participate in, and whether they administer. **Proposal:** the head computes it at the start of a call and passes it along as a parameter. Each scope applies it in its own SQL against the project recorded on each bundle. The old gate already narrows by a list of projects passed in this way.

Because every call starts at the head, sight is never stale: removing a participant takes effect on their next call.

### 4.3 Search across scopes

A search fans out to the corpus, to meaning, and to the caller's own projects, each applying the caller's sight and ranking over what that caller can see, and the results are merged. A question that spans a whole large record may run in the background, which Bob has accepted.

How this performs across many objects is unmeasured. It is one of the six measurements the storage assessment lists.

### 4.4 Ids

Ids today are unique across the record, encode no project, and are never reissued. That is already right for a split. **Proposal:** the ledger stays in the head, an id is minted before the commit that uses it, and the head's list of bundles says which scope an id lives in. The canon already treats such an index as "regenerable by scan, never authoritative."

### 4.5 What must reach every scope

- **The feed and the observation log** gather from every scope. They become read models in the head, fed by the change feed.
- **The schedule.** One alarm exists today with about 25 consumers. Each object gets its own alarm for its own consumers; the head holds the list of what is due.
- **Purge and expunging.** One transaction today. Across scopes it becomes a recorded sequence that each scope acknowledges, and is not complete until all have. Expunging unlawful material needs this to be provable.
- **Corpus export.** Each scope exports its part; the verifier checks hashes across the whole, as it does today.

## 5. What this asks of the kernel contracts

- **Every package declares its scope** in its contract: head, corpus, meaning, project or published. A package lives in exactly one.
- **`kernel/store` hands out handles by scope.** A package cannot name another scope's tables, and cannot tell whether two scopes share an object.
- **`kernel/record` promises a commit and an outbox**, not a product-wide transaction. Checks are registered per scope. A check that reads across scopes declares what it relies on.
- **`kernel/authority` produces the caller's sight** as a value that travels with the call.
- **`kernel/ops` routes a call** to the head first, then to the owning scope.
- **The change feed is the only thing that crosses scopes on its own initiative.**

## 6. The upgrade from level 1 to level 2

Bob ruled in October that the move must be a step a copy runs on its own data. With tables private to packages and each package declaring its scope, the step is mechanical:

1. Create the new objects.
2. Copy each scope's tables to its object, package by package, verifying hashes.
3. Switch the routing in the head.
4. Remove the copied tables from the original object.

No id changes and no record is rewritten. A level 1 copy that was built to these contracts is already "level 2 with one of everything", and the test of the design is that no package can tell the difference.

## 7. Questions, and where each stands

1. **Is the cut by kind of data the right starting shape?** Confirmed in direction by Bob: the record global, per-project small.
2. **Do captured documents belong to the whole group?** By default, yes. A confidential project may keep what it files out of others' sight until publication, and confidential sources keep their own rules. So the corpus is one global scope in which each bundle records its project, and the caller's sight is applied on every read, as section 4.2 already provides. An earlier version of this answer said the old code's hiding would not be carried over; that was wrong.
3. **Where do questions and findings live?** In meaning, with the rest of the global record, through to understanding.
4. **"Commit, then projections" for the write path.** Favoured by Bob. Still to settle when `kernel/record` is designed: whether any write must stay atomic across scopes. I believe publication does not need it, because an edition pins what it rests on by hash.
5. **One extra hop per call at level 2,** to the head and then to the owning scope. Agreed by Bob, 17 December.

## 8. What is inferred, not read

- That the bulk is in the group-wide tables. No per-table size measurement of a loaded record exists. The schemas make this likely enough to design on; a measurement is worth making only if a decision comes to depend on the exact shares.
- That each of the 28 promotion steps writes only its own module's tables.
- That the feed and the observation log depend on one database: taken from the list of tables they read, not traced in code.
- How captured documents are filed in practice: whether most carry a home project.
- The filing and publication transactions were read from their requirements, not line by line.
- The census of project-scoped tables is from a pattern search over schema files. It misses tables created elsewhere and project ids held under other column names.

## Sources

`docs/architecture/BIO_Membership_Architecture_v2.md`; `docs/architecture/BIO_Technical_Architecture_Decisions_v10.md`; `bio-plane/src/membership/index.mjs` (the visibility predicate); `bio-plane/src/record-core/schema.mjs`; `bio-plane/src/promotion/index.mjs`; `bio-plane/src/capture/schema.mjs`; `build/requirements/` for `record-core`, `promotion`, `provenance`, `inquiry`, `investigation`, `leg-earning`, `publication`, `queue`, `scheduler`; `build/plan/archive/lane-performance-HANDOFF-P1-P26.md`; `docs/harvest/measurements/cross-table-sql/RESULT.md`.
