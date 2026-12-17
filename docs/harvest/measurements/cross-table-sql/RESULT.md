# Cross-module table access in source files: measurement

Repository `/home/user/civicsmith-copy` (read-only; nothing in it was changed). Scripts beside this file:
`extract.mjs` (acorn AST pass: literals, CREATE statements, table positions), `analyze.py` (owners, classification, the tables below),
`crosscheck.py` (independent line-regex comparison). Intermediate data: `raw.json`, `pairs.json` (every foreign pair with its file:line sites), `tables.md`.
Re-run: `node extract.mjs <repo> . && python3 analyze.py <repo>/build/modules.json && python3 crosscheck.py <repo>`.

## 0. Summary

| | earlier estimate | measured |
|---|---|---|
| tables | 624 | 624 with a CREATE TABLE (619 in the shared bio-plane database, 5 in `stewards`' own database); +8 names that exist only as `ALTER ... RENAME TO` targets |
| owning modules | 86 | 88 (87 in bio-plane + stewards) |
| modules with SQL against another module's table | 77 | 76 (of 103 modules that issue any table SQL) |
| (module, foreign table) pairs | 340 | 351 READ pairs; 1 WRITE pair; 11 PRAGMA pairs and 2 ALTER pairs (all 13 on tables the module also reads) |

- The headline number held (351 vs 340), but the composition is the finding: **the coupling is almost entirely read-only**. Of roughly 1,200 own+foreign INSERT/UPDATE/DELETE references, exactly one targets a foreign table, and it is a one-time migration (`ai-runs` copies its retired `ai_run_log` into `observation_log`, `bio-plane/src/ai-runs/index.mjs:3595`).
- It is also **concentrated**: 59 of the 619 bio-plane tables (27 owner modules) are read from outside; `bundles` alone is read by 66 modules, and record-core + provenance + content account for the bulk. 560 tables are touched only by their owner.
- 243 distinct accessor->owner module edges; 30 of them are not declared in the accessor's `uses` list in `build/modules.json` (listed in section 1).
- Two foreign schema changes: `retrieval` and `store-assembly` each `ALTER TABLE bundles ADD COLUMN` (record-core's table).
- Hidden coupling through registries (not in the counts): record-core's purge/expunge engine issues `UPDATE`/`DELETE`/`SELECT` against every table a module declares to it (`declarePurge` x40, `declareTable` x48 call sites across 87 module directories; `record-core/index.mjs:1551-1848`), and corpus-export's `TablePager` reads any declared table (`corpus-export/tables.mjs:63-76`). In both the owner hands its table name over, so the table is part of the owner's interface by declaration. These are the only foreign writes in the system besides the migration above, and they are generic row removal, not domain writes.

## 0.1 Method

1. Every non-test, non-build `.mjs/.js` file (1,011) is parsed with acorn (0 parse failures). Tests (module `tests` paths, `test/` folders), `not_product` paths, `dist/` and `*.bundled.mjs` are excluded; three embedded >200 kB string blobs (case-checker/program.mjs, court-citations/court-data.mjs, newgroup/src/release.mjs) are skipped as embedded program/data text. Every file is owned by a module (longest-prefix match); none are unowned.
2. Every string literal and template literal is taken from the AST (so code comments never count); `+` chains are flattened; `${...}` becomes a placeholder. SQL `--` and `/* */` comments inside the literal are blanked. No reliance on the name of the exec call: wrappers such as `#rows`, `#one`, `k.one` are covered because the literal itself is examined.
3. Table positions only: `FROM a, b`, `JOIN`, `DELETE FROM`, `INSERT/REPLACE [OR x] INTO`, `UPDATE x SET`, `ALTER/DROP TABLE`, `CREATE INDEX ... ON`, trigger `ON`, `PRAGMA table_info(x)`. Keywords must be uppercase (the code base is uniformly uppercase; the regex cross-check found no lowercase SQL). CTE names, subqueries and table-valued functions (`json_each(`) are excluded. A name counts only if it is a known table.
4. Owner = module whose source contains the `CREATE [VIRTUAL] TABLE`. Tables in `stewards/` are a separate database and are matched only within it.
5. Dynamic table names (239 positions in 237 statements) are resolved where the binding is static: a local or uniquely named imported string constant (`PROJECTION_TABLE`), an inline `a ? "t1" : "t2"`, a `for (const t of [...])` list, the string arguments at the call sites of the enclosing helper (`#write("duties", ...)`), or `table:` properties of a registry object in the same file (query.mjs). 198 resolved; 41 remain (section 6).
6. READ = FROM/JOIN; WRITE = INSERT/UPDATE/DELETE; DDL and PRAGMA reported apart. Access through another module's exported function is not SQL in the caller and is not counted.

## 0.2 Accuracy

- **Spot check**: 22 pairs drawn at random (fixed seed) plus 3 chosen special cases (25 distinct pairs) were opened in the code; **25 of 25 are real** SQL statements in the named module against the named foreign table. One caveat inside that: for query.mjs's registry-resolved pairs the *pair* is real but individual sites are over-attributed (every `${m.table}`/`${rel.table}` site is credited with all 4 registry tables).
- **Independent cross-check** (`crosscheck.py`, line regex, case-insensitive, no literal extraction): 376 pairs; 341 in common. All 35 regex-only pairs were read and are prose or comments ("restore from history", "read from entities' ...", "HEARD FROM events.onEventChanged"): this is the over-count the earlier keyword estimate carried, and the AST method removes it. The 10 AST-only pairs are constants/bindings the regex cannot see (`JOIN ${PROJECTION_TABLE}`, `#ids("money_facts", ...)`, query.mjs registry, one multi-line FROM). No pair was found by the regex and missed by the AST pass.
- **Known under-count**: (a) the 41 unresolved dynamic positions; 20 are in record-core (13 `d.name` in the registry-driven purge/expunge engine, 6 `table`, 1 scratch table), 3 in corpus-export/tables.mjs (`TablePager`), 2 in query.mjs, and 16 in own-table helpers of 11 other modules (`cols(t)` PRAGMA helpers, count helpers; read and judged own-table). The record-core and corpus-export ones reach every declared table at run time; (b) record-core `seedMintLedger` reads `(table, column)` pairs that modules register (5 `registerMintSeed` sites); (c) checks of `sqlite_master WHERE name='x'` (16 statements) are existence probes of possibly foreign tables and are not counted; (d) a SQL string whose keywords are lowercase or built from pieces with the keyword in one literal and the table in a variable from another file would be missed (none seen).
- **Known over-count**: (a) query-language site-level attribution as above (pairs: its 11 foreign tables include 3 that come only from the registry: capture_text, capture_text_fts, resolutions; each was confirmed present as a `table:`/`ftsTable:` entry); (b) a CTE named like a real table would be dropped, not over-counted; a FROM-clause alias mistaken for a table would need to equal a table name (none in the sample); (c) `job_batches` is created in both extraction and store-assembly, and neither is counted as foreign to the other.
- Migration-only statements are included (they are real SQL in the module's source). The one foreign write is of that kind.

## 1. Totals

- Source files scanned: 1011 (tests skipped: 3626, not_product skipped: 165); parse failures: 0; files owned by no module: 0
- String/template literals containing table-position SQL: 4656
- Table names: 632 = 624 with a CREATE TABLE (2 virtual: bundles_fts, capture_text_fts; 0 temp) + 8 that exist only as an ALTER ... RENAME TO target (migration leftovers: ai_usage_before_t40, keeps_pending_old, photo_copies_before_t38, proposed_readings__t40, published_bundles_preeditions, published_case_materials_before_t37, reading_refs_preoccurrence, sessions_held_as_tokens)
- Tables by top-level directory (separate deployables have separate databases): {'bio-plane': 627, 'stewards': 5}
- Owning modules: 88
- CREATE INDEX statements: 454; triggers/views: 11 [('bio-plane/src/extraction/index.mjs', 'capture_text_ai', 'trigger'), ('bio-plane/src/extraction/index.mjs', 'capture_text_ad', 'trigger'), ('bio-plane/src/extraction/index.mjs', 'capture_text_au', 'trigger'), ('bio-plane/src/investigation/schema.mjs', 'inv_reports_kept', 'trigger'), ('bio-plane/src/investigation/schema.mjs', 'inv_interviews_kept', 'trigger'), ('bio-plane/src/record-core/index.mjs', 'bookkeeping_', 'trigger')]
- Tables with a CREATE in more than one module: {'job_batches': ['extraction', 'store-assembly'], 'sessions': ['credentials', 'stewards']}
- Resolved table references: 5610 (397 via a resolved constant/inline choice); foreign: 1182 (21.1%)
- Table positions that are dynamic and NOT statically resolved: 41 in 39 statements
- Names in table position that are no known table (CTEs defined in another literal, sqlite_master, dropped legacy tables): {'scope': 17, 'sqlite_master': 16, 'v': 6, 'chain': 5, 'ai_run_log': 3, 'capture_requests_pre_t47': 3, 'OTHER': 3, 'cpu_probe': 3, 'ai_ceilings': 2, 'timed': 2, 'BETWEEN': 2, 'vis': 2, 'hits': 2, 'bundles_fts_keyed': 2, 'sqlite_sequence': 1, 'nn_key_revocations': 1, 'rests': 1, 'ratified': 1, 'nvis': 1, 'df': 1, 'tf': 1, 'picked': 1, 'ranked': 1}

| measure | any | READ (FROM/JOIN) | WRITE (INSERT/UPDATE/DELETE) | DDL (ALTER/DROP/INDEX/TRIGGER) | PRAGMA |
|---|---|---|---|---|---|
| distinct (module, foreign table) pairs | 351 | 351 | 1 | 2 | 11 |
| modules with foreign access | 76 | 76 | 1 | 2 | 8 |
| foreign tables touched | 59 | 59 | 1 | 1 | 6 |
| owner modules whose tables are touched from outside | 27 | 27 | 1 | | |
| statements (references) | 1182 | 1166 | 1 | 2 | 13 |

- Distinct (accessing module -> owning module) edges: 243; write edges: 1
- Of those edges, 30 are NOT declared in the accessor's `uses` list in build/modules.json: ai-runs->content, ai-runs->leg-earning, basis-versions->leg-earning, capture-requests->provenance, case-authoring->leg-earning, case-disclosures->leg-earning, case-inputs->review, contradiction->leg-earning, filing-templates->filings, inquiry->member-roster, link-sweep->provenance, notice-producers->record-core, project-roster->member-roster, query-language->basis-versions, query-language->entities, query-language->extraction, query-language->leg-earning, query-language->observation-log, query-language->provenance, query-language->record-core, query-language->retrieval, queue->leg-earning, queue-producers->leg-earning, ratification->leg-earning, reevaluation->leg-earning, setup-words->extraction, setup-words->observation-log, setup-words->provenance, setup-words->retrieval, strength->entities

## 2. Every foreign WRITE pair

| module | table | owner | ops | first sites |
|---|---|---|---|---|
| ai-runs | observation_log | observation-log | insert | bio-plane/src/ai-runs/index.mjs:3595 |

### Foreign DDL / PRAGMA pairs

| module | table | owner | kinds | site |
|---|---|---|---|---|
| capture | register | provenance | pragma | bio-plane/src/capture/index.mjs:514 |
| filing-templates | filing_templates | filings | pragma | bio-plane/src/filing-templates/index.mjs:594 |
| inquiry | bundles | record-core | pragma | bio-plane/src/inquiry/schema.mjs:236 |
| inquiry | refs | connections | pragma | bio-plane/src/inquiry/index.mjs:394 |
| membership | bundles | record-core | pragma | bio-plane/src/membership/index.mjs:277 |
| retrieval | bundles | record-core | alter,pragma | bio-plane/src/retrieval/index.mjs:274 |
| retrieval | capture_text | extraction | pragma | bio-plane/src/retrieval/units.mjs:20 |
| retrieval-browse | capture_text | extraction | pragma | bio-plane/src/retrieval-browse/findin.mjs:632 |
| store-assembly | bundles | record-core | alter,pragma | bio-plane/src/store-assembly/assemble.mjs:663 |
| strength | bundles | record-core | pragma | bio-plane/src/strength/schema.mjs:80 |
| strength | inquiry_basis_version_legs | basis-versions | pragma | bio-plane/src/strength/index.mjs:1070 |

## 3. Top 15 most-read-from-outside tables

| table | owner | foreign reader modules | foreign writer modules |
|---|---|---|---|
| bundles | record-core | 66 | 0 |
| register | provenance | 35 | 0 |
| content | content | 21 | 0 |
| captured_locators | provenance | 19 | 0 |
| files | record-core | 18 | 0 |
| cases | publication | 15 | 0 |
| case_documents | publication | 12 | 0 |
| inquiry_basis | leg-earning | 12 | 0 |
| readings | extraction | 12 | 0 |
| refs | connections | 10 | 0 |
| resolutions | entities | 10 | 0 |
| published_cases | publication | 9 | 0 |
| entities | entities | 8 | 0 |
| observation_log | observation-log | 8 | 1 |
| reading_refs | extraction | 7 | 0 |

### Owner modules by number of outside reader modules

| owner | outside reader modules | its tables read from outside | its tables total |
|---|---|---|---|
| record-core | 66 | 5 | 11 |
| provenance | 37 | 2 | 5 |
| content | 21 | 1 | 5 |
| extraction | 15 | 8 | 14 |
| publication | 15 | 7 | 11 |
| entities | 14 | 2 | 8 |
| leg-earning | 12 | 1 | 1 |
| connections | 11 | 2 | 12 |
| observation-log | 8 | 2 | 3 |
| basis-versions | 6 | 2 | 2 |
| capture | 4 | 2 | 24 |
| membership | 4 | 4 | 4 |
| money | 4 | 3 | 9 |
| retrieval | 4 | 2 | 5 |
| events | 3 | 3 | 14 |
| member-roster | 3 | 1 | 11 |
| progressions | 3 | 1 | 10 |
| duties | 2 | 1 | 6 |
| lines | 2 | 1 | 4 |
| sources | 2 | 1 | 7 |

## 4. Top 15 modules by number of foreign tables read

| module | foreign tables read | owners read from | foreign tables written |
|---|---|---|---|
| retrieval | 22 | 11 | 0 |
| case-authoring | 13 | 7 | 0 |
| corpus-export | 11 | 8 | 0 |
| query-language | 11 | 9 | 0 |
| queue-producers | 11 | 8 | 0 |
| contradiction | 9 | 8 | 0 |
| ratification | 9 | 4 | 0 |
| store-assembly | 9 | 5 | 0 |
| basis-versions | 8 | 7 | 0 |
| inquiry | 8 | 7 | 0 |
| project-roster | 8 | 3 | 0 |
| reevaluation | 8 | 6 | 0 |
| run-productions | 8 | 5 | 0 |
| connections | 7 | 6 | 0 |
| entities | 7 | 3 | 0 |

## 5. Named modules

**retrieval** - reads 22 foreign tables from 11 owners; writes 0.
  - reads capture: links
  - reads connections: connections
  - reads duties: duties
  - reads entities: entities, resolutions
  - reads events: event_attestations, event_when_cache
  - reads extraction: capture_text, capture_text_skipped, capture_text_state, reading_refs, readings
  - reads money: money_facts, money_withdrawals
  - reads observation-log: leads, observation_log
  - reads provenance: captured_locators, register
  - reads provenance-routes: provenance_route_marks
  - reads record-core: bundles, files, manifest
  - DDL/PRAGMA on: bundles (record-core), capture_text (extraction)
  - unresolved dynamic table positions: 1 (table)

**explore** - reads 0 foreign tables from 0 owners; writes 0.

**strength** - reads 7 foreign tables from 5 owners; writes 0.
  - reads basis-versions: inquiry_basis_version_legs, inquiry_basis_versions
  - reads entities: entities
  - reads events: event_attestations
  - reads provenance: captured_locators, register
  - reads record-core: bundles
  - DDL/PRAGMA on: bundles (record-core), inquiry_basis_version_legs (basis-versions)

**case-checker** - reads 0 foreign tables from 0 owners; writes 0.

**queue-producers** - reads 11 foreign tables from 8 owners; writes 0.
  - reads basis-versions: inquiry_basis_version_legs
  - reads connections: refs
  - reads leg-earning: inquiry_basis
  - reads membership: project_participants
  - reads progressions: progression_instances
  - reads provenance: captured_locators, register
  - reads publication: case_documents, cases, published_cases
  - reads record-core: bundles

**reevaluation** - reads 8 foreign tables from 6 owners; writes 0.
  - reads basis-versions: inquiry_basis_versions
  - reads content: content
  - reads leg-earning: inquiry_basis
  - reads provenance: captured_locators, register
  - reads record-core: bundles, files
  - reads sources: source_knocks

**publication** - reads 3 foreign tables from 3 owners; writes 0.
  - reads content: content
  - reads provenance: register
  - reads record-core: bundles

**money** - reads 4 foreign tables from 4 owners; writes 0.
  - reads content: content
  - reads entities: resolutions
  - reads provenance: register
  - reads record-core: bundles

**events** - reads 1 foreign tables from 1 owners; writes 0.
  - reads record-core: bundles

**lines** - reads 1 foreign tables from 1 owners; writes 0.
  - reads record-core: bundles

**people** - reads 4 foreign tables from 3 owners; writes 0.
  - reads entities: entities, resolutions
  - reads provenance: register
  - reads record-core: bundles
  - unresolved dynamic table positions: 2 (table)

**standards** - reads 4 foreign tables from 4 owners; writes 0.
  - reads content: content
  - reads extraction: reading_refs
  - reads provenance: register
  - reads record-core: bundles

**duties** - reads 0 foreign tables from 0 owners; writes 0.

**connections** - reads 7 foreign tables from 6 owners; writes 0.
  - reads capture: links
  - reads content: content
  - reads entities: resolutions
  - reads extraction: reading_refs
  - reads provenance: captured_locators, register
  - reads record-core: bundles

**entities** - reads 7 foreign tables from 3 owners; writes 0.
  - reads extraction: capture_text, reading_ref_terms, reading_refs, readings
  - reads provenance: captured_locators, register
  - reads record-core: bundles
  - unresolved dynamic table positions: 4 (bt, mt, t)

## 6. Dynamic table names

Unresolved dynamic table positions: 41 in 39 statements, 14 files, 14 modules.
By kind: {'delete': 4, 'insert': 2, 'pragma': 11, 'from': 17, 'alter': 4, 'update': 2, 'join': 1}

| file | count | kinds | interpolated expressions |
|---|---|---|---|
| bio-plane/src/record-core/index.mjs | 20 | {'pragma': 4, 'alter': 1, 'from': 10, 'update': 1, 'delete': 3, 'insert': 1} | `d.name`, `scratch`, `table` |
| bio-plane/src/entities/index.mjs | 4 | {'pragma': 1, 'alter': 2, 'update': 1} | `bt`, `mt`, `t` |
| bio-plane/src/corpus-export/tables.mjs | 3 | {'pragma': 1, 'from': 2} | `quote(this.table)` |
| bio-plane/src/admission/window.mjs | 2 | {'delete': 1, 'insert': 1} | `table` |
| bio-plane/src/people/index.mjs | 2 | {'pragma': 1, 'alter': 1} | `table` |
| bio-plane/src/query.mjs | 2 | {'from': 1, 'join': 1} | `<name concatenated after the literal>`, `fts.name` |
| bio-plane/src/ai-accounts/index.mjs | 1 | {'pragma': 1} | `t` |
| bio-plane/src/bias/index.mjs | 1 | {'pragma': 1} | `t` |
| bio-plane/src/doorbell/index.mjs | 1 | {'pragma': 1} | `t` |
| bio-plane/src/law-relations/index.mjs | 1 | {'from': 1} | `table[0]` |
| bio-plane/src/observation-log/index.mjs | 1 | {'from': 1} | `ObservationLog.#COUNTED[key]` |
| bio-plane/src/progressions/index.mjs | 1 | {'from': 1} | `table` |
| bio-plane/src/retrieval/index.mjs | 1 | {'pragma': 1} | `table` |
| bio-plane/src/run-productions/index.mjs | 1 | {'from': 1} | `table` |

## 7. Foreign table names carried as plain string data (candidates for hidden coupling; NOT counted above)

A module that holds another module's table name as an identifier-like string literal outside any SQL statement may be feeding it to a dynamic-SQL helper. Common words (events, content, files, history, settings, members, sources, ...) make this list noisy; it is an upper bound, not a count.

| module | has unresolved dynamic SQL | foreign table names as data (distinctive) | (common-word names) |
|---|---|---|---|
| record-core | yes | 17: acquire_stages, admission_door_window, admission_session_window, connections, doorbell_limit_last, doorbell_tally, entities, job_batches, job_unit_attempts, keeps_last, keeps_pending, knock_rate, leads, refs, register, resolutions, themes | sessions, tasks |
| op-declarations | no | 12: calculations, connections, determinations, duties, entities, follows, hypotheses, inbox, plans, resolutions, standards, workbooks | credentials, events, lines, sources, steps, tasks |
| screens-inquiry | no | 8: connections, determinations, hypotheses, links, plans, resolutions, themes, transcriptions | history, seq |
| member-roster | no | 7: calculations, connections, duties, entities, hypotheses, standards, workbooks | content, credentials, events, lines, sources, steps, tasks |
| record-grammar | no | 6: calculations, connections, duties, entities, hypotheses, standards | events, files, lines, sources, steps, tasks |
| screens-daily | no | 6: bootstrap, cases, duties, inbox, leads, themes | content, credentials, events, members, sources, steps, tasks |
| answers | no | 5: calculations, duties, entities, resolutions, standards | content, credentials, events, lines |
| notice-producers | no | 5: calculations, entities, fetch_done, standards, step_later_found | credentials, readings, steps |
| screens-investigate | no | 5: connections, follows, register, standards, themes | content, events, members, sources |
| affordances | no | 4: bootstrap, connections, event_concerns, transcriptions | events, lines |
| calculations | no | 4: cases, duties, entities, standards | events |
| case-grammar | no | 4: calculations, capture_accounts, member_ties, review_comments | files, manifest, sources |
| interface-shell | no | 4: bootstrap, inbox, leads, register | content, members, settings |
| screens-action | no | 4: determinations, follows, plans, standards | events, seq |
| actions | no | 3: duties, follows, standards | events, lines |
| credentials | no | 3: register, resolutions, standards | members |
| machinery-producers | no | 3: capture_requests, capture_sessions, host_governor | manifest |
| queue-producers | no | 3: capture_requests, export_log, leads | credentials, members, signers, sources |
| scheduler | no | 3: calculations, connections, duties | bundles |
| wizard-scripts | no | 3: bootstrap, inbox, leads | members, settings, steps |
| action-plans | no | 2: duties, standards |  |
| duties | no | 2: entities, standards | content, events, lines |
| escalation | no | 2: entities, standards | lines |
| filings | no | 2: resolutions, standards | members |
| intent | no | 2: capture_requests, entities |  |
| plan-work | no | 2: duties, escalations |  |
| publication | no | 2: member_ties, observation_attributions | files, manifest |
| queue | no | 2: connections, leads | members, sources, tasks |
| screens-intake | no | 2: inbox, leads | content, files |
| screens-publish | no | 2: cases, register |  |
| screens-settings | no | 2: bootstrap, leads | events, history, manifest, members, readings, settings, signers, steps |
| store-request | no | 2: connections, resolutions | content, credentials, tasks |
| strength | no | 2: calculations, duties | events, lines |
| action-grammar | no | 1: follows |  |
| action-records | no | 1: standards |  |
| conformance | no | 1: standards |  |
| control-plane | no | 1: inbox |  |
| events | no | 1: entities | content |
| explore | no | 1: duties | events, lines |
| extraction | no | 1: calibrations |  |
| following | no | 1: register | events |
| journey-check | no | 1: bootstrap | members |
| law-relations | yes | 1: standards | content |
| op-grades | no | 1: bootstrap |  |
| people | yes | 1: duties | content, events, lines, sources |
| progressions | yes | 1: dated_facts |  |
| promotion | no | 1: register | files |
| question-explorer | no | 1: hypotheses |  |
| retrieval-browse | no | 1: standards | events |
| screens-entry | no | 1: bootstrap | members, steps |
| setup-words | no | 1: cases | members |
| instance-setup | no | 1: bootstrap | members |
| store-assembly | no | 1: connections |  |
| tasks | no | 1: connections |  |
| calc-grammar | no | 0:  | steps |
| capture-requests | no | 0:  | content |
| case-disclosures | no | 0:  | signers |
| case-import | no | 0:  | seq |
| case-tensions | no | 0:  | members |
| consequences | no | 0:  | content |
| contradiction | no | 0:  | seq |
| doorbell | yes | 0:  | content |
| file-safety | no | 0:  | credentials |
| filing-templates | no | 0:  | sources |
| investigation | no | 0:  | steps |
| link-sweep | no | 0:  | seq, sources |
| observation-log | yes | 0:  | steps |
| odf-reader | no | 0:  | manifest |
| ooxml | no | 0:  | members |
| public-read | no | 0:  | manifest |
| query-language | yes | 0:  | seq |
| ratification | no | 0:  | members, sources |
| runtime-limits | no | 0:  | content, members |
| reading-pipeline | no | 0:  | lines |
| retrieval | yes | 0:  | content, events |
| signatures | no | 0:  | manifest, members |

## 8. All foreign pairs by accessing module

**retrieval** (22): bundles [record-core] RDP; capture_text [extraction] RP; capture_text_skipped [extraction] R; capture_text_state [extraction] R; captured_locators [provenance] R; connections [connections] R; duties [duties] R; entities [entities] R; event_attestations [events] R; event_when_cache [events] R; files [record-core] R; leads [observation-log] R; links [capture] R; manifest [record-core] R; money_facts [money] R; money_withdrawals [money] R; observation_log [observation-log] R; provenance_route_marks [provenance-routes] R; reading_refs [extraction] R; readings [extraction] R; register [provenance] R; resolutions [entities] R

**case-authoring** (13): bundles [record-core] R; captured_locators [provenance] R; case_documents [publication] R; cases [publication] R; content [content] R; inquiry_basis [leg-earning] R; observation_log [observation-log] R; published_bundles [publication] R; published_case_members [publication] R; published_cases [publication] R; published_shas [publication] R; readings [extraction] R; register [provenance] R

**corpus-export** (11): bundles [record-core] R; entities [entities] R; events [events] R; files [record-core] R; history [record-core] R; lines [lines] R; manifest [record-core] R; money_facts [money] R; person_facts [people] R; refs [connections] R; register [provenance] R

**query-language** (11): bundles [record-core] R; bundles_fts [retrieval] R; capture_text [extraction] R; capture_text_fts [extraction] R; content [content] R; inquiry_basis [leg-earning] R; inquiry_basis_version_legs [basis-versions] R; observation_log [observation-log] R; readings [extraction] R; register [provenance] R; resolutions [entities] R

**queue-producers** (11): bundles [record-core] R; captured_locators [provenance] R; case_documents [publication] R; cases [publication] R; inquiry_basis [leg-earning] R; inquiry_basis_version_legs [basis-versions] R; progression_instances [progressions] R; project_participants [membership] R; published_cases [publication] R; refs [connections] R; register [provenance] R

**contradiction** (9): bundles [record-core] R; content [content] R; inquiry_basis [leg-earning] R; inquiry_basis_version_legs [basis-versions] R; inquiry_basis_versions [basis-versions] R; inquiry_bundle_facts [inquiry] R; money_facts [money] R; readings [extraction] R; resolutions [entities] R

**ratification** (9): bundles [record-core] R; case_documents [publication] R; cases [publication] R; files [record-core] R; history [record-core] R; inquiry_basis [leg-earning] R; manifest [record-core] R; published_cases [publication] R; refs [connections] R

**store-assembly** (9): bundles [record-core] RDP; calc_table_bytes [calculations] R; calc_tables [calculations] R; capture_text [extraction] R; entities [entities] R; files [record-core] R; observation_log [observation-log] R; readings [extraction] R; resolutions [entities] R

**basis-versions** (8): bundles [record-core] R; content [content] R; inquiry_basis [leg-earning] R; reading_refs [extraction] R; readings [extraction] R; refs [connections] R; register [provenance] R; resolutions [entities] R

**inquiry** (8): bundles [record-core] RP; content [content] R; entities [entities] R; files [record-core] R; inquiry_basis [leg-earning] R; lines [lines] R; members [member-roster] R; refs [connections] RP

**project-roster** (8): bundles [record-core] R; files [record-core] R; manifest [record-core] R; members [member-roster] R; project_participants [membership] R; project_removals [membership] R; project_sight [membership] R; project_visibility [membership] R

**reevaluation** (8): bundles [record-core] R; captured_locators [provenance] R; content [content] R; files [record-core] R; inquiry_basis [leg-earning] R; inquiry_basis_versions [basis-versions] R; register [provenance] R; source_knocks [sources] R

**run-productions** (8): bundles [record-core] R; content [content] R; files [record-core] R; inquiry_basis [leg-earning] R; inquiry_basis_version_legs [basis-versions] R; inquiry_basis_versions [basis-versions] R; reading_refs [extraction] R; readings [extraction] R

**connections** (7): bundles [record-core] R; captured_locators [provenance] R; content [content] R; links [capture] R; reading_refs [extraction] R; register [provenance] R; resolutions [entities] R

**entities** (7): bundles [record-core] R; capture_text [extraction] R; captured_locators [provenance] R; reading_ref_terms [extraction] R; reading_refs [extraction] R; readings [extraction] R; register [provenance] R

**leg-earning** (7): bundles [record-core] R; content [content] R; files [record-core] R; reading_text_source [extraction] R; readings [extraction] R; refs [connections] R; register [provenance] R

**monitoring** (7): bundle_projection [retrieval] R; bundles [record-core] R; captured_locators [provenance] R; files [record-core] R; observation_log [observation-log] R; register [provenance] R; source_reachability [capture] R

**network-notices** (7): bundles [record-core] R; case_documents [publication] R; cases [publication] R; manifest [record-core] R; published_bundles [publication] R; published_case_members [publication] R; published_cases [publication] R

**retrieval-browse** (7): bundles [record-core] R; capture_text [extraction] RP; content [content] R; entities [entities] R; reading_refs [extraction] R; readings [extraction] R; register [provenance] R

**strength** (7): bundles [record-core] RP; captured_locators [provenance] R; entities [entities] R; event_attestations [events] R; inquiry_basis_version_legs [basis-versions] RP; inquiry_basis_versions [basis-versions] R; register [provenance] R

**docket** (6): captured_locators [provenance] R; case_documents [publication] R; cases [publication] R; published_case_members [publication] R; published_cases [publication] R; register [provenance] R

**public-read** (6): cases [publication] R; published_bundles [publication] R; published_case_members [publication] R; published_cases [publication] R; published_edges [publication] R; published_shas [publication] R

**review** (6): bundles [record-core] R; case_documents [publication] R; cases [publication] R; files [record-core] R; published_case_members [publication] R; published_cases [publication] R

**actions** (5): bundles [record-core] R; files [record-core] R; refs [connections] R; register [provenance] R; resolutions [entities] R

**ai-runs** (5): bundles [record-core] R; content [content] R; inquiry_basis [leg-earning] R; observation_log [observation-log] RW; refs [connections] R

**case-account** (5): bundles [record-core] R; capture_text [extraction] R; case_documents [publication] R; cases [publication] R; content [content] R

**case-disclosures** (5): bundles [record-core] R; captured_locators [provenance] R; content [content] R; inquiry_basis [leg-earning] R; register [provenance] R

**intent** (5): bundles [record-core] R; captured_locators [provenance] R; manifest [record-core] R; progression_instances [progressions] R; register [provenance] R

**money-checks** (5): bundles [record-core] R; money_concerns [money] R; money_facts [money] R; money_withdrawals [money] R; progression_instances [progressions] R

**question-explorer** (5): bundles [record-core] R; content [content] R; entities [entities] R; files [record-core] R; resolutions [entities] R

**capture** (4): bundles [record-core] R; captured_locators [provenance] R; files [record-core] R; register [provenance] RP

**capture-requests** (4): bundles [record-core] R; captured_locators [provenance] R; links [capture] R; register [provenance] R

**case-carriage** (4): archive_entries [acquisition] R; bundles [record-core] R; register [provenance] R; source_knocks [sources] R

**case-check** (4): bundles [record-core] R; case_documents [publication] R; cases [publication] R; published_cases [publication] R

**case-inputs** (4): bundles [record-core] R; case_documents [publication] R; case_drafts [review] R; cases [publication] R

**content** (4): bundles [record-core] R; captured_locators [provenance] R; readings [extraction] R; register [provenance] R

**link-sweep** (4): bundles [record-core] R; captured_locators [provenance] R; files [record-core] R; register [provenance] R

**money** (4): bundles [record-core] R; content [content] R; register [provenance] R; resolutions [entities] R

**observation-log** (4): bundles [record-core] R; content [content] R; project_participants [membership] R; register [provenance] R

**people** (4): bundles [record-core] R; entities [entities] R; register [provenance] R; resolutions [entities] R

**project-stage** (4): bundles [record-core] R; case_documents [publication] R; cases [publication] R; published_cases [publication] R

**setup-words** (4): bundles_fts [retrieval] R; observation_log [observation-log] R; readings [extraction] R; register [provenance] R

**standards** (4): bundles [record-core] R; content [content] R; reading_refs [extraction] R; register [provenance] R

**tasks** (4): bundles [record-core] R; case_documents [publication] R; cases [publication] R; refs [connections] R

**action-holds** (3): bundles [record-core] R; cases [publication] R; files [record-core] R

**action-records** (3): bundles [record-core] R; files [record-core] R; register [provenance] R

**filings** (3): captured_locators [provenance] R; cases [publication] R; register [provenance] R

**following** (3): bundles [record-core] R; captured_locators [provenance] R; content [content] R

**machinery-producers** (3): bundles [record-core] R; captured_locators [provenance] R; register [provenance] R

**notice-producers** (3): bundles [record-core] R; duties [duties] R; settings [record-core] R

**provenance** (3): bundles [record-core] R; files [record-core] R; history [record-core] R

**publication** (3): bundles [record-core] R; content [content] R; register [provenance] R

**queue** (3): bundles [record-core] R; inquiry_basis [leg-earning] R; refs [connections] R

**steps** (3): content [content] R; observation_log [observation-log] R; register [provenance] R

**acquisition** (2): bundles [record-core] R; captured_locators [provenance] R

**action-clocks** (2): bundle_projection [retrieval] R; bundles [record-core] R

**calculations** (2): content [content] R; register [provenance] R

**doorbell** (2): bundles [record-core] R; register [provenance] R

**membership** (2): bundles [record-core] RP; members [member-roster] R

**publish-schedule** (2): case_documents [publication] R; cases [publication] R

**action-producers** (1): bundles [record-core] R

**affordances** (1): bundles [record-core] R

**bias** (1): bundles [record-core] R

**capture-sources** (1): bundles [record-core] R

**case-tensions** (1): register [provenance] R

**citation** (1): bundles [record-core] R

**conformance** (1): bundles [record-core] R

**events** (1): bundles [record-core] R

**extraction** (1): bundles [record-core] R

**file-safety** (1): bundles [record-core] R

**filing-templates** (1): filing_templates [filings] RP

**investigation** (1): project_participants [membership] R

**lines** (1): bundles [record-core] R

**local-facts** (1): bundles [record-core] R

**progressions** (1): bundles [record-core] R

**provenance-routes** (1): bundles [record-core] R

