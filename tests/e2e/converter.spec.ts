import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { Roll } from "@dice-roller/rpg-dice-roller";
import {
  legacyExample,
  matchingCriticalsExample,
  matchingExplosionsExample,
  matchingReRollsExample,
  matchingTargetsExample,
} from "../../app/data/converter-example";
import { loadLegacyExample } from "./helpers/converter";

async function selectOption(page: Page, field: string, option: string) {
  await page.getByLabel(field, { exact: true }).click();
  const menu = page.getByRole("listbox", { name: field, exact: true });
  await menu.getByRole("option", { name: option, exact: true }).click();
  await expect(menu).toBeHidden();
}

test("converts a legacy export and downloads the result", async ({ page }) => {
  await page.goto("/converter");
  await loadLegacyExample(page);
  const input = page.getByRole("textbox", { name: "Data to convert" });
  await expect(input).toHaveValue(JSON.stringify(legacyExample, null, 2));
  await page.getByRole("button", { name: "Convert data" }).click();
  const output = page.getByRole("textbox", { name: "Converted data" });
  await expect(output).toBeVisible();
  const form = page.getByRole("form", { name: "Conversion options" });
  await expect(
    form.getByRole("status", { name: "Conversion status" }),
  ).toContainText("Conversion complete.");
  expect(JSON.parse(await output.inputValue())).toMatchObject({
    type: "roll",
    version: 1,
    notation: "2d6",
    total: 7,
  });

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe(
    "converted-roll-schema-1-full.json",
  );
  expect(await download.failure()).toBeNull();

  await selectOption(page, "Output format", "Concise");
  await expect(output).toHaveCount(0);
  await selectOption(page, "Encoding", "Base64");
  await page.getByRole("button", { name: "Convert data" }).click();
  await expect(output).toBeVisible();
  expect(
    JSON.parse(
      Buffer.from(await output.inputValue(), "base64").toString("utf8"),
    ),
  ).toEqual({ notation: "2d6", rolls: [[2, 5]] });
});

test("converts and preserves unavailable v6 statistics", async ({ page }) => {
  await page.goto("/converter");
  const input = page.getByRole("textbox", { name: "Data to convert" });
  const output = page.getByRole("textbox", { name: "Converted data" });
  const submit = page.getByRole("button", { name: "Convert data" });
  const concise = { notation: "10/d6", rolls: [[2]] };

  await input.fill(JSON.stringify(concise));
  await expect(page.getByText("Detected: Schema 1 (v6)")).toBeVisible();
  await submit.click();
  await expect(output).toBeVisible();
  const full = JSON.parse(await output.inputValue());
  expect(full).toMatchObject({
    total: 5,
    minTotal: 1.67,
    maxTotal: 10,
    averageTotal: null,
  });

  await input.fill(JSON.stringify(full));
  await selectOption(page, "Encoding", "Base64");
  await submit.click();
  await expect(output).toBeVisible();
  expect(
    JSON.parse(
      Buffer.from(await output.inputValue(), "base64").toString("utf8"),
    ),
  ).toEqual(full);

  await selectOption(page, "Output format", "Concise");
  await selectOption(page, "Encoding", "JSON");
  await submit.click();
  await expect(output).toBeVisible();
  expect(JSON.parse(await output.inputValue())).toEqual(concise);
});

