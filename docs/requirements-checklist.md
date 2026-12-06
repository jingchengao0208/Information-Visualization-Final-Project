# Course requirements and completion record

Reviewed on 6 December 2026 against the [Fall 2026 final project guideline](https://docs.google.com/document/d/1Oj3zri8NSNkgc2Ljl9fWl6jdBYVaPlX-MGiRjePTWo4/edit). This records implementation evidence and remaining deliverables; it does not predict a grade.

## Implementation

| Course requirement | Current evidence | Status |
| --- | --- | --- |
| Use D3.js, Vega-Lite, or both | [index.html](../index.html) loads the local D3 v7.9.0 library; the views use D3 scales, SVG, hierarchy and geographic projection. | Implemented |
| Deploy as a static GitHub Pages website, accessible without signing in | [Public website](https://jingchengao0208.github.io/Information-Visualization-Final-Project/) built successfully from `main`. Browser readback without a sign-in loaded all four views and linked Germany selection and Reset. | Published and verified on 6 December 2026. |
| At least three distinct views for a two-person team | Four complementary views: geographic share change, annual generation trends, hierarchical fuel composition and country fuel fingerprints. See [globe.js](../js/globe.js), [trend.js](../js/trend.js), [treemap.js](../js/treemap.js) and [fingerprints.js](../js/fingerprints.js). Story presets reuse the globe and are not counted as additional views. | Implemented |
| At least one geomap, node-link diagram or treemap | The orthographic globe displays real country polygons; the treemap groups nine fuels under Renewables, Fossil and Nuclear. | Implemented: geomap and treemap |
| Link at least two views; tooltips alone are insufficient | Country selection updates the globe, trend and treemap, and outlines the country's fingerprint when it is among the 24 displayed cards. Fuel/group selection updates the map metric, card order and treemap zoom; the trend retains renewable/fossil context. [main.js](../js/main.js) dispatches shared state from [state.js](../js/state.js). | Implemented |
| Support two or three meaningful questions for a defined audience | Three student-facing comparison tasks are mapped below. Five story steps introduce the distinction between share and absolute generation. [story.js](../js/story.js) derives the narrative values from the same data as the explorer. | Implemented |
| Use real, credited data and inspect/preprocess it | [prepare_data.py](../prepare_data.py), [cohort.csv](../data/cohort.csv), [metadata.json](../data/metadata.json), prepared CSVs and the website footer record sources, processing and limitations. | Implemented |
| Appropriate encodings, labels, legends, contrast and accessible controls; do not rely on colour alone | Map legend and numeric country summary; country selector; rotation buttons and arrow/Home keys; story navigation; labelled trend endpoints and dashed fossil line; focusable data marks, buttons and tooltips; selection outlines; reduced-motion support; responsive layout and skip link. See [index.html](../index.html), [styles.css](../styles.css) and view modules. | Features implemented; this is not a formal accessibility conformance audit. |
| Credit external libraries, templates and code | The website footer credits Ember, Natural Earth and D3. No external template or additional framework is loaded. | Data/library credits present; team should retain any further code or AI disclosures in the final report. |

### Tasks and view roles

Audience: students preparing a short comparison of countries' electricity transitions.

| Task | Views and encoding |
| --- | --- |
| T1. Where did the selected fuel/group gain or lose generation share between 2019 and 2025? | Globe: country position and a diverging percentage-point scale centred on zero. Fingerprints: the fixed 24 largest 2025 producers are reordered by the selected share change. Grey countries lie outside the cohort. |
| T2. Did renewable growth accompany a fall in absolute fossil generation? | Trend: labelled renewable and fossil TWh lines on common year/value axes. The fossil line is dashed. Country selection updates both series; selecting a fuel does not replace this comparison. Observed co-movement does not establish causation. |
| T3. How do countries' 2025 electricity mixes differ? | Treemap: area represents TWh and labels/tooltips give shares. Zoom expands a group while percentage denominators remain all generation. Fingerprints: equal-size 100-square grids compare composition, with largest-remainder rounding and numeric percentage labels available on hover/focus. |

## Data evidence and limits

- **Source:** [Ember Monthly Electricity Data](https://ember-energy.org/data/monthly-electricity-data/), CC BY 4.0. The checked-in processing record identifies a source released on 1 December 2026 and downloaded on 6 December 2026, with 188,106 source rows and SHA256 `bd3648ef53097f5eb0c0a1e69856826de994c9717ae35d233e24b37ab3115685`.
- **Scope:** the fixed proposal cohort contains 79 countries/economies, with 84 valid monthly observations of total generation per economy across 2019–2025. The current source has 81 eligible economies; Dominican Republic and Iran remain outside the fixed cohort. This is not a world total or a representative sample.
- **Prepared data:** 3,885 reported country/year/fuel rows in [yearly.csv](../data/yearly.csv), plus [countries.csv](../data/countries.csv) with renewable endpoint shares and percentage-point changes. Raw fuel aggregates, regional totals, demand and net imports are excluded from the fuel sum.
- **Checks:** the preprocessing script rejects duplicate monthly keys, invalid/negative generation, incomplete cohort coverage and monthly fuel totals that fail to reconcile with source `Total generation` within the reported rounding precision. Reported zero values are retained; absent fuel records are not imputed.
- **Shares:** sum monthly TWh into years, then divide annual fuel/group generation by total annual fuel generation. Cohort shares use generation totals, not averages of countries' shares or monthly percentages.
- **Boundaries:** [world.geojson](../data/world.geojson) supplies Natural Earth geometries, with more detailed polygons for Malta and Singapore. Geometry existence and winding are checked for every cohort economy.
- **Interpretation:** generation is distinct from capacity and emissions. Nuclear is separate from renewables; bioenergy follows Ember's renewable classification. Hydro depends on rainfall. Monthly sums can differ from Ember's separately reconciled yearly dataset, and later source revisions can change historical values.

## Validation recorded

The following checks were run successfully on the implementation reviewed on 6 December 2026:

| Check | Result and coverage |
| --- | --- |
| `npm test` | **7/7 passed.** Actual cohort totals and provenance, invalid/duplicate input rejection, map geometry/winding, fuel/country/reset state behaviour, 100-square allocations, story facts and normal-text contrast. See [project.test.mjs](../tests/project.test.mjs). |
| `npm run test:data` | **6/6 passed.** Missing schema/month/value rejection, duplicate fuel/month rejection, TWh-weighted annual shares, preservation of reported zero, aggregate/demand/import/region exclusion and per-country monthly reconciliation. See [test_prepare_data.py](../tests/test_prepare_data.py). |
| `git diff --check` | Passed; no whitespace errors in the reviewed changes. |

Browser checks passed for story navigation, Germany's globe selection with Enter, China's fingerprint selection, Malta selection outside the 24 cards, Solar/Nuclear selection, Escape to the treemap root and Reset. At 390 and 1440 CSS pixels, the layout had no horizontal overflow. The phone story's active card was visible below the sticky graphic and navigation. The browser recorded no error-level console messages during these checks. This covers the exercised paths, not every device or assistive technology.

The public GitHub Pages build succeeded. An unauthenticated browser loaded all four views and all five story steps, and verified country/fuel selections and Reset. Seventeen runtime HTML/CSS/JavaScript/data/library assets matched the audited repository snapshot byte for byte. [Actual explorer screenshot](screenshots/explorer-desktop.jpg).

The final contrast check covers black/white text over every fuel/group fill and dark trend endpoint labels. The lowest tested fuel-label contrast is 4.938:1; the lowest tested trend-pill contrast is 4.698:1. These targeted checks meet a 4.5:1 normal-text benchmark; they do not constitute a full accessibility conformance audit.

## Source Code assignment shown in Gradescope

- **Q1:** upload one ZIP containing the dataset and visualization code, including a literal `src/` folder and root `package.json`. Generate it with `python3 docs/package_submission.py`; the local output is `output/submission/Power-Atlas-Source-Code.zip`. It includes all prepared application data, local D3, source code and tests. It excludes `node_modules`, Git history, caches and report files.
- **Q2:** paste the public [GitHub Pages URL](https://jingchengao0208.github.io/Information-Visualization-Final-Project/), rather than the repository URL.
- The ZIP was extracted to a clean temporary folder. Its manifest and ZIP integrity passed, all **13 tests** passed from the extracted folder, and `npm start` served the complete four-view/five-step application in the browser. Both 390 px and 1440 px layouts had no horizontal overflow; no console errors were recorded during the checks.
- This particular Source Code assignment does not request a report upload. The course guideline separately requires the report by 11 December.

## Remaining course deliverables

- **Public website:** published and verified on **6 December** at the link above.
- **Presentation:** on the assigned date, **7 or 9 December**, both team members must participate. Demonstrate the final visualization and main interactions, and explain the design choices. Prepare and rehearse the demonstration; do not describe rehearsal or participation as completed until the team has done it.
- **Final report:** the [four-page report](../output/pdf/power-atlas-final-report.pdf) documents the final design, actual screenshot, data, changes, validation, contributions and technical Reflection. Submit it by **11 December**; the limit is **five pages, including figures**. The guideline assigns the report **10% of the project grade**.
- **Final submission:** by **11 December**, the course requires the report PDF, source code and public GitHub Pages link; code and link go to Gradescope. Repository completion and publication do not submit these items. No Gradescope submission is performed by this implementation task.

### Grounded final-report outline

1. **Overview and tasks:** audience, the share-versus-absolute-generation question and T1–T3.
2. **Data and preparation:** actual source snapshot, fixed cohort, fields, monthly validation, aggregation and coverage limits.
3. **Final design:** screenshots of the story/explorer, four view roles, encoding rationale, linked country/fuel actions and accessibility features.
4. **Implementation and changes:** module/state/data flow; explain the move from the earlier WRI capacity snapshot to Ember generation trends, the fixed-cohort policy and any differences from the final submitted proposal. Separate source revisions from analytical changes. State which features were delivered and which optional features were omitted.
5. **Validation, responsibilities and Reflection:** report the checks actually performed and the actual AI/team contributions. Each member supplies their own learning, challenges and improvements; do not substitute invented experiences, feedback or user-study results.

The report is within five pages and uses an actual screenshot. Team review, any personal additions, presentation participation and course upload remain separate from the code and automated checks. This audit does not establish that the November team email, instructor discussion or proposal submission was completed; those are historical course milestones, not code properties.
