import type { LegacyRollData } from "@dice-roller/convertor";
import { Roll } from "@dice-roller/rpg-dice-roller";

// A fixed v5 export of 2d6; no dice are rolled when loading the example.
export const legacyExample: LegacyRollData = {
  type: "dice-roll",
  notation: "2d6",
  rolls: [
    {
      type: "roll-results",
      rolls: [2, 5].map((value) => ({
        type: "result",
        initialValue: value,
        value,
        calculationValue: value,
        useInTotal: true,
        modifiers: [],
        modifierFlags: "",
      })),
      value: 7,
    },
  ],
  output: "2d6: [2, 5] = 7",
  total: 7,
  minTotal: 2,
  maxTotal: 12,
  averageTotal: 7,
};

// Produce real exports with fixed dice so matching examples are reproducible.
function createMatchingExample(notation: string, values: readonly number[]) {
  const faces = values[Symbol.iterator]();
  return new Roll(notation, {
    drawDie: {
      drawMode: "sync",
      callback: () => {
        const face = faces.next();
        if (face.done) {
          throw new Error(
            `Unexpected extra die draw in the ${notation} example.`,
          );
        }
        return face.value;
      },
    },
  }).export();
}

export const matchingTargetsExample = createMatchingExample(
  "4d10>=6=10:2#2",
  [2, 7, 10, 10],
);

export const matchingCriticalsExample = createMatchingExample(
  "6d10>=6=10:2#2cs#2cf#2",
  [2, 7, 10, 1, 10, 1],
);

export const matchingExplosionsExample = createMatchingExample(
  "2d6!!p#2",
  [6, 6, 6, 6, 4, 2],
);

export const matchingReRollsExample = createMatchingExample(
  "2d6r#2",
  [1, 1, 1, 1, 3, 5],
);
