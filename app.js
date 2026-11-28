import { advance, begin, makeTrace } from "./collatz.js";
import { drawTrace } from "./chart.js";
import { SessionLog } from "./history.js";

const byId = id => document.getElementById(id);
const number = new Intl.NumberFormat("en-US");
const log = new SessionLog();
const pageSize = 10;
const svgNS = "http://www.w3.org/2000/svg";
const states = {
  ready: ["Ready", "Start testing"], running: ["Testing", "Stop testing"],
  stopping: ["Stopping", "Stopping…"], paused: ["Stopped", "Resume testing"],
  found: ["Cycle found", "Testing stopped"], error: ["Stopped", "Retry testing"]
};
let state = "ready";
let worker = null, inFlight = false, nextBatch = 0, timer = 0;
let startedAt = null, elapsed = 0, rateTime = 0, rateCount = 0, rate = 0, longest = 0;
let fixedEnd = null, shownEnd = 0, pageRevision = 0, repaint = 0;
let lastTrace = -Infinity;
const example = advance(begin(27n), 200);
let trace = makeTrace(example.start, example.steps);

function setState(value) {
  state = value;
  const [statusLabel, buttonLabel] = states[value];
  byId("status").dataset.state = value;
  byId("status-label").textContent = statusLabel;
  byId("toggle-label").textContent = buttonLabel;
  const busy = value === "running" || value === "stopping";
  byId("toggle-icon").setAttribute("href", busy || value === "found" ? "#i-stop" : "#i-play");
  byId("toggle").disabled = value === "stopping" || value === "found";
  byId("bits").disabled = busy || value === "found";
}

function paintStats() {
  const now = performance.now();
  if (startedAt !== null && now - rateTime >= 750) {
    rate = Math.round(1000 * (log.length - rateCount) / (now - rateTime));
    rateCount = log.length;
    rateTime = now;
  }
  const seconds = Math.floor((elapsed + (startedAt === null ? 0 : now - startedAt)) / 1000);
  const clock = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  byId("stat-time").textContent = clock.map(n => String(n).padStart(2, "0")).join(":");
  byId("stat-tested").textContent = number.format(log.length);
  byId("stat-longest").textContent = number.format(longest);
  byId("stat-rate").textContent = number.format(rate);
}

function showTrace(next, cycle) {
  trace = next;
  lastTrace = performance.now();
  byId("trajectory").dataset.tested = "true";
  byId("trajectory").dataset.cycle = String(cycle);
  byId("plot-mode").textContent = cycle ? "Cycle" : "Session sample";
  byId("plot-start").textContent = "n = " + trace.start;
  byId("plot-start").title = trace.start;
  byId("plot-length").textContent = number.format(trace.steps) + " steps";
  drawTrace(byId("plot"), trace);
}

function cell(content, className) {
  const td = document.createElement("td");
  td.className = className;
  td.textContent = content;
  return td;
}

function resultRow(row) {
  const tr = document.createElement("tr");
  const cycle = row.status === "cycle";
  if (cycle) tr.className = "cycle-row";
  const outcome = document.createElement("span");
  outcome.className = "result";
  const icon = document.createElementNS(svgNS, "svg");
  icon.setAttribute("class", "icon");
  icon.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(svgNS, "use");
  const labels = {
    reached: ["check", "Reached 1"], cycle: ["cycle", "Cycle found"], unresolved: ["clock", "Unresolved"]
  };
  const [symbol, label] = labels[row.status];
  use.setAttribute("href", "#i-" + symbol);
  icon.append(use);
  outcome.append(icon, label);
  const result = document.createElement("td");
  result.append(outcome);
  tr.append(cell("#" + number.format(row.id), "test-id"), cell(row.start, "number-cell"),
    cell(number.format(row.steps), "steps-cell"), result);
  return tr;
}

function paintPager(end) {
  byId("page-summary").textContent = number.format(Math.max(1, end - pageSize + 1)) + "–" +
    number.format(end) + " of " + number.format(log.length);
  byId("newer").disabled = end >= log.length;
  byId("older").disabled = end <= pageSize;
  byId("latest").hidden = fixedEnd === null;
}

