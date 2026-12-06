let el, anchor;
const ID = "power-atlas-tooltip";

function node() {
  if (!el) {
    el = d3.select("body").append("div").attr("id", ID).attr("class", "tooltip")
      .attr("role", "tooltip").attr("aria-hidden", "true");
    document.addEventListener("keydown", event => { if (event.key === "Escape") hideTip(); });
    window.addEventListener("scroll", hideTip, { passive: true });
    window.addEventListener("resize", hideTip, { passive: true });
  }
  return el;
}

export function showTip(event, html) {
  const target = event?.currentTarget || event?.target;
  if (anchor !== target) clearAnchor();
  anchor = target;
  if (anchor?.setAttribute) {
    const ids = new Set((anchor.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean));
    ids.add(ID);
    anchor.setAttribute("aria-describedby", [...ids].join(" "));
  }
  const t = node().html(html).classed("visible", true).attr("aria-hidden", "false")
    .style("max-width", `${Math.max(0, Math.min(260, window.innerWidth - 16))}px`)
    .style("max-height", `${Math.max(0, window.innerHeight - 16)}px`).style("overflow-y", "auto");
  const box = t.node().getBoundingClientRect();
  let x, y;
  if (Number.isFinite(event?.clientX) && Number.isFinite(event?.clientY)
    && !/^(focus|key)/.test(event.type || "")) {
    x = event.clientX + 14;
    y = event.clientY + 14;
  } else {
    const r = target?.getBoundingClientRect?.() || { left: 8, bottom: 8, width: 0 };
    x = r.left + r.width / 2;
    y = r.bottom + 8;
  }
  x = Math.max(8, Math.min(x, window.innerWidth - box.width - 8));
  y = Math.max(8, Math.min(y, window.innerHeight - box.height - 8));
  t.style("left", `${x}px`).style("top", `${y}px`);
}

export function hideTip() {
  el?.classed("visible", false).attr("aria-hidden", "true");
  clearAnchor();
}

function clearAnchor() {
  if (anchor?.getAttribute) {
    const ids = (anchor.getAttribute("aria-describedby") || "").split(/\s+/).filter(id => id && id !== ID);
    if (ids.length) anchor.setAttribute("aria-describedby", ids.join(" "));
    else anchor.removeAttribute("aria-describedby");
  }
  anchor = null;
}

export const escapeHTML = value => String(value).replace(/[&<>"']/g,
  character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
