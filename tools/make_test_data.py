import sys
import pandas as pd

src, out = sys.argv[1], sys.argv[2]
FUELS = {
    "Wind": "Renewables", "Solar": "Renewables", "Hydro": "Renewables",
    "Bioenergy": "Renewables", "Other renewables": "Renewables",
    "Coal": "Fossil", "Gas": "Fossil", "Other fossil": "Fossil",
    "Nuclear": "Nuclear",
}
df = pd.read_csv(src, usecols=["Area", "ISO 3 code", "Date", "Area type", "Electricity source", "Is aggregated source", "Generation (TWh)"])
df = df[(df["Area type"] == "Country or economy") & (df["Electricity source"].isin(FUELS))]
df["Date"] = pd.to_datetime(df["Date"])
df["year"] = df["Date"].dt.year
df = df[df["year"].between(2019, 2025)]
months = df.groupby(["ISO 3 code", "year"])["Date"].nunique().unstack()
complete = months[(months.reindex(columns=range(2019, 2026)) == 12).all(axis=1)].index
df = df[df["ISO 3 code"].isin(complete)]
y = (df.groupby(["ISO 3 code", "Area", "year", "Electricity source"], as_index=False)["Generation (TWh)"].sum())
y.columns = ["iso3", "country", "year", "fuel", "twh"]
y["group"] = y["fuel"].map(FUELS)
y["twh"] = y["twh"].round(4)
y = y[["iso3", "country", "year", "fuel", "group", "twh"]].sort_values(["iso3", "year", "fuel"])
y.to_csv(f"{out}/yearly.csv", index=False)
tot = y.groupby(["iso3", "country", "year"])["twh"].sum()
ren = y[y.group == "Renewables"].groupby(["iso3", "country", "year"])["twh"].sum()
share = (ren / tot * 100).unstack()
c = pd.DataFrame({"share_2019": share[2019].round(2), "share_2025": share[2025].round(2)})
c["change_pp"] = (c.share_2025 - c.share_2019).round(2)
c = c.reset_index()[["iso3", "country", "share_2019", "share_2025", "change_pp"]]
c.to_csv(f"{out}/countries.csv", index=False)
T = y.groupby(["year", "group"])["twh"].sum().unstack()
print("countries", y.iso3.nunique(), "rows", len(y))
for yr in (2019, 2025):
    total = T.loc[yr].sum()
    print(yr, round(total), "ren%", round(T.loc[yr, "Renewables"] / total * 100, 1), "fossil", round(T.loc[yr, "Fossil"]),
          "solar", round(y[(y.year == yr) & (y.fuel == "Solar")].twh.sum()))
print("rose", (c.change_pp > 0).sum(), "fell", (c.change_pp < 0).sum(), c.change_pp.min(), c.change_pp.max())
print(c.sort_values("change_pp").iloc[[0, -1]])
