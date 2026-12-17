# Storage assessment: SQLite, Iceberg and Parquet across the service levels

Written 17 December 2026, as a companion to `HARVEST-MAP.md`. It answers two questions Bob put:

1. Can SQLite fully support what service levels 2 and 3 will need?
2. If not, what are the tradeoffs of anticipating other engines in today's architecture?

**Status:** Bob accepted the starting position on 17 December 2026: the record stays in SQLite and scales by splitting across objects, with Iceberg or Parquet as additions for bulk data only. Questions 3 and 4 in section 8 were answered yes the same day. Question 2 was answered the same day: design the split now. `SPLIT-DESIGN.md` is that design. It finds that the split should be by kind of data and not per project, so where this document says "one object per project" read "an object per scope".

This is an assessment and a recommendation. It rests on the old repository's own measurements and on Cloudflare's public documentation as found by search on 17 December 2026. Nothing here was benchmarked for this document. Section 7 lists what is unverified.

## 1. The answer in brief

- **SQLite cannot carry levels 2 and 3 as one database.** One Durable Object holds 10 GB and runs one query at a time. The old measurements put that at roughly 8,000 to 12,000 documents and 15 to 25 members working at once.
- **SQLite split across many objects can carry almost all of the product's work at every level.** The work is transactional writes, lookups by id, joins on a few tables, full-text search and a visibility check on every read. That is what SQLite is good at and what Iceberg and Parquet are bad at.
- **Iceberg and Parquet fit a narrow class of data:** large, append-mostly, re-creatable data that is scanned and aggregated, and where an answer in seconds is acceptable. Three cases in this product qualify: very large tabular sources, cold history, and read models that span projects.
- **The hard problems of level 2 are about splitting, not about the engine.** Cross-project search, cross-project citations and writes that span two objects are unsolved in the October design, and no engine solves them. They need designing either way.
- **Anticipating a second engine is cheap if it is done in the contract and expensive if it is done in the code.** Five contract decisions, listed in section 6, keep the door open at almost no cost. Building on Iceberg now, or making the record's SQL engine-neutral, would cost a great deal and buy nothing yet.

**Figure 10. Three storage roles, and how each grows across the service levels.**

![Three storage roles. The record, in SQLite in Durable Objects, holds structured records, the write path, the full-text index and visibility checks: one object at level 1, one object per project plus a shared object at level 2, busy projects split further at level 3. Blobs, as objects in R2 by digest, hold captured files and, proposed, extracted text bodies: one bucket at every level. Bulk, in Parquet or Iceberg in R2 and optional, holds large tables, cold history and read models that span projects: not used at level 1, large tabular sources as Parquet at level 2 if measurement shows the need, Iceberg tables fed by the change feed for background queries at level 3.](figures/fig-10-storage-roles.svg)

## 2. What the three are

They are not three alternatives of one kind. SQLite is a database engine. Parquet is a file format. Iceberg is a way of treating a set of Parquet files as one table.

| | SQLite in a Durable Object | Parquet | Iceberg |
|---|---|---|---|
| What it is | A transactional database that lives beside the code that uses it | A columnar, compressed, immutable file | A table format: a catalog and metadata over many Parquet files |
| Writes | Row by row, in transactions, immediately consistent | A whole file at a time; changing a row means rewriting a file | Batches committed as snapshots; a commit takes seconds, not milliseconds |
| Reads it is good at | Lookup by id, joins, range reads, full-text search | Scanning a few columns of many rows; sums and groupings | The same, across files, with filters that skip files |
| Reads it is bad at | Scans and aggregates over more data than one object holds | Finding one row; text search | Finding one row quickly; text search |
| Updates and deletes | Native | None; rewrite the file | By delete files or rewriting; old data stays until snapshots expire |
| History | Whatever the application keeps | None | Built in: every snapshot can be read as of its time |
| Limit | 10 GB and one query at a time per object; objects per account unlimited on the paid plan | None of its own | None of its own |
| Needs | Nothing beyond the platform | A reader library, and memory to hold what it reads | A catalog service and a query engine |

**On Cloudflare today.** Cloudflare's Iceberg products became generally available on 1 October 2026 under the name Basin: a managed Iceberg catalog built into an R2 bucket (Basin Catalog, formerly R2 Data Catalog), a read-only SQL query engine over it (Basin SQL, formerly R2 SQL), and an ingest service with exactly-once delivery that a Worker can send to (Basin Pipelines). Basin SQL gained aggregations in December 2025 and joins and subqueries in May 2026; it has no data-changing statements. Storage is ordinary R2 storage in the group's own account, with no egress charge. Catalog operations and compaction are priced by use, with a monthly free allowance.

