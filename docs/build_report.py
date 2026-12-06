#!/usr/bin/env python3
"""Regenerate the four-page final project report from checked-in project evidence."""
import argparse
import json
from pathlib import Path
from xml.sax.saxutils import escape

from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import (
    Image, PageBreak, Paragraph, SimpleDocTemplate,
    Table, TableStyle,
)

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://jingchengao0208.github.io/Information-Visualization-Final-Project/"
REPO = "https://github.com/jingchengao0208/Information-Visualization-Final-Project"
BLUE = colors.HexColor("#1f5fa8")
INK = colors.HexColor("#1b2333")
MUTED = colors.HexColor("#526075")
LINE = colors.HexColor("#d9e1ea")
WIDTH = letter[0] - 88
STYLES = getSampleStyleSheet()
STYLES.add(ParagraphStyle(name="ReportTitle", fontName="Helvetica-Bold", fontSize=22,
                         leading=25, textColor=INK, spaceAfter=7))
STYLES.add(ParagraphStyle(name="PageTitle", fontName="Helvetica-Bold", fontSize=16,
                         leading=19, textColor=INK, spaceAfter=10))
STYLES.add(ParagraphStyle(name="SectionTitle", fontName="Helvetica-Bold", fontSize=11,
                         leading=13.5, textColor=BLUE, spaceBefore=9, spaceAfter=5,
                         keepWithNext=True))
STYLES.add(ParagraphStyle(name="ReportBody", fontName="Helvetica", fontSize=9.5,
                         leading=12.3, textColor=INK, spaceAfter=6))
STYLES.add(ParagraphStyle(name="ReportSmall", fontName="Helvetica", fontSize=8.3,
                         leading=10.5, textColor=MUTED, spaceAfter=5))
STYLES.add(ParagraphStyle(name="TableBody", fontName="Helvetica", fontSize=8.8,
                         leading=11.2, textColor=INK))
STYLES.add(ParagraphStyle(name="TableHead", parent=STYLES["TableBody"],
                         fontName="Helvetica-Bold", textColor=colors.white))
STYLES.add(ParagraphStyle(name="Caption", parent=STYLES["ReportSmall"],
                         fontSize=8.2, leading=10.2, spaceBefore=5, spaceAfter=8))


def p(text, style="ReportBody"):
    return Paragraph(text, STYLES[style])


def heading(text):
    return p(text, "SectionTitle")


def table(headers, rows, widths, size="TableBody", compact=False):
    values = [[p(escape(str(c)), "TableHead") for c in headers]]
    values += [[p(str(c), size) for c in row] for row in rows]
    result = Table(values, colWidths=widths, hAlign="LEFT", repeatRows=1)
    result.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), BLUE),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f3f6fa")]),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, -1), 3 if compact else 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3 if compact else 5),
        ("LINEBELOW", (0, -1), (-1, -1), .5, LINE),
    ]))
    return result


