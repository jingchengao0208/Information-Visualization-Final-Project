import { FUELS, GROUP_OF } from "./palette.js";

export function buildData(yearly, countries) {
  const sum = v => d3.sum(v, d => d.twh);
  return {
    yearly,
    countries,
    names: new Map(countries.map(d => [d.iso3, d.country])),
    byCountry: d3.rollup(yearly, sum, d => d.iso3, d => d.year, d => d.fuel),
    cohort: d3.rollup(yearly, sum, d => d.year, d => d.fuel)
  };
}

export function mix(data, iso3, year) {
  const years = iso3 ? data.byCountry.get(iso3) : data.cohort;
  const fuels = years && years.get(year);
  return new Map(FUELS.map(f => [f.fuel, (fuels && fuels.get(f.fuel)) || 0]));
}

export function total(m) {
  return d3.sum(m.values());
}

export function metricValue(m, metric) {
  let v = 0;
  for (const [fuel, twh] of m) if (fuel === metric || GROUP_OF.get(fuel) === metric) v += twh;
  return v;
}

export function metricShare(m, metric) {
  const t = total(m);
  return t > 0 ? (metricValue(m, metric) / t) * 100 : 0;
}

export function scopeLabel(data, iso3) {
  return iso3 ? data.names.get(iso3) || iso3 : `All ${data.countries.length} countries`;
}

export function metricLabel(metric) {
  return metric.toLowerCase();
}
