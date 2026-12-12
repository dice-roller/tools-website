import { strict as assert } from "node:assert";
import { test } from "node:test";
import { Roller } from "@dice-roller/rpg-dice-roller";
import {
  gameExamples,
  notationExamples,
} from "../../app/data/playground-examples.ts";

const examples = new Map(
  [...gameExamples, ...notationExamples].flatMap((group) =>
    group.examples.map((example) => [example.label, example] as const),
  ),
);

const cases = [
  {
    label: "Re-roll matching pairs",
    faces: [1, 3, 1, 2, 1, 6, 4, 5, 2, 6],
    total: 29,
  },
  { label: "Re-roll matching pairs", faces: [1, 2, 2, 3, 3, 4], total: 15 },
  {
    label: "Re-roll matching sets",
    faces: [1, 2, 1, 3, 2, 4, 5, 6, 3, 5, 2, 4],
    total: 22,
  },
  { label: "Re-roll matching sets", faces: [1, 2, 3, 4, 5, 6], total: 21 },
  { label: "Matching triples", faces: [4, 5, 4, 6, 4, 5], total: 3 },
  { label: "Matching triples", faces: [4, 4, 5, 5, 6, 6], total: 0 },
  {
    label: "Variable-sized matching sets",
    faces: [4, 5, 4, 6, 5, 5],
    total: 5,
  },
  {
    label: "Variable-sized matching sets",
    faces: [1, 1, 2, 4, 5, 6],
    total: 0,
  },
  {
    label: "Skill check with a two-success threshold",
    faces: [1, 6],
    total: 4,
  },
  {
    label: "Skill check with a two-success threshold",
    faces: [7, 12],
    total: 2,
  },
  {
    label: "Skill check with a two-success threshold",
    faces: [13, 20],
    total: 0,
  },
  { label: "Initiative", faces: [8, 3, 8, 9, 10], total: 5 },
  { label: "Skill check with criticals", faces: [10, 10], total: 27 },
  { label: "Skill check with criticals", faces: [1, 8], total: 0 },
  { label: "Skill check with criticals", faces: [1, 1], total: 7 },
  { label: "Skill check with criticals", faces: [6], total: 13 },
  { label: "Brutal 2 weapon damage", faces: [1, 5, 2, 1, 4], total: 9 },
  { label: "Attack roll with advantage", faces: [3, 18], total: 23 },
  { label: "Ability score generation", faces: [1, 6, 4, 3], total: 13 },
  {
    label: "Success pool with double successes on 10s",
    faces: [1, 6, 7, 9, 10, 10],
    total: 6,
  },
  { label: "D12 Artifact Die", faces: [5], total: 0 },
  { label: "D12 Artifact Die", faces: [6], total: 1 },
  { label: "D12 Artifact Die", faces: [8], total: 2 },
  { label: "D12 Artifact Die", faces: [10], total: 3 },
  { label: "D12 Artifact Die", faces: [12], total: 4 },
  {
    label: "Skill check with an Artifact Die",
    faces: [6, 5, 1, 6, 10],
    total: 5,
  },
  { label: "Basic success pool", faces: [1, 5, 6, 7, 10, 10], total: 4 },
  {
    label: "Hunter: The Reckoning success pool",
    faces: [2, 7, 10, 10],
    total: 5,
  },
  {
    label: "Hunter: The Reckoning success pool",
    faces: [2, 3, 7, 10],
    total: 2,
  },
  {
    label: "Hunter: The Reckoning success pool",
    faces: [10, 10, 10, 10],
    total: 8,
  },
  { label: "Exploding doubles", faces: [1, 1], total: 2 },
  { label: "Exploding doubles", faces: [2, 3], total: 5 },
  { label: "Exploding doubles", faces: [4, 4, 1, 1], total: 10 },
  {
    label: "Exploding doubles",
    faces: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    total: 20,
  },
  { label: "Exploding doubles with failure on 1s", faces: [1, 1], total: 0 },
  {
    label: "Exploding doubles with failure on 1s",
    faces: [4, 4, 1, 1],
    total: 0,
  },
  {
    label: "Exploding doubles with failure on 1s",
    faces: [4, 4, 2, 3],
    total: 13,
  },
  { label: "Trait roll with a Wild Die", faces: [7, 6, 3], total: 9 },
  { label: "Melee damage", faces: [8, 2, 6, 3], total: 19 },
  { label: "Count hits", faces: [6, 5, 4, 1, 1, 1, 1, 1], total: 2 },
  { label: "Push the Limit", faces: [6, 5, 4, 1, 1, 1, 1, 1, 6, 5], total: 4 },
  { label: "Double 10s", faces: [1, 7, 8, 9, 10, 10], total: 6 },
  { label: "Double 9s", faces: [1, 7, 8, 9, 10, 10], total: 7 },
  {
    label: "Success pool with 9-again",
    faces: [1, 2, 3, 8, 9, 10, 8, 7],
    total: 4,
  },
  { label: "Boon check with Effect", faces: [2, 4, 5], total: 3 },
  { label: "Boon check with Effect", faces: [1, 2, 3], total: -1 },
  {
    label: "Automatic exploding multiples",
    faces: [6, 4, 6, 3, 4, 2, 5, 1, 3, 5, 2, 4],
    total: 7,
  },
  {
    label: "Automatic exploding multiples",
    faces: [3, 3, 3, 4, 5, 6],
    total: 3,
  },
  {
    label: "Ability check (score 7)",
    faces: [1],
    total: 1,
    criticalFlags: ["critical-success"],
  },
  { label: "Ability check (score 7)", faces: [7], total: 1, criticalFlags: [] },
  { label: "Ability check (score 7)", faces: [8], total: 0, criticalFlags: [] },
  {
    label: "Ability check (score 7)",
    faces: [12],
    total: 0,
    criticalFlags: ["critical-failure"],
  },
  {
    label: "Doubles Add and Roll Over (DARO)",
    faces: [2, 3],
    total: 5,
  },
  {
    label: "Doubles Add and Roll Over (DARO)",
    faces: [4, 4, 2, 3],
    total: 13,
  },
  {
    label: "Doubles Add and Roll Over (DARO)",
    faces: [1, 1, 6, 6, 2, 3],
    total: 19,
  },
  {
    label: "Triples Add and Roll Over (TARO)",
    faces: [2, 2, 3],
    total: 7,
  },
  {
    label: "Triples Add and Roll Over (TARO)",
    faces: [4, 4, 4, 2, 3, 2],
    total: 19,
  },
  {
    label: "Triples Add and Roll Over (TARO)",
    faces: [1, 1, 1, 6, 6, 6, 2, 3, 4],
    total: 30,
  },
  { label: "Neutron laser minimum damage", faces: [2], total: 3 },
  { label: "Neutron laser minimum damage", faces: [5], total: 5 },
];

