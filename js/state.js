import { FUELS, GROUPS, GROUP_OF } from "./palette.js";

const metrics = new Set([...GROUPS, ...FUELS.map(d => d.fuel)]);
export const initialState = () => ({
  mode: "story", activeStep: 0, selectedCountry: null,
  selectedMetric: "Renewables", treemapPath: []
});

export function reduceState(state, action) {
  switch (action.type) {
    case "country":
      return { ...state, selectedCountry: action.iso3 === state.selectedCountry ? null : action.iso3 };
    case "explore-country":
      return { ...state, selectedCountry: action.iso3, mode: "explore" };
    case "fuel": {
      if (!metrics.has(action.metric)) return state;
      const group = GROUP_OF.get(action.metric) || action.metric;
      const path = action.path ?? [group];
      if (!Array.isArray(path) || path.length > 1 || path.some(d => !GROUPS.includes(d))) return state;
      return { ...state, selectedMetric: action.metric, treemapPath: [...path] };
    }
    case "step":
      return Number.isInteger(action.index) && action.index >= 0 && action.index < 5
        ? { ...state, activeStep: action.index, mode: "story" } : state;
    case "mode":
      return ["story", "explore"].includes(action.mode) ? { ...state, mode: action.mode } : state;
    case "reset":
      return { ...state, selectedCountry: null, selectedMetric: "Renewables", treemapPath: [] };
    default:
      return state;
  }
}
