/* static serves: the pure helpers behind index.html.
 *
 * Loaded by index.html in the browser (as window.StaticServes) and by the
 * tests in Node (as a CommonJS module). No dependencies, no DOM access.
 */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.StaticServes = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var STORAGE_KEY = "static-serves.v1";
  var LINKS_FILE = "links.json";
  var DEFAULT_GROUP = "Links";

  /* Used only when links.json can't be fetched (for example when index.html
   * is opened straight from disk). Keep it in step with links.json; a test
   * checks that the two match. */
  var FALLBACK_LINKS = [
    { name: "Self", note: "This page.", url: "#", group: "Links", newTab: false },
    { name: "FHB Planner", note: "Victorian first home buyer planner", url: "./vic-fhb-calculator.html", group: "Links", newTab: false }
  ];

  /* Pages that moved. A link saved in a browser under the old address is
   * pointed at the new one when it loads. */
  var MOVED = {
    "/vic-duty-htb-calculator.html": "./vic-fhb-calculator.html"
  };

  function clean(item) {
    item = item || {};
    var url = String(item.url || "");
    if (Object.prototype.hasOwnProperty.call(MOVED, url.trim())) url = MOVED[url.trim()];
    return {
      name:   String(item.name || ""),
      note:   String(item.note || ""),
      url:    url,
      group:  String(item.group || DEFAULT_GROUP),
      newTab: item.newTab === true
    };
  }

  /* Accepts either a bare array of links or { version, links: [...] },
   * which is what "Download JSON" writes and what links.json holds. */
  function normalise(data) {
    var list = Array.isArray(data) ? data : (data && Array.isArray(data.links) ? data.links : null);
    if (!list) throw new Error("no links array");
    return list.map(clean);
  }

  function fallback() {
    return FALLBACK_LINKS.map(clean);
  }

  function isInternal(url) {
    var u = String(url || "").trim();
    return u.charAt(0) === "/" || u.charAt(0) === "#" ||
           u.indexOf("./") === 0 || u.indexOf("../") === 0;
  }

  var SCHEME = /^[a-z][a-z0-9+.-]*:/i;
  var BLOCKED_SCHEME = /^(javascript|data|vbscript):/i;

  /* Turns what was typed into something safe to put in an href. */
  function href(url) {
    var u = String(url || "").trim();
    if (!u) return "#";
    if (BLOCKED_SCHEME.test(u.replace(/[\s\u0000-\u001f]/g, ""))) return "#";
    if (isInternal(u) || SCHEME.test(u)) return u;
    return "https://" + u;
  }

  /* The short address shown under each tile. */
  function label(url) {
    var u = String(url || "").trim();
    if (!u) return "\u2014";
    if (isInternal(u)) return u;
    return u.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/\/$/, "");
  }

  /* Groups usable links by name, keeping the order each group first appears. */
  function group(links) {
    var order = [], byGroup = {};
    links.forEach(function (l) {
      if (!l.name.trim() && !l.url.trim()) return;
      var g = l.group.trim() || DEFAULT_GROUP;
      if (!byGroup[g]) { byGroup[g] = []; order.push(g); }
      byGroup[g].push(l);
    });
    return order.map(function (g) { return { name: g, links: byGroup[g] }; });
  }

  function exportData(links) {
    return { version: 1, links: links.map(clean) };
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    LINKS_FILE: LINKS_FILE,
    FALLBACK_LINKS: FALLBACK_LINKS,
    MOVED: MOVED,
    clean: clean,
    normalise: normalise,
    fallback: fallback,
    isInternal: isInternal,
    href: href,
    label: label,
    group: group,
    exportData: exportData
  };
});
