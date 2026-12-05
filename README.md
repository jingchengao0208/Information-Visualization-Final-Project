# Power Atlas

Is renewable power replacing fossil power? A scroll story and linked explorer built with D3 v7 on Ember's Monthly Electricity Data (79 countries, 2019–2025).

## Run it locally

Open the folder in VS Code and start **Live Server** on `index.html`. The page loads CSV files, so it must run on `http://`, not by double-clicking the file.

## Folder structure

```
index.html            page layout: hero, story (5 steps), explorer grid, footer
styles.css            all styling
lib/d3.v7.9.0.min.js  D3 (local copy)
data/yearly.csv       iso3, country, year, fuel, group, twh
data/countries.csv    iso3, country, share_2019, share_2025, change_pp
js/main.js            loads data, holds shared state, calls update() on every view
js/palette.js         fuel order and colours, number formats
js/dataUtils.js       mix(), metricShare(), scopeLabel() helpers
js/tooltip.js         shared tooltip
js/trend.js           renewables vs fossil line chart              (Rohan)
js/treemap.js         zoomable 2025 mix treemap                    (Rohan)
js/fingerprints.js    24 country 10x10 fuel grids                  (Rohan)
js/globe.js           placeholder, replace with the 3D globe       (Jingchen)
js/story.js           scroll observer starter, add globe presets   (Jingchen)
tools/make_test_data.py   temporary CSV builder, replace with prepare_data.py (Jingchen)
```

## Interface contract

Every view is an ES module that exports two functions:

```js
export function init(container, data, actions) {}
export function update(state) {}
```

`container` is the DOM element the view draws into: `#explore-globe`, `#trend`, `#treemap`, `#fingerprints` (the story globe slot is `#story-globe`).

`data` (built once in `main.js`):

| field | meaning |
|---|---|
| `yearly` | rows of yearly.csv |
| `countries` | rows of countries.csv |
| `names` | Map iso3 → country name |
| `byCountry` | Map iso3 → year → fuel → TWh |
| `cohort` | Map year → fuel → TWh (all 79 countries) |

`state` (owned by `main.js`):

| field | values |
|---|---|
| `mode` | `"story"` or `"explore"` |
| `activeStep` | 0–4 |
| `selectedCountry` | ISO3 code or `null` (null = all 79 countries) |
| `selectedMetric` | a group (`Renewables`, `Fossil`, `Nuclear`) or one fuel |
| `treemapPath` | `[]` for the root, or `[group]` when zoomed |

`actions` (views call these, never change state directly):

| action | effect |
|---|---|
| `onCountryClick(iso3)` | select a country; clicking it again clears it |
| `onFuelClick(metric, path)` | set the metric and treemap zoom |
| `onStep(i)` | story step i is active |
| `onModeChange(mode)` | story / explore |
| `onReset()` | all countries, Renewables, treemap root |

Fuels: Solar, Wind, Bioenergy, Hydro, Other renewables (group Renewables); Nuclear (Nuclear); Gas, Coal, Other fossil (Fossil). Shares are computed from annual TWh totals, never averaged monthly percentages.

## Publish

Push to GitHub → Settings → Pages → Deploy from a branch → `main` / root. Keep all paths relative (`data/yearly.csv`, not `/data/yearly.csv`).

## Data credit

Ember, Monthly Electricity Data (CC BY 4.0), downloaded November 2026. Natural Earth 1:110m boundaries (public domain).
