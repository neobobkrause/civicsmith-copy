#!/usr/bin/env python3
"""Pass 2: resolve owners, classify references, write tables.md and pairs.json. Input: raw.json from extract.mjs."""
import json, collections, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
d = json.load(open(os.path.join(HERE, "raw.json")))
S = d["stmts"]
READ, WRITE, DDL = {"from", "join"}, {"insert", "update", "delete"}, {"alter", "drop", "index", "trigger"}
top = lambda f: f.split("/")[0]

# ---- global constant map (exported or not): name -> set of values
gconst = collections.defaultdict(set)
for f, cs in d["constsByFile"].items():
    for k, v in cs.items(): gconst[k].add(v)

garr = collections.defaultdict(list)
for f, a in d["arraysByFile"].items():
    for k, v in a.items(): garr[k].append(v)
import re
def resolve_expr(s, x, tables=None):
    """Return (list of table names, how) for a dynamic table position; (None, expr) when unresolved."""
    if x["expr"] < 0: return None, {"src": "<name concatenated after the literal>", "inner": []}
    e = s["exprs"][x["expr"]]
    if e.get("constVal"): return [e["constVal"]], "local-const"
    if e.get("ident") and len(gconst.get(e["ident"], ())) == 1: return [next(iter(gconst[e["ident"]]))], "imported-const"
    if tables is None: return None, e
    if e.get("frag"):
        m = re.match(r"\s*([A-Za-z_][A-Za-z0-9_]*)", e["frag"])
        if m and m.group(1) in tables: return [m.group(1)], "local-fragment"
    tables = set(t for t in tables if any(top(c[1]) == top(s["file"]) for c in creates[t]))  # same database only
    cand = set(v for v in e["inner"] if v in tables)
    if cand: return sorted(cand), "inline-choice"
    if e.get("memberProp") and d["propsByFile"][s["file"]].get(e["memberProp"]):
        c = set(v for v in d["propsByFile"][s["file"]][e["memberProp"]] if v in tables)
        if c: return sorted(c), "registry-in-file:" + e["memberProp"]
    l = e.get("local")
    if l:
        c = set(v for v in l["strings"] if v in tables)
        for i in l["idents"]:
            for arr in ([d["arraysByFile"][s["file"]][i]] if i in d["arraysByFile"][s["file"]] else garr.get(i, []) if len(garr.get(i, [])) == 1 else []):
                c |= set(v for v in arr if v in tables)
            if len(gconst.get(i, ())) == 1: c |= gconst[i] & tables
        if l["via"] == "for-of-destructured":
            # rows such as [table, column, type]: a column that shares a table's name is not a table. Keep the foreign
            # candidates only when the list names none of the module's own tables.
            mine = set(t for t in c if s["module"] in set(x[0] for x in creates[t]))
            if mine: c = mine
        if c: return sorted(c), "local-binding:" + l["via"]
    elif e.get("arr"):
        c = set(v for v in e["arr"] if v in tables)
        if c: return sorted(c), "local-binding:const"
    return None, e

# ---- creates
creates = collections.defaultdict(list)   # table -> [(module, file, line, flags)]
for s in S:
    for c in s["creates"]:
        creates[c["table"]].append((s["module"], s["file"], s["line"], c))
    for x in s["dynamic"]:
        if x["kind"] == "create":
            names, how = resolve_expr(s, x)
            if names:
                for n in names: creates[n].append((s["module"], s["file"], s["line"], {"table": n, "viaConst": True}))
tables = set(creates)
indexes = sum(1 for s in S for i in s["indexes"] if not i.get("what"))
trigviews = [(s["file"], i["index"], i["what"]) for s in S for i in s["indexes"] if i.get("what")]

def owners(t, acc_file=None):
    cs = creates[t]
    real = [c for c in cs if not c[3].get("renamedFrom")] or cs
    if acc_file:
        same = [c for c in real if top(c[1]) == top(acc_file)]
        if same: real = same
    return sorted(set(c[0] for c in real))
primary_owner = {}
for t in tables:
    o = owners(t)
    primary_owner[t] = o

