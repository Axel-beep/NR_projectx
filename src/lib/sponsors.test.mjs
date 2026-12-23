// Run with: npm test
import assert from "node:assert/strict";
import test from "node:test";
import { weightedShuffle } from "./sponsors.ts";

test("weight 3 comes first about 3x as often as weight 1", () => {
  const items = [{ id: "a", weight: 1 }, { id: "b", weight: 3 }];
  let first = 0;
  for (let i = 0; i < 20_000; i++) {
    const result = weightedShuffle(items);
    assert.equal(result.length, 2);
    if (result[0].id === "b") first++;
  }
  assert.ok(Math.abs(first / 20_000 - 0.75) < 0.03, `got ${first / 20_000}`);
  assert.deepEqual(weightedShuffle([]), []);
});
