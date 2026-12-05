export function init(container, data, actions) {
  d3.select("#story-globe")
    .classed("placeholder", true)
    .html("<div><strong>3D globe · story mode</strong><br>globe.js / story.js (Jingchen) mount here</div>");
  const steps = container.querySelectorAll(".step");
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) actions.onStep(+e.target.dataset.step);
    });
  }, { rootMargin: "-45% 0px -45% 0px" });
  steps.forEach(s => io.observe(s));
  const explore = document.querySelector("#explore");
  if (explore) {
    new IntersectionObserver(([e]) => actions.onModeChange(e.isIntersecting ? "explore" : "story"), { threshold: 0.15 }).observe(explore);
  }
}

export function update(state) {
  d3.selectAll(".step").classed("active", function () {
    return +this.dataset.step === state.activeStep;
  });
}
