import type { RollInputData } from "@dice-roller/rpg-dice-roller";

export interface PlaygroundExample {
  label: string;
  notation: string;
  description?: string;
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
      {
        label: "Re-roll matching pairs",
        notation: "6d6ro:2#2",
        description:
          "Replace each die in a complete pair of 1s with two dice, once. An unpaired 1 stays in the pool.",
      },
      {
        label: "Re-roll matching sets",
        notation: "6d6r2>=1#",
        description:
          "Re-roll every repeated face together. Only the new dice can match again for a second re-roll, so duplicates can remain.",
      },
      { label: "Unique dice", notation: "5d6u" },
      { label: "Success counting", notation: "6d10>=8" },
      { label: "Weighted targets", notation: "6d10>=8=10:2" },
      {
        label: "Matching triples",
        notation: "6d6>=4#3",
        description:
          "Each complete group of three identical 4s, 5s, or 6s counts as three successes.",
      },
      {
        label: "Variable-sized matching sets",
        notation: "6d6>=4#",
        description:
          "For each of 4, 5, and 6 that appears at least twice, every die with that face counts as one success.",
      },
      {
        label: "Matching critical successes",
        notation: "6d10cs#2",
        description:
          "Mark each complete pair of 10s as critical successes. The dice still contribute their rolled values.",
      },
      {
        label: "Matching critical failures",
        notation: "6d10cf#2",
        description:
          "Mark each complete pair of 1s as critical failures. The dice still contribute their rolled values.",
      },
      {
        label: "Overlapping target and critical sets",
        notation: "7d{10}=10:2#3cs#2cf#4",
        description:
          "Score two successes per die in each triple of 10s. Critical success pairs and critical failure groups of four can share those dice. Hover or focus a die in the SVG view to highlight all of its sets.",
      },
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
    label: "Roll descriptions",
    examples: [
      { label: "Quoted description", notation: '2d6 "Fire damage"' },
      { label: "Block description", notation: "2d6 /* Fire damage */" },
      { label: "Inline description", notation: "2d6 // Fire damage" },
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

export const gameExamples: PlaygroundExampleGroup[] = [
  {
    label: "Curseborne",
    examples: [
      {
        label: "Initiative",
        notation: "(max(3 + 2, 1 + 2))d10>=8=10:2",
        description:
          "Roll the larger of Athletics + Cunning and Empathy + Dexterity. Here that gives five d10s. Each 8 or 9 counts as one hit, and each 10 counts as two.",
      },
    ],
  },
  {
    label: "Cyberpunk RED",
    aliases: ["Cyber punk red", "CPRED"],
    examples: [
      {
        label: "Skill check with criticals",
        notation:
          "7+1d10map(($$value=10) ? ($$value+1d10) : (($$value=1) ? ($$value-1d10) : ($$value)))",
        description:
          "Use 7 for Stat + Skill. Add one extra d10 on a natural 10, or subtract one extra d10 on a natural 1, keeping the original die in both cases.",
      },
    ],
  },
  {
    label: "Dungeons & Dragons (4e)",
    aliases: ["D&D", "DnD", "Dungeons and Dragons"],
    examples: [
      {
        label: "Brutal 2 weapon damage",
        notation: "2d6r<=2",
        description:
          "For a Brutal 2 weapon dealing 2d6 damage, reroll each 1 or 2 until it shows 3 or higher, then add the dice.",
      },
    ],
  },
  {
    label: "Dungeons & Dragons (5e)",
    aliases: ["D&D", "DnD", "Dungeons and Dragons"],
    examples: [
      {
        label: "Attack roll with advantage",
        notation: "2d20kh1+5",
        description:
          "Keep the higher d20 and add your attack bonus. Here, +5 is a +3 ability modifier and +2 proficiency with the weapon. Compare the total with Armour Class. A natural 1 misses and a natural 20 scores a critical hit.",
      },
      {
        label: "Ability score generation",
        notation: "4d6kh3",
        description: "Roll four d6s and add the highest three.",
      },
    ],
  },
  {
    label: "Exalted",
    aliases: [
      "Exalted (3e)",
      "Exalted 3e",
      "Exalted 3rd Edition",
      "Exalted: Essence",
      "Exalted Essence",
    ],
    examples: [
      {
        label: "Success pool with double successes on 10s",
        notation: "6d10>=7=10:2",
        description:
          "Count one success for each 7–9 and two successes for each 10.",
      },
    ],
  },
  {
    label: "Forbidden Lands",
    examples: [
      {
        label: "D12 Artifact Die",
        notation: "1d12>=6>=8:2>=10:3>=12:4",
        description:
          "Score zero successes on 1–5, one on 6–7, two on 8–9, three on 10–11 and four on 12.",
      },
      {
        label: "Skill check with an Artifact Die",
        notation: "(4d6>=6)+(1d12>=6>=8:2>=10:3>=12:4)",
        description:
          "Count each 6 in the d6 pool as one success and add the weighted successes from the d12. This is the initial roll before any push.",
      },
    ],
  },
  {
    label: "Mayfair Exponential Game System (MEGS)",
    aliases: ["MEGS"],
    examples: [
      {
        label: "Exploding doubles",
        notation: "2d10!m4>1",
        description:
          "Add both dice in each pair. Matching 2s or higher add another pair, up to four extra pairs. Double 1s add two to the total and end the chain.",
      },
      {
        label: "Exploding doubles with failure on 1s",
        notation: "2d10!m4f=1",
        description:
          "Roll again on matching 2s or higher, up to four extra pairs. A pair of 1s ends the roll and sets the total to zero, even after earlier pairs.",
      },
    ],
  },
  {
    label: "Modiphius 2d20",
    aliases: [
      "Star Trek Adventures",
      "Startrek Adventures",
      "Dune: Adventures in the Imperium",
      "Dune 2d20",
      "Achtung! Cthulhu",
      "Achtung Cthulhu",
      "Cohors Cthulhu",
    ],
    examples: [
      {
        label: "Skill check with a two-success threshold",
        notation: "2d20<=12<=6:2",
        description:
          "Roll two d20s against an example target of 12. Each 1–6 counts as two successes, each 7–12 as one, and each 13–20 as zero.",
      },
    ],
  },
  {
    label: "Savage Worlds",
    aliases: ["SWADE"],
    examples: [
      {
        label: "Trait roll with a Wild Die",
        notation: "{1d8!,1d6!}kh1",
        description:
          "Roll an exploding d8 Trait Die and d6 Wild Die, then keep the higher total.",
      },
      {
        label: "Melee damage",
        notation: "d8!+d6!",
        description:
          "This example assumes d8 Strength and a weapon that adds d6 damage. Roll both dice, roll again on each die’s highest face, and add all the results.",
      },
    ],
  },
  {
    label: "Shadowrun (5e)",
    aliases: ["SR5", "Shadow run"],
    examples: [
      {
        label: "Count hits",
        notation: "8d6>=5",
        description: "Count each 5 or 6 as a hit.",
      },
      {
        label: "Push the Limit",
        notation: "8d6!>=6>=5",
        description:
          "Every 6 adds another roll, and every 5 or 6 counts as a hit.",
      },
    ],
  },
  {
    label: "Storypath Ultra",
    aliases: [
      "The World Below",
      "Curseborne",
      "At the Gates",
      "Monster Kingdoms",
    ],
    examples: [
      {
        label: "Double 10s",
        notation: "6d10>=8=10:2",
        description:
          "Count one success for each 8 or 9 and two successes for each 10.",
      },
      {
        label: "Double 9s",
        notation: "6d10>=8>=9:2",
        description:
          "Use the Double 9s option to count an 8 as one success and a 9 or 10 as two.",
      },
    ],
  },
  {
    label: "Storytelling System",
    aliases: ["Chronicles of Darkness"],
    examples: [
      {
        label: "Success pool with 9-again",
        notation: "6d10!>=9>=8",
        description:
          "Count all dice showing 8 or higher as successes. Each 9 or 10 adds another die, which can also roll again.",
      },
    ],
  },
  {
    label: "Traveller (Mongoose 2e)",
    aliases: ["Traveler", "Mongoose Traveller", "MgT2e"],
    examples: [
      {
        label: "Boon check with Effect",
        notation: "3d6kh2+2-8",
        description:
          "With a Boon, roll three d6s and keep the highest two. Add the example modifier of +2 and subtract the target of 8. The result is the Effect, or how far the check was above or below the target.",
      },
    ],
  },
  {
    label: "Tunnels & Trolls (A New Age)",
    aliases: ["Tunnels and Trolls", "T&T", "Exploding multiples"],
    examples: [
      {
        label: "Automatic exploding multiples",
        notation: "6d6!>=4#>=4",
        description:
          "Count each 4, 5, or 6 as a success. If two or more dice in the same pool show the same qualifying face, roll one extra die for each of them. Roll the extra dice together as a new pool and repeat. This example covers automatic explosions and success counting. Optional continuation, exceptional successes, and cumulative dramatic setbacks are separate rules.",
      },
    ],
  },
  {
    label: "Tunnels & Trolls (Classic)",
    aliases: ["Tunnels and Trolls", "T&T", "DARO", "TARO"],
    examples: [
      {
        label: "Doubles Add and Roll Over (DARO)",
        notation: "2d6!m",
        description:
          "Roll two d6s and add their values. Whenever both dice match, roll another pair and add its values, repeating until the pair differs. This is the dice mechanic used in saving rolls.",
      },
      {
        label: "Triples Add and Roll Over (TARO)",
        notation: "3d6!m",
        description:
          "Roll three d6s and add their values. Whenever all three dice match, roll another three and add their values, repeating until not all three match. This is used for attribute generation in later editions.",
      },
    ],
  },
  {
    label: "Twilight Sword",
    examples: [
      {
        label: "Ability check (score 7)",
        notation: "1d12<=7cs=1cf=12",
        description:
          "Roll a d12 at or below your Ability score, which is 7 in this example. A natural 1 is a critical success and a natural 12 is a critical failure.",
      },
    ],
  },
  {
    label: "Warhammer 40,000",
    aliases: ["Warhammer 40k", "WH40K"],
    examples: [
      {
        label: "Neutron laser minimum damage",
        notation: "1d6min3",
        description:
          "Roll damage for a neutron laser profile with a minimum of 3. Treat a 1 or 2 as 3.",
      },
    ],
  },
  {
    label: "World of Darkness (5th Edition)",
    aliases: [
      "World of Darkness 5th",
      "World of Darkness 5e",
      "WoD5",
      "Vampire: The Masquerade",
      "Vampire The Masquerade",
      "VTM",
      "V5",
      "Hunter: The Reckoning",
      "Hunter: The Reckoning (5th Edition)",
      "Hunter The Reckoning",
      "HTR",
      "H5",
      "Hunter H5",
      "Hunter 5e",
      "Werewolf: The Apocalypse",
      "Werewolf The Apocalypse",
      "WTA",
      "W5",
    ],
    examples: [
      {
        label: "Basic success pool",
        notation: "6d10>=6",
        description: "Count each die of 6 or higher as one success.",
      },
      {
        label: "Hunter: The Reckoning success pool",
        notation: "4d10>=6=10:2#2",
        description:
          "Each complete pair of 10s counts as four successes. Other dice of 6 or higher count as one success each.",
      },
    ],
  },
];
