import type { RollInputData } from "@dice-roller/rpg-dice-roller";

export interface PlaygroundExample {
  label: string;
  notation: string;
  data?: RollInputData;
}

export interface PlaygroundExampleGroup {
  label: string;
  aliases?: string[];
  examples: PlaygroundExample[];
}

export const notationExamples: PlaygroundExampleGroup[] = [
  {
    label: "Common rolls",
    examples: [
      { label: "Basic roll", notation: "2d6+3" },
      { label: "Advantage", notation: "2d20kh1" },
      { label: "Disadvantage", notation: "2d20kl1" },
      { label: "Ability scores", notation: "4d6kh3" },
    ],
  },
  {
    label: "Dice types",
    examples: [
      { label: "Fudge dice", notation: "4dF" },
      { label: "Custom faces", notation: "3d{1,2,5,8}" },
      { label: "Range dice", notation: "4d{-2...2}" },
    ],
  },
  {
    label: "Modifiers",
    examples: [
      { label: "Exploding dice", notation: "2d6!2" },
      { label: "Re-roll once", notation: "2d8ro=8" },
      { label: "Unique dice", notation: "5d6u" },
      { label: "Success counting", notation: "6d10>=8" },
      { label: "Weighted targets", notation: "6d10>=8=10:2" },
      { label: "Mapped dice", notation: "2d6map($$value+d8)" },
      {
        label: "Conditional map",
        notation: "4d8map(($$value>=5) ? ($$value+d4) : ($$value-2))",
      },
    ],
  },
  {
    label: "Expressions",
    examples: [
      { label: "Roll groups", notation: "{4d10, 5d6, 2d10}k2" },
      { label: "Calculated sides", notation: "3d(2*6)" },
      { label: "Maths functions", notation: "floor(4d6/3)" },
      {
        label: "Conditional roll",
        notation: "((2d6 + 4) > 10) ? (2d8) : (0)",
      },
    ],
  },
  {
    label: "Variables",
    examples: [
      {
        label: "Attack bonus",
        notation: "d20+$bonus",
        data: { bonus: 3 },
      },
      {
        label: "Character attack",
        notation: "d20+$character.attackBonus",
        data: { character: { attackBonus: 2 } },
      },
      {
        label: "Calculated quantity",
        notation: "(max($bonus+$character.attackBonus, 4))d10",
        data: { bonus: 3, character: { attackBonus: 2 } },
      },
    ],
  },
];

export const gameExamples: PlaygroundExampleGroup[] = [];
