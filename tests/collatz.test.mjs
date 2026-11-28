import test from "node:test";
import assert from "node:assert/strict";
import { advance, begin, makeTrace, nextValue, resultOf } from "../collatz.js";

test("27 reaches 1 in 111 ordinary Collatz steps", () => {
  const run = advance(begin(27n), 120);
  assert.equal(run.status, "reached");
  assert.equal(run.steps, 111);
  assert.equal(makeTrace(27n, run.steps).peak, "9232");
  assert.equal(begin(1n).status, "reached");
});

test("odd values above the safe Number range keep their low bit", () => {
  assert.equal(nextValue(9007199254740993n), 27021597764222980n);
  assert.equal(advance(begin(1n << 255n), 300).steps, 255);
});

test("an artificial cycle gives the repeated value and exact period across slices", () => {
  const step = n => n === 23n ? 17n : n + 1n;
  const run = begin(5n);
  while (run.status === "checking") advance(run, 3, step, 100);
  const row = resultOf(run);
  assert.equal(row.status, "cycle");
  assert.equal(row.period, 7);
  let n = BigInt(row.repeated);
  assert(n >= 17n && n <= 23n);
  for (let i = 0; i < row.period; i++) n = step(n);
  assert.equal(n, BigInt(row.repeated));
});

test("running out of steps is inconclusive, and reaching 1 on the last step counts", () => {
  assert.equal(advance(begin(9n), 12, n => n + 1n, 12).status, "unresolved");
  assert.equal(advance(begin(8n), 3, nextValue, 3).status, "reached");
});
