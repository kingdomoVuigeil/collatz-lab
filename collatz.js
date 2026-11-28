export const STEP_LIMIT = 100_000;
export const BIT_SIZES = [32, 64, 96, 128, 256];

export function randomStart(bits) {
  if (!BIT_SIZES.includes(bits)) throw new RangeError("Unsupported number size");
  const words = crypto.getRandomValues(new Uint32Array(bits / 32));
  let value = 0n;
  for (const word of words) value = (value << 32n) | BigInt(word);
  return value | (1n << BigInt(bits - 1));
}

export function nextValue(n) {
  return (n & 1n) === 0n ? n >> 1n : 3n * n + 1n;
}

export function begin(start) {
  if (typeof start !== "bigint" || start < 1n) throw new RangeError("Expected a positive integer");
  return {
    start, value: start, steps: 0, status: start === 1n ? "reached" : "checking",
    anchor: start, span: 0, power: 1
  };
}

// Brent's cycle detector keeps one earlier exact value and the distance to it.
export function advance(test, count, step = nextValue, limit = STEP_LIMIT) {
  for (let i = 0; i < count && test.status === "checking"; i++) {
    test.value = step(test.value);
    test.steps++;
    test.span++;
    if (test.value === 1n) {
      test.status = "reached";
    } else if (test.value === test.anchor) {
      test.status = "cycle";
    } else if (test.steps >= limit) {
      test.status = "unresolved";
    } else if (test.span === test.power) {
      test.anchor = test.value;
      test.power *= 2;
      test.span = 0;
    }
  }
  return test;
}

export function resultOf(test) {
  const row = { start: test.start.toString(), steps: test.steps, status: test.status };
  if (test.status === "cycle") {
    row.repeated = test.value.toString();
    row.period = test.span;
  }
  return row;
}

// Only plot coordinates use floating point. Scale the top 52 bits to handle
// values too large for direct conversion to a JavaScript Number.
function logValue(n) {
  if (n < (1n << 52n)) return Math.log2(Number(n));
  const shift = n.toString(2).length - 52;
  return Math.log2(Number(n >> BigInt(shift))) + shift;
}

export function makeTrace(start, steps) {
  const stride = Math.max(1, Math.ceil(steps / 360));
  const points = [];
  let value = start;
  let peak = start;
  let peakStep = 0;
  for (let i = 0; i <= steps; i++) {
    if (value > peak) {
      peak = value;
      peakStep = i;
    }
    if (i % stride === 0 || i === steps) points.push([i, logValue(value)]);
    if (i < steps) value = nextValue(value);
  }
  const peakLog = logValue(peak);
  if (peakStep % stride !== 0 && peakStep !== steps) {
    const index = points.findIndex(point => point[0] > peakStep);
    points.splice(index, 0, [peakStep, peakLog]);
  }
  return { start: start.toString(), steps, points, peak: peak.toString(), peakStep, peakLog };
}
