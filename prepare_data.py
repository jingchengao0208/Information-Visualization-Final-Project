#!/usr/bin/env python3
import argparse
import csv
import hashlib
import io
import json
import math
from collections import defaultdict
from datetime import date, datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.request import urlopen

SOURCE_URL = "https://files.ember-energy.org/public-downloads/generation/outputs/release_generation_monthly_global.csv"
FUELS = {
    "Solar": "Renewables", "Wind": "Renewables", "Bioenergy": "Renewables",
    "Hydro": "Renewables", "Other renewables": "Renewables", "Nuclear": "Nuclear",
    "Gas": "Fossil", "Coal": "Fossil", "Other fossil": "Fossil",
}
YEARS = range(2019, 2026)
MONTHS = {(year, month) for year in YEARS for month in range(1, 13)}
ROOT = Path(__file__).resolve().parent
CHINA_SOURCE_AREAS = ("CHN", "TWN")


def write_csv(path, fields, rows):
    with path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=fields, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def prepare(args):
    last_modified = args.source_last_modified
    if args.source.startswith(("https://", "http://")):
        with urlopen(args.source, timeout=120) as response:
            raw = response.read()
            last_modified = response.headers.get("Last-Modified")
    else:
        raw = Path(args.source).read_bytes()
    source_date = args.release_date
    if not source_date and last_modified:
        source_date = parsedate_to_datetime(last_modified).date().isoformat()

    cohort_raw = args.cohort.read_bytes()
    cohort_rows = list(csv.DictReader(io.StringIO(cohort_raw.decode("utf-8-sig"))))
    cohort = {row["iso3"] for row in cohort_rows}
    if len(cohort) != len(cohort_rows) or not cohort:
        raise ValueError("Cohort must contain distinct ISO3 codes.")
    if "TWN" in cohort:
        raise ValueError("List China as CHN only; TWN is a source area included in the China entry.")
    source_merges = {"CHN": CHINA_SOURCE_AREAS} if "CHN" in cohort else {}
    source_to_output = {source: code for code in cohort for source in source_merges.get(code, (code,))}

    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
    required = {"Area", "ISO 3 code", "Area type", "Date", "Electricity source",
                "Is aggregated source", "Generation (TWh)"}
    if not required.issubset(reader.fieldnames or []):
        raise ValueError("Expected Ember's monthly generation CSV; check the source URL/schema.")
    names, monthly, totals = {}, defaultdict(dict), {}
    invalid = defaultdict(list)
    source_rows = 0
    for row in reader:
        source_rows += 1
        if row["Area type"] != "Country or economy":
            continue
        code, fuel = row["ISO 3 code"], row["Electricity source"]
        if len(code) != 3 or not code.isalpha() or code != code.upper():
            raise ValueError(f"Invalid country/economy ISO3: {code!r}")
        names[code] = row["Area"]
        day = date.fromisoformat(row["Date"])
        if day.year not in YEARS or (fuel not in FUELS and fuel != "Total generation"):
            continue
        if day.day != 1:
            raise ValueError(f"Expected monthly first-of-month date: {row['Date']}")
        key = code, day.year, day.month
        aggregate = row["Is aggregated source"].lower()
        if aggregate != ("true" if fuel == "Total generation" else "false"):
            raise ValueError(f"Unexpected aggregation flag: {key}, {fuel}")
        try:
            value = float(row["Generation (TWh)"])
        except ValueError:
            value = math.nan
        if not math.isfinite(value) or value < 0:
            invalid[code].append(f"{day.isoformat()}: {fuel}")
            continue
        target = totals if fuel == "Total generation" else monthly[key]
        entry = key if fuel == "Total generation" else fuel
        if entry in target:
            raise ValueError(f"Duplicate country/month/source: {key}, {fuel}")
        target[entry] = value

    eligible, excluded = set(), []
    errors = []
    for code, name in sorted(names.items()):
        fuel_months = {(y, m) for c, y, m in monthly if c == code and monthly[c, y, m]}
        total_months = {(y, m) for c, y, m in totals if c == code}
        gaps = sorted(MONTHS - (fuel_months & total_months))
        if gaps or invalid[code]:
            excluded.append({"iso3": code, "country": name,
                             "missing_months": [f"{y}-{m:02}" for y, m in gaps],
                             "invalid_values": invalid[code]})
            continue
        eligible.add(code)
        for year, month in sorted(MONTHS):
            key = code, year, month
            delta = math.fsum(monthly[key].values()) - totals[key]
            tolerance = (len(monthly[key]) + 1) * 0.0005 + 1e-9
            if abs(delta) > tolerance or totals[key] <= 0:
                errors.append((code, year, month, delta))
    if errors:
        raise ValueError(f"Fuel sums do not reconcile with source Total generation: {errors[:5]}")
    missing = source_to_output.keys() - eligible
    if missing:
        raise ValueError(f"Fixed cohort no longer complete/valid: {sorted(missing)}")

    annual = defaultdict(list)
    for (code, year, month), fuels in monthly.items():
        output_code = source_to_output.get(code)
        if output_code:
            for fuel, value in fuels.items():
                annual[output_code, year, fuel].append(value)
    values = {key: round(math.fsum(items), 3) for key, items in annual.items()}
    yearly = [{"iso3": code, "country": names[code], "year": year, "fuel": fuel,
               "group": FUELS[fuel], "twh": f"{value:.3f}"}
              for (code, year, fuel), value in sorted(values.items())]
    group_totals, fuel_totals = defaultdict(list), defaultdict(list)
    for (code, year, fuel), value in values.items():
        group_totals[code, year, FUELS[fuel]].append(value)
        group_totals["cohort", year, FUELS[fuel]].append(value)
        fuel_totals["cohort", year, fuel].append(value)

    def summary(code, year):
        groups = {group: round(math.fsum(group_totals[code, year, group]), 3)
                  for group in ("Renewables", "Fossil", "Nuclear")}
        total = round(math.fsum(groups.values()), 3)
        if total <= 0:
            raise ValueError(f"Non-positive annual generation: {code}, {year}")
        return {"total_twh": total, "group_twh": groups,
                "renewable_share_pct": round(groups["Renewables"] / total * 100, 6)}

    countries = []
    for code in sorted(cohort):
        start, end = summary(code, 2019), summary(code, 2025)
        countries.append({"iso3": code, "country": names[code],
                          "share_2019": f"{start['renewable_share_pct']:.6f}",
                          "share_2025": f"{end['renewable_share_pct']:.6f}",
                          "change_pp": f"{end['renewable_share_pct'] - start['renewable_share_pct']:.6f}"})
    deviations = [abs(math.fsum(monthly[c, y, m].values()) - totals[c, y, m])
                  for c in source_to_output for y, m in MONTHS]
    metadata = {
        "dataset": "Ember Monthly Electricity Data",
        "source": {"url": args.source_url or (args.source if args.source.startswith(("https://", "http://")) else SOURCE_URL),
                   "landing_url": "https://ember-energy.org/data/monthly-electricity-data/",
                   "methodology_url": "https://files.ember-energy.org/public-downloads/ember_electricity_data_methodology.pdf",
                   "license": "CC BY 4.0", "license_url": "https://creativecommons.org/licenses/by/4.0/",
                   "downloaded_at": args.retrieved_at, "published_at": source_date,
                   "last_modified": last_modified, "sha256": hashlib.sha256(raw).hexdigest(),
                   "bytes": len(raw), "rows": source_rows},
        "years": list(YEARS), "fuel_groups": FUELS, "unit": "TWh",
        "cohort": {"policy": "Fixed proposal coverage, grouped into reporting entries. Each source area must retain 12 valid months in each year.",
                   "file": args.cohort.name, "sha256": hashlib.sha256(cohort_raw).hexdigest(),
                   "count": len(cohort), "iso3": sorted(cohort),
                   "source_area_count": len(source_to_output), "source_merges": source_merges,
                   "source_country_economy_count": len(names), "eligible_count": len(eligible),
                   "eligible_outside_fixed_cohort": [{"iso3": c, "country": names[c]}
                                                     for c in sorted(eligible - source_to_output.keys())],
                   "incomplete_or_invalid": excluded},
        "checks": {"distinct_months_per_country": len(MONTHS), "duplicate_keys": 0,
                   "invalid_values_in_cohort": 0, "monthly_total_reconciliation": "passed",
                   "max_absolute_monthly_rounding_difference_twh": round(max(deviations), 6),
                   "rounding_tolerance": "0.0005 TWh per reported fuel plus Total generation row",
                   "annual_fuel_rows": len(yearly)},
        "processing": ["Keep Country or economy rows and nine non-aggregated generation fuels only.",
                       "Exclude regional aggregates, demand, net imports and aggregate generation sources.",
                       "Preserve reported zero values; never fill missing numeric values or absent fuel rows.",
                       "Require all 84 valid monthly fuel totals and source Total generation values per included source area.",
                       "Reconcile monthly fuel sums against Total generation separately for each source area within source rounding precision.",
                       "Combine source components declared in cohort.source_merges by year and fuel before calculating annual shares.",
                       "Sum monthly fuel TWh; calculate annual renewable shares from annual TWh, not monthly share averages."],
        "limitations": [f"The {len(cohort)}-entry cohort is not a world total or representative sample.",
                        "Monthly sums may differ from Ember's separately reconciled yearly dataset.",
                        "Ember combines national sources and estimates; missing fuel rows are not imputed.",
                        "Renewables include bioenergy under Ember's classification; renewable does not mean zero emissions.",
                        "Source revisions can change historical values; use the recorded SHA256 to identify this snapshot."],
        "summary": {str(year): {**summary("cohort", year),
                               "fuel_twh": {fuel: round(math.fsum(fuel_totals["cohort", year, fuel]), 3) for fuel in FUELS}}
                    for year in YEARS},
        "story_countries": {code: {str(year): summary(code, year) for year in (2019, 2025)}
                            for code in ("DEU", "CHN") if code in cohort},
    }
    args.output.mkdir(parents=True, exist_ok=True)
    write_csv(args.output / "yearly.csv", ["iso3", "country", "year", "fuel", "group", "twh"], yearly)
    write_csv(args.output / "countries.csv", ["iso3", "country", "share_2019", "share_2025", "change_pp"], countries)
    (args.output / "metadata.json").write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Prepared {len(cohort)} entries from {len(source_to_output)} source areas, "
          f"{len(yearly)} annual fuel rows; {len(eligible)} eligible in source.")
    print(f"Source SHA256: {metadata['source']['sha256']}")
    for year in (2019, 2025):
        print(year, json.dumps(metadata["summary"][str(year)]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Prepare Power Atlas data from Ember's monthly CSV using only Python's standard library.")
    parser.add_argument("--source", default=SOURCE_URL, help="Official CSV URL or a downloaded local CSV.")
    parser.add_argument("--source-url", help="Provenance URL when using a local CSV.")
    parser.add_argument("--cohort", type=Path, default=ROOT / "data/cohort.csv")
    parser.add_argument("--output", type=Path, default=ROOT / "data")
    parser.add_argument("--retrieved-at", default=datetime.now(timezone.utc).date().isoformat())
    parser.add_argument("--release-date", help="Verified source release date, YYYY-MM-DD.")
    parser.add_argument("--source-last-modified", help="Original HTTP Last-Modified value for a local source.")
    arguments = parser.parse_args()
    try:
        prepare(arguments)
    except (ValueError, OSError) as error:
        parser.exit(1, f"Data preparation failed: {error}\n")