# ---- references
refs = []      # dicts: module,file,line,kind,table,owner,how
unresolved = []  # dynamic refs not resolved
unknown = collections.Counter()
for s in S:
    for r in s["refs"]:
        if r["table"] in s["ctes"] and r["table"] not in tables: continue
        if r["table"] not in tables:
            unknown[r["table"]] += 1; continue
        if r["table"] in s["ctes"]:  # CTE shadowing a real table name in the same literal
            continue
        refs.append(dict(module=s["module"], file=s["file"], line=s["line"], kind=r["kind"], table=r["table"], how="literal"))
    for x in s["dynamic"]:
        if x["kind"] == "create": continue
        names, how = resolve_expr(s, x, tables)
        if names is None:
            unresolved.append(dict(module=s["module"], file=s["file"], line=s["line"], kind=x["kind"], expr=how["src"], callee=s["callee"])); continue
        for n in names:
            if n in tables: refs.append(dict(module=s["module"], file=s["file"], line=s["line"], kind=x["kind"], table=n, how=how))
            else: unknown[n] += 1
for r in refs:
    o = owners(r["table"], r["file"])
    r["owners"] = o
    r["foreign"] = r["module"] not in o
    r["cls"] = "read" if r["kind"] in READ else "write" if r["kind"] in WRITE else "ddl" if r["kind"] in DDL else "pragma"

pairs = collections.defaultdict(lambda: collections.defaultdict(list))  # (module, table) -> cls -> [file:line]
for r in refs:
    if r["foreign"]: pairs[(r["module"], r["table"])][r["cls"]].append(f'{r["file"]}:{r["line"]}')
json.dump({"pairs": [{"module": m, "table": t, "owner": "/".join(owners(t)), **{k: v for k, v in c.items()}} for (m, t), c in sorted(pairs.items())],
           "unresolved": unresolved}, open(os.path.join(HERE, "pairs.json"), "w"), indent=1)

out = []
P = lambda *a: out.append(" ".join(str(x) for x in a))
own = lambda t: "/".join(owners(t))

# ---- totals
owning_modules = set(o for t in tables for o in owners(t))
P("## 1. Totals\n")
real_tables = [t for t in tables if any(not c[3].get("renamedFrom") for c in creates[t])]
rename_only = sorted(t for t in tables if t not in real_tables)
virt = sorted(t for t in tables if any(c[3].get("virtual") for c in creates[t]))
temp = sorted(t for t in tables if any(c[3].get("temp") for c in creates[t]))
P(f"- Source files scanned: {d['srcCount']} (tests skipped: {d['skipped']['test']}, not_product skipped: {d['skipped']['not_product']}); parse failures: {len(d['parseFails'])}; files owned by no module: {len(d['unownedFiles'])}")
P(f"- String/template literals containing table-position SQL: {len(S)}")
P(f"- Table names: {len(tables)} = {len(real_tables)} with a CREATE TABLE ({len(virt)} virtual: {', '.join(virt)}; {len(temp)} temp) + {len(rename_only)} that exist only as an ALTER ... RENAME TO target (migration leftovers: {', '.join(rename_only)})")
bytop = collections.Counter(top(creates[t][0][1]) for t in tables)
P(f"- Tables by top-level directory (separate deployables have separate databases): {dict(bytop)}")
P(f"- Owning modules: {len(owning_modules)}")
P(f"- CREATE INDEX statements: {indexes}; triggers/views: {len(trigviews)} {trigviews[:6]}")
multi = {t: owners(t) for t in tables if len(owners(t)) > 1}
P(f"- Tables with a CREATE in more than one module: {multi}")
P(f"- Resolved table references: {len(refs)} ({sum(1 for r in refs if r['how']!='literal')} via a resolved constant/inline choice); foreign: {sum(1 for r in refs if r['foreign'])} ({100*sum(1 for r in refs if r['foreign'])/len(refs):.1f}%)")
P(f"- Table positions that are dynamic and NOT statically resolved: {len(unresolved)} in {len(set((u['file'],u['line']) for u in unresolved))} statements")
P(f"- Names in table position that are no known table (CTEs defined in another literal, sqlite_master, dropped legacy tables): {dict(unknown.most_common())}\n")

