# Power Atlas

Is renewable power replacing fossil power? A five-step scroll story and linked D3 explorer of electricity generation in a fixed cohort of 79 countries and economies, 2019–2025.

Rohan Ahmad (ra4059) and Jingchen Gao (jg7920) · Information Visualization final project, 2026.

[GitHub Pages website](https://jingchengao0208.github.io/Information-Visualization-Final-Project/)

## Run locally

From the project folder:

```bash
python3 -m http.server 4173
```

Open [localhost:4173](http://localhost:4173/). D3 v7.9.0, the prepared data and map boundaries are stored locally. The website has no npm dependencies or build step; it needs HTTP to load its CSV and JSON files.

## Explore

Scroll through the story or use its Previous/Next buttons. In the explorer, rotate the globe by dragging, arrow keys or the rotation buttons. Select a country on the globe, in its dropdown or on a fingerprint card. Click the selected country again or choose All countries in the dropdown to clear the country filter. Treemap groups expand, and fuel selections update the globe metric and fingerprint order and labels. Reset restores all 79 countries, Renewables and the treemap root.

The line chart compares renewable and fossil generation in TWh. The globe shows the selected metric's change in generation share, in percentage points. The treemap shows the 2025 mix; its percentages always refer to all generation, including when a group is expanded. Fingerprints show the 24 largest generators in the cohort using rounded 100-square fuel mixes; hover or keyboard focus gives exact values.

## Modules

| File | Responsibility |
|---|---|
| `js/globe.js` | Rotatable globe, country selection, legends and shared story/explorer globe renderer — Jingchen |
| `js/story.js` | Scroll navigation, globe presets and story text calculated from the data — Jingchen |
| `prepare_data.py` | Monthly source validation and annual data preparation — Jingchen |
| `js/trend.js` | Renewable and fossil generation line chart — Rohan |
| `js/treemap.js` | Fuel mix and group zoom — Rohan |
| `js/fingerprints.js` | Country fuel grids and selection — Rohan |
| `js/main.js`, `js/state.js` | Data loading, shared state and linked interactions — Jingchen |
| `js/dataUtils.js`, `js/palette.js`, `js/tooltip.js` | Aggregation, fuel definitions, formatting and tooltips |
| `index.html`, `styles.css` | Page structure and responsive layout — Rohan |

View modules expose `init(container, data, actions)` and `update(state)`. `main.js` passes selections through `state.js`; views call actions rather than changing shared state directly. The data model contains annual rows, country summaries, country names, country/year/fuel totals and cohort/year/fuel totals.

## Data and preparation

Source: [Ember Monthly Electricity Data](https://ember-energy.org/data/monthly-electricity-data/), [official generation CSV](https://files.ember-energy.org/public-downloads/generation/outputs/release_generation_monthly_global.csv), [methodology](https://files.ember-energy.org/public-downloads/ember_electricity_data_methodology.pdf). The checked-in data uses the **December 1, 2026 release, retrieved December 6, 2026**, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The source contains 88 countries/economies; 81 have complete coverage for this period. `data/cohort.csv` preserves the project's original 79-country cohort. Dominican Republic (`DOM`) and Iran (`IRN`), now also eligible, remain outside that fixed cohort. Other exclusions and missing months are listed in `data/metadata.json`.

The standard-library Python pipeline:

- Keeps nine non-aggregated fuels and excludes regional totals, demand, net imports and aggregate fuel groups.
- Requires 12 distinct valid months in every year from 2019 through 2025 for each included country/economy.
- Checks duplicate keys, non-negative finite generation and each country's monthly fuel sum against source Total generation, allowing source rounding.
- Preserves reported zeros and does not fill missing values or absent fuel rows.
- Sums monthly TWh and calculates annual shares from annual generation totals, rather than averaging monthly percentages.

| Prepared file | Contents |
|---|---|
| `data/yearly.csv` | 3,885 country/year/fuel records: `iso3,country,year,fuel,group,twh` |
| `data/countries.csv` | 79 country summaries: `iso3,country,share_2019,share_2025,change_pp` |
| `data/cohort.csv` | Fixed country/economy codes and names |
| `data/metadata.json` | Source URL, dates, SHA256, license, exclusions, checks and summary values |
| `data/world.geojson` | Natural Earth boundaries with ISO3 identifiers |

To refresh from the current official source:

```bash
python3 prepare_data.py
```

If Python on macOS reports a certificate verification error, use the operating system's trusted certificate bundle for this command:

```bash
SSL_CERT_FILE=/etc/ssl/cert.pem python3 prepare_data.py
```

The download URL is updated over time, so a fresh download may revise historical values. To reproduce the checked-in snapshot, use a local source CSV matching the SHA256 in `data/metadata.json`:

```bash
python3 prepare_data.py \
  --source /tmp/power-atlas-ember-monthly.csv \
  --cohort data/cohort.csv \
  --output data \
  --retrieved-at 2026-12-06 \
  --release-date 2026-12-01 \
  --source-last-modified 'Tue, 01 Dec 2026 19:21:58 GMT'
```

The raw monthly CSV is not committed. The pipeline stops before writing if a fixed-cohort country loses complete coverage or the source fails validation.

## Checks

```bash
python3 -m unittest discover -s tests -p 'test_*.py' -v
node --test tests/*.test.mjs
```

Python tests exercise the preprocessing CLI with temporary fixtures. Node's built-in tests cover data and interaction logic; no package installation is required.

## Course deliverables

[Requirement checklist](docs/requirements-checklist.md) maps the implemented features, validation and remaining course steps. A [four-page final report](output/pdf/power-atlas-final-report.pdf) includes the actual design, data, changes and technical reflection for team review. The report and source have not been submitted to Gradescope.

The optional PDF builder uses separate dependencies; these are not needed to run the website:

```bash
python3 -m pip install -r docs/requirements-report.txt
python3 docs/build_report.py --public-verified
```

Use `--public-verified` only after checking the current published website. The builder reads the checked-in metadata and actual browser screenshot.

For the Gradescope **Source Code** assignment, run `python3 docs/package_submission.py`. Upload `output/submission/Power-Atlas-Source-Code.zip` to Q1; it contains the dataset, a complete working `src/` folder and root `package.json`. Paste the public GitHub Pages URL into Q2. The report is a separate course deliverable and is excluded from this ZIP.

## Interpretation and limits

Results describe this fixed cohort, not the entire world or a representative sample. These are generation figures, not installed capacity or electricity consumption; imports are excluded from the generation denominator. Monthly sums can differ from Ember's separately reconciled annual dataset, and national coverage and estimates vary by source.

Renewables include solar, wind, hydro, bioenergy and other renewables. Nuclear is separate. Renewable does not mean zero emissions, and hydro output is sensitive to rainfall. A higher renewable share can coexist with growing fossil generation; the comparisons show patterns and do not establish causation.

## Credits and deployment

- Electricity data: [Ember](https://ember-energy.org/data/monthly-electricity-data/), CC BY 4.0; transformations and cohort selection are documented above.
- Boundaries: [Natural Earth](https://www.naturalearthdata.com/), public domain. The map uses 1:110m countries, with 1:10m geometry for Malta and Singapore.
- Visualization library: [D3](https://d3js.org/), v7.9.0, [ISC license](lib/D3-LICENSE); local copy in `lib/`.

Codex assisted with Jingchen's globe, story and data preparation modules, data checks, and integration fixes across the shared website. This assistance is disclosed as part of the project implementation.

For GitHub Pages, select Deploy from a branch, `main`, and the root folder in the repository's Pages settings. All asset paths are relative so the site works under the repository's Pages URL.