test("preserves matching sets when converting the v6 example to concise and back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/converter");
  const examples = page.getByRole("button", { name: "Load example" });
  const input = page.getByRole("textbox", { name: "Data to convert" });
  const output = page.getByRole("textbox", { name: "Converted data" });
  const submit = page.getByRole("button", { name: "Convert data" });
  await expect(examples).toBeEnabled();
  await examples.press("Enter");
  await page
    .getByRole("menuitem", { name: "Matching targets (v6)" })
    .press("Enter");
  await expect(input).toHaveValue(
    JSON.stringify(matchingTargetsExample, null, 2),
  );
  await expect(page.getByText("Detected: Schema 1 (v6)")).toBeVisible();

  await selectOption(page, "Output format", "Concise");
  await submit.click();
  await expect(output).toBeVisible();
  const concise = JSON.parse(await output.inputValue());
  const matchedDie = {
    value: 10,
    calculationValue: 2,
    flags: ["target-success"],
    matchingSets: [{ modifierIndex: 0, setIndex: 0, ruleIndex: 1, value: 10 }],
  };
  expect(concise).toEqual({
    notation: "4d10>=6=10:2#2",
    rolls: [
      [
        { value: 2, calculationValue: 0 },
        { value: 7, calculationValue: 1, flags: ["target-success"] },
        matchedDie,
        matchedDie,
      ],
    ],
  });

  await input.fill(JSON.stringify(concise));
  await selectOption(page, "Output format", "Full");
  await selectOption(page, "Encoding", "Base64");
  await submit.click();
  await expect(output).toBeVisible();
  expect(
    JSON.parse(
      Buffer.from(await output.inputValue(), "base64").toString("utf8"),
    ),
  ).toEqual(matchingTargetsExample);
});

test("converts the v6 matching criticals example to concise and back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/converter");
  const input = page.getByRole("textbox", { name: "Data to convert" });
  const output = page.getByRole("textbox", { name: "Converted data" });
  const submit = page.getByRole("button", { name: "Convert data" });
  const examples = page.getByRole("button", { name: "Load example" });
  await expect(examples).toBeEnabled();
  await examples.press("Enter");
  await page
    .getByRole("menuitem", { name: "Matching criticals (v6)" })
    .press("Enter");
  await expect(input).toHaveValue(
    JSON.stringify(matchingCriticalsExample, null, 2),
  );
  await expect(page.getByText("Detected: Schema 1 (v6)")).toBeVisible();

  await selectOption(page, "Output format", "Concise");
  await submit.click();
  await expect(output).toBeVisible();
  const concise = JSON.parse(await output.inputValue());
  expect(concise.rolls[0][2]).toMatchObject({
    calculationValue: 2,
    flags: ["target-success", "critical-success"],
    matchingSets: [
      { modifierIndex: 0, ruleIndex: 1, setIndex: 0, value: 10 },
      { modifierIndex: 1, setIndex: 0, value: 10 },
    ],
  });
  expect(concise.rolls[0][3]).toMatchObject({
    calculationValue: 0,
    flags: ["critical-failure"],
    matchingSets: [{ modifierIndex: 2, setIndex: 0, value: 1 }],
  });

  await input.fill(JSON.stringify(concise));
  await selectOption(page, "Output format", "Full");
  await selectOption(page, "Encoding", "Base64");
  await submit.click();
  await expect(output).toBeVisible();
  expect(
    JSON.parse(
      Buffer.from(await output.inputValue(), "base64").toString("utf8"),
    ),
  ).toEqual(matchingCriticalsExample);
});

for (const { label, example, expected } of [
  {
    label: "Matching explosions (v6)",
    example: matchingExplosionsExample,
    expected: {
      notation: "2d6!!p#2",
      rolls: [
        [
          {
            value: 14,
            matchingSets: [
              { modifierIndex: 0, setIndex: 0, value: 6 },
              { modifierIndex: 0, setIndex: 1, value: 6 },
            ],
          },
          { value: 12 },
        ],
      ],
    },
  },
  {
    label: "Matching re-rolls (v6)",
    example: matchingReRollsExample,
    expected: {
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
    },
  },
]) {
  test(`converts ${label} to concise and back`, async ({ page }) => {
    await page.goto("/converter");
    const input = page.getByRole("textbox", { name: "Data to convert" });
    const output = page.getByRole("textbox", { name: "Converted data" });
    const submit = page.getByRole("button", { name: "Convert data" });
    const examples = page.getByRole("button", { name: "Load example" });
    await expect(examples).toBeEnabled();
    await examples.press("Enter");
    await page.getByRole("menuitem", { name: label }).press("Enter");
    await expect(input).toHaveValue(JSON.stringify(example, null, 2));
    await expect(page.getByText("Detected: Schema 1 (v6)")).toBeVisible();

    await selectOption(page, "Output format", "Concise");
    await submit.click();
    await expect(output).toBeVisible();
    const concise = await output.inputValue();
    expect(JSON.parse(concise)).toMatchObject(expected);

    await input.fill(concise);
    await selectOption(page, "Output format", "Full");
    await submit.click();
    await expect(output).toBeVisible();
    expect(JSON.parse(await output.inputValue())).toEqual(example);
  });
}

