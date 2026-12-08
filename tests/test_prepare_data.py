import csv
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIELDS = ["Area", "ISO 3 code", "Date", "Area type", "Electricity source",
          "Is aggregated source", "Generation (TWh)"]


class PrepareDataTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="power-atlas-test-")
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name)
        self.source = self.path / "monthly.csv"
        self.output = self.path / "output"
        self.cohort = self.path / "cohort.csv"
        self.cohort.write_text("iso3,country\nDEU,Germany\nCHN,China\n", encoding="utf-8")

    def fixture(self):
        rows = []
        for code, name in (("DEU", "Germany"), ("CHN", "China"), ("TWN", "Taiwan (China)")):
            for year in range(2019, 2026):
                for month in range(1, 13):
                    profiles = {"DEU": (9, 1) if month == 1 else (0, 90), "CHN": (2, 8), "TWN": (3, 47)}
                    solar, coal = profiles[code]
                    for fuel, value in (("Solar", solar), ("Coal", coal),
                                        ("Nuclear", 0), ("Total generation", solar + coal)):
                        rows.append({"Area": name, "ISO 3 code": code,
                                     "Date": f"{year}-{month:02}-01",
                                     "Area type": "Country or economy", "Electricity source": fuel,
                                     "Is aggregated source": "True" if fuel == "Total generation" else "False",
                                     "Generation (TWh)": value})
        return rows

    def run_prepare(self, rows, fields=FIELDS):
        with self.source.open("w", newline="", encoding="utf-8") as file:
            writer = csv.DictWriter(file, fieldnames=fields)
            writer.writeheader()
            writer.writerows(rows)
        return subprocess.run(
            [sys.executable, str(ROOT / "prepare_data.py"), "--source", str(self.source),
             "--cohort", str(self.cohort), "--output", str(self.output),
             "--retrieved-at", "2026-12-06", "--release-date", "2026-12-01"],
            capture_output=True, text=True, check=False)

    def assert_rejected(self, result, message):
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(message, result.stderr)
        self.assertFalse(self.output.exists())

    def read_csv(self, name):
        with (self.output / name).open(newline="", encoding="utf-8") as file:
            return list(csv.DictReader(file))

    def test_missing_source_columns_rejected(self):
        result = self.run_prepare([], fields=["Area", "Date"])
        self.assert_rejected(result, "source URL/schema")

    def test_missing_month_or_numeric_value_rejected(self):
        for problem in ("month", "value"):
            with self.subTest(problem=problem):
                rows = self.fixture()
                if problem == "month":
                    rows = [r for r in rows if not (r["ISO 3 code"] == "DEU" and r["Date"] == "2025-12-01")]
                else:
                    rows[0]["Generation (TWh)"] = ""
                self.assert_rejected(self.run_prepare(rows), "Fixed cohort no longer complete/valid: ['DEU']")

    def test_duplicate_fuel_month_rejected(self):
        rows = self.fixture()
        rows.append(dict(rows[0]))
        self.assert_rejected(self.run_prepare(rows), "Duplicate country/month/source")

    def test_annual_share_uses_twh_weights_and_preserves_reported_zero(self):
        result = self.run_prepare(self.fixture())
        self.assertEqual(result.returncode, 0, result.stderr)
        germany = next(r for r in self.read_csv("countries.csv") if r["iso3"] == "DEU")
        self.assertAlmostEqual(float(germany["share_2019"]), 0.9)
        self.assertAlmostEqual(float(germany["share_2025"]), 0.9)
        self.assertNotAlmostEqual(float(germany["share_2019"]), 7.5)
        nuclear = [r for r in self.read_csv("yearly.csv") if r["fuel"] == "Nuclear"]
        self.assertEqual(len(nuclear), 14)
        self.assertTrue(all(float(r["twh"]) == 0 for r in nuclear))

    def test_china_merges_source_areas_before_calculating_annual_shares(self):
        result = self.run_prepare(self.fixture())
        self.assertEqual(result.returncode, 0, result.stderr)
        countries = self.read_csv("countries.csv")
        self.assertEqual({r["iso3"] for r in countries}, {"CHN", "DEU"})
        china = next(r for r in countries if r["iso3"] == "CHN")
        self.assertAlmostEqual(float(china["share_2019"]), 100 * 60 / 720, places=6)
        annual = self.read_csv("yearly.csv")
        self.assertNotIn("TWN", {r["iso3"] for r in annual})
        for year in range(2019, 2026):
            mix = {r["fuel"]: float(r["twh"]) for r in annual if r["year"] == str(year) and r["iso3"] == "CHN"}
            self.assertEqual(mix, {"Solar": 60, "Coal": 660, "Nuclear": 0})
        metadata = json.loads((self.output / "metadata.json").read_text())
        self.assertEqual(metadata["cohort"]["source_merges"], {"CHN": ["CHN", "TWN"]})
        self.assertEqual(metadata["cohort"]["source_area_count"], 3)
        self.assertEqual(metadata["cohort"]["eligible_outside_fixed_cohort"], [])
        self.assertEqual(metadata["summary"]["2019"]["total_twh"], 1720)

    def test_china_requires_complete_input_and_excludes_duplicate_standalone_entry(self):
        rows = [r for r in self.fixture() if not (r["ISO 3 code"] == "TWN" and r["Date"] == "2025-12-01")]
        self.assert_rejected(self.run_prepare(rows), "Fixed cohort no longer complete/valid: ['TWN']")
        self.cohort.write_text("iso3,country\nDEU,Germany\nCHN,China\nTWN,Taiwan (China)\n", encoding="utf-8")
        self.assert_rejected(self.run_prepare(self.fixture()), "List China as CHN only")

    def test_demand_imports_regions_and_aggregates_do_not_double_count(self):
        rows = self.fixture()
        for fuel in ("Demand", "Net imports", "Fossil", "Renewables", "Clean"):
            extra = dict(rows[0], **{"Electricity source": fuel, "Generation (TWh)": 99999,
                                      "Is aggregated source": "True" if fuel in ("Fossil", "Renewables", "Clean") else "False"})
            rows.append(extra)
        rows.append(dict(rows[0], **{"Area": "World", "Area type": "Region", "ISO 3 code": "",
                                     "Generation (TWh)": 99999}))
        result = self.run_prepare(rows)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual({r["fuel"] for r in self.read_csv("yearly.csv")}, {"Solar", "Coal", "Nuclear"})
        metadata = json.loads((self.output / "metadata.json").read_text())
        self.assertEqual(metadata["cohort"]["count"], 2)
        self.assertEqual(metadata["summary"]["2019"]["total_twh"], 1720)

    def test_monthly_fuel_total_must_reconcile_for_each_country(self):
        rows = self.fixture()
        for row in rows:
            if row["Date"] == "2025-12-01" and row["Electricity source"] == "Total generation":
                row["Generation (TWh)"] += {"CHN": 2, "TWN": -2}.get(row["ISO 3 code"], 0)
        self.assert_rejected(self.run_prepare(rows), "Fuel sums do not reconcile")


if __name__ == "__main__":
    unittest.main()
