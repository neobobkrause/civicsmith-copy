// Cross-module table access measurement. Read-only on the repository.
// Usage: node extract.mjs <repo> <outdir>
// Pass 1: parse every non-test source file with acorn, collect every string / template literal
//         ('+' chains flattened, ${...} kept as placeholders), find CREATE statements and table-position references.
// Pass 2: resolve owners, classify, write data.json. report.mjs turns it into RESULT.md tables.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire("/opt/node-tools/node_modules/");
const acorn = require("acorn");

const REPO = process.argv[2], OUT = process.argv[3];
const reg = JSON.parse(fs.readFileSync(path.join(REPO, "build/modules.json"), "utf8"));
const modules = reg.modules;
const notProduct = reg.not_product || [];

// ---------- file set ----------
const testPaths = modules.flatMap((m) => m.tests || []);
const ownPaths = modules.flatMap((m) => (m.paths || []).map((p) => ({ p, id: m.id }))).sort((a, b) => b.p.length - a.p.length);
const under = (f, p) => (p.endsWith("/") ? f.startsWith(p) : f === p || f.startsWith(p + "/"));
function ownerOf(f) { for (const o of ownPaths) if (under(f, o.p)) return o.id; return null; }
function isTest(f) {
  if (/(^|\/)(test|tests|__tests__|fixtures)\//.test(f)) return true;
  if (/\.test\.[cm]?js$/.test(f)) return true;
  if (/(^|\/)dist\//.test(f) || /\.bundled\.[cm]?js$/.test(f)) return true; // build outputs: copies of other modules' source
  // a module's declared test path, unless a longer source path owns the file
  for (const t of testPaths) if (under(f, t)) {
    const o = ownPaths.find((o) => under(f, o.p));
    if (!o || o.p.length < t.length) return true;
  }
  return false;
}
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(path.join(REPO, dir), { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".git") continue;
    const rel = dir ? dir + "/" + e.name : e.name;
    if (e.isDirectory()) walk(rel);
    else if (/\.(mjs|cjs|js|ts)$/.test(e.name)) files.push(rel);
  }
})("");
const skipped = { test: 0, not_product: 0 };
const src = files.filter((f) => {
  if (notProduct.some((p) => under(f, p))) { skipped.not_product++; return false; }
  if (isTest(f)) { skipped.test++; return false; }
  return true;
});

// ---------- literal extraction ----------
const PH = (i) => `\u0001${i}\u0001`;
function parse(code) {
  for (const sourceType of ["module", "script"]) {
    try { return acorn.parse(code, { ecmaVersion: "latest", sourceType, locations: true, allowHashBang: true, allowReturnOutsideFunction: true }); } catch { /* next */ }
  }
  return null;
}
const isStrLit = (n) => n && n.type === "Literal" && typeof n.value === "string";
const isStringy = (n) => n && (isStrLit(n) || n.type === "TemplateLiteral" || (n.type === "BinaryExpression" && n.operator === "+" && (isStringy(n.left) || isStringy(n.right))));