def pairset(cls): return set(k for k, c in pairs.items() if any(x in c for x in cls))
rp, wp, dp, pp = pairset(["read"]), pairset(["write"]), pairset(["ddl"]), pairset(["pragma"])
allp = set(pairs)
P("| measure | any | READ (FROM/JOIN) | WRITE (INSERT/UPDATE/DELETE) | DDL (ALTER/DROP/INDEX/TRIGGER) | PRAGMA |")
P("|---|---|---|---|---|---|")
P(f"| distinct (module, foreign table) pairs | {len(allp)} | {len(rp)} | {len(wp)} | {len(dp)} | {len(pp)} |")
P(f"| modules with foreign access | {len(set(m for m,_ in allp))} | {len(set(m for m,_ in rp))} | {len(set(m for m,_ in wp))} | {len(set(m for m,_ in dp))} | {len(set(m for m,_ in pp))} |")
P(f"| foreign tables touched | {len(set(t for _,t in allp))} | {len(set(t for _,t in rp))} | {len(set(t for _,t in wp))} | {len(set(t for _,t in dp))} | {len(set(t for _,t in pp))} |")
P(f"| owner modules whose tables are touched from outside | {len(set(o for _,t in allp for o in owners(t)))} | {len(set(o for _,t in rp for o in owners(t)))} | {len(set(o for _,t in wp for o in owners(t)))} | | |")
P(f"| statements (references) | {sum(1 for r in refs if r['foreign'])} | {sum(1 for r in refs if r['foreign'] and r['cls']=='read')} | {sum(1 for r in refs if r['foreign'] and r['cls']=='write')} | {sum(1 for r in refs if r['foreign'] and r['cls']=='ddl')} | {sum(1 for r in refs if r['foreign'] and r['cls']=='pragma')} |")
P("")
# module-to-module edges
mm = collections.defaultdict(set)
for (m, t) in allp:
    for o in owners(t): mm[(m, o)].add(t)
P(f"- Distinct (accessing module -> owning module) edges: {len(mm)}; write edges: {len(set((m,o) for (m,t) in wp for o in owners(t)))}")
uses = {m["id"]: set(m.get("uses", [])) for m in json.load(open(sys.argv[1]))["modules"]}
undeclared = sorted((m, o) for (m, o) in mm if o not in uses.get(m, ()))
P(f"- Of those edges, {len(undeclared)} are NOT declared in the accessor's `uses` list in build/modules.json: {', '.join(f'{m}->{o}' for m,o in undeclared)}\n")

# ---- every foreign write
P("## 2. Every foreign WRITE pair\n")
P("| module | table | owner | ops | first sites |")
P("|---|---|---|---|---|")
for (m, t) in sorted(wp):
    ops = sorted(set(r["kind"] for r in refs if r["foreign"] and r["module"] == m and r["table"] == t and r["cls"] == "write"))
    sites = pairs[(m, t)]["write"]
    P(f"| {m} | {t} | {own(t)} | {','.join(ops)} | {'; '.join(sites[:3])}{' (+%d)'%(len(sites)-3) if len(sites)>3 else ''} |")
P("")
P("### Foreign DDL / PRAGMA pairs\n")
P("| module | table | owner | kinds | site |")
P("|---|---|---|---|---|")
for (m, t) in sorted(dp | pp):
    ks = sorted(set(r["kind"] for r in refs if r["foreign"] and r["module"] == m and r["table"] == t and r["cls"] in ("ddl", "pragma")))
    sites = pairs[(m, t)].get("ddl", []) + pairs[(m, t)].get("pragma", [])
    P(f"| {m} | {t} | {own(t)} | {','.join(ks)} | {sites[0]} |")
P("")

# ---- top tables
P("## 3. Top 15 most-read-from-outside tables\n")
readers = collections.defaultdict(set); writers = collections.defaultdict(set)
for (m, t) in rp: readers[t].add(m)
for (m, t) in wp: writers[t].add(m)
P("| table | owner | foreign reader modules | foreign writer modules |")
P("|---|---|---|---|")
for t, ms in sorted(readers.items(), key=lambda kv: (-len(kv[1]), kv[0]))[:15]:
    P(f"| {t} | {own(t)} | {len(ms)} | {len(writers.get(t, ()))} |")
P("")
P("### Owner modules by number of outside reader modules\n")
om = collections.defaultdict(set); omt = collections.defaultdict(set)
for (m, t) in rp:
    for o in owners(t): om[o].add(m); omt[o].add(t)
P("| owner | outside reader modules | its tables read from outside | its tables total |")
P("|---|---|---|---|")
ntab = collections.Counter(o for t in tables for o in owners(t))
for o, ms in sorted(om.items(), key=lambda kv: (-len(kv[1]), kv[0]))[:20]:
    P(f"| {o} | {len(ms)} | {len(omt[o])} | {ntab[o]} |")
P("")
P("## 4. Top 15 modules by number of foreign tables read\n")
ft = collections.defaultdict(set); fw = collections.defaultdict(set)
for (m, t) in rp: ft[m].add(t)
for (m, t) in wp: fw[m].add(t)
P("| module | foreign tables read | owners read from | foreign tables written |")
P("|---|---|---|---|")
for m, ts in sorted(ft.items(), key=lambda kv: (-len(kv[1]), kv[0]))[:15]:
    P(f"| {m} | {len(ts)} | {len(set(o for t in ts for o in owners(t)))} | {len(fw.get(m, ()))} |")