def footer(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(MUTED)
    canvas.setFont("Helvetica", 7.8)
    canvas.drawString(44, 767, "POWER ATLAS  |  FINAL PROJECT REPORT")
    canvas.setStrokeColor(LINE)
    canvas.line(44, 758, 568, 758)
    canvas.line(44, 35, 568, 35)
    canvas.drawString(44, 23, "Rohan Ahmad (ra4059) and Jingchen Gao (jg7920)  |  6 December 2026")
    canvas.drawRightString(568, 23, f"{doc.page} / 4")
    canvas.restoreState()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "output/pdf/power-atlas-final-report.pdf")
    parser.add_argument("--screenshot", type=Path, default=ROOT / "docs/screenshots/explorer-desktop.jpg")
    parser.add_argument("--public-verified", action="store_true",
                        help="Use only after the current public deployment has been inspected.")
    args = parser.parse_args()
    meta = json.loads((ROOT / "data/metadata.json").read_text())
    start, end = meta["summary"]["2019"], meta["summary"]["2025"]
    ren_growth = end["group_twh"]["Renewables"] - start["group_twh"]["Renewables"]
    growth = end["total_twh"] - start["total_twh"]
    body = []

    body += [p("Power Atlas", "ReportTitle"),
             p("Is renewable power replacing fossil power?", "PageTitle"),
             p("Final Project Report | Information Visualization | Rohan Ahmad (ra4059) and Jingchen Gao (jg7920)", "ReportSmall"),
             p(f'<b>Website:</b> <link href="{SITE}" color="#1f5fa8">{SITE.removeprefix("https://")}</link><br/>'
               f'<b>Repository:</b> <link href="{REPO}" color="#1f5fa8">{REPO.removeprefix("https://")}</link>', "ReportSmall"),
             p("Power Atlas is a static D3 website for students preparing a short comparison of countries' electricity transitions. "
               "A five-step scroll story introduces the difference between generation share and absolute output. "
               "A linked explorer then supports country, fuel and group comparisons for a fixed cohort of 79 countries and economies, 2019-2025."),
             p("<b>Usage scenario and success criterion.</b> Aisha, a campus climate-club member preparing a five-minute Model UN briefing, "
               "follows the story and selects Germany and China to compare their trends and mixes. Successful use means quoting share changes in percentage points "
               "and generation in TWh, and correctly explaining that a falling fossil share can coexist with rising fossil output.", "ReportSmall"),
             table(["Task", "Question and supporting views"], [
                 ("T1 - Compare and locate", "Where did a fuel or group's generation share rise or fall? The globe maps percentage-point change; country fingerprints reorder by that change."),
                 ("T2 - Compare trends", "Did renewable growth accompany less absolute fossil generation? The trend compares annual renewable and fossil TWh for the same scope."),
                 ("T3 - Compare composition", "How do 2025 electricity mixes differ? The treemap and equal-size fuel fingerprints support part-to-whole comparison."),
             ], [116, WIDTH - 116]),
             heading("Data snapshot and observed pattern"),
             p(f"The checked-in data uses Ember's 1 December 2026 monthly release, retrieved on 6 December: "
               f"{meta['source']['rows']:,} source rows, {meta['source']['bytes'] / 1_000_000:.1f} MB, CC BY 4.0. "
               "One source record describes an area, month and electricity source. The project retains the proposal's fixed 79-country cohort: "
               "all have 84 valid months in 2019-2025. The current source has 81 eligible economies; Dominican Republic and Iran remain outside this cohort."),
             table(["79-country cohort", "2019", "2025"], [
                 ("Total generation (TWh)", f"{start['total_twh']:,.1f}", f"{end['total_twh']:,.1f}"),
                 ("Renewable share", f"{start['renewable_share_pct']:.1f}%", f"{end['renewable_share_pct']:.1f}%"),
                 ("Solar generation (TWh)", f"{start['fuel_twh']['Solar']:,.1f}", f"{end['fuel_twh']['Solar']:,.1f}"),
                 ("Fossil generation (TWh)", f"{start['group_twh']['Fossil']:,.1f}", f"{end['group_twh']['Fossil']:,.1f}"),
             ], [WIDTH - 170, 85, 85]),
             p(f"Renewable growth accounted for {ren_growth / growth * 100:.1f}% of the cohort's net generation increase. "
               "Fossil generation nevertheless rose. Germany illustrates renewable growth alongside fossil decline; China illustrates growth in both. "
               "These comparisons describe observed changes and do not establish displacement or policy effects.", "ReportSmall"),
             heading("Fields and preparation"),
             p("<b>Area / ISO 3 code (nominal)</b> identify countries and join boundaries; <b>Area type (nominal)</b> removes regional totals; "
               "<b>Date (temporal)</b> identifies months; <b>Electricity source (nominal)</b> and <b>Is aggregated source (boolean)</b> distinguish nine fuels from totals; "
               "<b>Generation in TWh (quantitative)</b> supplies annual values. Source monthly percentages are not averaged."),
             p("The pipeline rejects duplicate keys, invalid or negative generation and incomplete cohort coverage. "
               "It reconciles each monthly fuel sum with source Total generation within rounding precision, preserving reported zeros without imputing absent records. "
               "It excludes demand, imports, regions and aggregate fuel rows from sums, then exports 3,885 reported annual fuel rows. "
               "Annual and cohort shares are ratios of summed TWh. Nuclear is separate; renewables include hydro and bioenergy under Ember's classification.", "ReportSmall"),
             PageBreak()]

    body += [p("Final design and linked exploration", "PageTitle"),
             p("The story and explorer reuse one globe renderer in independent instances. The five narrative steps cover renewable share, solar growth, "
               "Germany, China and the cohort's continuing fossil growth. All narrative values are calculated from the same prepared data as the views."),
             ]
    with PILImage.open(args.screenshot) as shot:
        w, h = shot.size
    scale = min(210 / w, 332 / h)
    shot = Image(str(args.screenshot), width=w * scale, height=h * scale, hAlign="CENTER")
    view_copy = [
        p("<b>Orthographic globe (T1)</b><br/>Country position encodes geography; a zero-centred pink/blue scale encodes 2019-2025 share change in percentage points. Grey marks countries outside the cohort. Dragging, rotation buttons and arrow/Home keys reveal hidden areas."),
        p("<b>Annual trend (T2)</b><br/>Two labelled lines share year and TWh axes. A dashed fossil line supplements colour. Absolute values distinguish a declining fossil share from declining fossil output; both lines remain visible when a fuel is selected."),
        p("<b>Zoomable treemap (T3)</b><br/>Area represents 2025 generation. Renewables, Fossil and Nuclear contain nine fuels. Expanding a group makes smaller fuels readable; all percentage labels retain the total-generation denominator."),
        p("<b>Country fingerprints (T1, T3)</b><br/>The fixed 24 largest 2025 generators use equal-size 10 x 10 fuel grids. Largest-remainder allocation gives exactly 100 rounded squares; hover or keyboard focus supplies numeric shares and TWh."),
    ]
    design = Table([[shot, view_copy]], colWidths=[224, WIDTH - 224], hAlign="LEFT")
    design.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"),
                               ("LEFTPADDING", (0, 0), (-1, -1), 0),
                               ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                               ("TOPPADDING", (0, 0), (-1, -1), 3),
                               ("BOTTOMPADDING", (0, 0), (-1, -1), 0)]))
    body.append(design)
    body += [p("Figure 1. Actual desktop explorer from the local implementation. Country and fuel controls coordinate scope and metric across the views. "
               "The image is a browser capture, not a reconstruction of the proposal sketch.", "Caption"),
             heading("Interaction trace"),
             p("Selecting a country on the globe, in the country selector or on a card updates the globe outline, trend and treemap. "
               "A card is outlined only when that country belongs to the displayed 24. Selecting a treemap fuel or group changes the globe metric, "
               "reorders fingerprints, updates their selected-metric labels, and sets treemap zoom while preserving the renewable/fossil trend. "
               "Reset restores the cohort, Renewables and the root treemap without restarting the story."),
             p("Country controls remain available for all 79 economies, including small countries and those outside the cards. "
               "Selection outlines, labels, numeric summaries, keyboard controls, story Previous/Next buttons, a skip link and reduced-motion handling supplement colour. "
               "The responsive layout changes to one column on narrow screens.", "ReportSmall"),
             PageBreak()]

    body += [p("Implementation, changes and contributions", "PageTitle"),
             heading("Static data and update flow"),
             p("<b>Ember monthly CSV -&gt; prepare_data.py -&gt; yearly.csv + countries.csv + metadata.json</b><br/>"
               "<b>Prepared files + world.geojson -&gt; main.js / state.js -&gt; view update(state)</b><br/>"
               "<b>Scroll / Previous / Next -&gt; story.js preset -&gt; independent story globe</b>"),
             p("The site loads local D3 v7.9.0, relative CSV/JSON assets and SVG views over HTTP. It has no backend, npm runtime dependencies or build step. "
               "View modules expose init(container, data, actions) and update(state). Shared state holds mode, activeStep, selectedCountry, "
               "selectedMetric and treemapPath; actions pass through a reducer instead of views editing state directly. "
               "Separate story and explorer instances prevent narrative country focus from overwriting an explorer selection."),
             table(["Module / documented lead", "Implemented responsibility"], [
                 ("Jingchen: prepare_data.py", "Fixed-cohort validation, monthly checks, annual TWh aggregation, weighted shares and recorded source provenance."),
                 ("Jingchen: globe.js, story.js", "Orthographic geometry, rotation and country controls; story navigation, independent globe presets and data-derived narrative text."),
                 ("Rohan: chart modules and layout", "trend.js, treemap.js and fingerprints.js provide annual comparison, hierarchical mix zoom and country grids. index.html and styles.css define the page layout."),
                 ("Jingchen: main.js, state.js", "Data loading, shared state and linked actions. Shared dataUtils.js, palette.js and tooltip.js supply common data definitions, formatting and interaction support."),
             ], [163, WIDTH - 163]),
             heading("Changes from the submitted proposal, with reasons"),
             p("The submitted three-page proposal dated 25 November already specified Ember generation, five story steps and four views. "
               "Those core choices were retained; WRI capacity was an earlier design alternative documented in the proposal."),
             table(["Final change", "Reason and effect"], [
                 ("December source snapshot; fixed cohort", "The source grew from 184,503 to 188,106 rows. Keeping the same 79 economies isolates source revisions from a change in sample membership; historical displayed values were recomputed."),
                 ("3,885 reported annual rows", "The proposal estimated about 5,000 rows. The final export retains reported fuel records rather than adding absent country/fuel combinations as invented zeros."),
                 ("Small-country geometry and explicit controls", "Natural Earth 110m omits Malta and Singapore. Original 10m polygons supplement only those economies; the selector supports all 79 countries and keyboard use."),
                 ("Implementation safeguards", "Independent globe instances, reducer checks, source metadata and data-derived story text make selection behaviour and revisions explicit. Treemap percentages keep a common denominator."),
                 ("Optional extensions omitted", "The quiz, year slider, monthly seasonal view and WRI plant layer were not included. The final scope prioritizes the committed story, four linked views, accessible controls and data validation."),
             ], [163, WIDTH - 163]),
             heading("AI assistance and responsibility"),
             p("Codex assisted with Jingchen's globe, story and preprocessing modules, data checks, shared integration fixes and this report. "
               "Existing teammate chart and layout work was retained and revised during integration. The module credits follow the team's documented allocation. "
               "The team remains responsible for checking, understanding, editing and disclosing the assisted work before submission.", "ReportSmall"),
             PageBreak()]

    tests = [
        ("Node 1", "Cohort totals, annual shares and source provenance reconcile."),
        ("Node 2", "Duplicate keys, negative values and inconsistent country shares are rejected."),
        ("Node 3", "Every cohort country has real map geometry with valid spherical winding."),
        ("Node 4", "Country/fuel/reset actions preserve explorer and story context."),
        ("Node 5", "Fingerprints allocate exactly 100 squares and handle empty data."),
        ("Node 6", "All five story facts derive from the same data as the explorer."),
        ("Node 7", "Small text over every fuel/group fill meets at least 4.5:1 contrast; trend endpoint ink also meets the benchmark."),
        ("Python 1", "Missing source columns are rejected."),
        ("Python 2", "Missing months and invalid numeric values are rejected."),
        ("Python 3", "Duplicate country/fuel/month records are rejected."),
        ("Python 4", "Annual shares use TWh weighting and retain reported zeros."),
        ("Python 5", "Demand, imports, regions and aggregates cannot double-count generation."),
        ("Python 6", "Monthly fuel sums must reconcile separately for each country."),
    ]
    body += [p("Validation and Reflection", "PageTitle"),
             p("The implementation record reviewed on 6 December reports <b>13 automated tests passed</b>: seven Node tests in "
               "tests/project.test.mjs and six Python tests in tests/test_prepare_data.py. git diff --check also passed. "
               "These checks cover the following behaviours; they do not constitute a user study."),
             table(["Passed", "Coverage"], tests, [67, WIDTH - 67], compact=True),
             heading("Browser inspection"),
             p("Local browser QA exercised Malta selection outside the 24 cards, Germany map selection with Enter, China fingerprint selection, "
               "Nuclear treemap selection and Escape, and Reset. No horizontal overflow was observed at 390 px or 1440 px, and no console errors were recorded. "
               "The public Pages site loaded without signing in; all five story navigation steps, Germany linkage and Reset passed. "
               "Eleven published application assets matched local files byte for byte. These functional and layout checks are not a formal accessibility audit or evidence of audience comprehension.", "ReportSmall"),
             heading("Reflection"),
             p("<b>Lesson: the denominator is a design decision.</b> A rising renewable share can coexist with rising fossil TWh. Keeping the absolute trend beside the "
               "share map and preserving the treemap's total-generation denominator makes that distinction inspectable. Germany also changed total and nuclear generation, "
               "so paired lines support comparison rather than a causal claim."),
             p("<b>Challenge: completeness is different from a zero.</b> The source changed between proposal and implementation, and not every fuel is reported for every country. "
               "The fixed cohort, explicit source hash, per-country reconciliation and preservation of reported zeros prevent an apparently tidy grid from silently changing the evidence."),
             p("<b>Future improvements: navigation and evaluation.</b> Rotation adds geographic context but hides one hemisphere and makes tiny countries difficult to select. "
               "A complete country selector and detailed Malta/Singapore polygons address access, while fingerprints provide a stable comparison surface. "
               "The next evaluation should test whether students can correctly distinguish share change from output change and complete T1-T3 with keyboard and touch. "
               "That evaluation has not been conducted.", "ReportSmall"),
             heading("Limitations and sources"),
             p("The cohort is neither a world total nor a representative sample; much of Africa is absent. Generation is not capacity, consumption or emissions. "
               "Hydro varies with rainfall, bioenergy is classified as renewable, monthly sums may differ from Ember's reconciled yearly dataset, and later revisions can change history.", "ReportSmall"),
             p('<link href="https://ember-energy.org/data/monthly-electricity-data/" color="#1f5fa8">Ember Monthly Electricity Data</link> '
               'and <link href="https://files.ember-energy.org/public-downloads/ember_electricity_data_methodology.pdf" color="#1f5fa8">methodology</link> (CC BY 4.0); '
               '<link href="https://www.naturalearthdata.com/about/terms-of-use/" color="#1f5fa8">Natural Earth</link> (public domain, 110m with 10m Malta/Singapore); '
               '<link href="https://d3js.org/" color="#1f5fa8">D3 v7.9.0</link> (ISC). '
               'Implementation evidence: README.md, data/metadata.json, docs/requirements-checklist.md and the two test suites. '
               'Design baseline: the team\'s submitted three-page proposal, 25 November 2026.', "ReportSmall"),
             p(("The current public deployment has been inspected. " if args.public_verified else "") +
               "Implementation and validation are recorded as of 6 December 2026.", "ReportSmall")]
    args.output.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(str(args.output), pagesize=letter, rightMargin=44, leftMargin=44,
                            topMargin=45, bottomMargin=48, title="Power Atlas - Final Project Report",
                            author="Rohan Ahmad and Jingchen Gao", subject="Information Visualization final project")
    doc.build(body, onFirstPage=footer, onLaterPages=footer)
    from pypdf import PdfReader
    count = len(PdfReader(args.output).pages)
    if count != 4:
        raise RuntimeError(f"Expected 4 pages, generated {count}; inspect layout before delivery.")
    print(f"Created {args.output} ({count} pages)")


if __name__ == "__main__":
    main()
