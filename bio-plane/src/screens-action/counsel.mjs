/* Brief counsel (registry screen `counsel`; screens-action R34; DEC-340, U366; K3935; `filings` R8, R9, R10). Projects ›
   <project> › Action › Brief counsel: a packet for the team's lawyer about one action, for a claim or for a defense, with the
   member's reason. It names counsel (required at tier 3 or when the tier is undetermined, optional at 1 or 2), draws each
   matter as the packet states it ("not determined" never stops the packet), adds for a defense the challenged statements, the
   pressure received and the defense deadlines, and marks every section "Prepared for review by …. Not legal advice. Not for
   filing." The packet is never offered for publication. The versions assembled for the action are listed from `filingsfor`
   (R60; `filings` R11, R13), newest first, each headed by its number, with who assembled it, when and for whom, its reason,
   what changed in the record since and each time it was saved as a file; each is read again exactly as it was made
   (`counselpacketread`) or saved as a file the record keeps (`counselpacketexport`). A version assembled with no counsel named
   is worded, and its sections marked, as for the team's own review (the UX lane's U16). The subject is the action. It holds no
   member-facing English (R19).
   Every function here is self-contained (interface-shell R21 (1)). */
import { readOnly } from "./send-steps.mjs";

export const counsel = Object.freeze({
  id: "counsel",

  place: function (view) {
    const rows = view.data.projects && view.data.projects.state === "ok" && view.data.projects.value && Array.isArray(view.data.projects.value.bundles)
      ? view.data.projects.value.bundles : [];
    const id = view.data.action && view.data.action.state === "ok" && view.data.action.value ? view.data.action.value.project : null;
    const hit = id ? rows.find(function (b) { return b.bundle_id === id; }) : null;
    if (hit) return { project: { id: id, title: hit.title || id } };
    return {};
  },

  reads: function (view) {
    return {
      action: { op: "action", query: { id: view.subject }, subject: true },
      projects: { op: "list", query: { type: "project", limit: "500" } },
      // R60: the packets assembled for this action, each version with who assembled it and each time it was saved as a file
      // (filings R13); an action with none still draws the section, so the read is never "empty"
      filings: { op: "filingsfor", query: { action: view.subject }, empty: function () { return false; } },
    };
  },

  parts: {
    readOnly: readOnly,
    // R34: counsel is required at tier 3 or undetermined, optional at 1 or 2
    required: function (a) { return !(Number(a.risk_tier) === 1 || Number(a.risk_tier) === 2); },
    // R60: the packet versions `filingsfor` lists for the action, newest first (by when each was assembled, then by number)
    versionsOf: function (f) {
      const list = f && Array.isArray(f.packets) ? f.packets.filter(function (p) { return p && typeof p.packet === "string" && p.packet; }) : [];
      return list.slice().sort(function (a, b) {
        const at = String(b.at || "").localeCompare(String(a.at || ""));
        return at !== 0 ? at : Number(b.version || 0) - Number(a.version || 0);
      });
    },
    // R60: the counsel a version or a saving names, as `{name, organisation}`; null where it names none
    counselOf: function (p) {
      const c = p && p.counsel && typeof p.counsel === "object" ? p.counsel : null;
      return c && typeof c.name === "string" && c.name.trim() ? { name: c.name.trim(), organisation: typeof c.organisation === "string" ? c.organisation.trim() : "" } : null;
    },
    // R60 (U16): each cause filings R12 flags on a version (`basis_changed.causes`), as the key of its words and their fills; a
    // cause of a kind not named here, or missing what its words name, is not one the record states and is left out
    causesOf: function (p) {
      const causes = p && p.basis_changed && Array.isArray(p.basis_changed.causes) ? p.basis_changed.causes : [];
      /** @param {unknown} v a fill, as the record holds it */
      const fillOf = function (v) { return typeof v === "string" && v ? v : typeof v === "number" && isFinite(v) ? String(v) : ""; };
      /** @type {{ key: string, vars: { [name: string]: string } }[]} */
      const out = [];
      causes.forEach(function (x) {
        if (!x || typeof x !== "object") return;
        const det = fillOf(x.determination), finding = fillOf(x.finding), later = fillOf(x.later), standard = fillOf(x.standard);
        if (x.cause === "determination_superseded" && det) out.push({ key: "filings.determination_superseded", vars: { determination: det, then: "" } });
        else if (x.cause === "determination_flagged" && det) out.push({ key: "filings.determination_flagged", vars: { determination: det } });
        else if (x.cause === "finding_later_edition" && finding && later) out.push({ key: "filings.finding_later_edition", vars: { finding: finding, later: later } });
        else if (x.cause === "standard_superseded" && standard) out.push({ key: "filings.standard_superseded", vars: { standard: standard } });
      });
      return out;
    },
    // the matters as the packet states them: each fact with whether a determination holds it
    mattersOf: function (packet) {
      const s = packet && packet.sections && packet.sections.facts ? packet.sections.facts : null;
      return s && Array.isArray(s.items) ? s.items : [];
    },
  },

  render: function (cs, view) {
    const P = view.parts;
    const head = P.readOnly(cs, "screen.counsel.name") + cs.title(null) + '<p class="mk-sub">' + cs.w("screen.counsel.sub") + "</p>";
    /** @param {string} k a word key, written out */
    const twoHelp = function (k) { return '<p class="mk-small">' + cs.w(k) + "</p>"; };
    // R60 (C8; filings R11, R13): the versions assembled for this action, newest first. A version read is drawn in its place, its
    // sections as the record made them; a version saved is handed to the browser by the kit's save control.
    const made = cs.state("filings", function (f) {
      const shown = view.ui.shown || null, saved = view.ui.saved || null;
      /** @param {unknown} who a member's id, as the record stamps it */
      const nameOf = function (who) { return cs.memberName(String(who || "").replace(/^member:/, "")); };
      const blocks = P.versionsOf(f).map(function (p) {
        const c = P.counselOf(p);
        const n = String(p.version);
        /** @param {{ packet?: unknown, version?: unknown } | null} x what was read or saved */
        const here = function (x) { return !!x && x.packet === p.packet && Number(x.version) === Number(p.version); };
        // each version is headed "Version {n}"; the packet's machine reference is never drawn (U16 (1))
        const label = cs.w("screen.counsel.made.version", { n: n });
        // who assembled it, when and for whom; with no counsel named, for the team's own review (U16 (2); filings R8, R10)
        const when = { html: cs.date(p.at) };
        const by = c ? (c.organisation ? cs.w("screen.counsel.made.by", { who: nameOf(p.assembled_by), date: when, counsel: c.name, organization: c.organisation })
          : cs.w("screen.counsel.made.by.noorg", { who: nameOf(p.assembled_by), date: when, counsel: c.name }))
          : cs.w("screen.counsel.made.by.nocounsel", { who: nameOf(p.assembled_by), date: when });
        const reason = typeof p.reason === "string" && p.reason.trim() ? '<p class="mk-small"><span class="rec">' + cs.esc(p.reason.trim()) + "</span></p>" : "";
        // where the record changed since: every cause in its own words, joined by "; " (U16 (3)); a cause withheld from the
        // viewer (filings R27) is absent from the answer, so nothing is said of it
        const said = P.causesOf(p).map(function (x) { return cs.w(x.key, x.vars); });
        const changed = said.length ? '<p class="mk-note" data-changed>' + cs.w("screen.counsel.made.changed", { n: n, what: { html: said.join("; ") } }) + "</p>" : "";
        // each time it was saved as a file: who, when and for which counsel
        const exported = (Array.isArray(p.exports) ? p.exports : []).map(function (e) {
          const ec = P.counselOf(e);
          return '<p class="mk-small" data-exported>' + (ec ? cs.w("screen.counsel.made.exported", { who: nameOf(e.exported_by), date: { html: cs.date(e.at) }, counsel: ec.name })
            : cs.w("screen.counsel.made.exported.nocounsel", { who: nameOf(e.exported_by), date: { html: cs.date(e.at) } })) + "</p>";
        }).join("");
        const data = { packet: p.packet, version: n };
        const acts = '<div class="mk-acts">' + cs.act("counselpacketread", { data: data }) + cs.act("counselpacketexport", { data: data }) + "</div>";
        // the version as it was made: each section by its own title, marking and text, as the record states them
        const sections = here(shown) && shown.answer && shown.answer.sections && typeof shown.answer.sections === "object" ? shown.answer.sections : null;
        const read = sections ? '<details class="mk-details" open data-read><summary>' + label + "</summary>"
          + Object.keys(sections).map(function (k) {
            const s = sections[k] || {};
            return '<div class="cs-sheet" data-section="' + cs.esc(k) + '"><b class="mk-small">' + cs.esc(s.title || k) + "</b>"
              + (!c ? '<p class="mk-small">' + cs.w("filings.prepared_group_review") + "</p>" : s.marking ? '<p class="mk-small">' + cs.esc(s.marking) + "</p>" : "")
              + (typeof s.says === "string" && s.says ? '<p class="mk-small">' + cs.esc(s.says) + "</p>" : "")
              + (typeof s.text === "string" && s.text ? '<p class="mk-data">' + cs.esc(s.text) + "</p>" : "") + "</div>";
          }).join("")
          + '<p class="mk-note">' + (c ? cs.w("screen.counsel.sections.marking", { counsel: c.organisation ? c.name + ", " + c.organisation : c.name })
            : cs.w("filings.prepared_group_review")) + "</p></details>" : "";
        const file = here(saved) && typeof saved.text === "string" ? '<div class="mk-acts" role="status" data-saved>' + cs.save(saved.name, saved.text) + "</div>" : "";
        return '<div class="cs-sheet" data-packet-version="' + cs.esc(p.packet + "~" + n) + '"><p><b>' + label + '</b></p><p class="mk-small">' + by + "</p>"
          + reason + changed + exported + acts + read + file + "</div>";
      }).join("");
      return cs.sec("screen.counsel.made.head", '<p class="mk-small">' + cs.w("screen.counsel.made.lead") + "</p>" + blocks + '<p class="mk-note">' + cs.w("screen.counsel.export.note") + "</p>");
    });
    return head + cs.state("action", function (a) {
      const purpose = view.ui["choice:cp-purpose"] || "claim";
      const defence = purpose === "defence";
      const who = cs.sec("screen.counsel.who.heading", cs.field("cp-name", "screen.counsel.who.name") + cs.field("cp-org", "screen.counsel.who.org")
        + '<p class="mk-note">' + (P.required(a) ? cs.w("screen.counsel.who.required") : cs.w("screen.counsel.who.optional")) + "</p>"
        + cs.choice("cp-purpose", "screen.counsel.purpose.label", [["claim", "screen.counsel.purpose.claim"], ["defence", "screen.counsel.purpose.defense"]], { acts: {}, value: "claim" })
        + twoHelp("screen.counsel.purpose.help1") + twoHelp("screen.counsel.purpose.help2")
        + cs.field("cp-reason", "screen.counsel.reason.label", { rec: true, area: true, max: 2000, help: "screen.counsel.reason.help1" }) + twoHelp("screen.counsel.reason.help2"));
      // a defense names the statements it must answer, as the member made them and where
      const stmts = defence ? cs.sec("screen.counsel.chal.heading", '<p class="mk-small">' + cs.w("screen.counsel.chal.says") + "</p>"
        + cs.field("cp-chal-1", "screen.counsel.chal.text.label", { help: "screen.counsel.chal.text.help1" })) : "";
      const pk = view.ui.packet || null;
      const matters = P.mattersOf(pk);
      const mattersSec = cs.sec("screen.counsel.matters.heading", '<p class="mk-small">' + cs.w("screen.counsel.matters.each") + " " + cs.w("screen.counsel.matters.determined") + " "
        + cs.w("screen.counsel.matters.undetermined") + " " + cs.w("screen.counsel.matters.nothing") + "</p>"
        + (matters.length ? cs.sheet(matters.map(function (m) {
          const said = m.claim && (m.claim.conclusion || m.claim.question) ? m.claim.conclusion || m.claim.question : m.finding || "";
          return cs.row("", cs.esc(said) + '<span class="meta">' + (m.determined === false ? cs.w("screen.counsel.matters.undetermined") : cs.w("screen.counsel.matters.determined")) + "</span>", "", "");
        }).join("")) : "") + '<p class="mk-note">' + cs.w("screen.counsel.matters.other") + "</p>");
      // a defense adds the challenged statements, the pressure received and the defense deadlines, each dated only from a recorded start
      const sec = pk && pk.sections ? pk.sections : {};
      const itemsOf = function (s) { return s && Array.isArray(s.items) ? s.items : []; };
      const added = defence && pk ? cs.sec("screen.counsel.defense.heading", '<p class="mk-small">' + cs.w("screen.counsel.defense.challenged") + "</p>"
        + (itemsOf(sec.challenged).length ? cs.sheet(itemsOf(sec.challenged).map(function (c) {
          return cs.row("", cs.esc(c.statement || "") + '<span class="meta">' + cs.w("screen.counsel.defense.restson", { findings: String((c.findings || []).length), sources: String((c.sources || []).length) }) + "</span>", "", "");
        }).join("")) : "")
        + '<p class="mk-small">' + cs.w("screen.counsel.defense.pressure") + "</p>"
        + (itemsOf(sec.pressure).length ? cs.sheet(itemsOf(sec.pressure).map(function (x) {
          return cs.row("", cs.w("screen.counsel.defense.mark") + (x.at ? " · " + cs.date(x.at) : ""), "", "");
        }).join("")) : "")
        + '<p class="mk-small">' + cs.w("screen.counsel.defense.deadlines") + "</p>"
        + (itemsOf(sec.defence_deadlines).length ? cs.sheet(itemsOf(sec.defence_deadlines).map(function (d) {
          return cs.row("", cs.esc(d.rule || d.name || "") + '<span class="meta">' + (d.date ? cs.date(d.date) : cs.w("screen.counsel.defense.undetermined")) + "</span>", "", "");
        }).join("")) : "")) : "";
      const counselMatter = a.privileged || (pk && pk.privileged) ? cs.sec("screen.counsel.matter.heading", '<p class="mk-note">' + cs.w("screen.counsel.matter.seen") + " " + cs.w("screen.counsel.matter.hold") + "</p>") : "";
      const marked = pk ? cs.sec("screen.counsel.marked.heading", '<p class="mk-small">' + cs.esc(pk.marking && pk.marking.text ? pk.marking.text : typeof pk.marking === "string" ? pk.marking : "") + "</p>"
        + '<p class="mk-note">' + cs.w("screen.counsel.marked.every") + " " + cs.w("screen.counsel.marked.none") + "</p>") : "";
      return who + stmts + '<div class="mk-acts">' + cs.act("counselpacket", { tone: "primary" }) + "</div>" + (pk ? mattersSec + added + counselMatter + marked : "") + made;
    });
  },

  acts: [
    {
      // R34: "Assemble the packet, with a reason": for a claim or a defense; counsel named as the tier needs; the reason is kept
      // with this version; nothing is published or filed.
      op: "counselpacket", reasonField: "reason",
      send: function (view, el, cs) {
        const purpose = cs.value("cp-purpose") === "defence" ? "defence" : "claim";
        const reason = String(cs.value("cp-reason") || "").trim();
        const name = String(cs.value("cp-name") || "").trim(), org = String(cs.value("cp-org") || "").trim();
        const named = name || org ? { name: name, organisation: org } : null;
        // a defense names the statement it must answer, as the member made it
        const said = purpose === "defence" ? String(cs.value("cp-chal-1") || "").trim() : "";
        const body = named && said ? { action: view.subject, reason: reason, purpose: purpose, counsel: named, challenged: [{ statement: said }] }
          : named ? { action: view.subject, reason: reason, purpose: purpose, counsel: named }
            : said ? { action: view.subject, reason: reason, purpose: purpose, challenged: [{ statement: said }] }
              : { action: view.subject, reason: reason, purpose: purpose };
        return { body: body };
      },
      // R60: the new version is listed among those assembled
      rereads: ["filings"],
      done: function (view, answer, cs) { if (answer && answer.sections) cs.set("packet", answer); },
    },
    {
      // R60 (filings R11): "Read this version": that version exactly as it was made, drawn in its place; nothing changes
      op: "counselpacketread", rereads: [],
      send: function (view, el) {
        const packet = el.dataset.packet, version = el.dataset.version;
        if (!packet || !version) return null;
        view.ui.reading = { packet: packet, version: Number(version) };
        return { query: { id: packet, version: version } };
      },
      done: function (view, answer, cs) {
        const r = answer && answer.result !== undefined ? answer.result : answer;
        const at = view.ui.reading;
        if (r && r.ok !== false && at) cs.set("shown", { packet: at.packet, version: at.version, answer: r });
      },
    },
    {
      // R60 (filings R11, R22): "Save as a file": that version's bytes, marked on every page, handed to the member to save; the
      // record keeps who saved which version, when and for which counsel, so the list is read again and says so
      op: "counselpacketexport", rereads: ["filings"],
      send: function (view, el) {
        const packet = el.dataset.packet, version = el.dataset.version;
        if (!packet || !version) return null;
        return { body: { id: packet, version: Number(version) } };
      },
      done: function (view, answer, cs) {
        const r = answer && answer.result !== undefined ? answer.result : answer;
        if (r && r.ok !== false && typeof r.bytes === "string" && r.id)
          cs.set("saved", { packet: r.id, version: Number(r.version), name: r.id + "-" + String(r.version) + ".md", text: r.bytes });
      },
    },
  ],
});