test("validates input and recovers from conversion errors", async ({
  page,
}) => {
  await page.goto("/converter");
  const submit = page.getByRole("button", { name: "Convert data" });
  const input = page.getByRole("textbox", { name: "Data to convert" });
  await submit.click();
  await expect(
    page.getByText("Enter some exported dice roller data."),
  ).toBeVisible();
  await input.fill("{invalid");
  await submit.click();
  await expect(page.getByRole("alert")).toContainText("Conversion failed");

  await loadLegacyExample(page);
  await selectOption(page, "Input encoding", "Base64");
  await submit.click();
  await expect(
    page.getByText("Expected Base64-encoded export data."),
  ).toBeVisible();
  await selectOption(page, "Input encoding", "JSON");
  await selectOption(page, "Source version", "Schema 1 (v6)");
  await submit.click();
  await expect(page.getByRole("alert")).toContainText(
    "Expected source version",
  );
  await selectOption(page, "Source version", "Auto-detect");
  await submit.click();
  await expect(
    page.getByRole("textbox", { name: "Converted data" }),
  ).toBeVisible();
});

test("uploads Base64 data and copies converted output", async ({
  page,
  context,
  browserName,
}) => {
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  }
  await page.goto("/converter");
  const base64 = Buffer.from(JSON.stringify(legacyExample)).toString("base64");
  await expect(page.getByRole("button", { name: "Upload file" })).toBeEnabled();
  await page.locator('input[type="file"]').setInputFiles({
    name: "roll.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(base64),
  });
  await expect(
    page.getByRole("textbox", { name: "Data to convert" }),
  ).toHaveValue(base64);
  await page.getByRole("button", { name: "Convert data" }).click();
  const output = page.getByRole("textbox", { name: "Converted data" });
  await expect(output).toBeVisible();
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(
    page.getByRole("status", { name: "Conversion status" }),
  ).toContainText("Converted data copied to clipboard.");
  // Firefox requires a paste prompt to read the clipboard. The actual write
  // is still exercised in both browsers; Chromium also verifies its contents.
  if (browserName === "chromium") {
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      await output.inputValue(),
    );
  }
});

