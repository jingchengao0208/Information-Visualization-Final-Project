export const FUELS = [
  { fuel: "Solar", group: "Renewables", color: "#cc9200" },
  { fuel: "Wind", group: "Renewables", color: "#3a9fd0" },
  { fuel: "Bioenergy", group: "Renewables", color: "#5a9a2a" },
  { fuel: "Hydro", group: "Renewables", color: "#1f5fa8" },
  { fuel: "Other renewables", group: "Renewables", color: "#14a89a" },
  { fuel: "Nuclear", group: "Nuclear", color: "#9b6bc4" },
  { fuel: "Gas", group: "Fossil", color: "#e07a3f" },
  { fuel: "Coal", group: "Fossil", color: "#8c5216" },
  { fuel: "Other fossil", group: "Fossil", color: "#c2577a" }
];

export const GROUPS = ["Renewables", "Nuclear", "Fossil"];

export const GROUP_COLORS = { Renewables: "#2f8f4e", Fossil: "#c4561f", Nuclear: "#9b6bc4" };

export const FUEL_COLOR = new Map(FUELS.map(d => [d.fuel, d.color]));
export const GROUP_OF = new Map(FUELS.map(d => [d.fuel, d.group]));

export const YEARS = [2019, 2020, 2021, 2022, 2023, 2024, 2025];

const luminance = color => {
  const rgb = d3.rgb(color);
  const channels = [rgb.r, rgb.g, rgb.b].map(value => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
};

export const contrastRatio = (foreground, background) => {
  const values = [luminance(foreground), luminance(background)].sort((a, b) => a - b);
  return (values[1] + 0.05) / (values[0] + 0.05);
};
export const textOn = background => contrastRatio("#ffffff", background) >= contrastRatio("#000000", background)
  ? "#ffffff" : "#000000";

export const fmtTWh = v => Number.isFinite(v)
  ? d3.format(Math.abs(v) >= 100 ? ",.0f" : ",.1f")(v) + " TWh" : "No data";
export const fmtPct = v => Number.isFinite(v)
  ? (v > 0 && v < 0.05 ? "<0.1%" : d3.format(".1f")(v) + "%") : "No data";
export const fmtPP = v => Number.isFinite(v)
  ? (v > 0 ? "+" : v < 0 ? "−" : "±") + d3.format(".1f")(Math.abs(v)) + " pp" : "No data";

export const reducedMotion = () => typeof window !== "undefined"
  && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
export const duration = (ms = 600) => (reducedMotion() ? 0 : ms);
