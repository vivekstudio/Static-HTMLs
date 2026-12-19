"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../static-serves.js");

test("clean fills in missing fields with safe defaults", () => {
  assert.deepEqual(S.clean({ name: "A" }), {
    name: "A", note: "", url: "", group: "Links", newTab: false
  });
  assert.deepEqual(S.clean(null), {
    name: "", note: "", url: "", group: "Links", newTab: false
  });
});

test("clean only treats a real true as newTab", () => {
  assert.equal(S.clean({ newTab: "true" }).newTab, false);
  assert.equal(S.clean({ newTab: 1 }).newTab, false);
  assert.equal(S.clean({ newTab: true }).newTab, true);
});

test("clean points moved pages at their new address", () => {
  assert.equal(S.clean({ url: "/vic-duty-htb-calculator.html" }).url, "./vic-fhb-calculator.html");
  assert.equal(S.clean({ url: " /vic-duty-htb-calculator.html " }).url, "./vic-fhb-calculator.html");
  assert.equal(S.clean({ url: "/other.html" }).url, "/other.html");
});

test("normalise accepts a bare array or an export object", () => {
  assert.equal(S.normalise([{ name: "A" }]).length, 1);
  assert.equal(S.normalise({ version: 1, links: [{ name: "A" }, { name: "B" }] }).length, 2);
});

test("normalise rejects data with no links array", () => {
  assert.throws(() => S.normalise({}), /no links array/);
  assert.throws(() => S.normalise(null), /no links array/);
  assert.throws(() => S.normalise({ links: "nope" }), /no links array/);
});

test("href keeps internal and schemed links as they are", () => {
  assert.equal(S.href("/abc.html"), "/abc.html");
  assert.equal(S.href("./abc.html"), "./abc.html");
  assert.equal(S.href("../abc.html"), "../abc.html");
  assert.equal(S.href("#"), "#");
  assert.equal(S.href("http://example.com"), "http://example.com");
  assert.equal(S.href("mailto:someone@example.com"), "mailto:someone@example.com");
});

test("href adds https to bare addresses and # to empty ones", () => {
  assert.equal(S.href("example.com/path"), "https://example.com/path");
  assert.equal(S.href("  example.com  "), "https://example.com");
  assert.equal(S.href(""), "#");
  assert.equal(S.href("   "), "#");
});

test("href refuses script and data links", () => {
  assert.equal(S.href("javascript:alert(1)"), "#");
  assert.equal(S.href("JavaScript:alert(1)"), "#");
  assert.equal(S.href("java\tscript:alert(1)"), "#");
  assert.equal(S.href(" data:text/html,hi"), "#");
  assert.equal(S.href("vbscript:x"), "#");
});

test("label shortens external addresses and keeps internal ones", () => {
  assert.equal(S.label("https://example.com/"), "example.com");
  assert.equal(S.label("http://example.com/a"), "example.com/a");
  assert.equal(S.label("/abc.html"), "/abc.html");
  assert.equal(S.label("./abc.html"), "./abc.html");
  assert.equal(S.label(""), "\u2014");
});

test("group keeps first-seen order and skips empty rows", () => {
  const links = S.normalise([
    { name: "A", url: "a.com", group: "Media" },
    { name: "", url: "", group: "Ghost" },
    { name: "B", url: "b.com", group: "Tools" },
    { name: "C", url: "c.com", group: "Media" },
    { name: "D", url: "d.com", group: "  " }
  ]);
  const groups = S.group(links);
  assert.deepEqual(groups.map((g) => g.name), ["Media", "Tools", "Links"]);
  assert.deepEqual(groups[0].links.map((l) => l.name), ["A", "C"]);
});

test("exportData round-trips through normalise", () => {
  const links = S.normalise([{ name: "A", url: "/a.html", group: "G", newTab: true }]);
  const data = JSON.parse(JSON.stringify(S.exportData(links)));
  assert.equal(data.version, 1);
  assert.deepEqual(S.normalise(data), links);
});

test("matches searches name, description, address and group, every word", () => {
  const l = S.clean({ name: "FHB Planner", note: "Victorian first home buyer planner", url: "./vic-fhb-calculator.html", group: "Tools" });
  assert.equal(S.matches(l, ""), true);
  assert.equal(S.matches(l, "planner"), true);
  assert.equal(S.matches(l, "FHB plan"), true);
  assert.equal(S.matches(l, "calculator"), true);
  assert.equal(S.matches(l, "tools"), true);
  assert.equal(S.matches(l, "planner jellyfin"), false);
  assert.equal(S.filterLinks([l, S.clean({ name: "Jellyfin" })], "jelly").length, 1);
});

test("pagePath returns only internal pages worth checking", () => {
  assert.equal(S.pagePath("./a.html#top"), "./a.html");
  assert.equal(S.pagePath("/b.html?x=1"), "/b.html");
  assert.equal(S.pagePath("#"), null);
  assert.equal(S.pagePath("#section"), null);
  assert.equal(S.pagePath("example.com"), null);
  assert.equal(S.pagePath("./"), null);
  assert.equal(S.pagePath(""), null);
});

test("checkAddress flags bad addresses as you type", () => {
  assert.equal(S.checkAddress("").ok, false);
  assert.match(S.checkAddress("media.example .com").text, /can.t have spaces/);
  assert.match(S.checkAddress("javascript:alert(1)").text, /aren.t allowed/);
  assert.equal(S.checkAddress("localhost").ok, false);
  assert.deepEqual(S.checkAddress("#"), { ok: true, text: "Links to this page" });
  assert.deepEqual(S.checkAddress("./a.html"), { ok: true, text: "Page in this site" });
  assert.deepEqual(S.checkAddress("https://example.com/"), { ok: true, text: "Opens example.com" });
  assert.equal(S.checkAddress("http://localhost:8096").ok, true);
});

test("move shifts one item and leaves the original list alone", () => {
  const list = ["a", "b", "c", "d"];
  assert.deepEqual(S.move(list, 0, 2), ["b", "c", "a", "d"]);
  assert.deepEqual(S.move(list, 3, 0), ["d", "a", "b", "c"]);
  assert.deepEqual(S.move(list, 1, 99), ["a", "c", "d", "b"]);
  assert.deepEqual(S.move(list, 9, 0), list);
  assert.deepEqual(list, ["a", "b", "c", "d"]);
});
