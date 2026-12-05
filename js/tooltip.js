let el;

function node() {
  if (!el) el = d3.select("body").append("div").attr("class", "tooltip").attr("role", "status").attr("aria-live", "polite");
  return el;
}

export function showTip(event, html) {
  const t = node().html(html).classed("visible", true);
  const box = t.node().getBoundingClientRect();
  let x, y;
  if (event && event.clientX !== undefined && event.type !== "focus" && event.type !== "keydown") {
    x = event.clientX + 14;
    y = event.clientY + 14;
  } else {
    const r = event.target.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.bottom + 8;
  }
  x = Math.max(8, Math.min(x, window.innerWidth - box.width - 8));
  y = Math.max(8, Math.min(y, window.innerHeight - box.height - 8));
  t.style("left", `${x}px`).style("top", `${y}px`);
}

export function hideTip() {
  node().classed("visible", false);
}
