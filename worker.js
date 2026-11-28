import { advance, begin, makeTrace, randomStart, resultOf } from "./collatz.js";

let current = null;
let currentBits;
let found = false;

// The page requests one small batch at a time. Between requests this worker
// does no work. A paused run can resume its unfinished number.
self.onmessage = ({ data }) => {
  if (found || data.type !== "test") return;
  if (currentBits !== data.bits) {
    current = null;
    currentBits = data.bits;
  }
  const rows = [];
  const deadline = performance.now() + 15;
  do {
    current ??= begin(randomStart(currentBits));
    advance(current, 128);
    if (current.status !== "checking") {
      rows.push(resultOf(current));
      found = current.status === "cycle";
      current = null;
    }
  } while (!found && rows.length < 32 && performance.now() < deadline);

  const last = rows.at(-1);
  const trace = last && (data.trace || found) ? makeTrace(BigInt(last.start), last.steps) : null;
  self.postMessage({ rows, trace });
  if (found) self.close();
};
