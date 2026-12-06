import { FUELS, GROUPS, GROUP_COLORS, FUEL_COLOR, GROUP_OF, fmtTWh, fmtPct, duration } from "./palette.js";
import { mix, scopeLabel } from "./dataUtils.js";
import { showTip, hideTip, escapeHTML } from "./tooltip.js";

const W = 560, H = 340;
const YEAR = 2025;

let data, actions, svg, gGroups, gLeaves, empty, lastState;

export function init(container, d, a) {
  data = d;
  actions = a;
  svg = d3.select(container).append("svg")
    .attr("viewBox", `0 0 ${W} ${H}`)
    .attr("role", "group")
    .attr("aria-labelledby", "h-treemap treemap-sub");
  gGroups = svg.append("g");
  gLeaves = svg.append("g");
  empty = svg.append("text").attr("class", "series-value").attr("text-anchor", "middle")
    .attr("x", W / 2).attr("y", H / 2);
  svg.on("keydown", event => {
    if (event.key === "Escape" && lastState.treemapPath?.length) {
      event.preventDefault();
      actions.onFuelClick(lastState.selectedMetric, []);
    }
  });
}

function tree(iso3) {
  const m = mix(data, iso3, YEAR);
  const children = GROUPS.map(g => ({
    name: g,
    children: FUELS.filter(f => f.group === g && Number.isFinite(m.get(f.fuel)) && m.get(f.fuel) > 0)
      .map(f => ({ name: f.fuel, value: m.get(f.fuel) }))
  })).filter(g => g.children.length);
  return { tree: { name: "All fuels", children }, sum: d3.sum(children, g => d3.sum(g.children, f => f.value)) };
}

const textOn = c => (d3.lab(c).l < 58 ? "#ffffff" : "#1b2333");
const activate = (event, fn) => {
  if (event.type === "click" || event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    hideTip();
    fn();
    if (event.type === "keydown" && !event.currentTarget?.isConnected) {
      svg.select("g.tm-leaf").node()?.focus({ preventScroll: true });
    }
  }
};

