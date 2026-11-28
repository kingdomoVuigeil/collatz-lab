const SVG = "http://www.w3.org/2000/svg";
const superscript = "⁰¹²³⁴⁵⁶⁷⁸⁹";

function element(tag, attributes, text) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function powerLabel(exponent) {
  if (exponent === 0) return "1";
  return "2" + String(exponent).split("").map(digit => superscript[Number(digit)]).join("");
}

function peakLabel(value) {
  if (value.length <= 7) return BigInt(value).toLocaleString("en-US");
  return value[0] + "." + value.slice(1, 3) + "e" + (value.length - 1);
}

export function drawTrace(svg, trace) {
  const width = svg.clientWidth;
  const height = svg.clientHeight;
  if (width < 40 || height < 30) return;
  svg.setAttribute("viewBox", [0, 0, width, height].join(" "));
  svg.setAttribute("aria-label", "Collatz sequence from " + trace.start + ", " + trace.steps +
    " steps. Peak " + trace.peak + " at step " + trace.peakStep + ". Vertical axis is logarithmic.");
  const x0 = 34, y0 = 22, x1 = width - 9, y1 = height - 21;
  const maximum = Math.max(1, trace.peakLog);
  const x = step => x0 + (x1 - x0) * step / Math.max(1, trace.steps);
  const y = log => y1 - (y1 - y0) * log / maximum;
  const group = document.createDocumentFragment();
  const defs = element("defs", {});
  const fill = element("linearGradient", { id: "trace-fill", x1: 0, x2: 0, y1: 0, y2: 1, gradientUnits: "objectBoundingBox" });
  fill.append(element("stop", { offset: "0%", "stop-color": "var(--red)", "stop-opacity": ".29" }),
    element("stop", { offset: "100%", "stop-color": "var(--red)", "stop-opacity": ".025" }));
  defs.append(fill);
  group.append(defs);
  const rawInterval = Math.max(1, Math.ceil(maximum / 3.5));
  const interval = 2 ** Math.ceil(Math.log2(rawInterval));
  for (let tick = 0; tick <= maximum; tick += interval) {
    const rowY = y(tick);
    group.append(element("line", { x1: x0, y1: rowY, x2: x1, y2: rowY, class: "plot-grid" }),
      element("text", { x: x0 - 7, y: rowY + 3, "text-anchor": "end", class: "plot-axis" }, powerLabel(tick)));
  }
  const divisions = Math.max(1, Math.min(trace.steps, width < 370 ? 3 : 4));
  for (let j = 0; j <= divisions; j++) {
    const step = Math.round(trace.steps * j / divisions);
    const columnX = x(step);
    const align = j === 0 ? "start" : j === divisions ? "end" : "middle";
    group.append(element("line", { x1: columnX, y1: y0 - 3, x2: columnX, y2: y1, class: "plot-grid" }),
      element("text", { x: columnX, y: height - 5, "text-anchor": align, class: "plot-axis" }, String(step)));
  }
  const line = "M" + trace.points.map(([step, log]) => x(step).toFixed(2) + "," + y(log).toFixed(2)).join(" L");
  group.append(element("path", { d: line + " L" + x(trace.steps) + "," + y1 + " L" + x0 + "," + y1 + " Z", fill: "url(#trace-fill)" }),
    element("path", { d: line, class: "plot-line" }));
  const peakX = x(trace.peakStep), peakY = y(trace.peakLog);
  group.append(element("circle", { cx: peakX, cy: peakY, r: 6.5, fill: "var(--red)", opacity: ".14" }),
    element("circle", { cx: peakX, cy: peakY, r: 3.3, class: "plot-marker" }),
    element("circle", { cx: x(trace.steps), cy: y(trace.points.at(-1)[1]), r: 2.8, class: "plot-marker" }));
  const align = peakX > x1 - 74 ? "end" : peakX < x0 + 74 ? "start" : "middle";
  group.append(element("text", { x: peakX, y: peakY - 9, "text-anchor": align, class: "plot-note" },
    "peak " + peakLabel(trace.peak)));
  svg.replaceChildren(group);
}