for (const width of [1280, 375]) {
  test(`converter output keeps its size at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/converter");
    await loadLegacyExample(page);
    const card = page.getByRole("region", { name: "Output", exact: true });
    const empty = card.locator('[data-slot="root"]').filter({
      has: page.getByText("Your converted data will appear here."),
    });
    const placeholder = empty.last();
    await expect(placeholder).toBeVisible();
    const before = await placeholder.boundingBox();
    const cardBefore = await card.boundingBox();
    await page.getByRole("button", { name: "Convert data" }).click();
    const output = page.getByRole("textbox", { name: "Converted data" });
    await expect(output).toBeVisible();
    const after = await output.boundingBox();
    const cardAfter = await card.boundingBox();

    expect(after?.width).toBeCloseTo(before!.width, 0);
    expect(after?.height).toBeCloseTo(before!.height, 0);
    expect(cardAfter?.height).toBeCloseTo(cardBefore!.height, 0);
  });
}

test("strict conversion rejects inconsistent totals and best effort warns", async ({
  page,
}) => {
  await page.goto("/converter");
  const input = page.getByRole("textbox", { name: "Data to convert" });
  const output = page.getByRole("textbox", { name: "Converted data" });
  const submit = page.getByRole("button", { name: "Convert data" });
  const form = page.getByRole("form", { name: "Conversion options" });
  await input.fill(JSON.stringify({ ...legacyExample, total: 8 }));
  await submit.click();
  await expect(form.getByRole("alert")).toContainText("Conversion failed");
  await expect(output).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Download" })).toBeDisabled();

  await page.getByRole("switch", { name: "Strict conversion" }).click();
  await submit.click();
  await expect(
    form.getByRole("status", { name: "Conversion status" }),
  ).toContainText("Conversion complete with warnings.");
  await expect(
    form.getByText("Conversion warnings", { exact: true }),
  ).toBeVisible();
  await expect(
    form.getByRole("list").getByText(/data\.total: Stored value 8 differs/),
  ).toBeVisible();
  await expect(output).toBeVisible();
  expect(JSON.parse(await output.inputValue())).toMatchObject({ total: 7 });
});

for (const count of [2, 1000]) {
  test(`converts a history containing ${count} rolls`, async ({ page }) => {
    await page.goto("/converter");
    const history = {
      type: "dice-roller",
      log: Array.from({ length: count }, () => legacyExample),
      output: Array.from({ length: count }, () => legacyExample.output).join(
        "; ",
      ),
      total: count * 7,
    };
    await page
      .getByRole("textbox", { name: "Data to convert" })
      .fill(JSON.stringify(history));
    await page.getByRole("button", { name: "Convert data" }).click();
    const output = page.getByRole("textbox", { name: "Converted data" });
    await expect(output).toBeVisible();
    const result = JSON.parse(await output.inputValue());
    expect(result).toMatchObject({
      type: "history",
      version: 1,
      total: count * 7,
    });
    expect(result.rolls).toHaveLength(count);
    for (const roll of result.rolls) {
      expect(roll).toMatchObject({ notation: "2d6", total: 7 });
      expect(
        roll.result.rolls.map((die: { value: number }) => die.value),
      ).toEqual([2, 5]);
    }
  });
}

test("detects the source and restricts targets and history formats", async ({
  page,
}) => {
  await page.goto("/converter");
  const input = page.getByRole("textbox", { name: "Data to convert" });
  const target = page.getByLabel("Target version", { exact: true });
  const format = page.getByLabel("Output format", { exact: true });
  await loadLegacyExample(page);
  await expect(page.getByText("Detected: Legacy (v5)")).toBeVisible();
  await selectOption(page, "Target version", "Legacy (v5)");

  await input.fill(JSON.stringify({ notation: "2d6", rolls: [[2, 5]] }));
  await expect(page.getByText("Detected: Schema 1 (v6)")).toBeVisible();
  await expect(target).toContainText("Schema 1 (v6)");
  await target.click();
  const targets = page.getByRole("listbox", { name: "Target version" });
  await expect(
    targets.getByRole("option", { name: "Legacy (v5)" }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(targets).toBeHidden();
  await selectOption(page, "Output format", "Concise");

  const history = {
    type: "dice-roller",
    log: [legacyExample],
    output: legacyExample.output,
    total: 7,
  };
  await input.fill(Buffer.from(JSON.stringify(history)).toString("base64"));
  await expect(page.getByText("Detected: Legacy (v5)")).toBeVisible();
  await expect(format).toContainText("Full");
  await format.click();
  const formats = page.getByRole("listbox", { name: "Output format" });
  await expect(formats.getByRole("option", { name: "Full" })).toBeVisible();
  await expect(formats.getByRole("option", { name: "Concise" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(formats).toBeHidden();

  await input.fill("{invalid");
  await expect(page.getByText(/Detected:/)).toHaveCount(0);
  await selectOption(page, "Output format", "Concise");

  await input.fill(JSON.stringify({ type: "roll", version: 999 }));
  await expect(
    page.getByText("Detected: Schema 999 (unsupported)"),
  ).toBeVisible();
  await expect(target).toBeDisabled();
  await input.fill("");
  await expect(target).toBeEnabled();
});

test("download names retain the uploaded stem and describe the output", async ({
  page,
}) => {
  await page.goto("/converter");
  const input = page.getByRole("textbox", { name: "Data to convert" });
  const submit = page.getByRole("button", { name: "Convert data" });
  const downloadButton = page.getByRole("button", { name: "Download" });
  const source = JSON.stringify(legacyExample);

  async function downloadName() {
    const pending = page.waitForEvent("download");
    await downloadButton.click();
    return (await pending).suggestedFilename();
  }

  await expect(page.getByRole("button", { name: "Upload file" })).toBeEnabled();
  await page.locator('input[type="file"]').setInputFiles({
    name: "character.history.json",
    mimeType: "application/json",
    buffer: Buffer.from(source),
  });
  await expect(input).toHaveValue(source);
  await submit.click();
  expect(await downloadName()).toBe("character.history-schema-1-full.json");

  await selectOption(page, "Target version", "Latest supported");
  await selectOption(page, "Output format", "Concise");
  await selectOption(page, "Encoding", "Base64");
  await submit.click();
  expect(await downloadName()).toBe("character.history-schema-1-concise.txt");

  await selectOption(page, "Target version", "Legacy (v5)");
  await submit.click();
  expect(await downloadName()).toBe("character.history-v5-full.txt");

  await input.fill(JSON.stringify(legacyExample, null, 2));
  await submit.click();
  expect(await downloadName()).toBe("converted-roll-v5-full.txt");
});

test("mobile conversion feedback is visible and links to the output", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/converter");
  const input = page.getByRole("textbox", { name: "Data to convert" });
  const submit = page.getByRole("button", { name: "Convert data" });
  await submit.click();
  await expect(input).toBeFocused();
  await expect(
    page.getByText("Enter some exported dice roller data."),
  ).toBeInViewport();

  await input.fill("{invalid");
  await submit.click();
  await expect(page.getByRole("alert")).toBeInViewport();

  await loadLegacyExample(page);
  await submit.click();
  const status = page.getByRole("status", { name: "Conversion status" });
  await expect(status).toContainText("Conversion complete.");
  await expect(status).toBeInViewport();
  await page.getByRole("button", { name: "View converted output" }).click();
  const heading = page.getByRole("heading", { name: "Output", exact: true });
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
});

test("a clipboard failure leaves the output available for manual copying", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw new DOMException("Permission denied", "NotAllowedError");
        },
      },
    });
  });
  await page.goto("/converter");
  await loadLegacyExample(page);
  await page.getByRole("button", { name: "Convert data" }).click();
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(page.getByText(/Could not copy automatically/)).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Converted data" }),
  ).toHaveValue(/"total": 7/);
  await expect(page.getByRole("button", { name: "Download" })).toBeEnabled();
});

test("success feedback shares one location and expires without clearing output", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/converter");
  await page.clock.install();
  await loadLegacyExample(page);
  await page.getByRole("button", { name: "Convert data" }).click();
  const status = page.getByRole("status", { name: "Conversion status" });
  const output = page.getByRole("textbox", { name: "Converted data" });
  await expect(status).toContainText("Conversion complete.");

  await page.clock.fastForward(3000);
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  await pending;
  await expect(status).toContainText("Download started.");
  await expect(
    page.getByText("Conversion complete.", { exact: true }),
  ).toHaveCount(0);

  await page.clock.fastForward(3000);
  await expect(status).toContainText("Download started.");
  await page.clock.fastForward(2500);
  await expect(status).toBeEmpty();
  await expect(output).toBeVisible();
  await expect(page.getByRole("button", { name: "Download" })).toBeEnabled();

  await page.getByRole("button", { name: "Convert data" }).click();
  await expect(status).toContainText("Conversion complete.");
  await page.clock.fastForward(5500);
  await expect(status).toBeEmpty();
  await expect(output).toBeVisible();
});

test("conversion errors and detailed warnings persist until the input changes", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/converter");
  await page.clock.install();
  const input = page.getByRole("textbox", { name: "Data to convert" });
  const submit = page.getByRole("button", { name: "Convert data" });
  await input.fill("{invalid");
  await submit.click();
  const error = page.getByRole("alert");
  await expect(error).toContainText("Conversion failed");
  await page.clock.fastForward(10000);
  await expect(error).toBeVisible();

  await input.fill(JSON.stringify({ ...legacyExample, total: 8 }));
  await expect(error).toHaveCount(0);
  await page.getByRole("switch", { name: "Strict conversion" }).click();
  await submit.click();
  const warnings = page.getByText("Conversion warnings", { exact: true });
  await expect(warnings).toBeVisible();
  await page.clock.fastForward(10000);
  await expect(warnings).toBeVisible();
  await expect(
    page.getByRole("status", { name: "Conversion status" }),
  ).toBeEmpty();
  await input.fill(JSON.stringify(legacyExample));
  await expect(warnings).toHaveCount(0);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`feedback expands and collapses with motion preference ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/converter");
    await loadLegacyExample(page);
    const card = page.getByRole("region", { name: "Input", exact: true });
    const status = page.getByRole("status", { name: "Conversion status" });
    const cardTop = () =>
      card.evaluate((element) => element.getBoundingClientRect().top + scrollY);
    const before = await cardTop();

    await page.getByRole("button", { name: "Convert data" }).click();
    const panel = status.locator(".feedback-expand");
    await expect(panel).toBeVisible();
    const duration = await panel.evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    );
    if (reducedMotion === "reduce") {
      expect(duration).toBe("0s");
    } else {
      // The grid track and opacity transition together, rather than
      // reserving the final height before the animation starts.
      const properties = await panel.evaluate(
        (element) => getComputedStyle(element).transitionProperty,
      );
      expect(properties).toContain("grid-template-rows");
      expect(properties).toContain("opacity");
    }
    await expect.poll(cardTop).toBeGreaterThan(before + 40);
    await page
      .getByRole("textbox", { name: "Data to convert" })
      .fill("{invalid");
    await expect(panel).toHaveCount(0);
    await expect.poll(cardTop).toBeCloseTo(before, 0);
  });
}

