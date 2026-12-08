import { buildData, scopeLabel, metricLabel } from "./dataUtils.js";
import { initialState, reduceState } from "./state.js";
import { hideTip } from "./tooltip.js";
import * as story from "./story.js?v=combined-china";
import * as globe from "./globe.js?v=combined-china";
import * as trend from "./trend.js";
import * as treemap from "./treemap.js";
import * as fingerprints from "./fingerprints.js";

let state = initialState();
const views = [];
let data;

function dispatch(action, first = false) {
  const previous = state;
  state = reduceState(state, action);
  story.update(state);
  const changed = first || previous.selectedCountry !== state.selectedCountry ||
    previous.selectedMetric !== state.selectedMetric || previous.treemapPath.join() !== state.treemapPath.join();
  if (!changed) return;
  hideTip();
  views.forEach(view => view.update(state));
  d3.select("#selection-status").text(
    `Showing ${scopeLabel(data, state.selectedCountry)} · metric: ${metricLabel(state.selectedMetric)}`
  );
  d3.select("#h-globe").text(`Change in ${metricLabel(state.selectedMetric)} share, 2019–2025`);
  d3.select("#reset").property("disabled", !state.selectedCountry && state.selectedMetric === "Renewables" && !state.treemapPath.length);
}

const actions = {
  onCountryClick(iso3) {
    if (iso3 && !data.names.has(iso3)) return;
    dispatch({ type: "country", iso3: iso3 || null });
  },
  onExploreCountry(iso3) {
    if (data.names.has(iso3)) dispatch({ type: "explore-country", iso3 });
  },
  onFuelClick(metric, path) {
    dispatch({ type: "fuel", metric, path });
  },
  onStep(i) {
    if (state.activeStep !== i || state.mode !== "story") dispatch({ type: "step", index: i });
  },
  onModeChange(mode) {
    if (mode !== state.mode) dispatch({ type: "mode", mode });
  },
  onReset() {
    dispatch({ type: "reset" });
  },
  getState: () => ({ ...state, treemapPath: [...state.treemapPath] })
};

Promise.all([
  d3.csv("data/yearly.csv?v=combined-china", d3.autoType),
  d3.csv("data/countries.csv?v=combined-china", d3.autoType),
  d3.json("data/world.geojson?v=combined-china"),
  d3.json("data/metadata.json?v=combined-china")
]).then(([yearly, countries, geojson, metadata]) => {
  data = { ...buildData(yearly, countries), geojson, metadata };
  if (countries.length !== metadata.cohort.count) throw new Error("Country metadata does not match the CSV files.");
  const mounts = [
    [globe, "#explore-globe"],
    [trend, "#trend"],
    [treemap, "#treemap"],
    [fingerprints, "#fingerprints"]
  ];
  for (const [view, sel] of mounts) {
    const container = document.querySelector(sel);
    if (!container) continue;
    view.init(container, data, actions);
    views.push(view);
  }
  story.init(document.querySelector("#story"), data, actions);
  d3.select("#reset").on("click", () => actions.onReset());
  d3.select("#source-date").text(metadata.source.downloaded_at);
  document.querySelectorAll("[data-country-count]").forEach(el => { el.textContent = countries.length; });
  dispatch({}, true);
  document.body.dataset.ready = "true";
  document.querySelector("main").setAttribute("aria-busy", "false");
}).catch(err => {
  console.error(err);
  d3.select("#load-error").attr("hidden", null).text("Power Atlas could not load. Serve this folder over HTTP and check that all files in data/ are available.");
  document.querySelector("main").setAttribute("aria-busy", "false");
});