So a group's Iceberg tables would sit in the group's own R2 bucket. That satisfies the sovereignty rule in a way a third-party warehouse would not.

## 3. What the product asks of storage

From the old repository's measurements and designs.

**How the record is used:**

- Writes go through one path, in transactions, and history is append-only. "Nothing is evicted": a capture is never removed, because citations rest on it. The one exception is expunging material that may not lawfully be held.
- Most reads are lookups by id and joins on a bundle's id. A typical call takes about 30 ms and reads about 4,800 rows.
- Every search carries the member's visibility check as part of the query. Done any other way it measured 283 ms against 5 ms at 20,000 bundles.
- Full-text search uses SQLite's FTS5 with a custom relevance score. Its cost follows the size of the result, not the size of the corpus.
- The search index is kept inside the Durable Object on purpose: an index elsewhere is "a second copy that physically leaves the fence".
- Numbers a finding rests on are computed at acceptance, at publication and in the checker, never on an ordinary read.
- Bob's fourth October factor: teams may tolerate searches that run in the background instead of in real time. Nothing yet implements that.

**What fills the database:**

| Data | Measured | Note |
|---|---|---|
| Whole record | 416 MB for 496 documents and 2.2 GB of captured files | The database is about 19% of captured bytes |
| Extracted text and its index | about 2.0 bytes stored per byte of text (1.54 table, 0.46 index) | The text is also stored a second time, inside the files and history tables |
| `connections` | grows with the square of the documents on one subject: 398 MB for one subject with 1,000 documents | A design problem; no engine fixes it |
| Spreadsheet cells | 147 bytes a cell; a million-row sheet is about 3 GB if every cell is stored | Bob's ruling of 22 October already stops storing typed cells at intake and reads a range from the held file on demand |
| History | append-only snapshots | Never shrinks |

No per-table size breakdown of a loaded record exists. That is the first measurement needed, and it is cheap.

## 4. Can SQLite support the needs fully?

**Level 1, a team: yes.** One object, as today. The headroom improves substantially without any new engine by doing two things the measurements point to: store extracted text once instead of twice, and hold text bodies as R2 objects keyed by digest so that only the index stays in SQLite.

**Level 2, an organization: yes for the record, on one condition.** One object per project gives each project its own 10 GB and its own query thread, so projects stop waiting on each other. The condition is that the things that span projects get a designed home:

| Spans projects | Why it is hard | Options |
|---|---|---|
| Members, authority, sessions | Needed by every call | A shared object, read-mostly, cached in each project object |
| The member's feed | Gathers from every project a member is in | A shared read model fed by the change feed |
| Search across projects | FTS5 indexes live in each project object | Fan out to the member's projects and merge; or a shared index object |
| A citation from one project to another's document | A join today | By id through the owning project's contract, never a join |
| A write touching two projects | One transaction today | Avoid by design; where unavoidable, an ordered pair of writes with a recorded intent |
| Counts and totals over the whole record | A scan across objects | A shared read model; or a bulk table |

None of these needs Iceberg. All of them need deciding before `kernel/store` is fixed, which is why level 2 should shape the contract even though level 1 ships first.

**Level 3, a coalition or institution: mostly.** More objects and cached reads extend level 2 a long way. What SQLite across objects does not do well at this size:

- **Scans and aggregates over data larger than one object,** such as a multi-million-row ledger or a question asked across every project.
- **Very large single tables.** A table cannot exceed its object.
- **Holding years of cold history cheaply.** History that is almost never read still occupies the transactional store.

These three are where a columnar store earns its place.

## 5. Where Iceberg or Parquet would have a role

