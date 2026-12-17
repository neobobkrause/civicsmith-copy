#!/usr/bin/env python3
"""Draws the harvest map's figures as SVG. Run: python3 build_figures.py
One colour per tier, used the same way in every figure."""
import os, html
OUT = os.path.dirname(os.path.abspath(__file__))
INK, GREY, LINE, PANEL, RULE = '#191919', '#5f5f5f', '#4a4a4a', '#f7f7f5', '#dcdcd8'
TIER = {  # fill, stroke
    'found': ('#f0f0ee', '#8a8a86'), 'kernel': ('#e1edfc', '#257de0'),
    'sub': ('#fdeadc', '#e0651f'), 'slice': ('#d9f4ee', '#009c7e'),
    'edge': ('#ebe7fb', '#6a4ce2'), 'plain': ('#ffffff', '#a9a9a5'),
}
FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
SIZE = {'b': (14, 700, INK, 18), 'n': (13, 400, INK, 17), 's': (11.5, 400, GREY, 15), 'h': (15, 700, INK, 20)}

class Fig:
    def __init__(s, name, w, h, title):
        s.name, s.w, s.h, s.title, s.e = name, w, h, title, []
    def raw(s, x): s.e.append(x)
    def text(s, x, y, t, size=13, anchor='middle', weight=400, fill=INK, italic=False, rot=None):
        tr = f' transform="rotate({rot} {x} {y})"' if rot is not None else ''
        st = ' font-style="italic"' if italic else ''
        s.raw(f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}"{st}{tr}>{html.escape(t)}</text>')
    def lines(s, cx, cy, lines, anchor='middle'):
        """lines: list of (text, style); block centred on cy."""
        total = sum(SIZE[k][3] for _, k in lines)
        y = cy - total / 2
        for t, k in lines:
            size, wt, fill, lh = SIZE[k]
            s.text(cx, y + lh * 0.75, t, size, anchor, wt, fill)
            y += lh
    def box(s, x, y, w, h, lines, tier='plain', r=8, sw=1.5):
        f, st = TIER[tier]
        s.raw(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{f}" stroke="{st}" stroke-width="{sw}"/>')
        if isinstance(lines, str): lines = [(lines, 'n')]
        s.lines(x + w / 2, y + h / 2, lines)
    def panel(s, x, y, w, h, title=None, fill=PANEL, stroke=RULE, tsize=14):
        s.raw(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{fill}" stroke="{stroke}"/>')
        if title: s.text(x + 16, y + 26, title, tsize, 'start', 700)
    def arrow(s, pts, dash=False, head=True):
        d = 'M' + ' L'.join(f'{x} {y}' for x, y in pts)
        da = ' stroke-dasharray="5 4"' if dash else ''
        me = ' marker-end="url(#ah)"' if head else ''
        s.raw(f'<path d="{d}" fill="none" stroke="{LINE}" stroke-width="1.5"{da}{me}/>')
    def badge(s, x, y, n):
        s.raw(f'<circle cx="{x}" cy="{y}" r="11" fill="{INK}" stroke="#fff" stroke-width="2"/>')
        s.text(x, y + 4.5, str(n), 12.5, 'middle', 700, '#fff')
    def pill(s, cx, cy, t, w):
        s.raw(f'<rect x="{cx - w / 2}" y="{cy - 11}" width="{w}" height="22" rx="11" fill="#fff" stroke="{LINE}"/>')
        s.text(cx, cy + 4, t, 11.5)
    def save(s):
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {s.w} {s.h}" width="{s.w}" height="{s.h}" '
               f'role="img" font-family="{FONT}"><title>{html.escape(s.title)}</title>'
               f'<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
               f'<path d="M0 0 L10 5 L0 10 z" fill="{LINE}"/></marker></defs>'
               f'<rect width="{s.w}" height="{s.h}" rx="10" fill="#ffffff" stroke="{RULE}"/>' + ''.join(s.e) + '</svg>\n')
        open(os.path.join(OUT, s.name + '.svg'), 'w').write(svg)

def key(f, x, y, tiers):
    names = {'found': 'Foundations', 'kernel': 'Kernel', 'sub': 'Substrate', 'slice': 'Slices', 'edge': 'Edges'}
    for t in tiers:
        fl, st = TIER[t]
        f.raw(f'<rect x="{x}" y="{y - 10}" width="14" height="14" rx="3" fill="{fl}" stroke="{st}" stroke-width="1.5"/>')
        f.text(x + 20, y + 2, names[t], 11.5, 'start', 400, GREY)
        x += 34 + len(names[t]) * 6.6

# ---------------------------------------------------------------- 1 couplings
f = Fig('fig-1-couplings', 960, 500, 'The four hidden couplings today, and the inversion that removes each')
f.panel(16, 16, 456, 468, 'Today: four couplings the folders do not show')
f.panel(488, 16, 456, 468, 'Target: each one turned round')
# today
f.box(144, 66, 200, 44, [('Module tests', 'b')])
f.box(94, 170, 300, 50, [('Central registries', 'b'), ('ops, capabilities, feed, the test world', 's')])
f.box(94, 280, 300, 44, [('178 modules', 'b')])
f.box(38, 400, 196, 60, [('One shared database', 'b'), ('624 tables', 's')])
f.box(254, 400, 196, 60, [('Interface word list', 'b'), ('34K lines', 's')])
f.arrow([(244, 110), (244, 168)], dash=True); f.badge(244, 138, 4)
f.lines(262, 139, [('boot the whole product', 'n'), ('154 test files start a Worker', 's')], 'start')
f.arrow([(244, 220), (244, 278)]); f.badge(244, 248, 3)
f.lines(262, 249, [('import most of the product', 'n'), ('in order to list it', 's')], 'start')
f.arrow([(136, 324), (136, 398)]); f.badge(136, 360, 1)
f.lines(154, 361, [('query tables they', 'n'), ('do not own: 76 modules', 's')], 'start')
f.arrow([(352, 324), (352, 398)]); f.badge(352, 360, 2)
f.lines(370, 361, [('import it:', 'n'), ('137 of 141', 's')], 'start')
# target
f.box(508, 66, 200, 44, [("A package's own tests", 'b')])
f.box(724, 66, 200, 50, [('Edge', 'b'), ('words, composition root', 's')], 'edge')
f.box(591, 220, 250, 50, [('A package', 'b'), ('returns codes, never words', 's')], 'slice')
f.box(566, 394, 300, 60, [('Kernel contracts', 'b'), ('store, record, ops, dimension', 's')], 'kernel')
f.arrow([(630, 110), (630, 218)]); f.badge(630, 164, 4)
f.lines(614, 165, [('run alone,', 'n'), ('on a small test kit', 's')], 'end')
f.arrow([(802, 116), (802, 218)]); f.badge(802, 166, 2)
f.lines(820, 167, [('binds words', 'n'), ('to the codes', 's')], 'start')
f.arrow([(650, 270), (650, 392)]); f.badge(650, 330, 1)
f.lines(634, 331, [('its own tables only,', 'n'), ('through the store contract', 's')], 'end')
f.arrow([(782, 270), (782, 392)]); f.badge(782, 330, 3)
f.lines(800, 331, [('registers its ops,', 'n'), ('checks and kinds', 's')], 'start')
f.save()

# ---------------------------------------------------------------- 2 chain
f = Fig('fig-2-chain', 960, 440, "The chain from documents to actions, and the dimensions meaning is held in")
steps = [('Documents', ['intake/capture'], 'slice'), ('Content', ['intake/acquisition', 'content'], 'slice'),
         ('Meaning', ['the substrate'], 'sub'), ('Understanding', ['data, reasoning,', 'experience'], 'slice'),
         ('Investigations', ['inquiry'], 'slice'), ('Cases', ['publication', 'bias'], 'slice'), ('Actions', ['action'], 'slice')]
w, g, x0, y0, h = 118, 17, 16, 52, 78
f.text(x0, 34, 'Each step rests on the one to its left', 13, 'start', 400, GREY)
cx = {}
for i, (n, subs, t) in enumerate(steps):
    x = x0 + i * (w + g); cx[n] = x + w / 2
    f.box(x, y0, w, h, [(n, 'b')] + [(s_, 's') for s_ in subs], t)
    if i: f.arrow([(x - g + 2, y0 + h / 2), (x - 2, y0 + h / 2)])
by = 196
f.panel(16, by, 928, 228, 'Dimensions: the bodies of knowledge an investigation traverses', TIER['sub'][0], TIER['sub'][1])
f.arrow([(cx['Meaning'], y0 + h), (cx['Meaning'], by - 2)]); f.text(cx['Meaning'] - 10, 168, 'is held in', 12, 'end', 400, GREY)
f.arrow([(cx['Understanding'], by), (cx['Understanding'], y0 + h + 2)]); f.text(cx['Understanding'] + 10, 168, 'comes from traversing', 12, 'start', 400, GREY)
chips = [('Time', 'events, sequences, deadlines'), ('Money', 'amounts, flows, budgets'), ('Laws and regulations', 'what binds by force of law'),
         ('Standards', 'building code, fire code'), ('Policies', 'stated principles, promises'),
         ('Judgments', 'court, regulator, agency'), ('Organisations', 'structures, roles, people'), ('Ties', 'connections between records'),
         ('Entities', 'who and what is named'), ('Analysis', 'calculations a finding rests on')]
cw, cg = 170, 11
for i, (a, b) in enumerate(chips):
    x = 32 + (i % 5) * (cw + cg); y = by + 44 + (i // 5) * 86
    f.box(x, y, cw, 70, [(a, 'b'), (b, 's')], 'plain')
f.save()

# ---------------------------------------------------------------- 3 tiers
f = Fig('fig-3-tiers', 960, 600, 'The five tiers: imports point down only')
bands = [('edge', 'Edges', ['Nothing imports them'], ['words', 'interface', 'composition', 'journeys']),
         ('slice', 'Slices', ['One capability each,', 'end to end'], ['intake', 'content', 'find', 'inquiry', 'bias', 'publication', 'public read', 'action', 'assistant']),
         ('sub', 'Substrate', ['One package per dimension;', 'traverse reads across all'], ['entities', 'ties', 'time', 'money', 'organisations', 'norms', 'law', 'standards', 'policies', 'judgments', 'analysis', 'traverse']),
         ('kernel', 'Kernel', ['Small contract packages'], ['grammar', 'store', 'record', 'authority', 'credentials', 'provenance', 'ops', 'work', 'dimension', 'scheduler', 'instance']),
         ('found', 'Foundations', ['Pure: no storage,', 'no clock, no words'], ['formats', 'recognisers', 'civil time', 'signatures', 'jurisdictions', 'fleet workers'])]
y = 20
f.arrow([(40, 30), (40, 572)]); f.text(26, 300, 'may import: downward only', 12.5, 'middle', 400, GREY, rot=-90)
for t, name, desc, chips_ in bands:
    rows = (len(chips_) + 5) // 6; bh = 30 + rows * 40
    fl, st = TIER[t]
    f.raw(f'<rect x="64" y="{y}" width="880" height="{bh}" rx="12" fill="{fl}" stroke="{st}" stroke-width="1.5"/>')
    f.lines(84, y + bh / 2, [(name, 'h')] + [(d, 's') for d in desc], 'start')
    for i, c in enumerate(chips_):
        x = 268 + (i % 6) * 111; cy_ = y + 15 + (i // 6) * 40
        f.raw(f'<rect x="{x}" y="{cy_}" width="103" height="32" rx="6" fill="#fff" stroke="{st}"/>')
        f.text(x + 51.5, cy_ + 20.5, c, 12.5)
    y += bh + 14
f.save()

# ---------------------------------------------------------------- 4 dimension contract
f = Fig('fig-4-dimension-contract', 960, 430, 'The dimension contract: four things every dimension does')
f.box(24, 70, 170, 76, [('content', 'b'), ('extents and', 's'), ('content addresses', 's')], 'slice')
f.box(300, 44, 290, 128, [('One dimension', 'h'), ('for example, money', 's'), ('', 's'), ('its own tables and document kinds', 'n'), ('its rules and derived reads', 'n')], 'sub')
f.box(700, 44, 130, 54, [('traverse', 'b'), ('one read across all', 's')], 'sub')
f.box(700, 118, 130, 54, [('find', 'b'), ('the index', 's')], 'slice')
f.box(868, 81, 72, 54, [('inquiry', 'b')], 'slice')
f.box(300, 268, 136, 56, [('kernel/dimension', 'b'), ('the registry', 's')], 'kernel')
f.box(454, 268, 136, 56, [('kernel/record', 'b'), ('the write path', 's')], 'kernel')
f.arrow([(298, 108), (196, 108)]); f.badge(247, 108, 1)
f.arrow([(368, 172), (368, 266)]); f.badge(368, 220, 2)
f.arrow([(522, 172), (522, 266)]); f.badge(522, 220, 3)
f.arrow([(590, 108), (644, 108)], head=False); f.arrow([(644, 108), (698, 74)]); f.arrow([(644, 108), (698, 142)]); f.badge(620, 108, 4)
f.arrow([(830, 72), (866, 96)]); f.arrow([(830, 144), (866, 120)])
f.panel(24, 200, 250, 206, 'Every dimension must', '#fff')
for i, (a, b) in enumerate([('Cite content', 'for every record, with a grade'), ('Register its kinds', 'records and relationships'),
                            ('Use the one write path', 'and contribute its checks'), ('Publish typed reads', 'for traversal and for find')]):
    yy = 252 + i * 40; f.badge(48, yy, i + 1)
    f.lines(68, yy, [(a, 'b'), (b, 's')], 'start')
f.panel(620, 236, 320, 112, 'What this buys', '#fff')
f.lines(636, 304, [('A new dimension is a new package.', 'n'), ('Nothing in the kernel, in traverse', 'n'), ('or in find changes to admit it.', 'n')], 'start')
key(f, 300, 392, ['kernel', 'sub', 'slice'])
f.save()

# ---------------------------------------------------------------- 5 two clients
f = Fig('fig-5-two-clients', 960, 470, 'The interface and the assistant are two clients of the same ops')
f.box(212, 24, 176, 44, [('A member', 'b')])
f.box(80, 124, 200, 56, [('Interface', 'b'), ('complete without AI', 's')], 'edge')
f.box(320, 124, 200, 56, [('Assistant', 'b'), ('optional; a named non-member', 's')], 'slice')
f.box(580, 124, 150, 56, [('A stranger', 'b'), ('through public read', 's')])
f.box(770, 124, 150, 56, [('Scheduler', 'b'), ('the one alarm', 's')], 'kernel')
f.arrow([(270, 68), (200, 122)]); f.text(206, 96, 'uses', 12, 'end', 400, GREY)
f.arrow([(330, 68), (400, 122)], dash=True); f.text(394, 96, 'asks, one click away', 12, 'start', 400, GREY)
f.raw(f'<rect x="60" y="262" width="880" height="84" rx="12" fill="{TIER["kernel"][0]}" stroke="{TIER["kernel"][1]}" stroke-width="1.5"/>')
f.lines(80, 304, [('kernel/ops', 'h')], 'start')
f.box(200, 280, 400, 48, [('Admission', 'b'), ('may this class of caller call this op, with this authority?', 's')])
f.box(650, 280, 270, 48, [('Dispatch', 'b'), ('one answer shape, refusal codes', 's')])
f.arrow([(600, 304), (648, 304)])
for x, lab, wd in [(180, 'member', 70), (420, 'assistant: propose only', 150), (655, 'public', 62), (845, 'system', 64)]:
    f.arrow([(x, 180), (x, 260)]); f.pill(x, 220, lab, wd)
f.arrow([(500, 346), (500, 388)])
f.box(60, 390, 880, 50, [('Ops declared by slices and dimensions', 'b'), ('one set of ops and no private path; the assistant reaches only those that look or propose, never one that accepts', 's')], 'slice')
f.save()

# ---------------------------------------------------------------- 6 intake
f = Fig('fig-6-intake', 960, 420, 'The intake package: every capture is kept as evidence at once, and none is used before it has a scan verdict')
f.box(20, 112, 124, 70, [('A source', 'b'), ('fetch or upload;', 's'), ('more routes later', 's')])
f.panel(168, 56, 302, 150, 'Capture: evidentiary transfer')
f.panel(526, 56, 238, 150, 'Acquisition: parsing')
f.box(182, 112, 128, 70, [('Hash and store', 'b'), ('bytes kept whole,', 's'), ('never altered', 's')], 'slice')
f.box(328, 112, 128, 70, [('Receipt', 'b'), ('provenance', 's'), ('register', 's')], 'kernel')
f.box(538, 112, 104, 70, [('Read', 'b'), ('formats, PDF,', 's'), ('OCR ladder', 's')], 'slice')
f.box(652, 112, 100, 70, [('Readings', 'b'), ('with method', 's'), ('and grade', 's')], 'slice')
f.box(790, 112, 150, 70, [('In use', 'b'), ('content, search,', 's'), ('cases', 's')], 'slice')
for a_, b_ in [(144, 180), (310, 326), (456, 536), (642, 650), (752, 788)]:
    f.arrow([(a_ + 1, 147), (b_, 147)])
f.raw(f'<path d="M498 36 L498 330" stroke="{INK}" stroke-width="1.5" stroke-dasharray="6 5" fill="none"/>')
f.text(490, 44, 'kept as evidence', 12, 'end', 700); f.text(506, 44, 'released for use', 12, 'start', 700)
f.arrow([(392, 182), (392, 288)]); f.text(402, 240, 'queues a scan', 12, 'start', 400, GREY)
f.box(308, 290, 168, 60, [('File safety', 'b'), ('scanner worker', 's')], 'slice')
f.arrow([(476, 320), (496, 320)]); f.text(506, 316, 'clear verdict:', 12, 'start', 400, GREY); f.text(506, 332, 'the gate opens', 12, 'start', 400, GREY)
f.arrow([(306, 320), (266, 320)])
f.box(24, 282, 240, 76, [('Threat found, or no verdict', 'b'), ('bytes stay as evidence; held from', 's'), ('reading, search and cases', 's')])
f.text(498, 392, 'Nothing crosses the dashed line without a verdict. Nothing to its left is ever deleted by a scan.', 12.5, 'middle', 400, GREY)
key(f, 700, 316, ['kernel', 'slice'])
f.save()

# ---------------------------------------------------------------- 7 build order
f = Fig('fig-7-build-order', 960, 522, 'Build order: the first spine, the interface that grows beside it, and what follows')
f.text(16, 34, 'The first spine', 15, 'start', 700); f.text(134, 34, 'built left to right; old source lines each wave draws on', 12, 'start', 400, GREY)
spine = [('0', ['Foundations'], '9K', 'found'), ('1', ['Kernel'], '76K', 'kernel'), ('2', ['Capture and', 'file safety'], '25K', 'slice'),
         ('3', ['Acquisition', 'and content'], '46K', 'slice'), ('4', ['Find, entities,', 'ties'], '19K', 'slice'), ('S1', ['Time, money,', 'traverse'], '10K', 'sub'),
         ('5', ['Inquiry'], '24K', 'slice'), ('6', ['Publication,', 'bias, export'], '33K', 'slice')]
w, g, x0 = 103, 15, 16
for i, (tag, nm, k, t) in enumerate(spine):
    x = x0 + i * (w + g)
    f.box(x, 52, w, 96, [(tag, 'h')] + [(n, 'n') for n in nm] + [(k + ' lines', 's')], t)
    if i: f.arrow([(x - g + 1, 100), (x - 1, 100)])
x1 = x0 + w + g
f.box(x1, 164, 944 - x1 - (960 - (x0 + 8 * w + 7 * g)) + 16, 44, [('7  ·  Interface shell, feed and journeys', 'b'), ('grows with every wave  ·  20K lines', 's')], 'edge')
f.raw(f'<path d="M16 240 L944 240" stroke="{RULE}" stroke-width="1.5"/>')
f.text(16, 272, 'Before the beta', 15, 'start', 700); f.text(138, 272, 'everything a group needs to reach a sound conclusion and act on it', 12, 'start', 400, GREY)
f.box(16, 290, 456, 84, [('S2', 'h'), ('Organisations, norms, law, standards, policies, judgments, analysis', 'n'), ('26K lines  ·  needs S1', 's')], 'sub')
f.box(488, 290, 456, 84, [('U', 'h'), ('Understanding: hypotheses, contradictions, re-evaluation, intent', 'n'), ('11K lines  ·  needs S1 and 5', 's')], 'slice')
for x, tag, d, k, t in [(16, 'Assistant', 'looks and proposes', '31K lines  ·  needs 6', 'slice'), (252, 'Action', 'plans, filings, escalation', '34K lines  ·  needs 6, S2', 'slice'),
                        (488, 'Case import', 'confirm and accept a case', '3K lines  ·  needs 6', 'slice'), (724, 'Distribution', 'installer, releases, fleet', '10K lines  ·  needs 6', 'edge')]:
    f.box(x, 390, 220, 76, [(tag, 'b'), (d, 'n'), (k, 's')], t)
f.text(16, 496, 'S2 and U can be built side by side once S1 has fixed the dimension contract. About 377K old source lines are drawn on before the beta; about 43K wait until after.', 12, 'start', 400, GREY)
f.save()

# ---------------------------------------------------------------- 9 work routing
f = Fig('fig-9-work-routing', 960, 486, 'Looking may be done by a member or by the assistant; deciding is always a member\'s act')
f.box(20, 150, 150, 84, [('Any package', 'b'), ('needs looking done:', 's'), ('find, pursue,', 's'), ('extract, check', 's')], 'slice')
f.box(200, 150, 150, 84, [('kernel/work', 'b'), ('the request', 's'), ('and its route', 's')], 'kernel')
f.arrow([(170, 192), (198, 192)])
f.arrow([(350, 192), (376, 192)], head=False)
f.arrow([(376, 192), (376, 92), (398, 92)]); f.arrow([(376, 192), (376, 292), (398, 292)])
f.box(400, 60, 180, 64, [('A member looks', 'b'), ('through the interface', 's')], 'edge')
f.box(400, 260, 180, 64, [('The assistant looks', 'b'), ('in a run a member started', 's')], 'slice')
f.text(490, 344, 'only if enabled, an account can pay,', 11.5, 'middle', 400, GREY)
f.text(490, 359, 'and the material is not kept from AI', 11.5, 'middle', 400, GREY)
f.box(612, 260, 160, 64, [('A proposal', 'b'), ('labelled as the assistant\'s,', 's'), ('held apart from the record', 's')])
f.arrow([(580, 292), (610, 292)])
f.raw(f'<rect x="800" y="120" width="142" height="144" rx="8" fill="#fff" stroke="{INK}" stroke-width="2.5"/>')
f.lines(871, 192, [("A member's act", 'b'), ('decides', 'b'), ('', 's'), ('takes it as proposed,', 's'), ('edits it, or writes', 's'), ('their own', 's')])
f.arrow([(580, 92), (871, 92), (871, 118)])
f.arrow([(772, 292), (871, 292), (871, 266)])
f.panel(20, 384, 922, 86, None, '#fff')
f.text(36, 412, "The record takes only the member's authored act, and keeps whether they took the proposal, edited it or wrote their own.", 13, 'start', 700)
f.text(36, 434, 'Never routed to the assistant: a conclusion, a reason, a determination, an attestation, a signature, publication.', 12.5, 'start', 400, INK)
f.text(36, 454, 'The asking package receives an authored act either way. It can always tell a proposal from an act; it need not know who did the looking.', 12.5, 'start', 400, GREY)
key(f, 20, 30, ['kernel', 'slice', 'edge'])
f.save()

# ---------------------------------------------------------------- 10 storage roles
f = Fig('fig-10-storage-roles', 960, 452, 'Three storage roles and how each grows across the service levels')
cols = [(166, 'Record', 'SQLite in Durable Objects', 'kernel'), (430, 'Blobs', 'objects in R2, by digest', 'found'), (694, 'Bulk', 'Parquet or Iceberg in R2; optional', 'edge')]
for x, a, b, t in cols:
    f.box(x, 20, 250, 56, [(a, 'h'), (b, 's')], t)
rows = [('Holds', 92, 84, [['structured records, the one write', 'path, the full-text index,', 'visibility checks'],
                           ['captured files, kept whole;', 'proposed: extracted text bodies,', 'stored once'],
                           ['large tables, cold history,', 'read models that span projects;', 'always re-creatable']]),
        ('Level 1', 190, 64, [['one object'], ['one bucket'], ['not used']]),
        ('Level 2', 268, 76, [['one object per project,', 'plus one shared object'], ['the same bucket'], ['large tabular sources as Parquet,', 'if measurement shows the need']]),
        ('Level 3', 358, 76, [['busy projects split further,', 'reads cached'], ['the same bucket'], ['Iceberg tables fed by the change', 'feed, for background queries']])]
sub = {'Holds': '', 'Level 1': 'Team', 'Level 2': 'Organization', 'Level 3': 'Coalition, institution'}
for name, y, h, cells in rows:
    f.lines(20, y + h / 2, [(name, 'b')] + ([(sub[name], 's')] if sub[name] else []), 'start')
    for (x, _, _, _), c in zip(cols, cells):
        f.box(x, y, 250, h, [(l, 'n') for l in c], 'plain')
f.raw(f'<path d="M16 182 L944 182" stroke="{RULE}" stroke-width="1.5"/>')
f.save()

# ---------------------------------------------------------------- 11 scopes
f = Fig('fig-11-scopes', 960, 540, 'Five scopes of the record, and the path a call takes through them')
f.box(20, 196, 124, 64, [('The door', 'b'), ('the Worker', 's')], 'edge')
f.box(206, 150, 230, 156, [('Head', 'h'), ('who is asking, what they', 's'), ('may see; ids; the list of', 's'), ('bundles and their projects;', 's'), ('feed; schedule', 's')], 'kernel')
f.arrow([(144, 228), (204, 228)]); f.badge(174, 228, 1)
sc = [(24, 'Corpus', ['captures, text, readings, content, the text index', 'group-wide; the bulk of the record'], 'slice'),
      (118, 'Meaning', ['dimensions, norms, questions and findings', 'group-wide'], 'sub'),
      (212, 'Project', ['one per project: stances, working material,', 'drafts, plans, determinations'], 'slice'),
      (306, 'Published', ['signed editions, pinned by hash, read-only;', 'the public door reads only this'], 'plain')]
f.arrow([(436, 228), (500, 228)], head=False); f.badge(468, 228, 2)
for y, name, sub, t in sc:
    f.box(560, y, 380, 78, [(name, 'b')] + [(x, 's') for x in sub], t)
    f.arrow([(500, 228), (500, y + 39), (558, y + 39)])
f.box(560, 400, 380, 46, [('R2: file bytes and bulk tables', 'n')], 'found')
f.panel(20, 330, 500, 116, 'A call', '#fff')
for i, (a, b) in enumerate([('starts at the head', 'which says who is asking and what they may see'), ('then goes to the scope that owns the data', 'carrying that answer with it')]):
    yy = 378 + i * 40; f.badge(44, yy, i + 1)
    f.lines(64, yy, [(a, 'b'), (b, 's')], 'start')
f.raw(f'<path d="M20 468 L940 468" stroke="{RULE}" stroke-width="1.5"/>')
f.text(20, 494, 'No transaction spans two scopes. Each scope reports what changed, and the others catch up from that.', 12.5, 'start', 400, INK)
f.text(20, 516, 'Level 1: all five scopes in one object.   Level 2: an object each, and one per project.   Level 3: corpus and meaning split further.', 12.5, 'start', 400, GREY)
f.save()

# ---------------------------------------------------------------- 8 modes
MODES = [('LIFT', 'move nearly as is', 60625, 32), ('RESHAPE', 'keep the code, redraw the boundary', 149777, 54),
         ('REDESIGN', 'new contract, old code as reference', 66367, 18), ('REBUILD', 're-specify and build fresh', 32608, 9),
         ('DEFER', 'not yet examined, or after the beta', 110523, 59), ('DROP', 'do not carry', 15603, 6)]
f = Fig('fig-8-modes', 960, 330, 'Old source lines by harvest mode')
bx, bw = 348, 424
for v in (0, 50000, 100000, 150000):
    x = bx + v / 150000 * bw
    f.raw(f'<path d="M{x} 40 L{x} 286" stroke="{RULE if v else "#a9a9a5"}" stroke-width="1"/>')
    f.text(x, 306, f'{v // 1000}K' if v else '0', 11.5, 'middle', 400, GREY)
f.text(bx + bw / 2, 322, 'old source lines', 11.5, 'middle', 400, GREY)
for i, (m, gl, v, n) in enumerate(MODES):
    y = 48 + i * 40; L = v / 150000 * bw
    f.text(24, y + 16, m, 13.5, 'start', 700); f.text(122, y + 16, gl, 12, 'start', 400, GREY)
    f.raw(f'<path d="M{bx} {y} h{L - 4} a4 4 0 0 1 4 4 v14 a4 4 0 0 1 -4 4 h-{L - 4} z" fill="#257de0"/>')
    f.text(bx + L + 8, y + 15, f'{v:,}', 12.5, 'start', 700); f.text(bx + L + 8 + len(f'{v:,}') * 7.6 + 4, y + 15, f'in {n} modules', 12, 'start', 400, GREY)
f.save()
print('ok')
