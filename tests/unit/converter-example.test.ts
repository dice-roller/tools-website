import { strict as assert } from "node:assert";
import { test } from "node:test";
import { convert } from "@dice-roller/convertor";
import {
  matchingCriticalsExample,
  matchingExplosionsExample,
  matchingReRollsExample,
  matchingTargetsExample,
} from "../../app/data/converter-example.ts";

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

test("the matching explosions example preserves compound rolls and raw matching faces", () => {
  const concise = convert(matchingExplosionsExample, 1, { format: "concise" });
  assert.equal(matchingExplosionsExample.total, 26);
  assert.deepEqual(concise, {
    notation: "2d6!!p#2",
    rolls: [
      [14, 12].map((value) => ({
        value,
        initialValue: 6,
        flags: ["explode", "compound", "penetrate"],
        matchingSets: [
          { modifierIndex: 0, setIndex: 0, value: 6 },
          { modifierIndex: 0, setIndex: 1, value: 6 },
        ],
      })),
    ],
  });
  assert.deepEqual(convert(concise, 1), matchingExplosionsExample);
});

test("the matching criticals example preserves scores and independent memberships", () => {
  assert.equal(matchingCriticalsExample.total, 5);
  const result = matchingCriticalsExample.result;
  assert.equal(result.type, "pool");
  const targetPair = { modifierIndex: 0, ruleIndex: 1, setIndex: 0, value: 10 };
  const criticalSuccessPair = { modifierIndex: 1, setIndex: 0, value: 10 };
  const criticalFailurePair = { modifierIndex: 2, setIndex: 0, value: 1 };
  const succeeded = {
    value: 10,
    calculationValue: 2,
    flags: ["target-success", "critical-success"],
    matchingSets: [targetPair, criticalSuccessPair],
  };
  const failed = {
    value: 1,
    calculationValue: 0,
    flags: ["critical-failure"],
    matchingSets: [criticalFailurePair],
  };

  const concise = convert(matchingCriticalsExample, 1, { format: "concise" });
  assert.deepEqual(concise, {
    notation: matchingCriticalsExample.notation,
    rolls: [
      [
        { value: 2, calculationValue: 0 },
        { value: 7, calculationValue: 1, flags: ["target-success"] },
        succeeded,
        failed,
        succeeded,
        failed,
      ],
    ],
  });
  assert.deepEqual(convert(concise, 1), matchingCriticalsExample);
});

test("matching re-rolls retain both generations in concise data", () => {
  const concise = convert(matchingReRollsExample, 1, { format: "concise" });
  assert.equal(matchingReRollsExample.total, 8);
  assert.deepEqual(concise, {
    notation: "2d6r#2",
    rolls: [
      [3, 5].map((value) => ({
        value,
        initialValue: 1,
        flags: ["re-roll"],
        matchingSets: [0, 1].map((setIndex) => ({
          modifierIndex: 0,
          setIndex,
          value: 1,
        })),
      })),
    ],
  });
  assert.deepEqual(convert(concise, 1), matchingReRollsExample);
});
