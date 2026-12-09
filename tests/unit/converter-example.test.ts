import { strict as assert } from "node:assert";
import { test } from "node:test";
import { convert } from "@dice-roller/convertor";
import { matchingTargetsExample } from "../../app/data/converter-example.ts";

test("the matching targets example has a scored pair and survives concise conversion", () => {
  assert.equal(matchingTargetsExample.total, 5);
  const result = matchingTargetsExample.result;
  assert.equal(result.type, "pool");
  assert.deepEqual(
    result.rolls.map(({ value }) => value),
    [2, 7, 10, 10],
  );
  assert.deepEqual(
    result.rolls.map(({ matchingSets }) => matchingSets?.[0]?.setIndex),
    [undefined, undefined, 0, 0],
  );

  const concise = convert(matchingTargetsExample, 1, { format: "concise" });
  assert.deepEqual(convert(concise, 1), matchingTargetsExample);
});
