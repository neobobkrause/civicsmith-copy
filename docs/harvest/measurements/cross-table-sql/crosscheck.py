#!/usr/bin/env python3
"""Independent line-based regex cross-check of the AST measurement (no literal extraction, any case)."""
import json,re,os,collections,sys
REPO=sys.argv[1]; H=os.path.dirname(os.path.abspath(__file__))
d=json.load(open(H+'/raw.json')); P=json.load(open(H+'/pairs.json'))
mine=set((p['module'],p['table']) for p in P['pairs'])
owner={}
for s in d['stmts']:
    for c in s['creates']:
        if not c.get('renamedFrom'): owner.setdefault(c['table'],set()).add(s['module'])
rx=re.compile(r'\b(FROM|JOIN|INTO|UPDATE)\s+(?:main\.)?"?([A-Za-z_][A-Za-z0-9_]*)', re.I)
got=collections.defaultdict(list)
for f,m in d['fileModule'].items():
    if f.endswith('program.mjs') or 'release.mjs' in f or 'court-data' in f: continue
    for i,line in enumerate(open(os.path.join(REPO,f),encoding='utf8',errors='replace'),1):
        for kw,name in rx.findall(line):
            if name in owner and m not in owner[name] and not (name=='sessions' and f.startswith('stewards')):
                got[(m,name)].append((f,i,kw,line.strip()[:150]))
g=set(got)
print('AST pairs',len(mine),'regex pairs',len(g),'both',len(mine&g))
print('regex-only (AST missed or regex false positive):')
for k in sorted(g-mine):
    up=[x for x in got[k] if x[2].isupper()]
    print(' ',k,len(got[k]),'uppercase' if up else 'lowercase-only',(up or got[k])[0][:2],(up or got[k])[0][3][:110])
print('AST-only (multi-line statements, constants, bindings):',len(mine-g))
for k in sorted(mine-g)[:60]: print(' ',k)