| Candidate | Fit | Why | What stands in the way |
|---|---|---|---|
| **Large tabular sources**: big spreadsheets, budget ledgers, payment registers | Good | Sums and groupings over a few columns of many rows are exactly what a columnar file is for. The Parquet copy is a reading derived from a held file, so it can always be rebuilt | Needs a Parquet reader. In a Worker that means a library and a 128 MB memory ceiling; the fleet's container workers are the likelier home |
| **Read models that span projects** at level 3: whole-record counts, cross-project analysis, background searches | Good | Read-only, fed from the change feed, tolerant of seconds. Matches Bob's "in the background" factor | The visibility check must be applied by the code that builds the query, since the engine knows nothing of members. The data is outside the Durable Object's fence, though still in the group's account |
| **Cold history and the observation log** | Possible | Append-only and rarely read; Iceberg keeps history natively | The verification gate compares stored and historical bytes in one pass, which is why they are inline today. And see expunging, below |
| **Corpus export** | Possible | Parquet is an open format a stranger's tools can read | The export standard was not read for this assessment |
| The structured record | None | Needs row-level transactions and millisecond reads | |
| Full-text search | None | Neither format has a text index | |
| Extracted text bodies | None | Read by key, never scanned; plain R2 objects serve better | |

**One caution that is specific to this product: expunging.** The Intake Doctrine allows one removal, of material that may not lawfully be held, and it must really be gone. Iceberg keeps old data files until their snapshots are expired and the files are cleaned up. Anything that may ever need expunging either stays out of Iceberg or comes with a tested procedure that removes it from every snapshot.

## 6. The tradeoffs of anticipating this now

**Cheap to do now, and worth doing whatever the later choice:**

1. **Name three storage roles in the kernel contract**: the record (transactional), blobs (by digest), and bulk (append, scan, aggregate, answers may be slow). Packages ask for a role, not an engine. Level 1 implements the first two; the third can be left unbuilt.
2. **Never let a package assume the whole record is in one database.** Already a rule in the map. It is what makes level 2 an upgrade and not a rewrite.
3. **Emit the change feed from the first version.** It is the only thing a later engine, of any kind, can be fed from.
4. **Mark every piece of data as authoritative or derived.** Derived data can move to any engine and be rebuilt; authoritative data carries the evidentiary rules. The old code already holds this distinction in places ("regenerable by scan, never authoritative").
5. **Give every read op a latency class: interactive or background.** A background op can later be served by a slow engine with no change to its callers. This is Bob's fourth factor made into a contract field.

**Expensive to do now, and not worth it:**

- **Making the record's SQL engine-neutral.** The old code has about 1,675 direct SQL calls. A layer that hides SQLite from them would be a large work with no payoff, because the record should stay in SQLite at every level. Private tables already contain the cost: a package's SQL is its own business.
- **Building on Basin now.** It has been generally available for eleven weeks. Its billing for catalog operations was announced in May and had not yet been switched on. Iceberg itself is an open format, so the data would not be captive, but the catalog, query engine and ingest are one vendor's.
- **Reading Parquet inside the main Worker.** It brings a dependency into a codebase that has none at run time, and a memory ceiling that large files will hit.

**The cost of not anticipating at all:** each table exposed to another package becomes a table that must be split, or moved, in step with its readers. And a contract that assumes one database turns level 2 into a rewrite of every package.

**What small groups pay:** nothing. A level 1 team never creates a bulk table, never enables the catalog and never sees a charge for it. That has to stay true; the product's sovereignty depends on a small group being able to afford its own copy.

## 7. Recommendation, and what must be measured first

1. **The record stays in SQLite at every level** and scales by splitting across objects.
2. **Move bulk out of the record before adding an engine.** Store extracted text once; hold text bodies in R2 by digest; fix the quadratic growth of `connections` in its design. These are likely the largest capacity gains available and need no new technology.
3. **Design `kernel/store` for level 2 from the first contract**, with the three roles and the five decisions in section 6.
4. **Treat Parquet for large tabular sources as the first real candidate** for the bulk role, to be decided on measurement.
5. **Treat Iceberg as a level 3 option** for cross-project read models and background queries, to be revisited when a level 3 group is real and Basin has more history.

**Measurements, under Bob's discipline of 17 December.** A measurement is made only when its result is a unique and valued input to a material decision, its time and cost are justified, and it is scaled to that question and no more. Against that test, none of the measurements first listed here is due now:

| Measurement | The decision it would inform | When that decision arises | Now? |
|---|---|---|---|
| Per-table sizes of a loaded record | How much moving text out of the record buys | When the blob role of `kernel/store` is designed. One query on an existing copy | No; cheap when wanted |
| A large ledger queried as rows, as a held file, as Parquet | Whether Parquet earns its dependency | When a group brings a ledger too large for the current design | No |
| Basin SQL latency, cost and how a Worker calls it | Whether Iceberg serves level 3's background queries | When a level 3 group is real | No |
| Expunging a row from an Iceberg table | Whether captured content may ever go there | Only if Iceberg is adopted for content that can be expunged | No |
| Fan-out search across many objects | Fan-out or a shared index at level 2 | When level 2 is built | No |

