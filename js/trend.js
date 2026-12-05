import { YEARS, GROUP_COLORS, fmtTWh, fmtPct, duration } from "./palette.js";
import { mix, total, metricValue, scopeLabel } from "./dataUtils.js";
import { showTip, hideTip } from "./tooltip.js";

const W = 560, H = 300;
const M = { top: 28, right: 118, bottom: 30, left: 56 };
const SERIES = ["Renewables", "Fossil"];

let data, svg, gx, gy, gGrid, gLines, gLabels, gDots, x, y;

export function init(container, d) {
  data = d;
  svg = d3.select(container).append("svg")
    .attr("viewBox", `0 0 ${W} ${H}`)
    .attr("role", "img")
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
  gx.call(d3.axisBottom(x).tickFormat(d3.format("d")).tickSizeOuter(0));
}

function seriesFor(iso3) {
  return SERIES.map(group => ({
    group,
    values: YEARS.map(year => {
      const m = mix(data, iso3, year);
      const v = metricValue(m, group);
      return { year, twh: v, share: total(m) ? (v / total(m)) * 100 : 0 };
    })
  }));
}

export function update(state) {
  const iso3 = state.selectedCountry;
  const series = seriesFor(iso3);
  const max = d3.max(series, s => d3.max(s.values, v => v.twh)) || 1;
  y.domain([0, max * 1.08]).nice();
  const t = svg.transition().duration(duration());

  gy.transition(t).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(",")).tickSizeOuter(0));
  gGrid.transition(t).call(d3.axisLeft(y).ticks(5).tickSize(-(W - M.left - M.right)).tickFormat(""));

  const line = d3.line().x(d => x(d.year)).y(d => y(d.twh));
  gLines.selectAll("path").data(series, d => d.group).join(
    enter => enter.append("path").attr("fill", "none").attr("stroke-width", 2.5)
      .attr("stroke", d => GROUP_COLORS[d.group]).attr("d", d => line(d.values)),
    upd => upd.call(u => u.transition(t).attr("d", d => line(d.values)))
  );

  const dots = series.flatMap(s => s.values.map(v => ({ ...v, group: s.group })));
  gDots.selectAll("circle").data(dots, d => d.group + d.year).join(
    enter => enter.append("circle").attr("class", "dot").attr("r", 4.5)
      .attr("fill", "#fff").attr("stroke-width", 2)
      .attr("stroke", d => GROUP_COLORS[d.group])
      .attr("cx", d => x(d.year)).attr("cy", d => y(d.twh))
      .attr("tabindex", 0)
      .on("pointerenter pointermove focus", (event, d) => tip(event, d, iso3))
      .on("pointerleave blur", hideTip),
    upd => upd.call(u => u.transition(t).attr("cy", d => y(d.twh)))
  ).on("pointerenter pointermove focus", (event, d) => tip(event, d, iso3));

  const ends = series.map(s => ({ group: s.group, last: s.values[s.values.length - 1] }));
  const ly = ends.map(e => y(e.last.twh));
  if (Math.abs(ly[0] - ly[1]) < 30) {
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
  }).call(g => {
    g.transition(t).attr("transform", (d, i) => `translate(${x(2025) + 10},${ly[i]})`);
    g.select(".series-label").attr("fill", d => GROUP_COLORS[d.group]).text(d => d.group);
    g.select(".series-value").text(d => fmtTWh(d.last.twh));
  });

  d3.select("#trend-sub").text(`${scopeLabel(data, iso3)} · generation per year, 2019–2025`);
  note(series);
}

function tip(event, d, iso3) {
  showTip(event, `<div class="tt-title">${scopeLabel(data, iso3)} · ${d.year}</div>
    <div class="tt-row"><span><span class="tt-sw" style="background:${GROUP_COLORS[d.group]}"></span>${d.group}</span><b>${fmtTWh(d.twh)}</b></div>
    <div class="tt-row"><span>Share of generation</span><b>${fmtPct(d.share)}</b></div>`);
}

function note(series) {
  const [ren, fos] = series.map(s => s.values[s.values.length - 1].twh - s.values[0].twh);
  const fos19 = series[1].values[0].twh;
  const signed = v => (v >= 0 ? "+" : "−") + fmtTWh(Math.abs(v));
  let pill, color;
  if (fos19 > 0 && Math.abs(fos) / fos19 < 0.02) { pill = "Fossil about flat"; color = "#5a6375"; }
  else if (fos < 0) { pill = "Fossil fell"; color = GROUP_COLORS.Renewables; }
  else { pill = "Fossil rose"; color = GROUP_COLORS.Fossil; }
  d3.select("#trend-note").html(
    `<span class="pill" style="background:${color}">${pill}</span>2019→2025: renewables ${signed(ren)}, fossil ${signed(fos)}`
  );
}
