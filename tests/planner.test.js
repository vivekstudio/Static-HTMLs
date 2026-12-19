"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { load } = require("./helpers.js");

const FILE = "vic-fhb-calculator.html";
const P = load(FILE,
  ["money", "money2", "generalDuty", "pprDuty", "dutyFor", "bandLine",
   "ratesAreOld", "problem", "toB64Url", "fromB64Url"],
  ["RATES_AS_AT", "HASH"]);

const round = (n) => Math.round(n);

test("general duty matches worked examples at each band", () => {
  assert.equal(round(P.generalDuty(0)), 0);
  assert.equal(round(P.generalDuty(20000)), 280);          // 1.4%
  assert.equal(round(P.generalDuty(100000)), 2150);        // $350 + 2.4% over $25,000
  assert.equal(round(P.generalDuty(500000)), 25070);       // $2,870 + 6% over $130,000
  assert.equal(round(P.generalDuty(820000)), 44270);
  assert.equal(round(P.generalDuty(1000000)), 55000);      // 5.5% of the whole value
  assert.equal(round(P.generalDuty(2500000)), 142500);     // $110,000 + 6.5% over $2m
});

test("first home buyers pay nothing up to $600,000", () => {
  assert.equal(P.dutyFor(600000, "fhb").duty, 0);
  assert.equal(P.dutyFor(420000, "fhb").duty, 0);          // the page's land-only example
});

test("first home buyer concession slides between $600,000 and $750,000", () => {
  assert.equal(round(P.dutyFor(700000, "fhb").duty), 24713);   // the page's own example
  const full = P.generalDuty(675000);
  assert.equal(round(P.dutyFor(675000, "fhb").duty), round(full / 2));
  assert.equal(round(P.dutyFor(750000, "fhb").duty), round(P.generalDuty(750000)));
  assert.equal(P.dutyFor(800000, "fhb").band, "full");
});

test("owner-occupier rate applies only from $130,000 to $550,000", () => {
  assert.equal(round(P.dutyFor(500000, "ppr").duty), 21370);
  assert.equal(round(P.dutyFor(600000, "ppr").duty), round(P.generalDuty(600000)));
  assert.equal(round(P.dutyFor(500000, "inv").duty), 25070);
});

test("the rate date in the code matches the line shown in the header", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", FILE), "utf8");
  const shown = html.match(/current as at (\d{1,2} \w+ \d{4})/)[1];
  const d = new Date(P.RATES_AS_AT + "T00:00:00");
  const asText = d.getDate() + " " + d.toLocaleString("en-AU", { month: "long" }) + " " + d.getFullYear();
  assert.equal(asText, shown);
  assert.match(html, new RegExp('id="ratesAsAtText">' + shown + "<"));
});

test("the rate notice shows only once the rates are over a year old", () => {
  assert.equal(P.ratesAreOld("2026-07-10", new Date("2026-12-19T12:00:00")), false);
  assert.equal(P.ratesAreOld("2026-07-10", new Date("2027-07-09T12:00:00")), false);
  assert.equal(P.ratesAreOld("2026-07-10", new Date("2027-07-12T12:00:00")), true);
});

function input(value, attrs = {}) {
  return { value: String(value), min: "", max: "", step: "", id: "", validity: { badInput: false }, ...attrs };
}

test("number checks explain what's wrong instead of using 0", () => {
  const price = { id: "price", min: "0", step: "1000" };
  assert.equal(P.problem(input("680000", price)), "");
  assert.match(P.problem(input("-650000", price)), /can.t be negative/);
  assert.match(P.problem(input("", price)), /Enter the price/);
  assert.match(P.problem(input("", { ...price, validity: { badInput: true } })), /numbers only/);
  assert.match(P.problem(input("25000000", price)), /over \$20 million/);
  assert.match(P.problem(input("1", { id: "htbDep", min: "2", max: "100", step: "0.5" })), /lowest this takes is 2/);
  assert.match(P.problem(input("45", { id: "rtTerm", min: "1", max: "40", step: "1" })), /highest this takes is 40/);
  assert.match(P.problem(input("", { id: "misc", min: "0", step: "100" })), /^Enter a number/);
});

test("share links round-trip the figures, including non-English text", () => {
  const data = JSON.stringify({ format: "vic-fhb-planner", planner: { note: "Café – 100%" }, n: [1, 2.5] });
  const enc = P.toB64Url(data);
  assert.match(enc, /^[A-Za-z0-9_-]+$/);
  assert.equal(P.fromB64Url(enc), data);
  assert.equal(P.HASH, "figures=");
});