P("")

# ---- named modules
P("## 5. Named modules\n")
for m in "retrieval explore strength case-checker queue-producers reevaluation publication money events lines people standards duties connections entities".split():
    byo = collections.defaultdict(list)
    for t in sorted(ft.get(m, ())): byo[own(t)].append(t)
    P(f"**{m}** - reads {len(ft.get(m, ()))} foreign tables from {len(byo)} owners; writes {len(fw.get(m, ()))}.")
    for o in sorted(byo): P(f"  - reads {o}: {', '.join(byo[o])}")
    if fw.get(m): P(f"  - WRITES: {', '.join(f'{t} ({own(t)})' for t in sorted(fw[m]))}")
    dd = sorted(t for (mm_, t) in (dp | pp) if mm_ == m)
    if dd: P(f"  - DDL/PRAGMA on: {', '.join(f'{t} ({own(t)})' for t in dd)}")
    un = [u for u in unresolved if u["module"] == m]
    if un: P(f"  - unresolved dynamic table positions: {len(un)} ({', '.join(sorted(set(u['expr'] for u in un)))})")
    P("")

# ---- dynamic
P("## 6. Dynamic table names\n")
P(f"Unresolved dynamic table positions: {len(unresolved)} in {len(set((u['file'],u['line']) for u in unresolved))} statements, {len(set(u['file'] for u in unresolved))} files, {len(set(u['module'] for u in unresolved))} modules.")
kinds = collections.Counter(u["kind"] for u in unresolved)
P(f"By kind: {dict(kinds)}\n")
P("| file | count | kinds | interpolated expressions |")
P("|---|---|---|---|")
byf = collections.defaultdict(list)
for u in unresolved: byf[u["file"]].append(u)
for f, us in sorted(byf.items(), key=lambda kv: -len(kv[1])):
    P(f"| {f} | {len(us)} | {dict(collections.Counter(u['kind'] for u in us))} | {', '.join(sorted(set('`'+u['expr']+'`' for u in us)))} |")
P("")

# ---- table names carried as data (possible hidden coupling)
P("## 7. Foreign table names carried as plain string data (candidates for hidden coupling; NOT counted above)\n")
P("A module that holds another module's table name as an identifier-like string literal outside any SQL statement may be feeding it to a dynamic-SQL helper. Common words (events, content, files, history, settings, members, sources, ...) make this list noisy; it is an upper bound, not a count.\n")
COMMON = set("events content files history settings members sources seq manifest bundles leases sessions actions tasks steps lines notes readings signers credentials tombstones".split())
dynfiles = set(u["file"] for u in unresolved)
cand = collections.defaultdict(lambda: collections.defaultdict(list))
for f, b in d["bareByFile"].items():
    m = d["fileModule"][f]
    for name, lines in b.items():
        if name in tables and m not in owners(name, f) and top(creates[name][0][1]) == top(f) and (m, name) not in allp:
            cand[m][name].append(f"{f}:{lines[0]}")
P("| module | has unresolved dynamic SQL | foreign table names as data (distinctive) | (common-word names) |")
P("|---|---|---|---|")
for m, ns in sorted(cand.items(), key=lambda kv: -len([n for n in kv[1] if n not in COMMON])):
    dist = sorted(n for n in ns if n not in COMMON); com = sorted(n for n in ns if n in COMMON)
    hasdyn = any(d["fileModule"][f] == m for f in dynfiles)
    if not dist and not com: continue
    P(f"| {m} | {'yes' if hasdyn else 'no'} | {len(dist)}: {', '.join(dist[:25])}{' ...' if len(dist)>25 else ''} | {', '.join(com)} |")
P("")

# ---- all pairs
P("## 8. All foreign pairs by accessing module\n")
bym = collections.defaultdict(list)
for (m, t), c in sorted(pairs.items()): bym[m].append((t, c))
for m in sorted(bym, key=lambda m: -len(bym[m])):
    P(f"**{m}** ({len(bym[m])}): " + "; ".join(f"{t} [{own(t)}] {'R' if 'read' in c else ''}{'W' if 'write' in c else ''}{'D' if 'ddl' in c else ''}{'P' if 'pragma' in c else ''}" for t, c in bym[m]))
    P("")
open(os.path.join(HERE, "tables.md"), "w").write("\n".join(out) + "\n")
print("\n".join(out[:60]))
