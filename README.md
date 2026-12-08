# Power Atlas

Is renewable power replacing fossil power? A five-step scroll story and linked D3 explorer of electricity generation in a fixed cohort of 78 countries and economies, 2019–2025.

Rohan Ahmad (ra4059) and Jingchen Gao (jg7920) · Information Visualization final project, 2026.

[GitHub Pages website](https://jingchengao0208.github.io/Information-Visualization-Final-Project/)

## Run locally

From the project folder:

```bash
python3 -m http.server 4173
```

Open [localhost:4173](http://localhost:4173/). D3 v7.9.0, the prepared data and map boundaries are stored locally. The website has no npm dependencies or build step; it needs HTTP to load its CSV and JSON files.

## Explore

Scroll through the story or jump directly to a chapter using the controls beneath the opening globe. In the China chapter, switch between fossil power's share and generation to compare how Germany and China changed. The Germany and China chapters both link to the explorer with the relevant country selected.

In the explorer, rotate the globe by dragging or using the arrow keys. Reset view returns to the starting orientation, and Focus country centers the selection. Select a country on the globe, in its dropdown or on a fingerprint card. Click the selected country again or choose All countries in the dropdown to clear the country filter. Treemap groups expand, and fuel selections update the globe metric and fingerprint order and labels. Reset restores all 78 countries, Renewables and the treemap root.

The line chart compares renewable and fossil generation in TWh. The globe shows the selected metric's change in generation share, in percentage points. The treemap shows the 2025 mix. Its percentages refer to all generation, including when a group is expanded. The fingerprint comparison shows Germany and China in 2019 and 2025, with exact values available in a table. The 24 largest generators in the cohort appear below as rounded 100-square fuel mixes. Hover or use keyboard focus for exact values.

## Modules

| File | Responsibility |
|---|---|
| `js/globe.js` | Rotatable globe, country selection, legends and shared story/explorer globe renderer — Jingchen |
| `js/story.js` | Scroll navigation, globe presets and story text calculated from the data — Jingchen |
| `js/story-comparison.js` | Germany and China fossil power comparison in percent and TWh |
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

The source contains 88 reporting areas, with complete coverage for 81. The fixed coverage uses 79 of those source areas, including the two source series combined into the China entry. `data/cohort.csv` lists the 78 displayed entries. Dominican Republic (`DOM`) and Iran (`IRN`) are eligible outside the fixed coverage. Other exclusions and missing months are listed in `data/metadata.json`.

The standard-library Python pipeline:

- Keeps nine non-aggregated fuels and excludes regional totals, demand, net imports and aggregate fuel groups.
- Requires 12 distinct valid months in every year from 2019 through 2025 for each included country/economy.
- Checks duplicate keys, non-negative finite generation and each country's monthly fuel sum against source Total generation, allowing source rounding.
- Preserves reported zeros and does not fill missing values or absent fuel rows.
- Sums the mainland and Taiwan source series for China by year and fuel after validating each series. Calculates annual shares from the resulting TWh totals.

| Prepared file | Contents |
|---|---|
| `data/yearly.csv` | 3,829 country/year/fuel records: `iso3,country,year,fuel,group,twh` |
| `data/countries.csv` | 78 country summaries: `iso3,country,share_2019,share_2025,change_pp` |
| `data/cohort.csv` | Fixed country/economy codes and names |
| `data/metadata.json` | Source URL, dates, SHA256, license, exclusions, checks and summary values |
| `data/world.geojson` | Natural Earth boundaries with ISO3 identifiers. The China feature includes the Taiwan polygon. |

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

[Requirement checklist](docs/requirements-checklist.md) maps the implemented features, validation and remaining course steps. The [four-page final report](output/pdf/power-atlas-final-report.pdf) records the December 6 project snapshot for team review. The report and source have not been submitted to Gradescope.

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
- [Chapter art](assets/chapters) uses original ImageGen illustrations encoded as 1672 × 941 WebP files.

<details>
<summary>ImageGen prompts for the chapter art</summary>

Common prompt for all five scenes

> Use case: photorealistic-natural. Create one original, high-resolution ultrawide landscape photograph to serve as a semi-transparent background for the Power Atlas electricity-data website. Approximately 16:9 or wider, full bleed, sharp natural photographic detail at high resolution. [Chapter scene below.] Use clean, understated film color grading and a consistent documentary-editorial style. The web interface will supply the text, overlays and data graphics. Entire image is a scene with no letters, numbers, labels, labels on buildings, logos, borders, diagram elements, or watermarks.

- **overview.webp** Night side of Earth seen from low orbit as a broad, shallow curved horizon receding across the lower third of the frame. Across the land, delicate amber city lights glimmer beneath thin cloud and a cyan atmospheric rim. Cold deep navy open space above. The camera feels like a real orbital photograph, not a globe logo or a graphical model. Composition with the brightest texture on the far right and bottom edge; deep, quiet, empty upper and left regions.
- **solar.webp** A high drone aerial over kilometer-scale photovoltaic arrays, strong diagonal repetition of solar modules and narrow dark access lanes, subtle silver reflections off deep blue glass. The brightest panels gather in the right half of the frame. The left edge is simple, darker land and gently shadowed rows. The frame has realistic small detail, a restrained cobalt and teal palette and a faint warm horizon haze.
- **germany.webp** Wind turbines on open Central European farmland along a misty low horizon at blue hour, softly rolling fields and a few distant trees. Thin turbine silhouettes and rotor blades are cleanly legible on the right half, some fine grass and field detail below. Left and upper areas are quiet open deep slate sky. Restrained cool blue-green palette with a quiet muted amber glow near the horizon.
- **china.webp** Atmospheric aerial night photograph of a large modern East Asian city and its electricity infrastructure, long elevated roads, lit industrial areas and a dense skyline fading into haze, modern urban scale without famous landmarks. The light concentrates along the right and lower side, with deep navy open sky and shadowed texture at the left. Sparse amber and turquoise night lights, no over-saturated neon, plausible documentary detail.
- **conclusion.webp** Several high-voltage electrical transmission pylons receding across open terrain at last light, with sweeping transmission wires that pull the eye toward the horizon on the right. A thin band of muted copper light at the bottom, mostly midnight blue atmosphere and quiet negative space left and above. Delicate realistic silhouettes, rich low-light detail, editorial energy infrastructure photography.

</details>

Codex assisted with Jingchen's globe, story and data preparation modules, data checks, and integration fixes across the shared website. This assistance is disclosed as part of the project implementation.

For GitHub Pages, select Deploy from a branch, `main`, and the root folder in the repository's Pages settings. All asset paths are relative so the site works under the repository's Pages URL.
