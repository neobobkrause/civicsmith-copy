/* A record's title as its document names it (screens-daily R26; K3254), a screen part (interface-shell R21, K3002) handed to
   `find-in` as `view.parts.frontTitle`. `frontTitle(image)` answers the `title` of the front matter of the `bundle.md` an
   `image` read answers, or the `objective` of a project started before its title was written (R25), else `null`: a record
   with no title is never named by its address. Self-contained: it refers only to its parameter. */

/**
 * @returns {string | null} the record's title, else `null`
 */
export function frontTitle(image) {
  const text = image && typeof image === "object" && typeof image["bundle.md"] === "string" ? image["bundle.md"] : "";
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  // The front matter is the pattern's one group, which always takes part in a match.
  const front = m ? m[1] : undefined;
  if (front === undefined) return null;
  /** @param {string} name the front-matter field, written out */
  const field = function (name) {
    const line = new RegExp("^" + name + ":[ \\t]*(.*)$", "m").exec(front);
    // The field's value is the pattern's one group, which always takes part in a match.
    const said = line ? line[1] : undefined;
    if (said === undefined) return null;
    const t = said.trim();
    /** @type {unknown} */
    let v = t;
    if (t.charAt(0) === '"') { try { v = JSON.parse(t); } catch (e) { v = t.replace(/^"|"$/g, ""); } }
    else if (t.charAt(0) === "'") v = t.replace(/^'|'$/g, "").replace(/''/g, "'");
    return typeof v === "string" && v.trim() ? v.trim() : null;
  };
  return field("title") || field("objective");
}