for (const notation of [
  "2d6map($$value+d8map($$value*2))",
  "{d6,d8}map($$value+d4)kh1",
]) {
  test(`converter preserves mapped results for ${notation}`, async ({
    page,
  }) => {
    const roll = new Roll(notation);
    const original = roll.export();
    await page.goto("/converter");
    const input = page.getByRole("textbox", { name: "Data to convert" });
    const output = page.getByRole("textbox", { name: "Converted data" });
    const submit = page.getByRole("button", { name: "Convert data" });

    await input.fill(JSON.stringify(original));
    await selectOption(page, "Output format", "Concise");
    await submit.click();
    await expect(output).toBeVisible();
    const concise = JSON.parse(await output.inputValue());
    expect(JSON.stringify(concise)).toContain('"mapResult"');
    expect(Roll.import(concise).export().result).toEqual(original.result);

    await input.fill(JSON.stringify(concise));
    await selectOption(page, "Output format", "Full");
    await submit.click();
    await expect(output).toBeVisible();
    const full = JSON.parse(await output.inputValue());
    expect(full.result).toEqual(original.result);
    expect(full.total).toBe(original.total);
    expect(full.minTotal).toBe(original.minTotal);
    expect(full.maxTotal).toBe(original.maxTotal);
    expect(full.averageTotal).toBe(original.averageTotal);
  });
}

