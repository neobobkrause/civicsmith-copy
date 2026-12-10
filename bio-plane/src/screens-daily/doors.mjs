/* The doors from Home and the queue to Held captures and the Inbox (screens-daily R65; C13, C14, C15; DEC-374), a screen part
   (interface-shell R21, K3002) handed to both as `view.parts.doors`. `reads()` answers the two reads a screen adds to its own
   (`heldcaptures`, `inbox`); `draw(cs, view, screen)` answers the doors' HTML for `screen` ("home" or "queue"): a door to `held`
   with the number held, when `heldcaptures` answers any (`act.release.label.<screen>`, the registry's "Vouch for photos"), and a
   door to `inbox` with the number of knocks still new. Neither is drawn at zero; a failed read is drawn failed in the door's place,
   never as none. On Home and the queue, one status line (`screen.home.waiting.counts`) says both numbers, a zero as 0, whenever either door is
   drawn and both reads answered. Self-contained: it refers only to its parameters. */

export function doors() {
  /**
   * @param {string} key the list's member in the answer, written out
   * @param [keep] which of its rows count; absent, every one
   */
  const none = function (key, keep) {
    return function (v) { return !v || !Array.isArray(v[key]) || v[key].filter(keep || function () { return true; }).length === 0; };
  };
  // The reads: the held captures and the knocks (`inbox`). C14 (P2.3): the held captures are one picker read, one limit of 500, that serves these
  // doors (every row counts) and the vouch to-dos (`todos.mjs` keeps her own rows), so a screen makes one request for them.
  const reads = function () {
    return {
      held: { op: "heldcaptures", query: { limit: "500", fields: "picker" }, empty: none("held") },
      inbox: { op: "inbox", query: { limit: "200" }, empty: none("inbox", function (k) { return k && k.status === "new"; }) },
    };
  };
  /** @param {string} screen "home" or "queue" */
  const draw = function (cs, view, screen) {
    const rows = [];
    /**
     * @param {string} href the screen it opens
     * @param {string} label its label, a word key
     * @param {string} name what it counts, a word key, or "" for none
     * @param {number} n how many
     * @param {string} icon its icon, written out
     */
    const door = function (data, href, label, name, n, icon) {
      rows.push(cs.row(cs.icon(icon), '<a class="cs-btn" data-tone="quiet" data-nav href="' + href + '"><b>' + cs.w(label) + "</b></a> "
        + '<span class="meta"><b>' + cs.esc(String(n)) + "</b>" + (name ? " " + cs.w(name) : "") + "</span>", "", ""));
    };
    const held = view.data.held;
    const inbox = view.data.inbox;
    /**
     * @param {string} key the list's member in the answer, written out
     * @param [keep] which of its rows count; absent, every one
     */
    const count = function (v, key, keep) {
      return v && v.state === "ok" && v.value && Array.isArray(v.value[key]) ? v.value[key].filter(keep || function () { return true; }).length : v && v.state === "empty" ? 0 : null;
    };
    const nHeld = count(held, "held");
    const nNew = count(inbox, "inbox", function (k) { return k && k.status === "new"; });
    if (held && held.state === "failed") rows.push(cs.state("held", null));
    else if (held && held.state === "ok" && held.value && Array.isArray(held.value.held) && held.value.held.length) {
      door(held, "/app/held", "act.release.label." + screen, "screen.held.name", held.value.held.length, "hold");
    }
    if (inbox && inbox.state === "failed") rows.push(cs.state("inbox", null));
    else if (inbox && inbox.state === "ok" && inbox.value && Array.isArray(inbox.value.inbox)) {
      const fresh = inbox.value.inbox.filter(function (k) { return k && k.status === "new"; }).length;
      if (fresh) door(inbox, "/app/inbox", "screen.inbox.name", "", fresh, "capture");
    }
    // The status line (Home and the queue, R95): both counts, a zero shown as 0, drawn only when something waits and both reads answered, so
    // the doors' numbers are told apart from the queue's own items.
    const line = (screen === "home" || screen === "queue") && nHeld !== null && nNew !== null && (nHeld || nNew)
      ? '<p class="' + (screen === "home" ? "mk-sub" : "mk-small") + '">' + cs.w("screen.home.waiting.counts", { held: String(nHeld), inbox: String(nNew) }) + "</p>" : "";
    // G20 (S11): the held captures are one bounded read (500); when more are waiting than it holds, the door's number is the count shown and says so
    // (a held row's nearest stand-in: Held's own "more are waiting than are shown").
    const cut = held && held.state === "ok" && held.value && held.value.truncated === true && Array.isArray(held.value.held)
      ? '<p class="mk-small">' + cs.w("screen.held.more", { count: String(held.value.held.length) }) + "</p>" : "";
    return rows.length ? line + cs.sheet(rows.join("")) + cut : "";
  };
  return { reads: reads, draw: draw };
}
