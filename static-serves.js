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

  /* Search: does a link match what was typed? Name, description and
   * address all count, case-insensitively, every word anywhere. */
  function matches(link, query) {
    var words = String(query || "").toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    var hay = (link.name + " " + link.note + " " + link.url + " " + link.group).toLowerCase();
    return words.every(function (w) { return hay.indexOf(w) !== -1; });
  }

  function filterLinks(links, query) {
    return links.filter(function (l) { return matches(l, query); });
  }

  /* The file an internal link points at, relative to the site, or null when
   * there is nothing to check (#, external, empty). */
  function pagePath(url) {
    var u = String(url || "").trim();
    if (!u || u.charAt(0) === "#" || !isInternal(u)) return null;
    u = u.split("#")[0].split("?")[0];
    if (!u || u === "/" || u === "./") return null;
    return u;
  }

  /* Checks an address as it is typed. Returns { ok, text }. Whether an
   * internal page exists is checked separately, by the page. */
  function checkAddress(url) {
    var u = String(url || "").trim();
    if (!u) return { ok: false, text: "Add an address so the tile has somewhere to go." };
    if (/\s/.test(u)) return { ok: false, text: "Addresses can\u2019t have spaces. Check \u201c" + u + "\u201d." };
    if (BLOCKED_SCHEME.test(u.replace(/[\s\u0000-\u001f]/g, ""))) {
      return { ok: false, text: "Script and data links aren\u2019t allowed, so this tile won\u2019t open." };
    }
    if (u === "#") return { ok: true, text: "Links to this page" };
    if (u.charAt(0) === "#") return { ok: true, text: "Jumps to a spot on this page" };
    if (isInternal(u)) return { ok: true, text: "Page in this site" };
    if (!SCHEME.test(u) && u.indexOf(".") === -1) {
      return { ok: false, text: "This doesn\u2019t look like an address. Internal pages start with ./ or /." };
    }
    return { ok: true, text: "Opens " + label(u) };
  }

  /* Moves one item in a list, returning a new list. */
  function move(list, from, to) {
    var out = list.slice();
    if (from < 0 || from >= out.length) return out;
    to = Math.max(0, Math.min(out.length - 1, to));
    out.splice(to, 0, out.splice(from, 1)[0]);
    return out;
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
    matches: matches,
    filterLinks: filterLinks,
    pagePath: pagePath,
    checkAddress: checkAddress,
    move: move,
    exportData: exportData
  };
});
