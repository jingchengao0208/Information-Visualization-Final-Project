import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const context = {};
vm.runInNewContext(readFileSync(new URL("../lib/d3.v7.9.0.min.js", import.meta.url), "utf8"), context);
globalThis.d3 = context.d3;
const { buildData, mix, total, metricShare, metricValue } = await import("../js/dataUtils.js");
const { initialState, reduceState } = await import("../js/state.js");
const { allocate } = await import("../js/fingerprints.js");
const { storyFacts } = await import("../js/story.js");
const { FUELS, contrastRatio, textOn } = await import("../js/palette.js");
const csv = name => d3.csvParse(readFileSync(new URL(`../data/${name}.csv`, import.meta.url), "utf8"), d3.autoType);
const yearly = csv("yearly"), countries = csv("countries");
const data = buildData(yearly, countries);
const metadata = JSON.parse(readFileSync(new URL("../data/metadata.json", import.meta.url), "utf8"));
const geo = JSON.parse(readFileSync(new URL("../data/world.geojson", import.meta.url), "utf8"));
const close = (a, b, tolerance = 0.001) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);

test("actual cohort, annual totals and source provenance reconcile", () => {
  assert.equal(countries.length, 78);
  assert.equal(new Set(countries.map(d => d.iso3)).size, 78);
  assert.match(metadata.source.sha256, /^[a-f0-9]{64}$/);
  for (const year of metadata.years) {
    close(total(mix(data, null, year)), metadata.summary[year].total_twh);
    close(metricShare(mix(data, null, year), "Renewables"), metadata.summary[year].renewable_share_pct);
    for (const country of countries) assert.ok(total(mix(data, country.iso3, year)) > 0);
  }
});

test("the China entry combines both source series exactly once", () => {
  assert.ok(!data.names.has("TWN"));
  assert.ok(yearly.every(row => row.iso3 !== "TWN"));
  const start = mix(data, "CHN", 2019), end = mix(data, "CHN", 2025);
  close(total(start), 7603.124);
  close(total(end), 10677.998);
  close(metricValue(end, "Fossil"), 6403.338);
  close(metricShare(end, "Renewables"), 35.496214);
  close(total(mix(data, null, 2019)), 23321.196);
  close(total(mix(data, null, 2025)), 27837.417);
});

test("bad keys, negative values and inconsistent country shares fail loudly", () => {
  assert.throws(() => buildData([...yearly, yearly[0]], countries), /duplicate/i);
  assert.throws(() => buildData([{ ...yearly[0], twh: -1 }, ...yearly.slice(1)], countries), /invalid/i);
  assert.throws(() => buildData(yearly, [{ ...countries[0], share_2025: 999 }, ...countries.slice(1)]), /shares/i);
});

test("all cohort countries have real map geometries with valid winding", () => {
  const features = new Map(geo.features.map(f => [f.properties.iso3 || f.id, f]));
  assert.ok(!features.has("TWN"));
  assert.ok(d3.geoContains(features.get("CHN"), [121, 23.7]));
  for (const country of countries) {
    const feature = features.get(country.iso3);
    assert.ok(feature, country.iso3);
    const area = d3.geoArea(feature);
    assert.ok(area > 0 && area < 2 * Math.PI, country.iso3);
  }
});

test("fuel zoom and reset preserve exploration and story context", () => {
  const original = initialState();
  let state = reduceState(original, { type: "country", iso3: "DEU" });
  state = reduceState(state, { type: "fuel", metric: "Solar", path: ["Renewables"] });
  assert.equal(state.selectedCountry, "DEU");
  assert.deepEqual(state.treemapPath, ["Renewables"]);
  state = reduceState(state, { type: "step", index: 4 });
  assert.equal(state.selectedCountry, "DEU");
  state = reduceState(state, { type: "mode", mode: "explore" });
  state = reduceState(state, { type: "reset" });
  assert.deepEqual(state, { ...original, mode: "explore", activeStep: 4 });
  const germanyLink = { type: "explore-country", iso3: "DEU" };
  const germany = reduceState({ ...state, mode: "story" }, germanyLink);
  assert.equal(germany.mode, "explore");
  assert.equal(germany.selectedCountry, "DEU");
  assert.deepEqual(reduceState(germany, germanyLink), germany);
  assert.equal(original.selectedCountry, null);
  assert.equal(reduceState(state, { type: "fuel", metric: "Demand" }), state);
  assert.equal(reduceState(state, { type: "step", index: 5 }), state);
});

test("fingerprints allocate exactly 100 rounded squares and handle empty data", () => {
  for (const country of countries) {
    const m = mix(data, country.iso3, 2025), squares = allocate(m);
    assert.equal(squares.length, 100);
    for (const [fuel, value] of m) {
      assert.ok(Math.abs(squares.filter(d => d === fuel).length - value / total(m) * 100) < 1.001);
    }
  }
  assert.equal(allocate(new Map()).length, 0);
});

test("fuel labels meet normal-text contrast without changing data colours", () => {
  for (const { color: background } of FUELS) {
    const foreground = textOn(background);
    assert.ok(contrastRatio(foreground, background) >= 4.5, `${foreground} on ${background}`);
    const alternative = foreground === "#ffffff" ? "#000000" : "#ffffff";
    assert.ok(contrastRatio(foreground, background) >= contrastRatio(alternative, background));
  }
  close(contrastRatio("#000000", "#ffffff"), 21);
  assert.ok(contrastRatio("#1b2333", "#ffffff") >= 4.5);
});

test("story facts derive from the same generation data as the explorer", () => {
  const facts = storyFacts(data);
  assert.equal(facts.length, 5);
  assert.deepEqual(facts.map(d => d.metric), ["Renewables", "Solar", "Renewables", "Renewables", "Fossil"]);
  assert.equal(facts[2].country, "DEU");
  assert.equal(facts[3].country, "CHN");
  assert.ok(metricValue(mix(data, "DEU", 2025), "Fossil") < metricValue(mix(data, "DEU", 2019), "Fossil"));
  assert.ok(metricValue(mix(data, "CHN", 2025), "Fossil") > metricValue(mix(data, "CHN", 2019), "Fossil"));
  assert.match(facts[4].text, /79\.1%/);
  assert.equal(facts[4].shareChange, "−6.8 pp");
  assert.equal(facts[4].generationChange, "+898 TWh");
});
