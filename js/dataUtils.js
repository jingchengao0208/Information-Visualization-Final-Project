import { FUELS, GROUP_OF, YEARS } from "./palette.js";

export function buildData(yearly, countries) {
  if (!countries.length || !yearly.length) throw new Error("The electricity dataset is empty.");
  const codes = new Set(countries.map(d => d.iso3));
  if (codes.size !== countries.length) throw new Error("Duplicate countries in countries.csv.");
  const keys = new Set();
  for (const row of yearly) {
    const key = `${row.iso3}|${row.year}|${row.fuel}`;
    if (!codes.has(row.iso3) || !YEARS.includes(row.year) || GROUP_OF.get(row.fuel) !== row.group ||
        !Number.isFinite(row.twh) || row.twh < 0 || keys.has(key)) throw new Error(`Invalid or duplicate electricity row: ${key}`);
    keys.add(key);
  }
  const sum = v => d3.sum(v, d => d.twh);
  const data = {
    yearly,
    countries,
    names: new Map(countries.map(d => [d.iso3, d.country])),
    byCountry: d3.rollup(yearly, sum, d => d.iso3, d => d.year, d => d.fuel),
    cohort: d3.rollup(yearly, sum, d => d.year, d => d.fuel)
  };
  for (const country of countries) {
    if (YEARS.some(year => total(mix(data, country.iso3, year)) <= 0)) throw new Error(`Incomplete annual coverage: ${country.iso3}`);
    const start = metricShare(mix(data, country.iso3, 2019), "Renewables");
    const end = metricShare(mix(data, country.iso3, 2025), "Renewables");
    if (Math.abs(start - country.share_2019) > 0.02 || Math.abs(end - country.share_2025) > 0.02 ||
        Math.abs(end - start - country.change_pp) > 0.02) throw new Error(`Inconsistent shares: ${country.iso3}`);
  }
  return data;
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