function collectFile(f) {
  const code = fs.readFileSync(path.join(REPO, f), "utf8");
  const ast = parse(code);
  if (!ast) return { parseFail: true, lits: [] };
  // module-level-ish constant strings: const X = "..." (any scope; last one wins, ambiguity flagged)
  const consts = new Map();
  const lits = [];
  const bare = Object.create(null); // identifier-like string literals (table names carried as data)
  const consumed = new Set();
  const embedded = [];
  function flatten(n, exprs) {
    if (isStrLit(n)) { consumed.add(n); return n.value; }
    if (n.type === "TemplateLiteral") {
      consumed.add(n);
      let s = "";
      n.quasis.forEach((q, i) => {
        s += q.value.cooked ?? q.value.raw;
        if (i < n.expressions.length) { exprs.push(n.expressions[i]); s += PH(exprs.length - 1); }
      });
      return s;
    }
    if (n.type === "BinaryExpression" && n.operator === "+" && isStringy(n)) return flatten(n.left, exprs) + flatten(n.right, exprs);
    exprs.push(n); return PH(exprs.length - 1);
  }
  function innerStrings(n, acc) {
    if (!n || typeof n !== "object") return acc;
    if (Array.isArray(n)) { n.forEach((x) => innerStrings(x, acc)); return acc; }
    if (isStrLit(n)) acc.push(n.value);
    else if (n.type === "TemplateLiteral" && n.expressions.length === 0) acc.push(n.quasis[0].value.cooked);
    for (const k in n) if (k !== "loc" && k !== "type" && n[k] && typeof n[k] === "object") innerStrings(n[k], acc);
    return acc;
  }
  // --- helpers for resolving a table name that is a local variable ---
  const frags = new Map();    // const NAME = `sql fragment ${...}` -> its first 120 characters
  const fragUndo = (x) => { if (!x || typeof x !== "object") return; consumed.delete(x); if (x.type === "BinaryExpression") { fragUndo(x.left); fragUndo(x.right); } };
  const props = {};           // { table: [...], ftsTable: [...] } string values of such object properties in this file
  const arrays = new Map();   // const NAME = [ ...strings ] (possibly wrapped in Object.freeze / new Set)
  const calls = new Map();    // callee simple name -> [argument node arrays]
  const stack = [];           // ancestors
  const keyName = (k) => (k ? (k.type === "PrivateIdentifier" ? "#" + k.name : k.type === "Identifier" ? k.name : null) : null);
  const calleeName = (c) => (c.type === "Identifier" ? c.name : c.type === "MemberExpression" && !c.computed ? keyName(c.property) : null);
  const isFn = (n) => n.type === "FunctionDeclaration" || n.type === "FunctionExpression" || n.type === "ArrowFunctionExpression";
  function fnName(i) { // name of the function at stack[i]
    const f = stack[i], p = stack[i - 1];
    if (f.id) return f.id.name;
    if (!p) return null;
    if (p.type === "VariableDeclarator" && p.id.type === "Identifier") return p.id.name;
    if (p.type === "MethodDefinition" || p.type === "Property" || p.type === "PropertyDefinition") return keyName(p.key);
    if (p.type === "AssignmentExpression" && p.left.type === "MemberExpression") return keyName(p.left.property);
    return null;
  }
  function localCandidates(name) { // how is identifier `name` bound, looking outward from the current position?
    for (let i = stack.length - 1; i >= 0; i--) {
      const a = stack[i];
      if ((a.type === "ForOfStatement" || a.type === "ForInStatement") && a.left.type === "VariableDeclaration") {
        const id = a.left.declarations[0].id;
        if (id.type === "Identifier" && id.name === name) return { via: "for-of", nodes: [a.right] };
        if (id.type !== "Identifier" && code.slice(id.start, id.end).match(new RegExp(`\\b${name}\\b`))) return { via: "for-of-destructured", nodes: [a.right] };
      }
      if (isFn(a)) {
        const idx = a.params.findIndex((p) => (p.type === "Identifier" && p.name === name) || (p.type === "AssignmentPattern" && p.left.type === "Identifier" && p.left.name === name));
        const destr = idx < 0 && a.params.some((p) => p.type !== "Identifier" && code.slice(p.start, p.end).match(new RegExp(`\\b${name}\\b`)));
        if (idx >= 0 || destr) {
          const p = stack[i - 1];
          if (p && p.type === "CallExpression" && p.arguments.includes(a) && p.callee.type === "MemberExpression") // xs.map((t) => ...)
            return { via: "callback:" + (keyName(p.callee.property) || "?"), nodes: [p.callee.object] };
          const fname = fnName(i);
          if (fname && idx >= 0) return { via: "param:" + fname, fname, idx };
          return { via: "param-unnamed", nodes: [] };
        }
      }
    }
    return null;
  }
  function visit(n, parent) {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) { for (const x of n) visit(x, parent); return; }
    if (typeof n.type !== "string") return;
    if (n.type === "VariableDeclarator" && n.id.type === "Identifier" && n.init) {
      if (isStrLit(n.init)) consts.set(n.id.name, consts.has(n.id.name) ? null : n.init.value);
      else if (n.init.type === "TemplateLiteral" && n.init.expressions.length === 0) consts.set(n.id.name, consts.has(n.id.name) ? null : n.init.quasis[0].value.cooked);
      else if (isStringy(n.init)) { const t = flatten(n.init, []); for (const x of [n.init]) consumed.delete(x); fragUndo(n.init); frags.set(n.id.name, t.slice(0, 120)); }
      else if (n.init.type !== "FunctionExpression" && n.init.type !== "ArrowFunctionExpression" && n.init.type !== "ClassExpression" && n.init.end - n.init.start < 6000) {
        const inner = innerStrings(n.init, []);
        if (inner.length) arrays.set(n.id.name, [...new Set(inner)]);
      }
    }
    if (n.type === "Property" && !n.computed && n.key.type === "Identifier" && /^(table|ftsTable|tableName)$/.test(n.key.name) && isStrLit(n.value)) (props[n.key.name] ??= []).push(n.value.value);
    if (n.type === "CallExpression") { const cn = calleeName(n.callee); if (cn) { if (!calls.has(cn)) calls.set(cn, []); calls.get(cn).push(n.arguments); } }
    if (isStrLit(n) && /^[A-Za-z_][A-Za-z0-9_]*$/.test(n.value)) (bare[n.value] ??= []).push(n.loc.start.line);
    if (isStringy(n) && !consumed.has(n)) {
      const exprs = [];
      const text = flatten(n, exprs);
      if (text.length > 200000) embedded.push({ line: n.loc.start.line, len: text.length }); // embedded program text, not SQL of this module
      else if (/[A-Z]{4}/.test(text)) {
        // what is this literal passed to? (callee text, for the report on helpers)
        let callee = null;
        if (parent && parent.type === "CallExpression" && parent.arguments.includes(n)) callee = code.slice(parent.callee.start, parent.callee.end);
        if (parent && parent.type === "TaggedTemplateExpression") callee = code.slice(parent.tag.start, parent.tag.end);
        lits.push({ line: n.loc.start.line, text, callee,
          exprs: exprs.map((e) => ({ src: code.slice(e.start, e.end).slice(0, 120), ident: e.type === "Identifier" ? e.name : null, memberProp: e.type === "MemberExpression" && !e.computed && e.property.type === "Identifier" ? e.property.name : null, inner: innerStrings(e, []),
            local: e.type === "Identifier" ? localCandidates(e.name) : null })) });
      }
    }
    stack.push(n);
    for (const k in n) { if (k === "loc" || k === "type") continue; const v = n[k]; if (v && typeof v === "object") visit(v, n); }
    stack.pop();
  }
  visit(ast, null);
  const strs = (node) => { // strings a node can evaluate to, following one level of named constants
    const out = innerStrings(node, []);
    (function ids(x) { if (!x || typeof x !== "object") return; if (Array.isArray(x)) return x.forEach(ids);
      if (x.type === "Identifier") { if (arrays.has(x.name)) out.push(...arrays.get(x.name)); if (consts.get(x.name)) out.push(consts.get(x.name)); out.push("\u0002" + x.name); }
      for (const k in x) if (k !== "loc" && k !== "type" && x[k] && typeof x[k] === "object") ids(x[k]); })(node);
    return out;
  };
  for (const l of lits) for (const e of l.exprs) {
    e.constVal = e.ident && consts.get(e.ident) ? consts.get(e.ident) : null;
    e.frag = e.ident && frags.has(e.ident) ? frags.get(e.ident) : null;
    e.arr = e.ident && arrays.has(e.ident) ? arrays.get(e.ident).slice(0, 50) : null;
    if (!e.local) continue;
    let nodes = e.local.nodes || [];
    if (e.local.fname) nodes = (calls.get(e.local.fname) || []).map((args) => args[e.local.idx]).filter(Boolean);
    const all = nodes.flatMap(strs);
    e.local = { via: e.local.via, sites: nodes.length, strings: [...new Set(all.filter((x) => x[0] !== "\u0002"))], idents: [...new Set(all.filter((x) => x[0] === "\u0002").map((x) => x.slice(1)))] };
  }
  const arrOut = Object.fromEntries([...arrays].filter(([, v]) => v.length <= 400));
  return { parseFail: false, lits, embedded, props, arrays: arrOut, bare, consts: Object.fromEntries([...consts].filter(([, v]) => v && /^[A-Za-z_][A-Za-z0-9_]*$/.test(v))) };
}

