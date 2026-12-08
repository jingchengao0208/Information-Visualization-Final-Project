import { mix, metricShare, metricValue, scopeLabel } from "./dataUtils.js";
import { rollNumber } from "./motion.js";
import { fmtPct, fmtPP } from "./palette.js";

const COUNTRIES = ["DEU", "CHN"];
const YEARS = [2019, 2025];
const MODES = [
  { id: "share", label: "Share (%)", measure: metricShare, max: 100 },
  { id: "generation", label: "Generation (TWh)", measure: metricValue }
];

export function initComparison(container, data) {
  const twhNumber = d3.format(",.0f");
  const panel = d3.select(container).append("section").attr("class", "fossil-comparison")
    .attr("aria-labelledby", "fossil-comparison-title");
  const header = panel.append("div").attr("class", "fossil-comparison-header");
  header.append("h3").attr("id", "fossil-comparison-title").text("Fossil power");
  const buttons = header.append("div").attr("class", "fossil-comparison-toggle")
    .attr("role", "group").attr("aria-label", "Fossil power measure")
    .selectAll("button").data(MODES).join("button").attr("type", "button")
    .text(mode => mode.label).on("click", (_, mode) => render(mode));

  const countries = panel.append("div").attr("class", "fossil-comparison-countries")
    .selectAll("div").data(COUNTRIES).join("div").attr("class", "fossil-comparison-country");
  const countryHeader = countries.append("div").attr("class", "fossil-comparison-country-header");
  countryHeader.append("h4").text(code => scopeLabel(data, code));
  const change = countryHeader.append("span").attr("class", "fossil-comparison-change")
    .attr("aria-hidden", "true");
  const tracks = countries.append("div").attr("class", "fossil-comparison-tracks")
    .attr("aria-hidden", "true").selectAll("span").data(YEARS).join("span")
    .attr("class", "fossil-comparison-track");
  tracks.append("i");
  const readings = countries.append("div").attr("class", "fossil-comparison-reading").attr("role", "img");

  const footer = panel.append("div").attr("class", "fossil-comparison-footer");
  const legend = footer.append("div").attr("class", "fossil-comparison-legend");
  legend.selectAll("span").data(YEARS).join("span").text(year => year);
  const scale = footer.append("p");
  const summary = panel.append("p").attr("class", "fossil-comparison-announcement")
    .attr("role", "status").attr("aria-atomic", "true");
  let activeMode;

  function render(mode) {
    if (mode === activeMode) return;
    const animate = activeMode !== undefined;
    activeMode = mode;
    const share = mode.id === "share";
    const valuesByCountry = new Map(COUNTRIES.map(code => [code, YEARS.map(year => (
      mode.measure(mix(data, code, year), "Fossil")
    ))]));
    const max = mode.max || d3.scaleLinear().domain([0, d3.max([...valuesByCountry.values()].flat())]).nice(4).domain()[1];
    const format = share ? fmtPct : twhNumber;
    const formatChange = delta => share ? fmtPP(delta) : (
      `${delta < 0 ? "−" : delta > 0 ? "+" : "±"}${twhNumber(Math.abs(delta))} TWh`
    );

    buttons.attr("aria-pressed", option => String(option === mode));
    scale.text(`Shared scale 0–${format(max)}${share ? "" : " TWh"}`);
    change.each(function (code, index) {
      const [start, end] = valuesByCountry.get(code);
      const delta = end - start;
      const reading = `${delta < 0 ? "↓" : delta > 0 ? "↑" : "→"} ${formatChange(delta)}`;
      this.dataset.direction = Math.sign(delta);
      if (animate) rollNumber(this, reading, { from: "", direction: Math.sign(delta), delay: index * 30 });
      else this.textContent = reading;
    });
    countries.each(function (code) {
      const amounts = valuesByCountry.get(code);
      d3.select(this).selectAll(".fossil-comparison-track i")
        .style("--bar-width", (_, i) => `${Math.max(0, amounts[i] / (max || 1)) * 100}%`);
    });
    readings.each(function (code, index) {
      const [start, end] = valuesByCountry.get(code);
      const unit = share ? "" : " TWh";
      const reading = `${format(start)} → ${format(end)}${unit}`;
      this.setAttribute("aria-label", `2019: ${format(start)}${unit}. 2025: ${format(end)}${unit}. ${formatChange(end - start)}.`);
      if (animate) rollNumber(this, reading, { from: "", delay: 30 + index * 30 });
      else this.textContent = reading;
    });
    summary.text(`${mode.label}. ${COUNTRIES.map(code => {
      const [start, end] = valuesByCountry.get(code);
      return `${scopeLabel(data, code)} ${formatChange(end - start)}.`;
    }).join(" ")}`);
  }

  render(MODES[0]);
}