for (const { label, faces, total, criticalFlags } of cases) {
  test(`${label} scores ${total} from ${faces.join(", ")}`, () => {
    const example = examples.get(label);
    assert.ok(example);
    let drawn = 0;
    const roller = new Roller({
      drawDie: {
        drawMode: "sync",
        callback: () => {
          const face = faces[drawn++];
          assert.ok(face !== undefined, "unexpected extra die");
          return face;
        },
      },
    });

    const roll = roller.roll(example.notation);
    assert.equal(roll.total, total);
    if (criticalFlags) {
      assert.equal(roll.result.type, "pool");
      assert.deepEqual(
        roll.result.rolls.flatMap((die) =>
          die.flags.filter((flag) => flag.startsWith("critical-")),
        ),
        criticalFlags,
      );
    }
    assert.equal(drawn, faces.length);
  });
}

test("roll description examples preserve their text", () => {
  const group = notationExamples.find(
    (item) => item.label === "Roll descriptions",
  );
  assert.ok(group);
  assert.equal(group.examples.length, 3);
  const roller = new Roller();

  for (const example of group.examples) {
    const roll = roller.roll(example.notation);
    assert.equal(roll.description?.text, "Fire damage");
    assert.equal(
      roll.description?.style,
      example.label === "Inline description" ? "inline" : "block",
    );
  }
});
