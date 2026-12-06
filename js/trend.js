import { YEARS, GROUP_COLORS, fmtTWh, fmtPct, duration, textOn } from "./palette.js";
import { mix, total, metricValue, scopeLabel } from "./dataUtils.js";
import { showTip, hideTip, escapeHTML } from "./tooltip.js";

const W = 560, H = 300;
const M = { top: 28, right: 118, bottom: 30, left: 56 };
const SERIES = ["Renewables", "Fossil"];

let data, svg, gx, gy, gGrid, gLines, gLabels, gDots, empty, x, y;

export function init(container, d) {
  data = d;
  svg = d3.select(container).append("svg")
    .attr("viewBox", `0 0 ${W} ${H}`)
    .attr("role", "group")
    .attr("aria-labelledby", "h-trend trend-sub");
  x = d3.scalePoint().domain(YEARS).range([M.left, W - M.right]).padding(0.1);
  y = d3.scaleLinear().range([H - M.bottom, M.top]);
  gGrid = svg.append("g").attr("class", "grid-line").attr("transform", `translate(${M.left},0)`);
  gx = svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - M.bottom})`);
  gy = svg.append("g").attr("class", "axis").attr("transform", `translate(${M.left},0)`);
  svg.append("text").attr("class", "series-value").attr("x", M.left - 8).attr("y", 10).attr("text-anchor", "end").text("TWh");
  gLines = svg.append("g");
  gDots = svg.append("g");
  gLabels = svg.append("g");
  empty = svg.append("text").attr("x", W / 2).attr("y", H / 2)
    .attr("text-anchor", "middle").attr("class", "series-value");
  gx.call(d3.axisBottom(x).tickFormat(d3.format("d")).tickSizeOuter(0));
}

function seriesFor(iso3) {
  return SERIES.map(group => ({
    group,
    values: YEARS.map(year => {
      const m = mix(data, iso3, year);
      const v = metricValue(m, group);
      const sum = total(m);
      return { year, twh: sum > 0 ? v : NaN, share: sum > 0 ? (v / sum) * 100 : NaN };
    })
  }));
}

export function update(state) {
  hideTip();
  const iso3 = state.selectedCountry;
  const series = seriesFor(iso3);
  const hasData = series.some(s => s.values.some(v => Number.isFinite(v.twh)));
  empty.text(hasData ? "" : "No generation data for this selection");
  const max = d3.max(series, s => d3.max(s.values, v => v.twh)) || 1;
  y.domain([0, max * 1.08]).nice();
  const t = svg.transition().duration(duration());

  gy.transition(t).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(",")).tickSizeOuter(0));
  gGrid.transition(t).call(d3.axisLeft(y).ticks(5).tickSize(-(W - M.left - M.right)).tickFormat(""));

  const line = d3.line().defined(d => Number.isFinite(d.twh)).x(d => x(d.year)).y(d => y(d.twh));
  gLines.selectAll("path").data(series, d => d.group).join(
    enter => enter.append("path").attr("fill", "none").attr("stroke-width", 2.5)
      .attr("stroke", d => GROUP_COLORS[d.group]).attr("d", d => line(d.values)),
    upd => upd.call(u => u.transition(t).attr("d", d => line(d.values)))
  ).attr("stroke-dasharray", d => d.group === "Fossil" ? "7 4" : null);

  const dots = series.flatMap(s => s.values.filter(v => Number.isFinite(v.twh)).map(v => ({ ...v, group: s.group })));
  gDots.selectAll("circle").data(dots, d => d.group + d.year).join(
    enter => enter.append("circle").attr("class", "dot").attr("r", 4.5)
      .attr("fill", "#fff").attr("stroke-width", 2)
      .attr("stroke", d => GROUP_COLORS[d.group])
      .attr("cx", d => x(d.year)).attr("cy", d => y(d.twh))
      .attr("tabindex", 0)
      .on("pointerenter pointermove focus", (event, d) => tip(event, d, iso3))
      .on("pointerleave blur", hideTip),
    upd => upd.call(u => u.transition(t).attr("cy", d => y(d.twh))),
    exit => exit.remove()
  ).attr("role", "img")
    .attr("aria-label", d => `${scopeLabel(data, iso3)}, ${d.year}, ${d.group}: ${fmtTWh(d.twh)}, ${fmtPct(d.share)} of generation`)
    .on("pointerenter pointermove focus", (event, d) => tip(event, d, iso3));

  const ends = series.map(s => ({ group: s.group, last: s.values[s.values.length - 1] }))
    .filter(s => Number.isFinite(s.last.twh));
  const ly = ends.map(e => y(e.last.twh));
  if (ly.length === 2 && Math.abs(ly[0] - ly[1]) < 30) {
    const mid = (ly[0] + ly[1]) / 2;
    const up = ly[0] <= ly[1] ? 0 : 1;
    ly[up] = mid - 15;
    ly[1 - up] = mid + 15;
  }
  gLabels.selectAll("g.end").data(ends, d => d.group).join(enter => {
    const g = enter.append("g").attr("class", "end");
    g.append("text").attr("class", "series-label");
    g.append("text").attr("class", "series-value").attr("dy", 14);
    return g;
  }, update => update, exit => exit.remove()).call(g => {
    g.transition(t).attr("transform", (d, i) => `translate(${x(2025) + 10},${Math.max(18, Math.min(H - 22, ly[i]))})`);
    g.select(".series-label").attr("fill", "#1b2333").text(d => d.group);
    g.select(".series-value").text(d => fmtTWh(d.last.twh));
  });

  d3.select("#trend-sub").text(`${scopeLabel(data, iso3)} · annual generation, 2019–2025 · both lines remain visible when a fuel is selected`);
  note(series, hasData);
}

function tip(event, d, iso3) {
  showTip(event, `<div class="tt-title">${escapeHTML(scopeLabel(data, iso3))} · ${d.year}</div>
    <div class="tt-row"><span><span class="tt-sw" style="background:${GROUP_COLORS[d.group]}"></span>${d.group}</span><b>${fmtTWh(d.twh)}</b></div>
    <div class="tt-row"><span>Share of generation</span><b>${fmtPct(d.share)}</b></div>`);
}

function note(series, hasData) {
  if (!hasData) {
    d3.select("#trend-note").text("Select a country with complete generation data.");
    return;
  }
  const [ren, fos] = series.map(s => s.values[s.values.length - 1].twh - s.values[0].twh);
  const signed = v => (v >= 0 ? "+" : "−") + fmtTWh(Math.abs(v));
  let pill, color;
  if (!Number.isFinite(ren) || !Number.isFinite(fos)) {
    d3.select("#trend-note").text("The 2019 and 2025 endpoints are required to compare change.");
    return;
  }
  if (Math.abs(fos) < 1e-9) { pill = "Fossil unchanged"; color = "#5a6375"; }
  else if (fos < 0) { pill = "Fossil fell"; color = GROUP_COLORS.Renewables; }
  else { pill = "Fossil rose"; color = GROUP_COLORS.Fossil; }
  d3.select("#trend-note").html(
    `<span class="pill" style="background:${color};color:${textOn(color)}">${pill}</span>2019→2025: renewables ${signed(ren)}, fossil ${signed(fos)}`
  );
}
