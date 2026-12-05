export function init(container) {
  d3.select(container)
    .classed("placeholder", true)
    .html("<div><strong>3D globe</strong><br>globe.js (Jingchen) mounts here</div>");
}

export function update() {}