test("migrates legacy descriptions without changing the dice results", async ({
  page,
}) => {
  await page.goto("/converter");
  const input = page.getByRole("textbox", { name: "Data to convert" });
  const output = page.getByRole("textbox", { name: "Converted data" });
  const submit = page.getByRole("button", { name: "Convert data" });
  const cases = [
    ["2d6 [Fire damage]", '2d6 "Fire damage"', "Fire damage", "block"],
    ["2d6 # Fire damage", "2d6 // Fire damage", "Fire damage", "inline"],
    [
      '2d6 [Fire "and ice" \\ path\nnext line]',
      String.raw`2d6 "Fire \"and ice\" \\ path` + '\nnext line"',
      'Fire "and ice" \\ path\nnext line',
      "block",
    ],
  ] as const;

  for (const [notation, expected, text, style] of cases) {
    await input.fill(
      JSON.stringify({
        ...legacyExample,
        notation,
        output: `${notation}: [2, 5] = 7`,
      }),
    );
    await selectOption(page, "Output format", "Full");
    await submit.click();
    await expect(output).toBeVisible();
    const full = JSON.parse(await output.inputValue());
    expect(full).toMatchObject({ notation: expected, total: 7 });
    expect(Roll.import(full).description).toEqual({ text, style });

    await selectOption(page, "Output format", "Concise");
    await submit.click();
    await expect(output).toBeVisible();
    const concise = JSON.parse(await output.inputValue());
    expect(concise).toEqual({ notation: expected, rolls: [[2, 5]] });
    const restored = Roll.import(concise);
    expect(restored.description).toEqual({ text, style });
    expect(restored.total).toBe(7);
  }
});