// ---------- SQL scanning ----------
const NAME = String.raw`(?:"[^"]+"|\[[^\]]+\]|\x01\d+\x01|[A-Za-z_][A-Za-z0-9_]*)`;
const QNAME = String.raw`(?:(?:main|temp)\s*\.\s*)?(${NAME})`;
const unq = (s) => s.replace(/^["\[]|["\]]$/g, "");
const KW = new Set("SELECT WHERE SET ON USING AS LEFT RIGHT INNER OUTER CROSS NATURAL JOIN GROUP ORDER LIMIT HAVING UNION EXCEPT INTERSECT VALUES DEFAULT RETURNING INDEXED NOT WINDOW FULL AND OR OF WHEN THEN ELSE END IF TABLE INTO FROM".split(" "));

function scan(text0) {
  // blank out SQL comments, keeping offsets
  const text = text0.replace(/--[^\n]*/g, (c) => " ".repeat(c.length)).replace(/\/\*[\s\S]*?\*\//g, (c) => " ".repeat(c.length));
  const out = { creates: [], indexes: [], refs: [], dynamic: [], ctes: new Set() };
  let m;
  // CTE names (excluded from table references)
  const cteRe = new RegExp(String.raw`(?:\bWITH\s+(?:RECURSIVE\s+)?|,\s*)([A-Za-z_][A-Za-z0-9_]*)\s*(?:\([^()]*\)\s*)?AS\s+(?:NOT\s+MATERIALIZED\s+|MATERIALIZED\s+)?\(`, "g");
  while ((m = cteRe.exec(text))) out.ctes.add(m[1]);
  const push = (kind, raw, pos) => {
    const ph = /^\x01(\d+)\x01$/.exec(raw);
    if (ph) out.dynamic.push({ kind, expr: +ph[1], pos });
    else out.refs.push({ kind, table: unq(raw), pos });
  };
  // CREATE TABLE / VIRTUAL TABLE
  const cr = new RegExp(String.raw`\bCREATE\s+(TEMP\s+|TEMPORARY\s+)?(VIRTUAL\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?${QNAME}(\s+USING\s+(\w+))?`, "g");
  while ((m = cr.exec(text))) {
    const ph = /^\x01(\d+)\x01$/.exec(m[3]);
    if (ph) out.dynamic.push({ kind: "create", expr: +ph[1], pos: m.index });
    else out.creates.push({ table: unq(m[3]), virtual: !!m[2], temp: !!m[1], using: m[5] || null, pos: m.index });
  }
  const ci = new RegExp(String.raw`\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?${QNAME}\s+ON\s+${QNAME}`, "g");
  while ((m = ci.exec(text))) {
    out.indexes.push({ index: unq(m[1]), pos: m.index });
    push("index", m[2], m.index);
  }
  const tv = new RegExp(String.raw`\bCREATE\s+(?:TEMP\s+|TEMPORARY\s+)?(TRIGGER|VIEW)\s+(?:IF\s+NOT\s+EXISTS\s+)?${QNAME}`, "g");
  while ((m = tv.exec(text))) out.indexes.push({ index: unq(m[2]), what: m[1].toLowerCase(), pos: m.index });
  const trig = new RegExp(String.raw`\b(?:INSERT|DELETE|UPDATE(?:\s+OF\s+[\w,\s]+?)?)\s+ON\s+${QNAME}`, "g");
  while ((m = trig.exec(text))) push("trigger", m[1], m.index);
  const ad = new RegExp(String.raw`\b(ALTER|DROP)\s+TABLE\s+(?:IF\s+EXISTS\s+)?${QNAME}(?:\s+RENAME\s+TO\s+${QNAME})?`, "g");
  while ((m = ad.exec(text))) {
    push(m[1] === "ALTER" ? "alter" : "drop", m[2], m.index);
    if (m[3]) { const ph = /^\x01/.test(m[3]); if (!ph) out.creates.push({ table: unq(m[3]), renamedFrom: unq(m[2]), pos: m.index }); }
  }
  const pr = new RegExp(String.raw`\b(?:PRAGMA\s+(?:table_info|table_xinfo|index_list|foreign_key_list)\s*\(\s*|pragma_table_info\s*\(\s*')${QNAME}`, "gi");
  while ((m = pr.exec(text))) push("pragma", m[1], m.index);
  // INTO
  const into = new RegExp(String.raw`\b(?:INSERT(?:\s+OR\s+\w+)?|REPLACE)\s+INTO\s+${QNAME}`, "g");
  while ((m = into.exec(text))) push("insert", m[1], m.index);
  const intoEnd = /\b(?:INSERT(?:\s+OR\s+\w+)?|REPLACE)\s+INTO\s*$/.exec(text);
  if (intoEnd) out.dynamic.push({ kind: "insert", expr: -1, pos: intoEnd.index });
  // UPDATE
  const up = new RegExp(String.raw`\bUPDATE\s+(?:OR\s+\w+\s+)?${QNAME}(?=\s+(?:AS\s+\w+\s+|\w+\s+)?SET\b)`, "g");
  while ((m = up.exec(text))) { if (!KW.has(m[1])) push("update", m[1], m.index); }
  // FROM lists and JOIN
  const fj = /\b(FROM|JOIN)\b/g;
  const item = new RegExp(String.raw`^\s*${QNAME}(\s*\()?`);
  const alias = new RegExp(String.raw`^(?:\s+AS\s+${NAME}|\s+(?!(?:WHERE|ON|USING|LEFT|RIGHT|INNER|OUTER|CROSS|NATURAL|JOIN|GROUP|ORDER|LIMIT|HAVING|UNION|EXCEPT|INTERSECT|SET|INDEXED|NOT|WINDOW|FULL|RETURNING|AND|OR|VALUES|SELECT)\b)[A-Za-z_][A-Za-z0-9_]*)`);
  while ((m = fj.exec(text))) {
    const before = text.slice(Math.max(0, m.index - 24), m.index);
    if (m[1] === "FROM" && /\bDISTINCT\s+$/.test(before) && /\bIS\s+(NOT\s+)?DISTINCT\s+$/.test(before)) continue;
    const isDelete = m[1] === "FROM" && /\bDELETE\s+$/.test(before);
    const kind = m[1] === "JOIN" ? "join" : isDelete ? "delete" : "from";
    let rest = text.slice(m.index + m[1].length);
    let consumedLen = 0, first = true;
    if (/^\s*$/.test(rest)) { out.dynamic.push({ kind, expr: -1, pos: m.index }); continue; } // literal ends at the keyword: name concatenated at run time
    for (;;) {
      const im = item.exec(rest);
      if (!im) break; // "(" subquery or not a name
      if (im[2]) { // name( -> table-valued function such as json_each(...)
        break;
      }
      const raw = im[1];
      if (!/^\x01/.test(raw) && KW.has(raw.toUpperCase()) && raw === raw.toUpperCase()) break;
      push(kind, raw, m.index);
      rest = rest.slice(im[0].length);
      const am = alias.exec(rest);
      if (am) rest = rest.slice(am[0].length);
      if (kind !== "from") break;
      const cm = /^\s*,/.exec(rest);
      if (!cm) break;
      rest = rest.slice(cm[0].length); first = false;
    }
  }
  return out;
}

// ---------- run ----------
const perFile = [];
const embeddedAll = [];
const bareByFile = {}, constsByFile = {}, arraysByFile = {}, propsByFile = {};
let parseFails = [];
for (const f of src) {
  const r = collectFile(f);
  if (r.parseFail) { parseFails.push(f); continue; }
  const mod = ownerOf(f);
  if (r.embedded.length) embeddedAll.push({ file: f, embedded: r.embedded });
  bareByFile[f] = r.bare; arraysByFile[f] = r.arrays; propsByFile[f] = r.props; constsByFile[f] = r.consts;
  for (const l of r.lits) {
    if (!/\b(FROM|JOIN|INTO|UPDATE|TABLE|INDEX|PRAGMA|TRIGGER|VIEW)\b/i.test(l.text)) continue;
    const s = scan(l.text);
    if (!s.creates.length && !s.indexes.length && !s.refs.length && !s.dynamic.length) continue;
    perFile.push({ file: f, module: mod, line: l.line, callee: l.callee, text: l.text.length > 4000 ? l.text.slice(0, 4000) : l.text, fullLen: l.text.length,
      exprs: l.exprs, creates: s.creates, indexes: s.indexes, refs: s.refs, dynamic: s.dynamic, ctes: [...s.ctes] });
  }
}
fs.writeFileSync(path.join(OUT, "raw.json"), JSON.stringify({ propsByFile, arraysByFile, embeddedAll, fileModule: Object.fromEntries(src.map((f) => [f, ownerOf(f)])), bareByFile, constsByFile, srcCount: src.length, skipped, parseFails, unownedFiles: src.filter((f) => !ownerOf(f)), stmts: perFile }));
console.log("source files", src.length, "skipped", skipped, "parse failures", parseFails.length, "literals with SQL table syntax", perFile.length);
