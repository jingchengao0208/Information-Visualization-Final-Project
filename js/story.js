import { createGlobe } from "./globe.js?v=china-highlight-2";
import { mix, total, metricValue, metricShare } from "./dataUtils.js";
import { fmtTWh, fmtPct, fmtPP, reducedMotion } from "./palette.js";
import { initComparison } from "./story-comparison.js";
import { rollNumber } from "./motion.js";

let story, cover, explorer, globe, actions, steps, presets, frame;
let previous, next, chapterLinks, storyLink, explorerLink;

const formatTWhEndpoints = (start, end) => `${fmtTWh(start).replace(" TWh", "")} → ${fmtTWh(end)}`;

export function storyFacts(data) {
  const count = data.countries.length;
  const start = mix(data, null, 2019), end = mix(data, null, 2025);
  const ren19 = metricValue(start, "Renewables"), ren25 = metricValue(end, "Renewables");
  const fossil19 = metricValue(start, "Fossil"), fossil25 = metricValue(end, "Fossil");
  const solar19 = metricValue(start, "Solar"), solar25 = metricValue(end, "Solar");
  const germany19 = mix(data, "DEU", 2019), germany25 = mix(data, "DEU", 2025);
  const china19 = mix(data, "CHN", 2019), china25 = mix(data, "CHN", 2025);
  const growth = total(end) - total(start);
  const fossilShare19 = metricShare(start, "Fossil"), fossilShare25 = metricShare(end, "Fossil");
  return [
    {
      scene: "overview",
      stat: `${fmtPct(metricShare(start, "Renewables"))} → ${fmtPct(metricShare(end, "Renewables"))}`,
      text: `Across the ${count} countries, renewables generated ${fmtTWh(ren19)} in 2019 and ${fmtTWh(ren25)} in 2025.`,
      metric: "Renewables", rotation: [-15, -20, 0], subtitle: `All ${count} countries · change in renewable share, 2019–2025`
    },
    {
      scene: "solar",
      stat: formatTWhEndpoints(solar19, solar25).replace(" TWh", ""),
      text: `Solar generated ${d3.format(".1f")(solar25 / solar19)} times as much electricity in 2025 as in 2019. The globe shows where its share increased.`,
      metric: "Solar", rotation: [-105, -15, 0], subtitle: "Solar share change · percentage points, 2019–2025"
    },
    {
      scene: "germany",
      stat: formatTWhEndpoints(metricValue(germany19, "Fossil"), metricValue(germany25, "Fossil")).replace(" TWh", ""),
      text: `Over the same period, renewables rose from ${fmtPct(metricShare(germany19, "Renewables"))} to ${fmtPct(metricShare(germany25, "Renewables"))} of Germany’s electricity generation.`,
      metric: "Renewables", country: "DEU", subtitle: "Germany · change in renewable share, 2019–2025"
    },
    {
      scene: "china",
      text: `China’s renewable generation grew from ${fmtTWh(metricValue(china19, "Renewables"))} to ${fmtTWh(metricValue(china25, "Renewables"))}. Switch units to see how fossil power changed in both countries.`,
      metric: "Renewables", country: "CHN", subtitle: "China · change in renewable share, 2019–2025"
    },
    {
      scene: "conclusion",
      shareChange: fmtPP(fossilShare25 - fossilShare19),
      shareEndpoints: `${fmtPct(fossilShare19)} → ${fmtPct(fossilShare25)}`,
      generationChange: `${d3.format("+,.0f")(fossil25 - fossil19)} TWh`,
      generationEndpoints: formatTWhEndpoints(fossil19, fossil25),
      text: `Renewables accounted for ${fmtPct((ren25 - ren19) / growth * 100)} of net electricity generation growth across the ${count} countries.`,
      metric: "Fossil", rotation: [-15, -20, 0], subtitle: `All ${count} countries · change in fossil share, 2019–2025`
    }
  ];
}

function track() {
  frame = null;
  const line = window.innerHeight * .55;
  const exploring = explorer.getBoundingClientRect().top <= line;
  const onCover = cover.getBoundingClientRect().bottom > line;
  story.dataset.cover = String(onCover);
  storyLink.setAttribute("aria-current", exploring ? "false" : "location");
  explorerLink.setAttribute("aria-current", exploring ? "location" : "false");
  if (exploring) {
    actions.onModeChange("explore");
    return;
  }
  const index = Math.max(0, steps.findLastIndex(step => step.getBoundingClientRect().top <= line));
  actions.onStep(index);
  previous.disabled = index === 0;
  next.disabled = index === steps.length - 1;
  chapterLinks.forEach((link, i) => {
    if (!onCover && i === index) link.setAttribute("aria-current", "step");
    else link.removeAttribute("aria-current");
  });
}