async function renderPage() {
  clearTimeout(repaint);
  repaint = 0;
  const revision = ++pageRevision;
  const end = fixedEnd ?? log.length;
  if (!end) return;
  try {
    const rows = await log.page(end, pageSize);
    if (revision !== pageRevision) return;
    byId("records").replaceChildren(...rows.map(resultRow));
    shownEnd = end;
    byId("empty").hidden = true;
    byId("pager").hidden = false;
    paintPager(end);
  } catch {
    if (revision !== pageRevision) return;
    byId("error").textContent = "The browser could not read this page of the session log.";
    byId("error").hidden = false;
  }
}

function finish(nextState) {
  clearTimeout(nextBatch);
  clearInterval(timer);
  if (startedAt !== null) elapsed += performance.now() - startedAt;
  startedAt = null;
  rate = 0;
  setState(nextState);
  paintStats();
  renderPage();
}

function requestBatch() {
  if (state !== "running" || inFlight) return;
  inFlight = true;
  worker.postMessage({ type: "test", bits: Number(byId("bits").value), trace: performance.now() - lastTrace >= 1500 });
}

function onBatch({ data }) {
  inFlight = false;
  const { rows, trace: sample } = data;
  log.append(rows);
  for (const row of rows) longest = Math.max(longest, row.steps);
  const witness = rows.at(-1);
  const cycle = witness?.status === "cycle";
  if (sample) showTrace(sample, cycle);
  if (cycle) {
    fixedEnd = null;
    byId("found-number").textContent = witness.start;
    byId("found-details").textContent = "The value " + witness.repeated + " repeated after " +
      number.format(witness.period) + " steps without reaching 1. Testing has stopped.";
    byId("finding").hidden = false;
    worker.terminate();
    worker = null;
    finish("found");
  } else if (state === "stopping") {
    finish("paused");
  } else if (state === "running") {
    if (rows.length && !repaint) {
      if (fixedEnd !== null) paintPager(shownEnd);
      else if (shownEnd === 0) renderPage();
      else repaint = setTimeout(renderPage, 160);
    }
    // Leave time for the page and the rest of the device between compute slices.
    nextBatch = setTimeout(requestBatch, 80);
  }
}

function workerError() {
  worker?.terminate();
  worker = null;
  inFlight = false;
  byId("error").textContent = "The local calculation stopped unexpectedly. You can retry and keep this session’s results.";
  byId("error").hidden = false;
  finish("error");
}

function start() {
  byId("error").hidden = true;
  try {
    if (!worker) {
      worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
      worker.onmessage = onBatch;
      worker.onerror = workerError;
      worker.onmessageerror = workerError;
    }
    startedAt = performance.now();
    rateTime = startedAt;
    rateCount = log.length;
    lastTrace = -Infinity;
    setState("running");
    timer = setInterval(paintStats, 250);
    requestBatch();
  } catch {
    workerError();
  }
}

byId("toggle").addEventListener("click", () => {
  if (state === "running") {
    clearTimeout(nextBatch);
    if (inFlight) setState("stopping");
    else finish("paused");
  } else if (state !== "stopping" && state !== "found") {
    start();
  }
});
byId("older").addEventListener("click", () => {
  fixedEnd = Math.max(1, shownEnd - pageSize);
  renderPage();
});
byId("newer").addEventListener("click", () => {
  const next = shownEnd + pageSize;
  fixedEnd = next >= log.length ? null : next;
  renderPage();
});
byId("latest").addEventListener("click", () => { fixedEnd = null; renderPage(); });

const about = byId("about");
byId("about-open").addEventListener("click", () => about.showModal());
byId("about-close").addEventListener("click", () => about.close());
about.addEventListener("click", event => {
  if (event.target !== about) return;
  const box = about.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) about.close();
});
window.addEventListener("pagehide", () => {
  if (state === "running" || state === "stopping") {
    worker?.terminate();
    worker = null;
    inFlight = false;
    finish("paused");
  }
});
new ResizeObserver(() => drawTrace(byId("plot"), trace)).observe(byId("plot-area"));
drawTrace(byId("plot"), trace);
