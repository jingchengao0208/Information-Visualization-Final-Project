import { mix, metricShare } from "./dataUtils.js";
import { reducedMotion } from "./palette.js";

let instanceId = 0;
let explorer;
const HOME = [-15, -20, 0];
const NO_DATA = "#2c3c4d";
const SHARE_COLORS = ["#ed789d", "#758fa7", "#62d9f6"];
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const number = v => d3.format(".2f")(v);
const signed = v => `${v > 0 ? "+" : v < 0 ? "−" : ""}${number(Math.abs(v))}`;
const escape = value => String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function createGlobe(container, data, actions, { story = false } = {}) {
  const id = `globe-${++instanceId}`;
  const features = data.geojson?.features || [];
  const countryCodes = new Set(data.countries.map(d => d.iso3));
  const codeOf = f => f.properties.iso3 || f.id;
  const featureByCode = new Map(features.map(f => [codeOf(f), f]));
  const nameOf = f => data.names.get(codeOf(f)) || f.properties.name || codeOf(f);
  const root = d3.select(container).classed("placeholder", false).html("");
  const shell = root.append("div").attr("class", `globe-shell${story ? " globe-shell-story" : ""}`);
  const heading = shell.append("p").attr("class", "globe-heading");
  const subtitle = shell.append("p").attr("class", "globe-subtitle");
  const canvas = shell.append("div").attr("class", "globe-canvas");
  const svg = canvas.append("svg").attr("class", "globe-svg")
    .attr("role", "group").attr("tabindex", 0)
    .attr("aria-label", "Interactive globe. Drag or use arrow keys to rotate. Home restores the view.")
    .style("display", "block").style("width", "100%").style("height", "auto")
    .style("touch-action", "none").style("cursor", "grab");
  svg.append("title").text("Electricity generation share change, 2019 to 2025");
  const defs = svg.append("defs");
  function radialGradient(name, cx, cy, stops) {
    const gradient = defs.append("radialGradient").attr("id", `${id}-${name}`)
      .attr("cx", cx).attr("cy", cy).attr("r", "70%");
    for (const [offset, color, opacity = 1] of stops) {
      gradient.append("stop").attr("offset", offset).attr("stop-color", color).attr("stop-opacity", opacity);
    }
    return `url(#${id}-${name})`;
  }
  const oceanFill = radialGradient("ocean", "34%", "28%", [
    ["0%", "#244967"], ["52%", "#112b42"], ["100%", "#050f1d"]
  ]);
  const atmosphereFill = radialGradient("atmosphere", "50%", "50%", [
    ["0%", "#3b91c7", 0], ["63%", "#3b91c7", 0], ["66%", "#72d6ff", .48], ["72%", "#3b91c7", 0]
  ]);
  const limbFill = radialGradient("limb", "39%", "34%", [
    ["0%", "#c6e7ff", .04], ["60%", "#c6e7ff", 0], ["79%", "#041125", .12], ["100%", "#041125", .28]
  ]);
  const rimGradient = defs.append("linearGradient").attr("id", `${id}-rim`)
    .attr("x1", "12%").attr("y1", "3%").attr("x2", "88%").attr("y2", "100%");
  for (const [offset, color] of [["0%", "#b8eaff"], ["42%", "#5cadde"], ["100%", "#204a66"]]) {
    rimGradient.append("stop").attr("offset", offset).attr("stop-color", color);
  }
  const atmosphere = svg.append("circle").attr("fill", atmosphereFill).attr("pointer-events", "none");
  const orbit = svg.append("circle").attr("class", "globe-orbit").attr("pointer-events", "none");
  const sphere = svg.append("circle").attr("fill", oceanFill);
  const graticule = svg.append("path").datum(d3.geoGraticule10())
    .attr("class", "globe-graticule").attr("pointer-events", "none");
  const paths = svg.append("g").attr("class", "globe-countries").selectAll("path")
    .data(features, codeOf).join("path")
    .attr("class", "globe-country")
    .attr("vector-effect", "non-scaling-stroke")
    .attr("role", f => !story && countryCodes.has(codeOf(f)) ? "button" : null)
    .style("cursor", f => !story && countryCodes.has(codeOf(f)) ? "pointer" : "grab")
    .on("pointerenter", showTooltip).on("pointermove", showTooltip)
    .on("pointerleave", hideTooltip).on("blur", hideTooltip)
    .on("focus", showTooltip)
    .on("click", (event, f) => {
      if (!story && countryCodes.has(codeOf(f)) && !event.defaultPrevented) {
        hideTooltip();
        actions.onCountryClick(codeOf(f));
      }
    })
    .on("keydown", (event, f) => {
      if (!story && countryCodes.has(codeOf(f)) && ["Enter", " "].includes(event.key)) {
        event.preventDefault();
        event.stopPropagation();
        hideTooltip();
        actions.onCountryClick(codeOf(f));
      }
    });
  const limb = svg.append("circle").attr("fill", limbFill).attr("pointer-events", "none");
  const rim = svg.append("circle").attr("fill", "none").attr("stroke", `url(#${id}-rim)`)
    .attr("stroke-width", 1.25).attr("pointer-events", "none");
  const selectedPaths = svg.append("g").attr("pointer-events", "none").selectAll("path")
    .data(["shadow", "line"]).join("path")
    .attr("class", layer => `globe-selected globe-selected-${layer}`)
    .attr("vector-effect", "non-scaling-stroke");
  const controls = shell.append("div").attr("class", "globe-controls")
    .attr("role", "group").attr("aria-label", "Globe rotation controls");
  for (const [label, symbol, dx, dy] of [
    ["Rotate west", "←", -25, 0], ["Rotate east", "→", 25, 0],
    ["Rotate north", "↑", 0, -20], ["Rotate south", "↓", 0, 20]
  ]) controls.append("button").attr("type", "button").attr("class", "globe-control")
    .attr("aria-label", label).attr("title", label).text(symbol).on("click", () => rotateBy(dx, dy));
  controls.append("button").attr("type", "button").attr("class", "globe-control")
    .text("Reset view").on("click", resetView);
  const focusButton = controls.append("button").attr("type", "button").attr("class", "globe-control")
    .text("Focus country").property("disabled", true).on("click", () => focusCountry(selected));

  let select;
  if (!story) {
    const label = shell.append("label").attr("class", "globe-country-label").attr("for", `${id}-country`)
      .text("Select a country");
    select = label.append("select").attr("id", `${id}-country`).attr("class", "globe-country-select")
      .attr("aria-label", "Select a country")
      .on("change", event => {
        const next = event.target.value || null;
        actions.onCountryClick(next === selected ? null : next);
      });
    select.append("option").attr("value", "").text(`All ${data.countries.length} countries`);
    select.selectAll("option.country-option").data([...data.countries].sort((a, b) => d3.ascending(a.country, b.country)))
      .join("option").attr("class", "country-option").attr("value", d => d.iso3).text(d => d.country);
  }
  const legend = shell.append("div").attr("class", "globe-legend");
  const legendTitle = legend.append("p").attr("class", "globe-legend-title");
  const legendSvg = legend.append("svg").attr("viewBox", "0 0 320 44").attr("role", "img")
    .attr("aria-label", "Diverging scale in percentage points: pink means share fell, blue means share rose")
    .style("display", "block").style("width", "100%").style("max-width", "360px");
  const legendGradient = legendSvg.append("defs").append("linearGradient").attr("id", `${id}-legend`);
  for (const [index, color] of SHARE_COLORS.entries()) {
    const offset = `${index * 50}%`;
    legendGradient.append("stop").attr("offset", offset).attr("stop-color", color);
  }
  legendSvg.append("rect").attr("x", 20).attr("y", 2).attr("width", 280).attr("height", 10)
    .attr("class", "globe-legend-swatch").attr("rx", 3).attr("fill", `url(#${id}-legend)`);
  legendSvg.append("line").attr("class", "globe-legend-neutral")
    .attr("x1", 160).attr("x2", 160).attr("y1", 2).attr("y2", 15);
  const legendLabels = legendSvg.selectAll("text").data([0, 1, 2]).join("text")
    .attr("x", d => [20, 160, 300][d]).attr("y", 30)
    .attr("text-anchor", d => ["start", "middle", "end"][d])
    .attr("font-size", 11).attr("fill", "#5a6375");
  const note = shell.append("p").attr("class", "globe-note")
    .text(`Drag to rotate · dark grey = outside the ${data.countries.length}-country cohort.${story ? "" : " Tiny countries: use the country selector."}`);
  const live = shell.append("p").attr("class", "globe-selection-summary").attr("aria-live", "polite");
  const tooltip = d3.select("body").append("div").attr("class", "tooltip globe-tooltip")
    .attr("id", `${id}-tooltip`).attr("role", "tooltip").style("position", "fixed");
  const projection = d3.geoOrthographic().clipAngle(90).precision(0.3).rotate(HOME);
  const path = d3.geoPath(projection);
  let width = 400, height = 380, radius = 170;
  let metric = "Renewables", selected = null, lastFocusKey, rotationTimer;
  let stats = new Map(), color = d3.scaleLinear();
  let destroyed = false;

  svg.call(d3.drag().clickDistance(5)
    .on("start", () => { stopRotation(); hideTooltip(); svg.style("cursor", "grabbing"); })
    .on("drag", event => {
      const [a, b, c] = projection.rotate();
      const sensitivity = 90 / radius;
      projection.rotate([a + event.dx * sensitivity, clamp(b - event.dy * sensitivity, -85, 85), c]);
      draw();
    })
    .on("end", () => svg.style("cursor", "grab")));
  svg.on("keydown", event => {
    const move = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -15], ArrowDown: [0, 15] }[event.key];
    if (move) { event.preventDefault(); rotateBy(...move); }
    if (event.key === "Home") { event.preventDefault(); resetView(); }
    if (event.key === "Escape") hideTooltip();
  });

  function stopRotation() { if (rotationTimer) rotationTimer.stop(); rotationTimer = null; }
  function rotateTo(next, animate = true) {
    stopRotation();
    if (!animate || reducedMotion()) { projection.rotate(next); draw(); return; }
    const from = projection.rotate();
    const delta = ((next[0] - from[0] + 540) % 360) - 180;
    rotationTimer = d3.timer(elapsed => {
      const t = Math.min(1, elapsed / 550), eased = d3.easeCubicInOut(t);
      projection.rotate([from[0] + delta * eased, from[1] + (next[1] - from[1]) * eased, (next[2] || 0) * eased]);
      draw();
      if (t === 1) stopRotation();
    });
  }
  function rotateBy(dx, dy) {
    const r = projection.rotate();
    rotateTo([r[0] + dx, clamp(r[1] + dy, -85, 85), 0]);
    hideTooltip();
  }
  function focusCountry(iso3, animate = true) {
    const feature = featureByCode.get(iso3);
    if (!feature) return;
    const [longitude, latitude] = d3.geoCentroid(feature);
    rotateTo([-longitude, -latitude, 0], animate);
  }
  function resetView() { rotateTo(HOME); hideTooltip(); }
  function draw() {
    if (destroyed) return;
    graticule.attr("d", path);
    const center = projection.invert([width / 2, height / 2]);
    paths.attr("d", path).attr("tabindex", f => !story && countryCodes.has(codeOf(f)) &&
      d3.geoDistance(d3.geoCentroid(f), center) < Math.PI / 2 ? 0 : null);
    const selectedFeature = featureByCode.get(selected);
    selectedPaths.attr("d", selectedFeature ? path(selectedFeature) : null);
  }
  function resize() {
    const nextWidth = Math.max(240, Math.round(canvas.node().getBoundingClientRect().width || 400));
    if (nextWidth === width && svg.attr("viewBox")) return;
    width = nextWidth;
    height = Math.round(clamp(width * (story ? 0.84 : 0.86), 230, story ? 470 : 500));
    radius = Math.min(width, height) / 2 - 14;
    svg.attr("viewBox", `0 0 ${width} ${height}`);
    projection.translate([width / 2, height / 2]).scale(radius);
    for (const [circle, padding] of [[atmosphere, 14], [orbit, 12], [sphere, 0], [limb, 0], [rim, 0]]) {
      circle.attr("cx", width / 2).attr("cy", height / 2).attr("r", radius + padding);
    }
    draw();
  }
  function hideTooltip() {
    tooltip.classed("visible", false);
  }
  function showTooltip(event, feature) {
    if (destroyed || event.buttons) return;
    const iso3 = codeOf(feature), values = stats.get(iso3);
    const body = values
      ? `<div>${escape(metric)} share</div><div class="tt-row"><span>2019</span><b>${number(values.start)}%</b></div><div class="tt-row"><span>2025</span><b>${number(values.end)}%</b></div><div class="tt-row"><span>Change</span><b>${signed(values.delta)} pp</b></div>`
      : `<div>Outside the ${data.countries.length}-country cohort</div><div>Complete 2019–2025 data required.</div>`;
    tooltip.html(`<div class="tt-title">${escape(nameOf(feature))}</div>${body}`).classed("visible", true);
    const box = tooltip.node().getBoundingClientRect();
    const target = event.currentTarget.getBoundingClientRect();
    const x = event.type === "focus" ? target.left + target.width / 2 : event.clientX + 14;
    const y = event.type === "focus" ? target.bottom + 8 : event.clientY + 14;
    tooltip.style("left", `${clamp(x, 8, Math.max(8, window.innerWidth - box.width - 8))}px`)
      .style("top", `${clamp(y, 8, Math.max(8, window.innerHeight - box.height - 8))}px`);
  }
  function update(state) {
    const preset = story ? state.storyPreset || {} : {};
    const nextMetric = preset.metric || state.selectedMetric || "Renewables";
    const nextSelected = story ? preset.country || null : state.selectedCountry || null;
    if (nextMetric !== metric || !stats.size) {
      metric = nextMetric;
      stats = new Map(data.countries.map(country => {
        const start = metricShare(mix(data, country.iso3, 2019), metric);
        const end = metricShare(mix(data, country.iso3, 2025), metric);
        return [country.iso3, { start, end, delta: end - start }];
      }));
      const values = [...stats.values()].map(d => d.delta);
      const low = Math.min(-1, Math.floor(d3.min(values))), high = Math.max(1, Math.ceil(d3.max(values)));
      color = d3.scaleLinear().domain([low, 0, high]).range(SHARE_COLORS).clamp(true);
      legendLabels.text(i => [`${low} pp`, "0", `+${high} pp`][i]);
      paths.attr("fill", f => stats.has(codeOf(f)) ? color(stats.get(codeOf(f)).delta) : NO_DATA);
    }
    selected = nextSelected;
    heading.text(preset.title || `${metric} share change`);
    subtitle.text(preset.subtitle || "2019 → 2025 · percentage points");
    legendTitle.text(`${metric}: share fell ← 0 → share rose`);
    paths.attr("aria-label", f => {
      const v = stats.get(codeOf(f));
      return v ? `${nameOf(f)}. ${metric}: ${number(v.start)} percent in 2019, ${number(v.end)} percent in 2025, ${signed(v.delta)} percentage points. Select country.` : `${nameOf(f)}. Outside the analysed cohort.`;
    }).attr("aria-pressed", f => !story && countryCodes.has(codeOf(f)) ? String(codeOf(f) === selected) : null);
    if (select) select.property("value", selected || "");
    focusButton.property("disabled", !selected || !featureByCode.has(selected));
    const v = stats.get(selected);
    live.text(v ? `${data.names.get(selected)}: ${number(v.start)}% → ${number(v.end)}% (${signed(v.delta)} pp)` : "");
    const focusKey = story ? `${state.activeStep}|${selected}|${JSON.stringify(preset.rotation || null)}` : selected;
    if (focusKey !== lastFocusKey) {
      lastFocusKey = focusKey;
      if (preset.rotation) rotateTo(preset.rotation);
      else if (selected) focusCountry(selected);
      else resetView();
    }
    draw();
  }
  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
  observer?.observe(canvas.node());
  if (!observer) window.addEventListener("resize", resize);
  resize();
  if (!features.length) note.text("Country boundaries could not be loaded. Country selection remains available below.");
  return {
    update, focusCountry, resetView,
    destroy() {
      destroyed = true; stopRotation(); observer?.disconnect();
      window.removeEventListener("resize", resize); tooltip.remove(); shell.remove();
    }
  };
}

export function init(container, data, actions) {
  explorer?.destroy();
  explorer = createGlobe(container, data, actions);
  return explorer;
}

export function update(state) { explorer?.update(state); }