function queue() {
  if (!frame) frame = requestAnimationFrame(track);
}

function goTo(index) {
  const step = steps[Math.max(0, Math.min(steps.length - 1, index))];
  step.focus({ preventScroll: true });
  step.scrollIntoView({ block: "start", behavior: reducedMotion() ? "instant" : "smooth" });
}

function observeEntrances(container) {
  if (reducedMotion() || typeof IntersectionObserver === "undefined") return;
  const headings = container.querySelectorAll(".step-card h2");
  const numbers = container.querySelectorAll("[data-story-stat], [data-total-share], [data-total-generation]");
  const threshold = .6;
  const observer = new IntersectionObserver(entries => {
    for (const { target, intersectionRatio } of entries) {
      if (intersectionRatio < threshold) continue;
      observer.unobserve(target);
      if (target.matches("h2")) {
        target.classList.add("atlas-heading-arrive");
      } else if (target.hasAttribute("data-story-stat")) {
        const value = target.textContent;
        const start = value.split(" → ")[0];
        rollNumber(target, value, { from: start, tailOnly: true, delay: 70 });
      } else {
        const delay = target.hasAttribute("data-total-generation") ? 125 : 70;
        rollNumber(target, target.textContent, { from: "", delay });
      }
    }
  }, { threshold, rootMargin: "-80px 0px -7% 0px" });
  for (const target of [...headings, ...numbers, explorer.querySelector(".explore-head h2")]) {
    observer.observe(target);
  }
}

export function init(container, data, a) {
  actions = a;
  story = container;
  cover = container.querySelector("#atlas-cover");
  explorer = document.querySelector("#explore");
  presets = storyFacts(data);
  steps = [...container.querySelectorAll(".step")];
  steps.forEach((step, index) => {
    const preset = presets[index];
    const stat = step.querySelector("[data-story-stat]");
    if (stat) stat.textContent = preset.stat;
    step.querySelector("[data-story-detail]").textContent = preset.text;
  });
  const conclusion = presets.at(-1);
  container.querySelector("[data-total-share]").textContent = conclusion.shareChange;
  container.querySelector("[data-total-share-endpoints]").textContent = conclusion.shareEndpoints;
  container.querySelector("[data-total-generation]").textContent = conclusion.generationChange;
  container.querySelector("[data-total-generation-endpoints]").textContent = conclusion.generationEndpoints;
  initComparison(container.querySelector("#story-comparison"), data);

  const graphic = container.querySelector(".story-graphic");
  globe = createGlobe(graphic.querySelector("#story-globe"), data, actions, { story: true });
  const nav = container.querySelector("#story-controls");
  previous = nav.querySelector("[data-previous]");
  next = nav.querySelector("[data-next]");
  chapterLinks = [...nav.querySelectorAll("[data-chapter]")];
  storyLink = document.querySelector(".atlas-nav-story");
  explorerLink = document.querySelector(".atlas-nav-explore");
  container.querySelectorAll("[data-explore-country]").forEach(link => {
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      actions.onExploreCountry(link.dataset.exploreCountry);
    });
  });
  previous.addEventListener("click", () => goTo(actions.getState().activeStep - 1));
  next.addEventListener("click", () => goTo(story.dataset.cover === "true" ? 0 : actions.getState().activeStep + 1));
  const measure = () => {
    const bottom = graphic.offsetTop + graphic.offsetHeight;
    container.style.setProperty("--story-nav-top", `${bottom + 10}px`);
    container.style.setProperty("--story-graphic-bottom", `${bottom + 18}px`);
    queue();
  };
  new ResizeObserver(measure).observe(graphic);
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", measure);
  measure();
  observeEntrances(container);
}

export function update(state) {
  if (!globe) return;
  const preset = presets[state.activeStep];
  story.dataset.scene = preset.scene;
  steps.forEach((step, index) => step.classList.toggle("active", index === state.activeStep));
  globe.update({ ...state, storyPreset: preset });
}
