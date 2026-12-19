"use strict";

/* Pulls named functions and vars out of a page's inline scripts so the
 * tests can run them without a browser. */

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function scripts(file) {
  const html = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
}

function grab(src, name) {
  const start = src.indexOf("function " + name + "(");
  if (start === -1) throw new Error("no function " + name);
  let depth = 0;
  for (let i = src.indexOf("{", start); i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error("unclosed function " + name);
}

function grabVar(src, name) {
  const m = src.match(new RegExp("var " + name + " = ([^;]+);"));
  if (!m) throw new Error("no var " + name);
  return "var " + name + " = " + m[1] + ";";
}

/* Returns a context holding the named functions and vars. */
function load(file, fns, vars = []) {
  const src = scripts(file);
  const code = vars.map((v) => grabVar(src, v)).join("\n") + "\n" + fns.map((f) => grab(src, f)).join("\n");
  const ctx = vm.createContext({ TextEncoder, TextDecoder, btoa, atob, location: { href: "https://example.test/p.html" } });
  vm.runInContext(code, ctx);
  return ctx;
}

module.exports = { load, scripts };