What is decided without measuring: the record stays in SQLite, the contract names three roles, and the first implementation of anything is the narrowest one that works.

**Unverified in this document:**

- All Cloudflare facts are from documentation and announcements found by search on 17 December 2026, not from use. Product names, limits and prices change.
- Whether Basin Pipelines can deliver row-level updates and deletes, or only appends.
- Whether Durable Objects offer read replicas; the search found none for Durable Objects, only for D1.
- The old repository's figures are quoted from its measurement notes and were not re-derived.

## 8. Questions for Bob

1. Is "the record stays in SQLite; scale by splitting" acceptable as the starting position, with Iceberg and Parquet as additions for bulk data only? **Accepted, 17 December.**
2. Should level 2's cross-project questions (section 4's table) be settled before the kernel contracts, as recommended, or deferred until level 1 is built?
3. Is a background search that answers in seconds to a minute acceptable for questions that span a whole large record? **Yes, 17 December.**
4. May a level 2 or 3 group's deployment depend on a Cloudflare product that a level 1 group does not use? **Yes, 17 December.**

## 9. Recommendation on question 2: when to design the split

Design the split now, on paper, before the kernel contracts are written. Do not build it. The pass is short and its output is a few pages.

**Why now.** `kernel/store`, `kernel/record` and `kernel/authority` each have to promise something about scope: whose data a handle reaches, what one transaction may cover, where an id resolves. If those promises are written for one database and level 2 arrives later, every package built on them is reopened. Written for the split from the start, level 1 is simply the case where there is one object.

**What the pass must decide:**

1. **The unit of splitting.** The October design says "per project". That needs testing against where the bulk is. If captured documents, their text and the substrate constructs are shared by the whole group, as entities and laws naturally are, then splitting by project moves the inquiries and cases but leaves the largest data in one object. The cut may need to be by kind of data (a corpus object, a substrate object, an object per project for working material) and not only by project. I have not checked how the old code scopes captures to projects; that is the first thing to read.
2. **A scope for every package:** group-wide, per project, or both. One table, one line per package.
3. **The rules across scopes:** no transaction spans two scopes; a reference across scopes is by id through the owner's contract; anything that gathers across scopes is a read model fed by the change feed.
4. **A home for what every call needs:** who is asking, what they may see, the member's feed.
5. **The upgrade path:** how a level 1 record becomes a level 2 record by a step the copy runs on its own data, as Bob ruled in October.

**What it costs to do now:** a design pass of perhaps two or three sessions, including reading how the old code scopes captures, visibility and projects.

**What it costs to defer:** nothing until level 2 is wanted, then the kernel contracts and every package's storage assumptions at once.

**The test that it worked:** level 1 is built with the scoped contract and runs as "level 2 with one of everything". No package can tell the difference.

## Sources

Old repository: `build/rulings.md` (K4633, K4635, K4636, K4746), `build/plan/next.md` (N1271, N1274), `build/plan/lane-performance/service-levels.html`, `docs/development/MEASUREMENTS.md`, `docs/development/STORE-AS-CACHE.md`, `docs/development/CONTENT-SEARCH-DESIGN.md`, `docs/development/RETRIEVAL-PROBE.md`, `docs/architecture/BIO_Technical_Architecture_Decisions_v10.md`.

Cloudflare:

- [Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits)
- [SQLite in Durable Objects, general availability](https://developers.cloudflare.com/changelog/post/2025-04-07-sqlite-in-durable-objects-ga/)
- [D1 limits](https://developers.cloudflare.com/d1/platform/limits)
- [Introducing Cloudflare Basin](https://blog.cloudflare.com/cloudflare-basin/)
- [R2 Data Catalog pricing announced](https://developers.cloudflare.com/changelog/post/2026-05-11-r2-data-catalog-pricing-announced/)
- [R2 SQL: joins, subqueries and multi-table queries](https://developers.cloudflare.com/changelog/post/2026-05-14-joins-subqueries-multi-table-queries/)
- [R2 SQL limitations and best practices](https://developers.cloudflare.com/r2-sql/reference/limitations-best-practices)
- [R2 Data Catalog: about compaction](https://developers.cloudflare.com/r2/data-catalog/about-compaction)
- [How Pipelines work](https://developers.cloudflare.com/pipelines/concepts/how-pipelines-work)
