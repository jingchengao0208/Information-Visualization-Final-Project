import { FUELS, GROUPS, FUEL_COLOR, fmtTWh, fmtPct, fmtPP } from "./palette.js";
import { mix, total, metricValue, metricShare, metricLabel } from "./dataUtils.js";
import { rollNumber } from "./motion.js";
import { showTip, hideTip, escapeHTML } from "./tooltip.js";

const COUNT = 24;
const SIZE = 10, GAP = 1;
const GRID_WIDTH = 10 * (SIZE + GAP) - GAP;
const COMPARE_YEARS = [2019, 2025];
const COMPARE_COUNTRIES = ["DEU", "CHN"];

let data, actions, cards, items, selectedMetric = "Renewables";

export function allocate(m) {
  const values = FUELS.map(f => Math.max(0, Number(m.get(f.fuel)) || 0))
    .map(v => Number.isFinite(v) ? v : 0);
  const sum = values.reduce((a, b) => a + b, 0);
  if (!sum) return [];
  const rows = FUELS.map((f, index) => {
    const exact = (values[index] / sum) * 100;
    return { fuel: f.fuel, exact, n: Math.floor(exact), rem: exact - Math.floor(exact), index };
  });
  let left = 100 - rows.reduce((n, r) => n + r.n, 0);
  [...rows].sort((a, b) => b.rem - a.rem || a.index - b.index).forEach(r => {
    if (left > 0 && r.exact > 0) { r.n += 1; left -= 1; }
  });
  return rows.flatMap(r => Array(r.n).fill(r.fuel));
}

export function init(container, d, a) {
  data = d;
  actions = a;
  items = d.countries
    .map(c => ({ iso3: c.iso3, name: c.country, m19: mix(d, c.iso3, 2019), m25: mix(d, c.iso3, 2025) }))
    .map(c => ({ ...c, total25: total(c.m25), squares: allocate(c.m25) }))
    .filter(c => c.total25 > 0)
    .sort((x, y) => y.total25 - x.total25)
    .slice(0, COUNT);

  legend();
  initComparison(container, d);

  cards = d3.select(container).selectAll("button.card").data(items, c => c.iso3).join("button")
    .attr("class", "card").attr("type", "button")
    .on("click", (event, c) => { hideTip(); actions.onCountryClick(c.iso3); })
    .on("pointerenter pointermove focus", (event, c) => tip(event, c))
    .on("pointerleave blur", hideTip);
  cards.append("div").attr("class", "card-name").text(c => c.name);
  drawSquares(cards.append("svg").attr("aria-hidden", "true"), c => c.squares);
  cards.append("div").attr("class", "card-meta");
}

function drawSquares(svg, squares) {
  svg.attr("viewBox", `0 0 ${GRID_WIDTH} ${GRID_WIDTH}`);
  return svg.selectAll("rect").data(squares).join("rect")
    .attr("x", (f, i) => (i % 10) * (SIZE + GAP))
    .attr("y", (f, i) => Math.floor(i / 10) * (SIZE + GAP))
    .attr("width", SIZE).attr("height", SIZE).attr("rx", 1.5)
    .attr("fill", f => FUEL_COLOR.get(f));
}

function initComparison(container, d) {
  if (COMPARE_COUNTRIES.some(iso3 => !d.names.has(iso3))) return;
  const pair = COMPARE_COUNTRIES.map(iso3 => ({
    name: d.names.get(iso3),
    years: new Map(COMPARE_YEARS.map(year => {
      const m = mix(d, iso3, year);
      return [year, {
        squares: allocate(m),
        renewables: metricShare(m, "Renewables"),
        fossilShare: metricShare(m, "Fossil"),
        fossilTWh: metricValue(m, "Fossil"),
        totalTWh: total(m),
        sourceShares: FUELS.map(f => metricShare(m, f.fuel))
      }];
    }))
  }));

  const comparison = document.createElement("section");
  comparison.className = "fp-compare";
  comparison.setAttribute("aria-labelledby", "fp-compare-title");
  const subtitle = container.parentElement.querySelector("#fp-sub");
  container.parentElement.insertBefore(comparison, subtitle || container);

  const root = d3.select(comparison);
  const header = root.append("header").attr("class", "fp-compare-header");
  const heading = header.append("div");
  heading.append("h4").attr("id", "fp-compare-title").text("Germany and China, side by side");
  heading.append("p").attr("class", "fp-compare-instructions")
    .text("Switch years to see the mix change. Each square represents about 1% of electricity generation.");
  const yearButtons = header.append("div")
    .attr("class", "fp-compare-years").attr("role", "group").attr("aria-label", "Comparison year")
    .selectAll("button").data(COMPARE_YEARS).join("button")
    .attr("type", "button").text(year => year)
    .on("click", (event, year) => showYear(year));

  const pairCards = root.append("div").attr("class", "fp-compare-pair")
    .selectAll("article").data(pair).join("article").attr("class", "fp-compare-country");
  const countryHead = pairCards.append("header").attr("class", "fp-compare-country-header");
  countryHead.append("h5").text(c => c.name);
  const yearLabel = countryHead.append("span").attr("class", "fp-compare-year");
  const body = pairCards.append("div").attr("class", "fp-compare-viz");
  const grids = body.append("svg").attr("class", "fp-compare-grid").attr("role", "img");
  const stats = body.append("dl").attr("class", "fp-compare-stats");
  const readings = [
    { cells: stat(stats, "Renewable share", "fp-compare-renew"), key: "renewables", format: fmtPct },
    { cells: stat(stats, "Fossil share"), key: "fossilShare", format: fmtPct },
    { cells: stat(stats, "Total generation"), key: "totalTWh", format: fmtTWh }
  ];
  const change = pairCards.append("p").attr("class", "fp-compare-change");
  change.append("span").text("Fossil generation, 2019 to 2025");
  change.append("strong").text(c => COMPARE_YEARS.map(year => fmtTWh(c.years.get(year).fossilTWh)).join(" → "));
  pairCards.each(function(c) { sourceTable(d3.select(this), c); });
  const announcement = root.append("p").attr("class", "fp-compare-status").attr("role", "status");
  let activeYear;

  function showYear(year) {
    if (year === activeYear) return;
    const previousYear = activeYear;
    const animate = previousYear !== undefined;
    activeYear = year;
    yearButtons.attr("aria-pressed", value => String(value === year));
    yearLabel.each(function (_, index) {
      if (animate) rollNumber(this, String(year), {
        from: String(previousYear), direction: Math.sign(year - previousYear), delay: index * 30
      });
      else this.textContent = year;
    });
    root.attr("data-year", year);
    drawSquares(grids, c => c.years.get(year).squares)
      .style("--fp-cell-delay", (f, i) => `${(i % 10 + Math.floor(i / 10)) * 12}ms`);
    grids.attr("aria-label", c => {
      const snapshot = c.years.get(year);
      return `${c.name}, ${year} electricity mix. Approximate 100-cell grid. ` +
        `${fmtPct(snapshot.renewables)} renewable and ${fmtPct(snapshot.fossilShare)} fossil. Source shares are listed below.`;
    });
    readings.forEach(({ cells, key, format }, row) => cells.each(function (c, column) {
      const value = c.years.get(year)[key];
      if (animate) {
        const previous = c.years.get(previousYear)[key];
        rollNumber(this, format(value), {
          from: format(previous), direction: Math.sign(value - previous), delay: 25 + row * 20 + column * 30
        });
      } else this.textContent = format(value);
    }));
    if (animate) announcement.text(`Showing ${year} electricity mixes for Germany and China.`);
  }

  showYear(COMPARE_YEARS.at(-1));
}

