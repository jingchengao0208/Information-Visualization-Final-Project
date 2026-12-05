import { FUELS, GROUPS, FUEL_COLOR, fmtTWh, fmtPct, fmtPP } from "./palette.js";
import { mix, total, metricShare, metricLabel } from "./dataUtils.js";
import { showTip, hideTip } from "./tooltip.js";

const COUNT = 24;
const SIZE = 10, GAP = 1;

let data, actions, cards, items;

export function allocate(m) {
  const sum = total(m);
  const rows = FUELS.map(f => {
    const exact = sum > 0 ? (m.get(f.fuel) / sum) * 100 : 0;
    return { fuel: f.fuel, exact, n: Math.floor(exact), rem: exact - Math.floor(exact) };
  });
  let left = 100 - d3.sum(rows, r => r.n);
  [...rows].sort((a, b) => b.rem - a.rem).forEach(r => {
    if (left > 0 && r.exact > 0) { r.n += 1; left -= 1; }
  });
  return rows.flatMap(r => d3.range(r.n).map(() => r.fuel));
}

export function init(container, d, a) {
  data = d;
  actions = a;
  items = d.countries
    .map(c => ({ iso3: c.iso3, name: c.country, m19: mix(d, c.iso3, 2019), m25: mix(d, c.iso3, 2025) }))
    .map(c => ({ ...c, total25: total(c.m25), squares: allocate(c.m25) }))
    .sort((x, y) => y.total25 - x.total25)
    .slice(0, COUNT);

  legend();

  cards = d3.select(container).selectAll("button.card").data(items, c => c.iso3).join("button")
    .attr("class", "card").attr("type", "button")
    .on("click", (event, c) => actions.onCountryClick(c.iso3))
    .on("pointerenter pointermove focus", (event, c) => tip(event, c))
    .on("pointerleave blur", hideTip);
  cards.append("div").attr("class", "card-name").text(c => c.name);
  const svg = cards.append("svg")
    .attr("viewBox", `0 0 ${10 * (SIZE + GAP) - GAP} ${10 * (SIZE + GAP) - GAP}`)
    .attr("aria-hidden", "true");
  svg.selectAll("rect").data(c => c.squares).join("rect")
    .attr("x", (f, i) => (i % 10) * (SIZE + GAP))
    .attr("y", (f, i) => Math.floor(i / 10) * (SIZE + GAP))
    .attr("width", SIZE).attr("height", SIZE).attr("rx", 1.5)
    .attr("fill", f => FUEL_COLOR.get(f));
  cards.append("div").attr("class", "card-meta");
}

function legend() {
  const root = d3.select("#fp-legend").html("");
  GROUPS.forEach(g => {
    root.append("span").attr("class", "grp").text(g + ":");
    FUELS.filter(f => f.group === g).forEach(f => {
      const k = root.append("span").attr("class", "key");
      k.append("span").attr("class", "sw").style("background", f.color);
      k.append("span").text(f.fuel);
    });
  });
}

export function update(state) {
  const metric = state.selectedMetric;
  items.forEach(c => {
    c.s19 = metricShare(c.m19, metric);
    c.s25 = metricShare(c.m25, metric);
    c.change = c.s25 - c.s19;
  });
  cards.sort((a, b) => b.change - a.change || b.total25 - a.total25).order();
  cards.classed("selected", c => c.iso3 === state.selectedCountry)
    .attr("aria-pressed", c => (c.iso3 === state.selectedCountry ? "true" : "false"))
    .attr("aria-label", c => `${c.name}: ${metricLabel(metric)} share ${fmtPct(c.s25)} in 2025, ${fmtPP(c.change)} since 2019. Select to show this country.`);
  cards.select(".card-meta").html(c => `<span class="chg">${fmtPP(c.change)}</span>${cap(metricLabel(metric))} ${fmtPct(c.s25)} in 2025`);
  d3.select("#fp-sub").text(`${COUNT} largest producers in 2025 · one square = 1% of 2025 generation · sorted by change in ${metricLabel(metric)} share, 2019→2025`);
}

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

function tip(event, c) {
  const rows = FUELS.filter(f => c.m25.get(f.fuel) > 0).map(f => {
    const v = c.m25.get(f.fuel);
    return `<div class="tt-row"><span><span class="tt-sw" style="background:${f.color}"></span>${f.fuel}</span><b>${fmtPct((v / c.total25) * 100)}</b></div>`;
  }).join("");
  const r19 = metricShare(c.m19, "Renewables"), r25 = metricShare(c.m25, "Renewables");
  showTip(event, `<div class="tt-title">${c.name} · 2025 · ${fmtTWh(c.total25)}</div>${rows}
    <div class="tt-row" style="margin-top:4px"><span>Renewables 2019→2025</span><b>${fmtPct(r19)} → ${fmtPct(r25)}</b></div>`);
}
