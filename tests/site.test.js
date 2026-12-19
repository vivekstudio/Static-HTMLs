"use strict";

/* Checks on the site as a whole: the shared link list, and every page in
 * the repo being a working, self-contained single file. */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const S = require("../static-serves.js");

const ROOT = path.join(__dirname, "..");
const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html")).sort();
const linksData = JSON.parse(fs.readFileSync(path.join(ROOT, "links.json"), "utf8"));
const links = S.normalise(linksData);

function internalTarget(url) {
  const u = url.trim().split("#")[0].split("?")[0];
  if (!u) return null;
  return u.replace(/^\.\//, "").replace(/^\//, "");
}

test("links.json is in the same format Download JSON writes", () => {
  assert.equal(linksData.version, 1);
  assert.ok(Array.isArray(linksData.links));
  assert.deepEqual(S.exportData(links), linksData);
});

test("every link in links.json has a name and a usable address", () => {
  for (const l of links) {
    assert.ok(l.name.trim(), "a link has no name");
    const usable = l.url.trim() === "#" || S.href(l.url) !== "#";
    assert.ok(usable, `${l.name} has no usable address`);
  }
});

test("every internal link in links.json points at a file in the repo", () => {
  for (const l of links) {
    if (!S.isInternal(l.url)) continue;
    const target = internalTarget(l.url);
    if (!target) continue;
    assert.ok(fs.existsSync(path.join(ROOT, target)), `${l.name} points at missing ${l.url}`);
  }
});

test("every page except index.html is listed in links.json", () => {
  const listed = new Set(links.filter((l) => S.isInternal(l.url)).map((l) => internalTarget(l.url)));
  test("the offline cache lists files that exist, every page included", () => {
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const list = JSON.parse(sw.match(/var FILES = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
  for (const f of list) {
    if (f === "./") continue;
    assert.ok(fs.existsSync(path.join(ROOT, f.replace(/^\.\//, ""))), `sw.js caches missing ${f}`);
  }
  for (const page of pages) assert.ok(list.includes("./" + page), `sw.js doesn't cache ${page}`);
  assert.ok(list.includes("./links.json"));
  assert.ok(list.includes("./static-serves.js"));
});

for (const page of pages) {
    if (page === "index.html") continue;
    assert.ok(listed.has(page), `${page} is not in links.json`);
  }
});

test("the built-in fallback matches links.json", () => {
  assert.deepEqual(S.fallback(), links);
});

test("the offline cache lists files that exist, every page included", () => {
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const list = JSON.parse(sw.match(/var FILES = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
  for (const f of list) {
    if (f === "./") continue;
    assert.ok(fs.existsSync(path.join(ROOT, f.replace(/^\.\//, ""))), `sw.js caches missing ${f}`);
  }
  for (const page of pages) assert.ok(list.includes("./" + page), `sw.js doesn't cache ${page}`);
  assert.ok(list.includes("./links.json"));
  assert.ok(list.includes("./static-serves.js"));
});

for (const page of pages) {
  const html = fs.readFileSync(path.join(ROOT, page), "utf8");

  test(`${page} has a title, a viewport and a language`, () => {
    assert.match(html, /<!DOCTYPE html>/i);
    assert.match(html, /<html[^>]*\slang="[a-z-]+"/i);
    assert.match(html, /<title>[^<]+<\/title>/i);
    assert.match(html, /<meta[^>]+name="viewport"/i);
  });

  test(`${page} loads nothing from other sites`, () => {
    const external = html.match(/<(script|link|img|iframe)[^>]+(src|href)="(https?:)?\/\/[^"]+"/gi) || [];
    assert.deepEqual(external, []);
  });

  test(`${page} only loads local files that exist`, () => {
    const refs = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"#:]+)"/gi)].map((m) => m[1]);
    for (const ref of refs) {
      assert.ok(fs.existsSync(path.join(ROOT, ref.replace(/^\.?\//, ""))), `${page} loads missing ${ref}`);
    }
  });
}