function stat(list, label, className = "") {
  const row = list.append("div");
  row.append("dt").text(label);
  return row.append("dd").attr("class", className);
}

function sourceTable(country, c) {
  const details = country.append("details").attr("class", "fp-compare-details");
  details.append("summary").text("Source shares by year");
  const table = details.append("table").attr("aria-label", `${c.name} electricity generation shares by source`);
  const heading = table.append("thead").append("tr");
  heading.append("th").attr("scope", "col").text("Source");
  heading.selectAll("th[data-year]").data(COMPARE_YEARS).join("th")
    .attr("scope", "col").attr("data-year", year => year).text(year => year);
  const rows = table.append("tbody").selectAll("tr").data(FUELS).join("tr");
  const labels = rows.append("th").attr("scope", "row");
  labels.append("span").attr("class", "fp-compare-swatch").attr("aria-hidden", "true")
    .style("background-color", f => f.color);
  labels.append("span").text(f => f.fuel);
  rows.selectAll("td").data((f, index) => COMPARE_YEARS.map(year => ({
    year, share: c.years.get(year).sourceShares[index]
  }))).join("td")
    .attr("data-year", cell => cell.year).text(cell => fmtPct(cell.share));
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
  selectedMetric = metric;
  items.forEach(c => {
    c.s19 = metricShare(c.m19, metric);
    c.s25 = metricShare(c.m25, metric);
    c.change = c.s25 - c.s19;
  });
  const focusedCard = cards.nodes().find(card => card === document.activeElement);
  cards.sort((a, b) => b.change - a.change || b.total25 - a.total25).order();
  if (focusedCard && document.activeElement !== focusedCard) focusedCard.focus({ preventScroll: true });
  cards.classed("selected", c => c.iso3 === state.selectedCountry)
    .attr("aria-pressed", c => (c.iso3 === state.selectedCountry ? "true" : "false"))
    .attr("aria-label", c => `${c.name}: ${metricLabel(metric)} share ${fmtPct(c.s25)} in 2025, ${fmtPP(c.change)} since 2019. Select to show this country.`);
  cards.select(".card-meta").html(c => `<span class="chg">${fmtPP(c.change)}</span>${cap(metricLabel(metric))} ${fmtPct(c.s25)} in 2025`);
  d3.select("#fp-sub").text(`${items.length} largest producers in this cohort, 2025 · one square ≈ 1% of generation (rounded) · sorted by change in ${metricLabel(metric)} share, 2019→2025`);
}

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

function tip(event, c) {
  const rows = FUELS.filter(f => c.m25.get(f.fuel) > 0).map(f => {
    const v = c.m25.get(f.fuel);
    return `<div class="tt-row"><span><span class="tt-sw" style="background:${f.color}"></span>${f.fuel}</span><b>${fmtPct((v / c.total25) * 100)}</b></div>`;
  }).join("");
  const s19 = metricShare(c.m19, selectedMetric), s25 = metricShare(c.m25, selectedMetric);
  showTip(event, `<div class="tt-title">${escapeHTML(c.name)} · 2025 · ${fmtTWh(c.total25)}</div>${rows}
    <div class="tt-row" style="margin-top:4px"><span>${escapeHTML(cap(metricLabel(selectedMetric)))} 2019→2025</span><b>${fmtPct(s19)} → ${fmtPct(s25)}</b></div>`);
}