export function update(state) {
  lastState = state;
  const { tree: t, sum } = tree(state.selectedCountry);
  const path = Array.isArray(state.treemapPath) ? state.treemapPath : [];
  const zoomGroup = path.length ? t.children.find(c => c.name === path[0]) : null;
  const zoomed = Boolean(zoomGroup);
  empty.text(sum > 0 ? "" : "No generation data for this selection");
  const root = d3.hierarchy(zoomed ? zoomGroup : t)
    .sum(d => (d.children ? 0 : d.value))
    .sort((a, b) => b.value - a.value);
  d3.treemap()
    .tile(d3.treemapSquarify)
    .size([W, H])
    .paddingOuter(zoomed ? 0 : 3)
    .paddingTop(d => (!zoomed && d.depth === 1 && d.data.name !== "Nuclear" ? 22 : 0))
    .paddingInner(2)
    .round(true)(root);

  const metric = state.selectedMetric;
  const tr = svg.transition().duration(duration(500));

  const groups = zoomed ? [] : (root.children || []).filter(d => d.data.name !== "Nuclear");
  gGroups.selectAll("g.tm-group").data(groups, d => d.data.name).join(
    enter => {
      const g = enter.append("g").attr("class", "tm-group tm-node")
        .attr("tabindex", 0).attr("role", "button")
        .attr("transform", d => `translate(${d.x0},${d.y0})`)
        .style("opacity", 0);
      g.append("rect").attr("fill", "#eef1f5").attr("rx", 4);
      g.append("text").attr("class", "tm-group-label").attr("x", 7).attr("y", 15);
      return g;
    },
    upd => upd,
    exit => exit.attr("tabindex", -1).style("pointer-events", "none").transition(tr).style("opacity", 0).remove()
  ).call(g => {
    g.style("pointer-events", null).attr("tabindex", 0);
    g.transition(tr).style("opacity", 1).attr("transform", d => `translate(${d.x0},${d.y0})`);
    g.select("rect").transition(tr)
      .attr("width", d => d.x1 - d.x0).attr("height", d => d.y1 - d.y0)
      .attr("stroke", d => (d.data.name === metric ? "#1b2333" : "none"))
      .attr("stroke-width", 2.5);
    g.select("text").text(d => groupLabel(d, sum));
    g.attr("aria-pressed", d => String(d.data.name === metric))
      .attr("aria-label", d => `${d.data.name}: ${fmtTWh(d.value)}, ${fmtPct((d.value / sum) * 100)} of all 2025 generation. Press Enter to zoom and select this group.`)
      .on("click keydown", (event, d) => activate(event, () => {
        actions.onFuelClick(d.data.name, [d.data.name]);
        if (event.type === "keydown") document.querySelector("#treemap-crumbs button")?.focus({ preventScroll: true });
      }))
      .on("pointerenter pointermove focus", (event, d) => leafTip(event, d, sum))
      .on("pointerleave blur", hideTip);
  });

  const leaves = sum > 0 ? root.leaves().filter(d => d.value > 0 && !d.children) : [];
  gLeaves.selectAll("g.tm-leaf").data(leaves, d => d.data.name).join(
    enter => {
      const g = enter.append("g").attr("class", "tm-leaf tm-node")
        .attr("tabindex", 0).attr("role", "button")
        .attr("transform", d => `translate(${d.x0},${d.y0})`)
        .style("opacity", 0);
      g.append("rect").attr("rx", 3);
      g.append("text").attr("class", "tm-label").attr("x", 7).attr("y", 17);
      g.append("text").attr("class", "tm-value").attr("x", 7).attr("y", 32);
      return g;
    },
    upd => upd,
    exit => exit.attr("tabindex", -1).style("pointer-events", "none").transition(tr).style("opacity", 0).remove()
  ).call(g => {
    g.style("pointer-events", null).attr("tabindex", 0);
    g.transition(tr).style("opacity", 1).attr("transform", d => `translate(${d.x0},${d.y0})`);
    g.select("rect").transition(tr)
      .attr("width", d => Math.max(0, d.x1 - d.x0)).attr("height", d => Math.max(0, d.y1 - d.y0))
      .attr("fill", d => FUEL_COLOR.get(d.data.name))
      .attr("stroke", d => (d.data.name === metric ? "#1b2333" : "#ffffff"))
      .attr("stroke-width", d => (d.data.name === metric ? 3 : 0));
    g.select(".tm-label")
      .attr("fill", d => textOn(FUEL_COLOR.get(d.data.name)))
      .text(d => (fits(d, d.data.name, 22) ? d.data.name : ""));
    g.select(".tm-value")
      .attr("fill", d => textOn(FUEL_COLOR.get(d.data.name)))
      .text(d => {
        const s = `${fmtTWh(d.value)} · ${fmtPct((d.value / sum) * 100)}`;
        return fits(d, s, 38) ? s : "";
      });
    g.attr("aria-pressed", d => String(d.data.name === metric))
      .attr("aria-label", d => `${d.data.name}: ${fmtTWh(d.value)}, ${fmtPct((d.value / sum) * 100)} of all 2025 generation. Press Enter to select and zoom to its group.`)
      .on("click keydown", (event, d) => activate(event, () => actions.onFuelClick(d.data.name, [GROUP_OF.get(d.data.name)])))
      .on("pointerenter pointermove focus", (event, d) => leafTip(event, d, sum))
      .on("pointerleave blur", hideTip);
  });

  crumbs(zoomed ? zoomGroup.name : null);
  d3.select("#treemap-sub").text(`${scopeLabel(data, state.selectedCountry)} · ${YEAR} generation · ${zoomed ? `${zoomGroup.name} expanded; percentages still use all fuels` : `${fmtTWh(sum)} in total; click a group to zoom`}`);
}

function fits(d, text, minH) {
  return d.x1 - d.x0 - 12 >= text.length * 6.6 && d.y1 - d.y0 >= minH;
}

function groupLabel(d, sum) {
  const w = d.x1 - d.x0;
  const full = `${d.data.name} · ${fmtPct((d.value / sum) * 100)}`;
  if (w - 12 >= full.length * 6.8) return full;
  if (w - 12 >= d.data.name.length * 6.8) return d.data.name;
  return "";
}

function leafTip(event, d, sum) {
  const c = FUEL_COLOR.get(d.data.name) || GROUP_COLORS[d.data.name];
  showTip(event, `<div class="tt-title">${escapeHTML(scopeLabel(data, lastState.selectedCountry))} · ${YEAR}</div>
    <div class="tt-row"><span><span class="tt-sw" style="background:${c}"></span>${d.data.name}</span><b>${fmtTWh(d.value)}</b></div>
    <div class="tt-row"><span>Share of all generation</span><b>${fmtPct((d.value / sum) * 100)}</b></div>
    ${GROUP_OF.has(d.data.name) ? `<div class="tt-row"><span>Group</span><b>${GROUP_OF.get(d.data.name)}</b></div>` : ""}`);
}

function crumbs(groupName) {
  const nav = d3.select("#treemap-crumbs");
  nav.selectAll("button").data(["All fuels"]).join("button").attr("type", "button").text("All fuels")
    .attr("aria-current", groupName ? null : "true")
    .property("disabled", !groupName)
    .on("click", () => { hideTip(); actions.onFuelClick(lastState.selectedMetric, []); });
  nav.selectAll("span").data(groupName ? ["›", groupName] : []).join("span")
    .text(d => d).style("color", "#1b2333").style("font-weight", 600);
}
