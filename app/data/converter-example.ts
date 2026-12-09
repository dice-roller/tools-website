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

// A fixed Hunter roll with one matching pair, scored and exported by the roller.
function createMatchingTargetsExample() {
  const faces = [2, 7, 10, 10];
  return new Roll("4d10>=6=10:2#2", {
    drawDie: {
      drawMode: "sync",
      callback: () => {
        const face = faces.shift();
        if (face === undefined) {
          throw new Error(
            "Unexpected extra die draw in the matching targets example.",
          );
        }
        return face;
      },
    },
  }).export();
}

export const matchingTargetsExample = createMatchingTargetsExample();
