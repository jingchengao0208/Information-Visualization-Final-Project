import { buildData, scopeLabel, metricLabel } from "./dataUtils.js";
import { GROUP_OF } from "./palette.js";
import * as story from "./story.js";
import * as globe from "./globe.js";
import * as trend from "./trend.js";
import * as treemap from "./treemap.js";
import * as fingerprints from "./fingerprints.js";

const DEFAULTS = { selectedCountry: null, selectedMetric: "Renewables", treemapPath: [] };

const state = { mode: "story", activeStep: 0, ...DEFAULTS };
const views = [];
let data;

function setState(patch) {
  Object.assign(state, patch);
  views.forEach(v => v.update(state));
  d3.select("#selection-status").text(
    `Showing ${scopeLabel(data, state.selectedCountry)} · metric: ${metricLabel(state.selectedMetric)}`
  );
  d3.select("#reset").property("disabled", !state.selectedCountry && state.selectedMetric === "Renewables" && !state.treemapPath.length);
}

const actions = {
  onCountryClick(iso3) {
    setState({ selectedCountry: iso3 && state.selectedCountry !== iso3 ? iso3 : null });
  },
  onFuelClick(metric, path) {
    const group = GROUP_OF.get(metric) || metric;
    setState({ selectedMetric: metric, treemapPath: path || [group] });
  },
  onStep(i) {
    setState({ activeStep: i, mode: "story" });
  },
  onModeChange(mode) {
    if (mode !== state.mode) setState({ mode });
  },
  onReset() {
    setState({ ...DEFAULTS });
  },
  getState: () => ({ ...state })
};

Promise.all([
  d3.csv("data/yearly.csv", d3.autoType),
  d3.csv("data/countries.csv", d3.autoType)
]).then(([yearly, countries]) => {
  data = buildData(yearly, countries);
  const mounts = [
    [story, "#story"],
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
  d3.select("#reset").on("click", () => actions.onReset());
  setState({});
}).catch(err => {
  console.error(err);
  d3.select("#load-error").attr("hidden", null).text("Could not load the data files. Run the site from a local server (e.g. VS Code Live Server).");
});
