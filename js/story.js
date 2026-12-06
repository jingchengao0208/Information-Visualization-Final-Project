import { createGlobe } from "./globe.js";
import { mix, total, metricValue, metricShare } from "./dataUtils.js";
import { fmtTWh, fmtPct, reducedMotion } from "./palette.js";

let globe, actions, steps, presets, observer, frame, previous, next, status;

function focusLine() {
  const h = window.innerHeight;
  if (!window.matchMedia("(max-width: 860px)").matches) return h * 0.55;
  const graphic = document.querySelector(".story-graphic").offsetHeight;
  return graphic + (h - graphic) / 2;
}

export function storyFacts(data) {
  const count = data.countries.length;
  const start = mix(data, null, 2019), end = mix(data, null, 2025);
  const ren19 = metricValue(start, "Renewables"), ren25 = metricValue(end, "Renewables");
  const fossil19 = metricValue(start, "Fossil"), fossil25 = metricValue(end, "Fossil");
  const solar19 = metricValue(start, "Solar"), solar25 = metricValue(end, "Solar");
  const germany19 = mix(data, "DEU", 2019), germany25 = mix(data, "DEU", 2025);
  const china19 = mix(data, "CHN", 2019), china25 = mix(data, "CHN", 2025);
  const growth = total(end) - total(start);
  return [
    {
      title: `Renewables grew from ${d3.format(".0f")(metricShare(start, "Renewables"))}% to ${d3.format(".0f")(metricShare(end, "Renewables"))}%`,
      text: `Across the ${count}-country cohort, renewable generation rose from ${fmtPct(metricShare(start, "Renewables"))} to ${fmtPct(metricShare(end, "Renewables"))} of electricity between 2019 and 2025.`,
      metric: "Renewables", rotation: [-15, -20, 0], subtitle: `All ${count} countries · change in renewable share, 2019–2025`
    },
    {
      title: `Solar generation grew ${d3.format(".1f")(solar25 / solar19)}×`,
      text: `Solar generation rose from ${fmtTWh(solar19)} in 2019 to ${fmtTWh(solar25)} in 2025. The map shows where its share increased.`,
      metric: "Solar", rotation: [-105, -15, 0], subtitle: "Solar share change · percentage points, 2019–2025"
    },
    {
      title: "Germany: renewables up, fossil down",
      text: `Germany's renewable share rose from ${fmtPct(metricShare(germany19, "Renewables"))} to ${fmtPct(metricShare(germany25, "Renewables"))}, while fossil generation fell from ${fmtTWh(metricValue(germany19, "Fossil"))} to ${fmtTWh(metricValue(germany25, "Fossil"))}. This is an observed pattern, not proof of causation.`,
      metric: "Renewables", country: "DEU", subtitle: "Germany · change in renewable share, 2019–2025"
    },
    {
      title: "China: both sources grew",
      text: `China's renewable generation rose from ${fmtTWh(metricValue(china19, "Renewables"))} to ${fmtTWh(metricValue(china25, "Renewables"))}. Fossil generation also rose, from ${fmtTWh(metricValue(china19, "Fossil"))} to ${fmtTWh(metricValue(china25, "Fossil"))}. A falling fossil share need not mean less fossil electricity.`,
      metric: "Renewables", country: "CHN", subtitle: "China · change in renewable share, 2019–2025"
    },
    {
      title: "Overall, fossil power still grew",
      text: `Fossil generation rose from ${fmtTWh(fossil19)} to ${fmtTWh(fossil25)}. Renewable growth accounted for ${fmtPct((ren25 - ren19) / growth * 100)} of the cohort's net generation increase; nuclear is included in the total but is not renewable.`,
      metric: "Fossil", rotation: [-15, -20, 0], subtitle: `All ${count} countries · change in fossil share, 2019–2025`
    }
  ];
}

function track() {
  frame = null;
  const h = window.innerHeight;
  if (document.querySelector("#explore").getBoundingClientRect().top <= h * 0.6) {
    actions.onModeChange("explore");
    return;
  }
  const index = d3.leastIndex(steps, el => Math.abs(el.getBoundingClientRect().top + el.offsetHeight / 2 - focusLine()));
  actions.onStep(index);
}

function queue() {
  if (!frame) frame = requestAnimationFrame(track);
}

function observe() {
  observer?.disconnect();
  const margin = Math.floor(window.innerHeight * 0.4);
  observer = new IntersectionObserver(queue, { rootMargin: `-${margin}px 0px -${margin}px 0px` });
  steps.forEach(step => observer.observe(step));
  queue();
}

function goTo(index) {
  const step = steps[Math.max(0, Math.min(4, index))];
  step.focus({ preventScroll: true });
  window.scrollTo({ top: window.scrollY + step.getBoundingClientRect().top + step.offsetHeight / 2 - focusLine(), behavior: reducedMotion() ? "auto" : "smooth" });
}

export function init(container, data, a) {
  actions = a;
  presets = storyFacts(data);
  steps = [...container.querySelectorAll(".step")];
  steps.forEach((step, index) => {
    step.querySelector("h2").textContent = presets[index].title;
    step.querySelector("p").textContent = presets[index].text;
    step.tabIndex = -1;
  });
  globe = createGlobe(document.querySelector("#story-globe"), data, actions, { story: true });
  const nav = document.querySelector("#story-controls");
  previous = nav.querySelector("[data-previous]");
  next = nav.querySelector("[data-next]");
  status = nav.querySelector("[data-step-status]");
  document.querySelector(".scroll-cue").addEventListener("click", event => {
    event.preventDefault();
    goTo(0);
  });
  previous.addEventListener("click", () => goTo(actions.getState().activeStep - 1));
  next.addEventListener("click", () => goTo(actions.getState().activeStep + 1));
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", observe);
  observe();
}

export function update(state) {
  if (!globe) return;
  steps.forEach((step, index) => {
    step.classList.toggle("active", index === state.activeStep);
    step.setAttribute("aria-current", index === state.activeStep ? "step" : "false");
  });
  previous.disabled = state.activeStep === 0;
  next.disabled = state.activeStep === 4;
  status.textContent = `Step ${state.activeStep + 1} of 5`;
  globe.update({ ...state, storyPreset: presets[state.activeStep] });
}
