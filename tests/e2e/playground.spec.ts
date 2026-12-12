import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  EngineRegistry,
  Roll,
  Roller,
  presenters,
} from "@dice-roller/rpg-dice-roller";
import { SvgPresenter } from "@dice-roller/svg-presenter";
import { encode } from "@dice-roller/playground-share";
import { notationExamples } from "../../app/data/playground-examples";
import {
  defaultShareSettings,
  encodePlaygroundUrl,
} from "../../app/utils/playground-share";

// Nuxt UI's select menu restores focus as its closing animation completes.
// Wait for the portalled listbox to unmount before editing another field.
async function waitForSelectMenuClosed(page: Page, trigger: Locator) {
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("listbox", { includeHidden: true })).toHaveCount(
    0,
  );
  await expect(trigger).toBeFocused();
}

async function selectMenuOption(page: Page, trigger: Locator, name: string) {
  await trigger.click();
  await page.getByRole("option", { name, exact: true }).click();
  await waitForSelectMenuClosed(page, trigger);
  await expect(trigger).toContainText(name);
}

test("playground rolls notation without switching the active tab", async ({
  page,
}) => {
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const roll = page.getByRole("button", { name: "Roll dice", exact: true });
  const visual = page.getByRole("tab", { name: "Visual", exact: true });
  const text = page.getByRole("tab", { name: "Text", exact: true });
  const data = page.getByRole("tab", { name: "Data", exact: true });
  const result = page
    .getByRole("tabpanel", { name: "Text" })
    .getByRole("status");

  await expect(visual).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("button", { name: "D6", exact: true }),
  ).toBeEnabled();
  const bottom = (locator: Locator) =>
    locator.evaluate((element) => element.getBoundingClientRect().bottom);
  await expect
    .poll(async () => Math.abs((await bottom(notation)) - (await bottom(roll))))
    .toBeLessThan(1);
  for (const tab of ["Visual", "Text", "Data"]) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    await expect(
      page.getByRole("tabpanel", { name: tab }).getByText("No rolls yet"),
    ).toBeVisible();
  }
  await visual.click();

  await notation.fill("fasd");
  await roll.click();
  const error = page.getByRole("alert");
  await expect(error).toBeVisible();
  await expect
    .poll(() =>
      error.evaluate(
        (element) =>
          element.getBoundingClientRect().height /
          parseFloat(getComputedStyle(element).lineHeight),
      ),
    )
    .toBeGreaterThan(1);
  for (const button of [
    roll,
    page.getByRole("button", { name: "D6", exact: true }),
    page.getByRole("button", { name: "Examples", exact: true }),
  ]) {
    await expect
      .poll(async () =>
        Math.abs((await bottom(notation)) - (await bottom(button))),
      )
      .toBeLessThan(1);
  }
  await expect(page.getByText("No rolls yet")).toBeVisible();

  await notation.fill("2d6+3");
  await roll.click();
  await expect(visual).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("No rolls yet")).toHaveCount(0);
  await text.click();
  await expect(result).toHaveText(
    /^2d6\+3:\s*\[[1-6],\s*[1-6]\]\s*\+\s*3\s*=\s*(?:[5-9]|1[0-5])$/,
  );

  await data.click();
  await notation.fill("d20");
  await notation.press("Enter");
  await expect(data).toHaveAttribute("aria-selected", "true");
  await text.click();
  await expect(result).toHaveText(/^d20:/);

  await notation.fill("2+3");
  await roll.click();
  await expect(text).toHaveAttribute("aria-selected", "true");
  await expect(result).toHaveText(/^2\+3:.*= 5$/);
});

test("playground lists successful rolls with labelled details", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/playground");
  const history = page.getByRole("region", { name: "Roll history" });
  const notation = page.getByLabel("Notation", { exact: true });

  await expect(history.getByText("0 rolls")).toBeVisible();

  for (const value of ["2+3", "20d1", "2d6+"]) {
    await notation.fill(value);
    await notation.press("Enter");
  }

  await expect(page.getByRole("alert")).toBeVisible();
  await expect(history.getByText("2 rolls")).toBeVisible();
  const rows = history.locator("ol[reversed] > li");
  await expect(rows).toHaveCount(2);
  await expect(rows.first().locator("dt")).toHaveText([
    "Notation",
    "Roll breakdown",
    "Total",
  ]);
  const details = rows.first().locator("dd");
  await expect(details.nth(0)).toHaveText("20d1");
  await expect(details.nth(1)).toContainText("[1, 1, 1");
  await expect(details.nth(1).locator("span")).toHaveCSS(
    "text-overflow",
    "ellipsis",
  );
  await expect(details.nth(2)).toHaveText("20");
  await expect(rows.last().locator("dd")).toHaveText(["2+3", "2+3", "5"]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("playground removes and clears history without changing the result", async ({
  page,
}) => {
  await page.goto("/playground");
  const history = page.getByRole("region", { name: "Roll history" });
  const count = history.getByRole("status");
  const clear = history.getByRole("button", { name: "Clear history" });
  const heading = history.getByRole("heading", { name: "Roll history" });
  const notation = page.getByLabel("Notation", { exact: true });
  const result = page
    .getByRole("tabpanel", { name: "Text" })
    .getByRole("status");
  const entries = history.locator("li dd:first-of-type");

  await expect(clear).toBeDisabled();
  await page.getByRole("tab", { name: "Text", exact: true }).click();
  for (const value of ["1+1", "2+2", "3+3"]) {
    await notation.fill(value);
    await notation.press("Enter");
  }
  await expect(count).toHaveText("3 rolls");

  await history.getByRole("button", { name: "Remove roll 2" }).press("Enter");
  await expect(count).toHaveText("2 rolls");
  await expect(entries).toHaveText(["3+3", "3+3", "6", "1+1", "1+1", "2"]);
  await expect(
    history.getByRole("button", { name: "Remove roll 1" }),
  ).toBeFocused();

  await history.getByRole("button", { name: "Remove roll 2" }).click();
  await expect(count).toHaveText("1 roll");
  await expect(result).toHaveText(/^3\+3:.*= 6$/);

  await clear.press("Enter");
  await expect(count).toHaveText("0 rolls");
  await expect(clear).toBeDisabled();
  await expect(heading).toBeFocused();
  await expect(result).toHaveText(/^3\+3:.*= 6$/);

  await notation.fill("4+4");
  await notation.press("Enter");
  await expect(entries).toHaveText(["4+4", "4+4", "8"]);

  await history.getByRole("button", { name: "Remove roll 1" }).click();
  await expect(count).toHaveText("0 rolls");
  await expect(heading).toBeFocused();
});

test("playground downloads the displayed roll and the history as JSON", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 812 });
  await page.goto("/playground");
  const rollExport = page.getByRole("button", {
    name: "Export roll",
    exact: true,
  });
  const historyExport = page.getByRole("button", {
    name: "Export history",
    exact: true,
  });
  const notation = page.getByLabel("Notation", { exact: true });
  const roll = page.getByRole("button", { name: "Roll dice", exact: true });
  const history = page.getByRole("region", { name: "Roll history" });

  await expect(rollExport).toBeDisabled();
  await expect(historyExport).toBeDisabled();
  await page.getByRole("button", { name: "Variables", exact: true }).click();
  const variables = page.getByLabel("Variables (JSON data)", { exact: true });
  await variables.fill('{"bonus":1}');
  await notation.fill("1d1+$bonus");
  await roll.click();
  await expect(history.getByRole("status")).toHaveText("1 roll");
  await variables.fill('{"bonus":2}');
  await notation.fill("1d1+$bonus+1");
  await roll.click();
  await expect(history.getByRole("status")).toHaveText("2 rolls");
  await page
    .getByRole("button", { name: "Preview roll 1: 1d1+$bonus", exact: true })
    .click();

  await page.getByRole("tab", { name: "Data", exact: true }).click();
  const panel = page.getByRole("tabpanel", { name: "Data" });
  await panel.getByRole("button", { name: "Concise", exact: true }).click();
  await expect(panel.locator("pre code")).toContainText("1d1+$bonus");

  for (const [trigger, scope, format, expected] of [
    [
      rollExport,
      "roll",
      "Full",
      { type: "roll", notation: "1d1+$bonus", total: 2 },
    ],
    [rollExport, "roll", "Concise", { notation: "1d1+$bonus", rolls: [[1]] }],
    [
      historyExport,
      "history",
      "Full",
      {
        type: "history",
        rolls: [{ notation: "1d1+$bonus" }, { notation: "1d1+$bonus+1" }],
        total: 6,
      },
    ],
    [
      historyExport,
      "history",
      "Concise",
      [
        { notation: "1d1+$bonus", rolls: [[1]] },
        { notation: "1d1+$bonus+1", rolls: [[1]] },
      ],
    ],
  ] as const) {
    await trigger.click();
    const pending = page.waitForEvent("download");
    await page
      .getByRole("menuitem", { name: `${format} JSON`, exact: true })
      .click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe(
      `dice-${scope}-${format.toLowerCase()}.json`,
    );
    const file = await download.path();
    expect(JSON.parse(await readFile(file, "utf8"))).toMatchObject(expected);
  }
});

test("playground shares and restores settings, history and the selected preview", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText(value: string) {
          sessionStorage.setItem("copied-playground-link", value);
          return Promise.resolve();
        },
      },
    });
  });
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const roll = page.getByRole("button", { name: "Roll dice", exact: true });
  const history = page.getByRole("region", { name: "Roll history" });
  for (const [value, count] of [
    ["1+1", "1 roll"],
    ["2+2", "2 rolls"],
  ] as const) {
    await notation.fill(value);
    await roll.click();
    await expect(history.getByRole("status")).toHaveText(count);
  }
  await notation.fill("3+3");
  await page.getByRole("tab", { name: "Text", exact: true }).click();
  const preview = history.getByRole("button", { name: "Preview roll 1: 1+1" });
  await preview.click();

  const share = page.getByRole("button", { name: "Share", exact: true });
  await share.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Share Playground" });
  const link = dialog.getByRole("textbox", { name: "Share link" });
  await expect(link).toHaveValue(/#play=v1\./);
  const url = await link.inputValue();
  await dialog.getByRole("button", { name: "Copy link", exact: true }).click();
  expect(
    await page.evaluate(() => sessionStorage.getItem("copied-playground-link")),
  ).toBe(url);
  await page.keyboard.press("Escape");
  await expect(share).toBeFocused();

  await page.goto(url);
  await page.reload();
  await expect(notation).toHaveValue("3+3");
  await expect(history.getByRole("status")).toHaveText("2 rolls");
  await expect(preview).toHaveAttribute("aria-pressed", "true");
  await expect(history.getByRole("listitem").first()).toContainText("2+2");
  await expect(
    page.getByRole("tabpanel", { name: "Text" }).getByRole("status"),
  ).toHaveText(/^1\+1:.*= 2$/);
});

test("playground opens an external notation and data link", async ({
  page,
}) => {
  const expression = "d1+$character.attackBonus";
  const data = { character: { attackBonus: 3, isPoisoned: false } };
  const encoded = await encode({ notation: expression, data });
  await page.goto("/playground#play=" + encoded);

  const notation = page.getByLabel("Notation", { exact: true });
  const history = page.getByRole("region", { name: "Roll history" });
  await expect(notation).toHaveValue(expression);
  await expect(
    page.getByRole("tabpanel", { name: "Visual" }).getByText("No rolls yet"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Variables", exact: true }).click();
  await expect(
    page.getByLabel("Variables (JSON data)", { exact: true }),
  ).toHaveValue(JSON.stringify(data));
  await page.getByRole("tab", { name: "Text", exact: true }).click();
  await page.getByRole("button", { name: "Roll dice", exact: true }).click();
  await expect(history.getByRole("status")).toHaveText("1 roll");
  await expect(
    page.getByRole("tabpanel", { name: "Text" }).getByRole("status"),
  ).toHaveText(/= 4$/);
});

test("an invalid share link leaves the playground usable", async ({ page }) => {
  await page.goto("/playground#play=v99.invalid");
  await expect(
    page.getByText("Could not open Playground link", { exact: true }),
  ).toBeVisible();
  const notation = page.getByLabel("Notation", { exact: true });
  await notation.fill("1+1");
  await page.getByRole("button", { name: "Roll dice", exact: true }).click();
  const history = page.getByRole("region", { name: "Roll history" });
  await expect(history.getByRole("status")).toHaveText("1 roll");
});

test("playground shows statistics for the displayed roll", async ({ page }) => {
  await page.goto("/playground");
  const stats = page.locator('dl[aria-label="Roll statistics"]');
  const values = stats.locator("dd");
  const notation = page.getByLabel("Notation", { exact: true });
  const roll = page.getByRole("button", { name: "Roll dice", exact: true });

  await expect(values).toHaveText(["—", "—", "—", "—"]);
  await notation.fill("10-d6");
  await roll.click();
  await expect(values).toHaveText([/^[4-9]$/, "4", "9", "6.5"]);
  await notation.fill("2+3");
  await roll.click();
  await expect(values).toHaveText(["5", "5", "5", "5"]);

  await page.getByRole("button", { name: "Preview roll 1: 10-d6" }).click();
  await expect(values).toHaveText([/^[4-9]$/, "4", "9", "6.5"]);
});

test.describe("localised roll statistics", () => {
  test.use({ locale: "de-DE" });

  test("localises statistics without changing raw data", async ({ page }) => {
    await page.goto("/playground");
    const values = page.locator('dl[aria-label="Roll statistics"] dd');
    await expect(values).toHaveText(["—", "—", "—", "—"]);

    await page.getByLabel("Notation", { exact: true }).fill("2d3kl1+1234");
    await page.getByRole("button", { name: "Roll dice", exact: true }).click();
    await expect(values).toHaveText([
      /^123[5-7]$/,
      "1.235",
      "1.237",
      "1.235,5556",
    ]);

    await page.getByRole("tab", { name: "Data", exact: true }).click();
    const code = page
      .getByRole("tabpanel", { name: "Data" })
      .locator("pre code");
    const data = JSON.parse((await code.textContent())!);
    expect(data.minTotal).toBe(1235);
    expect(data.maxTotal).toBe(1237);
    expect(data.averageTotal).toBeCloseTo(1234 + 14 / 9, 10);
  });
});

test("playground handles unavailable statistics and keeps zero values", async ({
  page,
}) => {
  await page.goto("/playground");
  const values = page.locator('dl[aria-label="Roll statistics"] dd');
  const notation = page.getByLabel("Notation", { exact: true });
  const roll = page.getByRole("button", { name: "Roll dice", exact: true });

  await notation.fill("10/d6");
  await roll.click();
  await expect(values).toHaveText([/^[0-9.]+$/, "1.67", "10", "N/A"]);

  await page.getByRole("tab", { name: "Data", exact: true }).click();
  const panel = page.getByRole("tabpanel", { name: "Data" });
  const code = panel.locator("pre code");
  await expect(code).toContainText('"averageTotal": null');
  expect(JSON.parse((await code.textContent())!)).toMatchObject({
    minTotal: 1.67,
    maxTotal: 10,
    averageTotal: null,
  });
  await panel.getByRole("button", { name: "Concise", exact: true }).click();
  await expect(code).not.toContainText("averageTotal");
  await expect(code).toContainText("10/d6");

  await notation.fill("d6^2");
  await roll.click();
  await expect(values).toHaveText([/^[0-9]+$/, "N/A", "N/A", "N/A"]);

  await notation.fill("d6-d6");
  await roll.click();
  await expect(values).toHaveText([/^-?[0-9]+$/, "-5", "5", "0"]);

  await notation.fill("2d20kh1");
  await roll.click();
  await expect
    .poll(async () => Number(await values.nth(3).textContent()))
    .toBeCloseTo(13.825, 10);
});

test("history previews stored results until a successful roll", async ({
  page,
}) => {
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const history = page.getByRole("region", { name: "Roll history" });
  const preview = history.getByRole("button", { name: "Preview roll 1: 1+1" });
  const result = page
    .getByRole("tabpanel", { name: "Text" })
    .getByRole("status");

  await page.getByRole("tab", { name: "Text", exact: true }).click();
  for (const value of ["1+1", "2+2"]) {
    await notation.fill(value);
    await notation.press("Enter");
  }

  await preview.press("Enter");
  await expect(preview).toHaveAttribute("aria-pressed", "true");
  await expect(notation).toHaveValue("2+2");
  await expect(result).toHaveText(/^1\+1:.*= 2$/);
  await expect(history.getByRole("status")).toHaveText("2 rolls");

  await notation.fill("2d6+");
  await notation.press("Enter");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(result).toHaveText(/^1\+1:.*= 2$/);
  await expect(preview).toHaveAttribute("aria-pressed", "true");

  await notation.fill("3+3");
  await notation.press("Enter");
  await expect(result).toHaveText(/^3\+3:.*= 6$/);
  await expect(preview).toHaveAttribute("aria-pressed", "false");

  await history.getByRole("listitem").last().locator("dd").last().click();
  await expect(preview).toHaveAttribute("aria-pressed", "true");
  await history
    .getByRole("button", { name: "Re-roll roll 2", exact: true })
    .click();
  await expect(result).toHaveText(/^2\+2:.*= 4$/);
  await expect(preview).toHaveAttribute("aria-pressed", "false");

  await preview.click();
  await history
    .getByRole("button", { name: "Remove roll 1", exact: true })
    .click();
  await expect(result).toHaveText(/^2\+2:.*= 4$/);
});

test("history re-rolls restore the form and resume the original random sequence", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 812 });
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const engine = page.getByLabel("Random engine", { exact: true });
  const seed = page.getByRole("textbox", { name: "Seed", exact: true });
  const presenter = page.getByLabel("Presenter", { exact: true });
  const result = page
    .getByRole("tabpanel", { name: "Text" })
    .getByRole("status");
  const history = page.getByRole("region", { name: "Roll history" });
  const original = "6d20 + $bonus";
  const data = { bonus: 5 };
  const expected = new Roller({ engine: { name: "mersenne", seed: 42 } });
  const nextExpected = () =>
    expected.roll(original, { data }).present(presenters.defaultTextPresenter);

  await page.getByRole("tab", { name: "Text", exact: true }).click();
  await selectMenuOption(page, engine, "Mersenne Twister");
  await seed.fill("42");
  await page.getByRole("button", { name: "Variables", exact: true }).click();
  const variables = page.getByLabel("Variables (JSON data)", { exact: true });
  await variables.fill(JSON.stringify(data));
  await page.getByRole("button", { name: "Roll limits", exact: true }).click();
  const maxQty = page.getByLabel("Maximum dice quantity", { exact: true });
  await maxQty.fill("10");
  await notation.fill(original);
  await notation.press("Enter");
  await expect(result).toHaveText(nextExpected());

  await selectMenuOption(page, engine, "Crypto");
  await notation.fill("d6");
  await page.getByRole("button", { name: "Roll dice", exact: true }).click();
  await expect(result).toHaveText(/^d6:/);
  await expect(history.getByRole("status")).toHaveText("2 rolls");
  await selectMenuOption(page, presenter, "SVG");
  const options = page.getByRole("button", {
    name: "Presenter options",
    exact: true,
  });
  const back = page.getByRole("button", {
    name: "Back to configuration",
    exact: true,
  });
  const size = page.getByLabel("Dice size", { exact: true });
  await options.click();
  await size.fill("72");
  await size.press("Tab");
  await expect(size).toHaveAttribute("aria-valuenow", "72");
  await back.click();
  await expect(options).toBeFocused();
  await variables.fill("{}");
  await maxQty.fill("1");

  await history
    .getByRole("button", { name: "Re-roll roll 1", exact: true })
    .click();
  await expect(result).toHaveText(nextExpected());
  await expect(notation).toHaveValue(original);
  await expect(engine).toContainText("Mersenne Twister");
  await expect(seed).toHaveValue("42");
  await expect(presenter).toContainText("SVG");
  await expect(variables).toHaveValue(JSON.stringify(data));
  await expect(maxQty).toHaveValue("10");

  // Both the main roll button and earlier history entries share this sequence.
  await notation.press("Enter");
  await expect(result).toHaveText(nextExpected());
  await history
    .getByRole("button", { name: "Re-roll roll 1", exact: true })
    .press("Enter");
  await expect(result).toHaveText(nextExpected());
  await expect(history.getByRole("status")).toHaveText("5 rolls");
  await options.click();
  await expect(size).toHaveValue("72");
});

test("playground reports library errors and retains the last successful roll", async ({
  page,
}) => {
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const text = page.getByRole("tab", { name: "Text", exact: true });
  await text.click();
  await notation.fill("d6");
  await notation.press("Enter");
  const result = page
    .getByRole("tabpanel", { name: "Text" })
    .getByRole("status");
  await expect(result).toHaveText(/^d6:/);
  const previous = await result.textContent();

  for (const invalid of ["2d6+", "", "d20+$missing", "sqrt(-1)"]) {
    await notation.fill(invalid);
    await notation.press("Enter");
    await expect(page.getByRole("alert")).not.toBeEmpty();
    await expect(notation).toHaveAttribute("aria-invalid", "true");
    await expect(result).toHaveText(previous!);
    await expect(text).toHaveAttribute("aria-selected", "true");
  }

  await notation.fill("d8");
  await notation.press("Enter");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(result).toHaveText(/^d8:/);
});

test("playground shares the site container width even with wide roll output", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/converter");
  const converter = page.getByRole("form", { name: "Conversion options" });
  await expect(
    page.getByRole("button", { name: "Convert data" }),
  ).toBeEnabled();
  const expected = (await converter.boundingBox())!;

  await page.goto("/playground");
  const form = page.getByRole("form", { name: "Playground configuration" });
  const notation = page.getByLabel("Notation", { exact: true });
  const result = page.getByRole("region", { name: "Roll result", exact: true });
  await expect(notation).toBeEnabled();

  const expectAligned = async () => {
    const bounds = (await form.boundingBox())!;
    expect(bounds.x).toBeCloseTo(expected.x, 1);
    expect(bounds.width).toBeCloseTo(expected.width, 1);
    await expect
      .poll(async () => {
        const card = (await result.boundingBox())!;
        return card.x + card.width;
      })
      .toBeCloseTo(expected.x + expected.width, 1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(1920);
  };

  await expectAligned();
  await selectMenuOption(
    page,
    page.getByLabel("Presenter", { exact: true }),
    "SVG",
  );
  await notation.fill("100d6");
  await notation.press("Enter");
  await expect(page.locator("svg.result-preview")).toBeVisible();
  await expectAligned();

  await page.getByRole("tab", { name: "Text", exact: true }).click();
  await expect(
    page.getByRole("tabpanel", { name: "Text" }).getByRole("status"),
  ).toContainText("100d6:");
  await expectAligned();
  await page.getByRole("tab", { name: "Data", exact: true }).click();
  await expect(
    page.getByRole("tabpanel", { name: "Data" }).locator("pre code"),
  ).toContainText('"notation": "100d6"');
  await expectAligned();

  await page.getByRole("button", { name: "Collapse configuration" }).click();
  await expect
    .poll(async () => (await result.boundingBox())!.width)
    .toBeCloseTo(expected.width, 1);
  await expectAligned();
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`desktop configuration collapses with the button and rail (${reducedMotion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/playground");
    const panel = page.getByRole("region", {
      name: "Configuration",
      exact: true,
    });
    const collapse = page.getByRole("button", {
      name: "Collapse configuration",
    });
    const expand = page.getByRole("button", { name: "Expand configuration" });
    const settings = panel.getByLabel("Presenter", { exact: true });
    const rail = panel.locator('[data-slot="rail"]');
    const container = panel.locator('[data-slot="container"]');
    const result = page.getByRole("region", { name: "Roll result" });
    const width = () =>
      result.evaluate((el) => el.getBoundingClientRect().width);
    await expect(settings).toBeVisible();
    const initial = await width();
    await container.evaluate((el) => {
      el.addEventListener("transitionrun", (event) => {
        if ((event as TransitionEvent).propertyName === "width") {
          el.setAttribute("data-width-transition", "true");
        }
      });
    });
    await collapse.click();
    await expect(expand).toHaveAttribute("aria-expanded", "false");
    await expect(settings).toBeHidden();
    await expect
      .poll(() => container.evaluate((el) => el.getBoundingClientRect().width))
      .toBe(0);
    await expect.poll(width).toBeGreaterThan(initial + 250);
    // The zero-width sidebar must not leave a flex gap beside the results.
    await expect
      .poll(async () => {
        const sidebarLeft = await panel.evaluate(
          (el) => el.getBoundingClientRect().left,
        );
        const resultLeft = await result.evaluate(
          (el) => el.getBoundingClientRect().left,
        );
        return resultLeft - sidebarLeft;
      })
      .toBeCloseTo(0, 1);
    await expect(expand).toBeFocused();
    if (reducedMotion === "no-preference") {
      await expect(container).toHaveAttribute("data-width-transition", "true");
    } else {
      await expect(container).not.toHaveAttribute(
        "data-width-transition",
        "true",
      );
    }

    await rail.click();
    await expect(collapse).toHaveAttribute("aria-expanded", "true");
    await expect(settings).toBeVisible();
    await expect.poll(width).toBeCloseTo(initial, 1);
    await rail.click();
    await expect(expand).toHaveAttribute("aria-expanded", "false");
    await expand.press("Enter");
    await expect(settings).toBeVisible();
    await expect.poll(width).toBeCloseTo(initial, 1);
    await expect(page.getByText("No rolls yet")).toBeVisible();
  });
}

for (const width of [320, 640]) {
  test(`configuration uses a modal at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/playground");
    const trigger = page.getByRole("button", {
      name: "Configuration",
      exact: true,
    });
    const dialog = page.getByRole("dialog", {
      name: "Configuration",
      exact: true,
    });
    await expect(trigger).toBeVisible();
    await expect(page.getByLabel("Presenter", { exact: true })).toBeHidden();
    await trigger.click();
    await expect(dialog).toBeVisible();
    await dialog
      .getByRole("button", { name: "Variables", exact: true })
      .click();
    const variables = dialog.getByRole("textbox", {
      name: "Variables (JSON data)",
      exact: true,
    });
    await variables.fill('{"bonus": 4}');
    await dialog.getByRole("button", { name: "Done", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.getByText("No rolls yet")).toBeVisible();
    const notation = page.getByLabel("Notation", { exact: true });
    await notation.fill("$bonus+1");
    await notation.press("Enter");
    await page.getByRole("tab", { name: "Text", exact: true }).click();
    await expect(
      page.getByRole("tabpanel", { name: "Text" }).getByRole("status"),
    ).toHaveText(/^\$bonus\+1:.*= 5$/);

    await trigger.click();
    await expect(variables).toHaveValue('{"bonus": 4}');
    await variables.fill("{");
    await dialog.getByRole("button", { name: "Done", exact: true }).click();
    await notation.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(variables).toHaveAttribute("aria-invalid", "true");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(notation).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("alert")).toContainText(
      "Invalid variable data",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

test("quick dice replace notation and roll without switching tabs", async ({
  page,
}) => {
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const visual = page.getByRole("tab", { name: "Visual", exact: true });
  const text = page.getByRole("tab", { name: "Text", exact: true });
  const result = page
    .getByRole("tabpanel", { name: "Text" })
    .getByRole("status");

  await notation.fill("2d6+");
  await notation.press("Enter");
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "D6", exact: true }).click();
  await expect(notation).toHaveValue("d6");
  await expect(visual).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await text.click();
  await expect(result).toHaveText(/^d6: \[[1-6]\] = [1-6]$/);

  for (const die of ["D4", "D6", "D8", "D10", "D12", "D20", "D%", "DF"]) {
    const expected = `d${die.slice(1)}`;
    await page.getByRole("button", { name: die, exact: true }).click();
    await expect(notation).toHaveValue(expected);
    await expect(text).toHaveAttribute("aria-selected", "true");
    await expect(result).toHaveText(new RegExp(`^${expected}:`));
    await expect(page.getByRole("alert")).toHaveCount(0);
  }
});

test("examples load notation and wait for Roll dice", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/playground");
  const notation = page.getByRole("textbox", { name: "Notation", exact: true });
  const examples = page.getByRole("button", { name: "Examples", exact: true });
  const roll = page.getByRole("button", { name: "Roll dice", exact: true });
  const data = page.getByRole("tab", { name: "Data", exact: true });
  const text = page.getByRole("tab", { name: "Text", exact: true });
  const result = page
    .getByRole("tabpanel", { name: "Text" })
    .getByRole("status");

  const historyCount = page
    .getByRole("region", { name: "Roll history" })
    .getByRole("status");

  await data.click();
  await examples.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Roll examples" });
  await dialog.getByRole("button", { name: /^Basic roll/ }).press("Enter");
  await expect(dialog).toBeHidden();
  await expect(roll).toBeFocused();
  await expect(notation).toHaveValue("2d6+3");
  await expect(data).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("No rolls yet", { exact: true })).toBeVisible();
  await expect(historyCount).toHaveText("0 rolls");
  await page.keyboard.press("Enter");
  await expect(historyCount).toHaveText("1 roll");
  await text.click();
  await expect(result).toHaveText(/^2d6\+3:/);

  // Examples without data must work with the default roller configuration.
  await examples.click();
  const items = dialog.getByTestId("playground-example").filter({
    hasNot: page.getByTestId("example-data-info"),
  });
  await expect(items).toHaveCount(28);
  await expect(dialog.getByTestId("example-data-info")).toHaveCount(3);
});

test("the Tunnels & Trolls example loads and rolls automatic exploding multiples by keyboard", async ({
  page,
}) => {
  await page.goto("/playground");
  const examples = page.getByRole("button", { name: "Examples", exact: true });
  const dialog = page.getByRole("dialog", { name: "Roll examples" });
  const roll = page.getByRole("button", { name: "Roll dice", exact: true });
  await expect(examples).toBeEnabled();
  await examples.press("Enter");
  await expect(
    dialog.getByText("Roll examples", { exact: true }),
  ).toBeFocused();
  await dialog
    .getByRole("tab", { name: "Notation", exact: true })
    .press("ArrowRight");
  await dialog
    .getByRole("searchbox", { name: "Search games or rolls" })
    .fill("A New Age");
  await expect(
    dialog.getByRole("heading", { name: "Tunnels & Trolls (A New Age)" }),
  ).toBeVisible();
  await dialog
    .getByRole("button", { name: /^Automatic exploding multiples/ })
    .press("Enter");
  await expect(dialog).toBeHidden();
  await expect(roll).toBeFocused();
  await expect(
    page.getByRole("textbox", { name: "Notation", exact: true }),
  ).toHaveValue("6d6!>=4#>=4");
  await page.keyboard.press("Enter");
  await page.getByRole("tab", { name: "Text", exact: true }).click();
  await expect(
    page.getByRole("tabpanel", { name: "Text" }).getByRole("status"),
  ).toHaveText(/^6d6!>=4#>=4: .* = \d+$/);
});

test("Hunter matching targets are available in the game examples", async ({
  page,
}) => {
  await page.goto("/playground");
  await page.getByRole("button", { name: "Examples", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Roll examples" });
  await dialog.getByRole("tab", { name: "Game systems" }).click();
  await dialog
    .getByRole("searchbox", { name: "Search games or rolls" })
    .fill("Hunter");
  await dialog
    .getByRole("button", { name: /^Hunter: The Reckoning success pool/ })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Notation", exact: true }),
  ).toHaveValue("4d10>=6=10:2#2");
});

for (const group of notationExamples) {
  const examplesWithoutData = group.examples.filter(
    (example) => example.data === undefined,
  );
  if (examplesWithoutData.length === 0) {
    continue;
  }

  test(`default roller accepts examples in ${group.label}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/playground");
    const notation = page.getByRole("textbox", {
      name: "Notation",
      exact: true,
    });
    const examples = page.getByRole("button", {
      name: "Examples",
      exact: true,
    });
    const roll = page.getByRole("button", { name: "Roll dice", exact: true });
    const text = page.getByRole("tab", { name: "Text", exact: true });
    const result = page
      .getByRole("tabpanel", { name: "Text" })
      .getByRole("status");
    const list = page
      .getByRole("dialog", { name: "Roll examples" })
      .getByRole("list", { name: group.label, exact: true });

    await text.click();
    for (const example of examplesWithoutData) {
      await examples.click();
      const item = list.getByTestId("playground-example").filter({
        has: page.getByText(example.label, { exact: true }),
        hasNot: page.getByTestId("example-data-info"),
      });
      await expect(item.locator("code")).toHaveText(example.notation);
      await item.click();
      await expect(roll).toBeFocused();
      await expect(notation).toHaveValue(example.notation);
      await page.keyboard.press("Enter");
      await expect(result).toContainText(`${example.notation}:`);
      await expect(text).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("alert")).toHaveCount(0);
    }
  });
}

test("variable examples warn and replace data before rolling", async ({
  page,
}) => {
  await page.goto("/playground");
  const notation = page.getByRole("textbox", { name: "Notation", exact: true });
  const roll = page.getByRole("button", { name: "Roll dice", exact: true });
  const examples = page.getByRole("button", { name: "Examples", exact: true });
  await expect(notation).toHaveValue("");
  await examples.click();
  const attack = page.getByRole("button", { name: /^Attack bonus/ });
  const info = attack.getByTestId("example-data-info");

  await expect(attack).toHaveAccessibleName(/overwrite existing variable data/);
  await expect(info).toBeVisible();
  await expect(info).toContainText("overwrite existing variable data");

  await attack.click();
  await expect(notation).toHaveValue("d20+$bonus");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Variables", exact: true }).click();
  const variables = page.getByRole("textbox", {
    name: "Variables (JSON data)",
    exact: true,
  });
  await expect(variables).toHaveValue(JSON.stringify({ bonus: 3 }, null, 2));

  const dataTab = page.getByRole("tab", { name: "Data", exact: true });
  await dataTab.click();
  const code = page.getByRole("tabpanel", { name: "Data" }).locator("pre code");
  await expect(page.getByText("No rolls yet", { exact: true })).toBeVisible();
  await roll.click();
  await expect(code).toContainText('"notation": "d20+$bonus"');
  const first = JSON.parse((await code.textContent())!);
  expect(first.total).toBe(first.result.left.value + 3);

  await variables.fill('{"bonus": 7}');
  await notation.fill("$bonus+1");
  await notation.press("Enter");
  await expect(code).toContainText('"notation": "$bonus+1"');
  expect(JSON.parse((await code.textContent())!).total).toBe(8);

  await examples.click();
  await page.getByRole("button", { name: /^Character attack/ }).click();
  await expect(variables).toHaveValue(
    JSON.stringify({ character: { attackBonus: 2 } }, null, 2),
  );
  await expect(code).toContainText('"notation": "$bonus+1"');
  await roll.click();
  await expect(code).toContainText('"notation": "d20+$character.attackBonus"');
  const second = JSON.parse((await code.textContent())!);
  expect(second.total).toBe(second.result.left.value + 2);

  await examples.click();
  await page.getByRole("button", { name: /^Calculated quantity/ }).click();
  const expected = { bonus: 3, character: { attackBonus: 2 } };
  await expect(variables).toHaveValue(JSON.stringify(expected, null, 2));
  await roll.click();
  await expect(code).toContainText(
    '"notation": "(max($bonus+$character.attackBonus, 4))d10"',
  );
  expect(JSON.parse((await code.textContent())!).result.rolls).toHaveLength(5);

  await examples.click();
  await page.getByRole("button", { name: /^Basic roll/ }).click();
  await expect(variables).toHaveValue(JSON.stringify(expected, null, 2));
  await roll.click();
  await expect(code).toContainText('"notation": "2d6+3"');

  await page.getByRole("button", { name: "D6", exact: true }).click();
  await expect(variables).toHaveValue(JSON.stringify(expected, null, 2));
  await expect(code).toContainText('"notation": "d6"');
  await expect(dataTab).toHaveAttribute("aria-selected", "true");
});

test("examples browser supports searching, keyboard tabs and focus", async ({
  page,
}) => {
  await page.goto("/playground");
  const trigger = page.getByRole("button", { name: "Examples", exact: true });
  const dialog = page.getByRole("dialog", { name: "Roll examples" });
  await expect(trigger).toBeEnabled();
  await trigger.press("Enter");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByText("Roll examples", { exact: true }),
  ).toBeFocused();
  const notationTab = dialog.getByRole("tab", { name: "Notation" });
  const gameTab = dialog.getByRole("tab", { name: "Game systems" });
  const search = dialog.getByRole("searchbox", {
    name: "Search notation examples",
  });
  await expect(notationTab).toHaveAttribute("aria-selected", "true");
  await search.fill("advantage");
  await expect(dialog.getByRole("status")).toHaveText("2 examples");
  await expect(dialog.getByTestId("playground-example")).toHaveCount(2);
  await search.fill("not-a-real-example");
  await expect(dialog.getByRole("status")).toHaveText("0 examples");
  await expect(dialog.getByText("No matching examples found.")).toBeVisible();

  await notationTab.press("ArrowRight");
  await expect(gameTab).toHaveAttribute("aria-selected", "true");
  await expect(gameTab).toBeFocused();
  await expect(dialog.getByRole("heading", { level: 3 })).toHaveText([
    "Curseborne",
    "Cyberpunk RED",
    "Dungeons & Dragons (4e)",
    "Dungeons & Dragons (5e)",
    "Exalted",
    "Forbidden Lands",
    "Mayfair Exponential Game System (MEGS)",
    "Modiphius 2d20",
    "Savage Worlds",
    "Shadowrun (5e)",
    "Storypath Ultra",
    "Storytelling System",
    "Traveller (Mongoose 2e)",
    "Tunnels & Trolls (A New Age)",
    "Tunnels & Trolls (Classic)",
    "Twilight Sword",
    "Warhammer 40,000",
    "World of Darkness (5th Edition)",
  ]);
  await expect(
    dialog.getByRole("searchbox", { name: "Search games or rolls" }),
  ).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.press("Enter");
  await expect(gameTab).toHaveAttribute("aria-selected", "true");
  await expect(dialog.getByRole("searchbox")).not.toBeFocused();
  // Both forward and reverse tabbing must remain inside the modal.
  for (const key of ["Tab", "Shift+Tab", "Shift+Tab", "Tab", "Tab", "Tab"]) {
    await page.keyboard.press(key);
    await expect
      .poll(() =>
        dialog.evaluate((node) => node.contains(document.activeElement)),
      )
      .toBe(true);
  }
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(trigger).toBeFocused();
  await page.reload();
  await trigger.click();
  await expect(gameTab).toHaveAttribute("aria-selected", "true");
  const gameSearch = dialog.getByRole("searchbox", {
    name: "Search games or rolls",
  });
  await gameSearch.fill("d&d");
  await expect(dialog.getByRole("status")).toHaveText("3 examples");
  await expect(dialog.getByRole("heading", { level: 3 })).toHaveText([
    "Dungeons & Dragons (4e)",
    "Dungeons & Dragons (5e)",
  ]);
  await dialog
    .getByRole("button", { name: /^Attack roll with advantage/ })
    .press("Enter");
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Roll dice", exact: true }),
  ).toBeFocused();
  await expect(
    page.getByRole("textbox", { name: "Notation", exact: true }),
  ).toHaveValue("2d20kh1+5");
  await expect(page.getByText("No rolls yet", { exact: true })).toBeVisible();

  await trigger.click();
  await gameSearch.fill("curseborne");
  const gameHeadings = dialog.getByRole("heading", { level: 3 });
  await expect(gameHeadings).toHaveText(["Curseborne", "Storypath Ultra"]);
  await dialog.getByRole("button", { name: /^Initiative/ }).press("Enter");
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("textbox", { name: "Notation", exact: true }),
  ).toHaveValue("(max(3 + 2, 1 + 2))d10>=8=10:2");

  await trigger.click();
  for (const game of [
    "Star Trek Adventures",
    "Dune",
    "Achtung Cthulhu",
    "Cohors Cthulhu",
  ]) {
    await gameSearch.fill(game);
    await expect(dialog.getByRole("status")).toHaveText("1 example");
    await expect(dialog.getByRole("heading", { level: 3 })).toHaveText(
      "Modiphius 2d20",
    );
  }
  await dialog
    .getByRole("button", { name: /^Skill check with a two-success threshold/ })
    .press("Enter");
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("textbox", { name: "Notation", exact: true }),
  ).toHaveValue("2d20<=12<=6:2");

  await trigger.click();
  await gameSearch.fill("twilight sword");
  await expect(dialog.getByRole("heading", { level: 3 })).toHaveText(
    "Twilight Sword",
  );
  await dialog.getByRole("button", { name: /^Ability check/ }).press("Enter");
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("textbox", { name: "Notation", exact: true }),
  ).toHaveValue("1d12<=7cs=1cf=12");

  await trigger.click();
  for (const [query, system] of [
    ["World Below", "Storypath Ultra"],
    ["At the Gates", "Storypath Ultra"],
    ["Monster Kingdoms", "Storypath Ultra"],
    ["Exalted 3rd Edition", "Exalted"],
    ["Exalted Essence", "Exalted"],
    ["VTM", "World of Darkness (5th Edition)"],
    ["HTR", "World of Darkness (5th Edition)"],
    ["WTA", "World of Darkness (5th Edition)"],
  ]) {
    await gameSearch.fill(query);
    await expect(gameHeadings).toHaveText(system);
  }
  await gameSearch.fill("Chronicles of Darkness");
  await expect(gameHeadings).toHaveText("Storytelling System");
});

test("examples browser fits narrow and short viewports", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/playground");
  await page.getByRole("button", { name: "Examples", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Roll examples" });
  for (const viewport of [
    { width: 320, height: 640 },
    { width: 740, height: 320 },
    { width: 320, height: 260 },
  ]) {
    await page.setViewportSize(viewport);
    await expect
      .poll(async () => {
        const rect = await dialog.boundingBox();
        return (
          rect !== null &&
          rect.x >= -1 &&
          rect.y >= -1 &&
          rect.x + rect.width <= viewport.width + 1 &&
          rect.y + rect.height <= viewport.height + 1
        );
      })
      .toBe(true);
    await expect(
      dialog.getByRole("button", { name: "Close", exact: true }),
    ).toBeVisible();
    await dialog.getByRole("searchbox").fill("conditional");
    await expect(
      dialog.getByRole("button", { name: /^Conditional roll/ }),
    ).toBeVisible();
  }
  await dialog.getByRole("button", { name: /^Conditional roll/ }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("textbox", { name: "Notation", exact: true }),
  ).toHaveValue("((2d6 + 4) > 10) ? (2d8) : (0)");

  await page.getByRole("button", { name: "Examples", exact: true }).click();
  await dialog.getByRole("tab", { name: "Game systems" }).click();
  await dialog.getByRole("searchbox").fill("forbidden lands");
  await dialog.getByRole("button", { name: /^D12 Artifact Die/ }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("textbox", { name: "Notation", exact: true }),
  ).toHaveValue("1d12>=6>=8:2>=10:3>=12:4");
});

test("result tabs display and copy JSON and plain text", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, "write", {
      value: async (items: ClipboardItem[]) => {
        const blob = await items[0]!.getType("text/plain");
        sessionStorage.setItem("copied-code", await blob.text());
      },
    });

    // VueUse falls back to a temporary textarea when clipboard permission
    // is unavailable (including in Firefox).
    const execCommand = document.execCommand.bind(document);
    document.execCommand = (command, ...args) => {
      if (command === "copy") {
        const textarea = document.querySelector<HTMLTextAreaElement>(
          "body > textarea[readonly]",
        );
        if (textarea) {
          sessionStorage.setItem("copied-code", textarea.value);
          return true;
        }
      }

      return execCommand(command, ...args);
    };
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const data = page.getByRole("tab", { name: "Data", exact: true });
  const panel = page.getByRole("tabpanel", { name: "Data" });
  const code = panel.locator("pre code");
  const copy = panel.getByRole("button", { name: "Copy JSON", exact: true });
  const full = panel.getByRole("button", { name: "Full", exact: true });
  const concise = panel.getByRole("button", { name: "Concise", exact: true });

  await data.click();
  await expect(panel.getByText("No rolls yet")).toBeVisible();
  await notation.fill("2+3");
  await notation.press("Enter");
  await expect(code).toContainText('"notation": "2+3"');
  await expect(code.locator("span[style]")).not.toHaveCount(0);
  await expect(full).toHaveAttribute("aria-pressed", "true");
  await expect(concise).toHaveAttribute("aria-pressed", "false");

  const exported = (await code.textContent())!;
  const parsed = JSON.parse(exported);
  expect(parsed).toMatchObject({
    type: "roll",
    version: 1,
    notation: "2+3",
    total: 5,
  });
  expect(parsed.result.node).toBeDefined();
  expect(exported).toBe(JSON.stringify(parsed, null, 2));
  await copy.click();
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("copied-code")))
    .toBe(exported);
  await expect(data).toHaveAttribute("aria-selected", "true");

  await concise.click();
  await expect(concise).toHaveAttribute("aria-pressed", "true");
  await expect(full).toHaveAttribute("aria-pressed", "false");
  const conciseData = JSON.stringify({ notation: "2+3", rolls: [] }, null, 2);
  await expect(code).toHaveText(conciseData);
  await copy.click();
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("copied-code")))
    .toBe(conciseData);
  await full.click();
  await expect(code).toHaveText(exported);
  await concise.click();

  await notation.fill("d20");
  await notation.press("Enter");
  await expect(code).toContainText('"notation": "d20"');
  await expect(concise).toHaveAttribute("aria-pressed", "true");
  const previous = await code.textContent();
  const conciseRoll = JSON.parse(previous!);
  expect(conciseRoll.rolls[0][0]).toBeGreaterThanOrEqual(1);
  expect(conciseRoll.rolls[0][0]).toBeLessThanOrEqual(20);
  await full.click();
  await expect(code).toContainText('"type": "roll"');
  expect(JSON.parse((await code.textContent())!).total).toBe(
    conciseRoll.rolls[0][0],
  );
  await concise.click();
  await expect(code).toHaveText(previous!);
  await notation.fill("d20+");
  await notation.press("Enter");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(code).toHaveText(previous!);
  await expect(data).toHaveAttribute("aria-selected", "true");

  await page.getByRole("tab", { name: "Text", exact: true }).click();
  const textPanel = page.getByRole("tabpanel", { name: "Text" });
  const textCode = textPanel.locator("pre code");
  await expect(textCode).toHaveText(/^d20:/);
  await expect(textCode.locator("span")).toHaveCount(0);
  const textOutput = await textCode.textContent();
  await textPanel
    .getByRole("button", { name: "Copy text", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("copied-code")))
    .toBe(textOutput);
});

test("code tab generates executable examples from the current configuration", async ({
  page,
}) => {
  await page.goto("/playground");
  const notation = page.getByRole("textbox", { name: "Notation", exact: true });
  const presenter = page.getByLabel("Presenter", { exact: true });
  const options = page.getByRole("button", {
    name: "Presenter options",
    exact: true,
  });
  const back = page.getByRole("button", {
    name: "Back to configuration",
    exact: true,
  });
  const codeTab = page.getByRole("tab", { name: "Code", exact: true });
  const panel = page.getByRole("tabpanel", { name: "Code", exact: true });
  const code = panel.locator("pre code").last();
  const install = panel.getByRole("button", {
    name: "Copy install command",
    exact: true,
  });
  const run = async () =>
    execFileSync(
      process.execPath,
      ["--input-type=module", "-e", (await code.textContent())!],
      { encoding: "utf8" },
    ).trim();

  await expect(notation).toBeEnabled();
  await codeTab.click();
  await expect(notation).toHaveValue("");
  await expect(notation).toHaveAttribute("placeholder", "e.g. 2d6");
  await expect(
    panel.getByText("Enter notation to generate code"),
  ).toBeVisible();
  await notation.fill("4d6kh3 + 2");
  await expect(code).toHaveText(
    'import { Roll } from "@dice-roller/rpg-dice-roller";\n\nconst result = new Roll("4d6kh3 + 2");\nconsole.log(result.present());',
  );
  await expect(install).toHaveCount(0);
  await expect(code.locator("span[style]")).not.toHaveCount(0);
  await notation.fill("2+3");
  await expect(code).toContainText('new Roll("2+3")');
  expect(await run()).toMatch(/= 5$/);

  await selectMenuOption(
    page,
    page.getByLabel("Random engine", { exact: true }),
    "Mersenne Twister",
  );
  await page.getByLabel("Seed", { exact: true }).fill("42");
  await page.getByRole("button", { name: "Variables", exact: true }).click();
  const variables = page.getByLabel("Variables (JSON data)", { exact: true });
  await variables.fill('{"character":{"bonus":3}}');
  await page.getByRole("button", { name: "Roll limits", exact: true }).click();
  await page.getByLabel("Maximum dice quantity", { exact: true }).fill("100");
  await notation.fill("2d6kh1+$character.bonus");
  const guide = page.getByRole("link", {
    name: "Presenter documentation (opens in a new tab)",
  });
  const documentationBase =
    (
      process.env.NUXT_PUBLIC_DOCUMENTATION_BASE_URL ??
      "https://dice-roller.github.io/documentation/"
    ).replace(/\/+$/, "") + "/";
  await expect(guide).toHaveAttribute(
    "href",
    new URL("guide/customisation/presenters/text.html", documentationBase).href,
  );
  await expect(guide).toBeVisible();
  await options.click();
  await expect(back).toBeFocused();
  await expect(guide).toHaveCount(1);
  await expect(guide).toBeVisible();
  await expect(guide).toHaveAttribute(
    "href",
    new URL("guide/customisation/presenters/text.html", documentationBase).href,
  );
  await page.getByRole("button", { name: "Flag symbols", exact: true }).click();
  await page.getByLabel("Drop", { exact: true }).fill("DROP");
  await expect(code).toContainText("new presenters.TextPresenter({");
  await expect(code).toContainText('drop: "DROP"');
  await expect(code).not.toContainText("expandInlineRolls:");
  await expect(code).toContainText("maxQty: 100");
  await expect(code).not.toContainText("maxIterations:");
  await expect(code).toContainText("seed: 42");
  await expect(code).toContainText("bonus: 3");

  const expected = new Roller({
    engine: { name: "mersenne", seed: 42 },
    limits: { maxQty: 100 },
    data: { character: { bonus: 3 } },
  })
    .roll("2d6kh1+$character.bonus")
    .present(new presenters.TextPresenter({ flagSymbols: { drop: "DROP" } }));
  expect(await run()).toBe(expected);

  await page
    .getByRole("button", { name: "Reset presenter options", exact: true })
    .click();
  await expect(code).not.toContainText("TextPresenter");
  await back.click();
  await expect(options).toBeFocused();
  await selectMenuOption(page, presenter, "SVG");
  await expect(install).toBeVisible();
  await expect(panel.locator("pre code").first()).toHaveText(
    "npm install @dice-roller/svg-presenter",
  );
  await expect(code).toContainText(
    'import { SvgPresenter } from "@dice-roller/svg-presenter";',
  );
  await expect(code).toContainText("new SvgPresenter()");
  await expect(guide).toHaveAttribute(
    "href",
    new URL("guide/customisation/presenters/svg.html", documentationBase).href,
  );
  await expect(guide).toBeVisible();
  await options.click();
  await expect(back).toBeFocused();
  await expect(guide).toHaveCount(1);
  await expect(guide).toBeVisible();
  await expect(guide).toHaveAttribute(
    "href",
    new URL("guide/customisation/presenters/svg.html", documentationBase).href,
  );
  await page
    .getByRole("spinbutton", { name: "Dice size", exact: true })
    .press("ArrowUp");
  await expect(code).toContainText(
    "size: " + (new SvgPresenter().appearance.size + 1),
  );
  expect(await run()).toMatch(/^<svg /);

  await back.click();
  await expect(options).toBeFocused();
  await variables.fill("{");
  await expect(panel.getByRole("alert")).toContainText("Enter valid JSON");
  await expect(panel.locator("pre code")).toHaveCount(0);
  await variables.fill("{}");
  await expect(code).toContainText("new SvgPresenter");
  await expect(panel.getByRole("alert")).toHaveCount(0);
  await page.getByRole("tab", { name: "Visual", exact: true }).click();
  await expect(
    page.getByRole("tabpanel", { name: "Visual" }).getByText("No rolls yet"),
  ).toBeVisible();
});

async function openSharedSvgRoll(page: Page, baseURL: string, roll: Roll) {
  const settings = {
    ...defaultShareSettings(),
    notation: roll.notation,
    presenter: "SVG",
  };
  settings.svgOptions.size = 48;
  await page.goto(
    await encodePlaygroundUrl(new URL("/playground/", baseURL).href, {
      settings,
      history: [{ roll, data: {}, settings }],
    }),
  );
  return page.getByRole("region", { name: "Visual roll result" });
}

async function openMatchingTargetsExample(page: Page, baseURL: string) {
  const faces = [2, 7, 10, 10][Symbol.iterator]();
  const roll = new Roller({
    drawDie: { drawMode: "sync", callback: () => faces.next().value! },
  }).roll("4d10>=6=10:2#2");
  return openSharedSvgRoll(page, baseURL, roll);
}

// Aim at the uncovered edge of the SVG hit area beside the die artwork.
const matchingHitAreaPoint = { position: { x: 3, y: 3 } };

test("SVG highlights the later exploding set after restoring a shared roll", async ({
  page,
  baseURL,
}) => {
  const faces = [6, 4, 6, 3, 4, 2, 5, 1, 3, 5, 2, 4].values();
  const roll = new Roll("6d6!>=4#>=4", {
    drawDie: {
      drawMode: "sync",
      callback: () => {
        const face = faces.next();
        if (face.done) {
          throw new Error("Unexpected extra die draw");
        }
        return face.value;
      },
    },
  });
  const svg = await openSharedSvgRoll(page, baseURL!, roll);
  const laterMatches = svg.locator('[data-matching-sets="0:2"]');
  const peerOutline = laterMatches
    .last()
    .locator(":scope > .matching-set-outline");
  const firstSet = svg.locator('[data-matching-sets="0:0"]').first();
  await expect(laterMatches).toHaveCount(2);
  await expect(svg.getByText("Set C", { exact: true })).toHaveCount(2);
  await expect(laterMatches.first().locator(":scope > title")).toHaveText(
    "d6: 5; contribution 1; explode, target-success; matching set C",
  );
  await laterMatches
    .first()
    .locator(':scope > rect[pointer-events="all"]')
    .hover(matchingHitAreaPoint);
  await expect(peerOutline).toHaveCSS("stroke-opacity", "1");
  await expect(firstSet.locator(":scope > .matching-set-outline")).toHaveCSS(
    "stroke-opacity",
    "0",
  );
  await page.getByRole("tab", { name: "Visual", exact: true }).hover();
  await expect(peerOutline).toHaveCSS("stroke-opacity", "0");
  await svg.focus();
  await page.keyboard.press("Tab");
  await expect(firstSet).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(laterMatches.first()).toBeFocused();
  await expect(peerOutline).toHaveCSS("stroke-opacity", "1");
});

test("SVG highlights matching targets on hover and keyboard focus after restoring a shared roll", async ({
  page,
  baseURL,
  browserName,
}) => {
  const svg = await openMatchingTargetsExample(page, baseURL!);
  const matches = svg.locator("[data-matching-links]");
  const peerOutline = matches.nth(1).locator(".matching-set-outline");
  await expect(matches).toHaveCount(2);
  await expect(svg.getByText("Set A", { exact: true })).toHaveCount(2);
  await expect(matches.first().locator(":scope > title")).toHaveText(
    "d10: 10; contribution 2; target-success; matching set A",
  );
  await expect(peerOutline).toHaveCSS("stroke-opacity", "0");
  await matches
    .first()
    .locator(':scope > rect[pointer-events="all"]')
    .hover(matchingHitAreaPoint);
  await expect(peerOutline).toHaveCSS("stroke-opacity", "1");
  await expect(peerOutline).toHaveCSS("stroke-dasharray", "4px, 3px");
  const tab = page.getByRole("tab", { name: "Visual", exact: true });
  const panel = page.getByRole("tabpanel", { name: "Visual", exact: true });
  await expect(tab).toHaveAttribute(
    "aria-controls",
    (await panel.getAttribute("id"))!,
  );
  await tab.hover();
  await expect(peerOutline).toHaveCSS("stroke-opacity", "0");
  await svg.focus();
  await page.keyboard.press("Tab");
  await expect(matches.first()).toBeFocused();
  await expect(peerOutline).toHaveCSS("stroke-opacity", "1");
  if (browserName === "chromium") {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations).toEqual([]);
  }
});

test("the overlapping criticals example highlights all of a die's sets in SVG", async ({
  page,
  browserName,
}) => {
  await page.goto("/playground");
  await selectMenuOption(
    page,
    page.getByLabel("Presenter", { exact: true }),
    "SVG",
  );
  await page
    .getByRole("button", { name: "Examples", exact: true })
    .press("Enter");
  const dialog = page.getByRole("dialog", { name: "Roll examples" });
  await dialog
    .getByRole("button", { name: /^Overlapping target and critical sets/ })
    .press("Enter");
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("textbox", { name: "Notation", exact: true }),
  ).toHaveValue("7d{10}=10:2#3cs#2cf#4");
  await expect(
    page.getByRole("button", { name: "Roll dice", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");

  const svg = page.getByRole("region", { name: "Visual roll result" });
  const matches = svg.locator("[data-matching-links]");
  await expect(matches).toHaveCount(6);
  await expect(matches.nth(2)).toHaveAttribute(
    "data-matching-sets",
    "0:0 1:1 2:0",
  );
  await expect(matches.nth(2).locator(":scope > title")).toContainText(
    "matching set A; matching set D; matching set F",
  );

  const expectHighlighted = async (indexes: readonly number[]) => {
    for (const [index, die] of (await matches.all()).entries()) {
      await expect(die.locator(":scope > .matching-set-outline")).toHaveCSS(
        "stroke-opacity",
        indexes.includes(index) ? "1" : "0",
      );
    }
  };
  await matches
    .nth(2)
    .locator(':scope > rect[pointer-events="all"]')
    .hover(matchingHitAreaPoint);
  await expectHighlighted([0, 1, 2, 3]);
  const tab = page.getByRole("tab", { name: "Visual", exact: true });
  await tab.hover();
  await expectHighlighted([]);
  await svg.focus();
  for (let index = 0; index < 4; index++) {
    await page.keyboard.press("Tab");
  }
  await expect(matches.nth(3)).toBeFocused();
  await expectHighlighted([0, 1, 2, 3, 4, 5]);

  if (browserName === "chromium") {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations).toEqual([]);
  }
});

test.describe("SVG matching targets on touch screens", () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });

  test("tapping a matching result toggles the set highlight", async ({
    page,
    baseURL,
  }) => {
    const svg = await openMatchingTargetsExample(page, baseURL!);
    const matches = svg.locator("[data-matching-links]");
    const hitAreas = matches.locator(':scope > rect[pointer-events="all"]');
    const peerOutline = matches.nth(1).locator(".matching-set-outline");
    await expect(peerOutline).toHaveCSS("stroke-opacity", "0");
    await hitAreas.first().tap(matchingHitAreaPoint);
    await expect(matches.first()).toHaveAttribute("data-matching-active", "");
    await expect(peerOutline).toHaveCSS("stroke-opacity", "1");
    await hitAreas.nth(1).tap(matchingHitAreaPoint);
    await expect(svg.locator("[data-matching-active]")).toHaveCount(0);
    await expect(peerOutline).toHaveCSS("stroke-opacity", "0");
    await hitAreas.first().tap(matchingHitAreaPoint);
    await page.getByRole("tab", { name: "Visual", exact: true }).tap();
    await expect(peerOutline).toHaveCSS("stroke-opacity", "0");
  });
});

test("visual tab presents the stored roll with the selected presenter", async ({
  page,
}) => {
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const presenter = page.getByLabel("Presenter", { exact: true });
  const visual = page.getByRole("tab", { name: "Visual", exact: true });
  const panel = page.getByRole("tabpanel", { name: "Visual" });
  const text = page.getByRole("tab", { name: "Text", exact: true });

  await expect(presenter).toBeEnabled();
  await expect(presenter).toContainText("Text");
  await notation.fill("d6");
  await notation.press("Enter");
  await expect(panel.getByRole("status")).toHaveText(/^d6: \[[1-6]\] = [1-6]$/);
  const original = (await panel.getByRole("status").textContent())!.trim();

  await selectMenuOption(page, presenter, "SVG");
  const svg = panel.locator("svg.result-preview");
  await expect(svg).toBeVisible();
  const value = original.match(/= (\d+)$/)![1]!;
  await expect(svg.locator('g[data-die-type="standard"]')).toHaveAttribute(
    "data-value",
    value,
  );
  await expect(visual).toHaveAttribute("aria-selected", "true");

  await text.click();
  await expect(
    page.getByRole("tabpanel", { name: "Text" }).getByRole("status"),
  ).toHaveText(original);
  await visual.click();

  await selectMenuOption(page, presenter, "Text");
  await expect(svg).toHaveCount(0);
  await expect(panel.getByRole("status")).toHaveText(original);

  await selectMenuOption(page, presenter, "SVG");
  await notation.fill("d8");
  await notation.press("Enter");
  await expect(svg.locator('g[data-die-type="standard"]')).toHaveAttribute(
    "data-faces",
    "8",
  );
  await expect(visual).toHaveAttribute("aria-selected", "true");
});

test("presenter options update the existing roll and are retained independently", async ({
  page,
}) => {
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const presenter = page.getByLabel("Presenter", { exact: true });
  const options = page.getByRole("button", {
    name: "Presenter options",
    exact: true,
  });
  const reset = page.getByRole("button", {
    name: "Reset presenter options",
    exact: true,
  });
  const visual = page.getByRole("tabpanel", { name: "Visual" });
  const svg = visual.locator("svg.result-preview");
  const defaults = presenters.defaultTextPresenter;
  const appearance = new SvgPresenter().appearance;

  await notation.fill("2d6kh1");
  await notation.press("Enter");
  await expect(visual.getByRole("status")).toContainText("2d6kh1:");
  const original = await visual.getByRole("status").textContent();
  const dataTab = page.getByRole("tab", { name: "Data", exact: true });
  const code = page.getByRole("tabpanel", { name: "Data" }).locator("pre code");
  const visualTab = page.getByRole("tab", { name: "Visual", exact: true });
  await dataTab.click();
  await expect(code).toContainText('"notation": "2d6kh1"');
  const stored = JSON.parse((await code.textContent())!);
  await visualTab.click();

  const back = page.getByRole("button", {
    name: "Back to configuration",
    exact: true,
  });
  await options.click();
  await expect(back).toBeFocused();
  await expect(presenter).toBeHidden();
  const inline = page.getByRole("switch", {
    name: "Expand inline rolls",
    exact: true,
  });
  await expect(inline).toHaveAttribute(
    "aria-checked",
    String(defaults.expandInlineRolls),
  );
  await expect(
    page.getByLabel("History separator", { exact: true }),
  ).toHaveValue(defaults.separator);
  await expect(
    page
      .locator("input")
      .and(page.getByLabel("History separator", { exact: true })),
  ).toBeVisible();
  const inlineInfo = page.getByRole("button", {
    name: "About Expand inline rolls",
    exact: true,
  });
  await inlineInfo.focus();
  await expect(page.getByRole("tooltip")).toContainText(
    "Show rolls used to calculate",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toBeHidden();
  await inline.click();
  await page.getByRole("button", { name: "Flag symbols", exact: true }).click();
  const drop = page.getByLabel("Drop", { exact: true });
  await expect(drop).toHaveValue(defaults.flagSymbols.drop);
  await drop.fill("DROP");
  await expect(visual.getByRole("status")).toContainText("DROP");
  await page.getByRole("tab", { name: "Text", exact: true }).click();
  await expect(
    page.getByRole("tabpanel", { name: "Text" }).getByRole("status"),
  ).toContainText("DROP");
  await visualTab.click();

  await back.click();
  await expect(options).toBeFocused();
  await selectMenuOption(page, presenter, "SVG");
  await options.click();
  await expect(svg).toBeVisible();
  const size = page.getByLabel("Dice size", { exact: true });
  const width = page.getByLabel("Drawing width", { exact: true });
  const stroke = page.getByLabel("Stroke colour", { exact: true });
  const fill = page.getByLabel("Fill colour", { exact: true });
  const noWrap = page.getByRole("switch", {
    name: "Keep on one line",
    exact: true,
  });
  const totals = page.getByRole("switch", { name: "Totals", exact: true });
  await expect(size).toHaveValue(String(appearance.size));
  await expect(width).toHaveAttribute(
    "aria-valuenow",
    String(appearance.width),
  );
  await expect(stroke).toHaveValue(appearance.stroke);
  await expect(fill).toHaveValue(appearance.fill);
  await expect(fill).toBeDisabled();
  await page.getByRole("switch", { name: "Fill dice", exact: true }).click();
  await expect(fill).toBeEnabled();
  const picker = page.getByRole("button", {
    name: "Pick stroke colour",
    exact: true,
  });
  await stroke.fill("#236b57");
  await expect(svg).toHaveAttribute("style", /color:#236b57/);
  await picker.click();
  const popover = page.getByRole("dialog", { name: "Pick stroke colour" });
  await expect(popover).toBeVisible();
  await popover
    .locator('[data-slot="selector"]')
    .click({ position: { x: 20, y: 20 } });
  await expect(stroke).not.toHaveValue("#236b57");
  const chosenColour = await stroke.inputValue();
  await popover.getByRole("button", { name: "Done", exact: true }).click();
  await expect(popover).toBeHidden();
  await expect(picker).toBeFocused();
  await stroke.fill("invalid");
  await expect(svg).toHaveAttribute(
    "style",
    new RegExp("color:" + chosenColour, "i"),
  );
  await stroke.press("Tab");
  await expect(stroke).toHaveValue(chosenColour);
  await expect(svg.locator(".total")).toBeVisible();
  await totals.click();
  await expect(svg.locator(".total")).toHaveCount(0);
  await size.press("ArrowUp");
  await expect(
    svg.locator('g[data-die-type="standard"] > svg').first(),
  ).toHaveAttribute("width", String(appearance.size + 1));
  await noWrap.click();
  await expect(width).toBeDisabled();
  await expect(svg.locator('g[data-die-type="standard"]')).toHaveCount(2);

  await back.click();
  await expect(options).toBeFocused();
  await selectMenuOption(page, presenter, "Text");
  await options.click();
  await expect(inline).toHaveAttribute("aria-checked", "true");
  await expect(visual.getByRole("status")).toContainText("DROP");
  await reset.click();
  await expect(visual.getByRole("status")).toHaveText(original!);
  await expect(inline).toHaveAttribute(
    "aria-checked",
    String(defaults.expandInlineRolls),
  );
  await back.click();
  await expect(options).toBeFocused();
  await selectMenuOption(page, presenter, "SVG");
  await options.click();
  await expect(size).toHaveValue(String(appearance.size + 1));
  await expect(noWrap).toHaveAttribute("aria-checked", "true");
  await expect(totals).toHaveAttribute("aria-checked", "false");
  await reset.click();
  await expect(size).toHaveValue(String(appearance.size));
  await expect(width).toBeEnabled();
  await expect(svg.locator(".total")).toBeVisible();
  await dataTab.click();
  await expect
    .poll(async () => JSON.parse((await code.textContent())!))
    .toEqual(stored);
});

test("configuration reset restores all defaults without replacing the roll", async ({
  page,
}) => {
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const presenter = page.getByLabel("Presenter", { exact: true });
  const engine = page.getByLabel("Random engine", { exact: true });
  const options = page.getByRole("button", {
    name: "Presenter options",
    exact: true,
  });
  const back = page.getByRole("button", {
    name: "Back to configuration",
    exact: true,
  });
  const reset = page.getByRole("button", {
    name: "Reset configuration",
    exact: true,
  });
  const data = page.getByRole("tabpanel", { name: "Data" }).locator("pre code");
  const limits = new Roller().limits;

  await expect(reset).toBeEnabled();
  await selectMenuOption(page, engine, "Mersenne Twister");
  await page.getByLabel("Seed", { exact: true }).fill("42");
  await page.getByRole("button", { name: "Variables", exact: true }).click();
  const variables = page.getByLabel("Variables (JSON data)", { exact: true });
  await variables.fill('{"bonus":3}');
  await page.getByRole("button", { name: "Roll limits", exact: true }).click();
  const quantity = page.getByLabel("Maximum dice quantity", { exact: true });
  const iterations = page.getByLabel("Maximum iterations", { exact: true });
  const generated = page.getByLabel("Maximum generated rolls", { exact: true });
  await quantity.fill("20");
  await iterations.fill("30");
  await generated.fill("40");
  await options.click();
  await expect(back).toBeFocused();
  const separator = page.getByLabel("History separator", { exact: true });
  await separator.fill("|");
  await back.click();
  await expect(options).toBeFocused();
  await selectMenuOption(page, presenter, "SVG");
  await options.click();
  await expect(back).toBeFocused();
  const size = page.getByLabel("Dice size", { exact: true });
  await size.press("ArrowUp");
  await back.click();
  await expect(options).toBeFocused();
  await notation.fill("2d6+$bonus");
  await notation.press("Enter");
  await page.getByRole("tab", { name: "Data", exact: true }).click();
  await expect(data).toContainText('"notation": "2d6+$bonus"');
  const stored = JSON.parse((await data.textContent())!);

  await variables.fill("{");
  await notation.press("Enter");
  await expect(variables).toHaveAttribute("aria-invalid", "true");
  await reset.click();
  await expect(reset).toBeFocused();
  await expect(notation).toHaveValue("2d6+$bonus");
  await expect(presenter).toContainText("Text");
  await expect(engine).toContainText("Native Math (default)");
  await expect(page.getByLabel("Seed", { exact: true })).toBeHidden();
  await expect(variables).toHaveValue("{}");
  await expect(quantity).toHaveValue(String(limits.maxQty));
  await expect(iterations).toHaveValue(String(limits.maxIterations));
  await expect(generated).toHaveValue(String(limits.maxGeneratedRolls));
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect
    .poll(async () => JSON.parse((await data.textContent())!))
    .toEqual(stored);
  await options.click();
  await expect(back).toBeFocused();
  await expect(separator).toHaveValue(
    presenters.defaultTextPresenter.separator,
  );
  await back.click();
  await expect(options).toBeFocused();
  await selectMenuOption(page, presenter, "SVG");
  await options.click();
  await expect(back).toBeFocused();
  await expect(size).toHaveValue(String(new SvgPresenter().appearance.size));
  // The global reset also works when the presenter options view is open.
  await reset.click();
  await expect(presenter).toContainText("Text");
  await expect(data).toContainText('"notation": "2d6+$bonus"');
  await expect
    .poll(async () => JSON.parse((await data.textContent())!))
    .toEqual(stored);
});

test("mobile configuration can be reset without closing the dialog", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/playground");
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Configuration",
    exact: true,
  });
  const presenter = dialog.getByLabel("Presenter", { exact: true });
  await selectMenuOption(page, presenter, "SVG");
  await dialog
    .getByRole("button", { name: "Reset configuration", exact: true })
    .click();
  await expect(dialog).toBeVisible();
  await expect(presenter).toContainText("Text");
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("No rolls yet")).toBeVisible();
});

test("configuration fields have accessible information tooltips", async ({
  page,
}) => {
  await page.goto("/playground");
  await page.getByLabel("Random engine", { exact: true }).click();
  await page
    .getByRole("option", { name: "Mersenne Twister", exact: true })
    .click();
  await page.getByRole("button", { name: "Variables", exact: true }).click();
  await page.getByRole("button", { name: "Roll limits", exact: true }).click();

  for (const label of [
    "Presenter",
    "Random engine",
    "Seed",
    "Variables (JSON data)",
    "Maximum dice quantity",
    "Maximum iterations",
    "Maximum generated rolls",
  ]) {
    const info = page.getByRole("button", {
      name: `About ${label}`,
      exact: true,
    });
    await info.focus();
    await expect(page.getByRole("tooltip")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("tooltip")).toBeHidden();
    await expect(info).toBeFocused();
  }
  const live = page.getByRole("button", {
    name: "About immediate presenter changes",
    exact: true,
  });
  await live.focus();
  await expect(page.getByRole("tooltip")).toContainText(
    "Changes are applied immediately to existing roll results, without rerolling.",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toBeHidden();
  await expect(live).toBeFocused();
  const bounds = (await live.boundingBox())!;
  const presenter = (await page
    .getByLabel("Presenter", { exact: true })
    .boundingBox())!;
  expect(bounds.x + bounds.width).toBeCloseTo(presenter.x + presenter.width, 1);
  await expect(page.getByText("No rolls yet")).toBeVisible();
});

test("configuration accordions retain bottom padding when expanded", async ({
  page,
}) => {
  await page.goto("/playground");
  const panel = page.getByRole("region", { name: "Configuration" });

  for (const label of ["Variables", "Roll limits"]) {
    const trigger = panel.getByRole("button", { name: label, exact: true });
    await trigger.click();
    const body = panel.locator(
      `[id="${await trigger.getAttribute("aria-controls")}"] [data-slot="body"]`,
    );
    await expect(body).toBeVisible();
    const padding = await body.evaluate((element) => {
      const accordion = element.closest('[data-slot="item"]')?.parentElement;
      if (!accordion) throw new Error("Missing accordion");
      return {
        bottom: getComputedStyle(element).paddingBottom,
        side: getComputedStyle(accordion).paddingLeft,
      };
    });
    expect(parseFloat(padding.bottom)).toBeGreaterThan(0);
    expect(padding.bottom).toBe(padding.side);
  }
});

test("invalid variable data is reported without replacing the last roll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 812 });
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  await notation.fill("2+3");
  await notation.press("Enter");
  await page.getByRole("tab", { name: "Text", exact: true }).click();
  const result = page
    .getByRole("tabpanel", { name: "Text" })
    .getByRole("status");
  await expect(result).toHaveText(/^2\+3:.*= 5$/);

  await page.getByRole("button", { name: "Variables", exact: true }).click();
  const variables = page.getByRole("textbox", {
    name: "Variables (JSON data)",
    exact: true,
  });
  for (const invalid of ["{", "[]", "null", '{"bonus":"3"}']) {
    await variables.fill(invalid);
    await page.getByRole("button", { name: "Roll dice", exact: true }).click();
    await expect(variables).toHaveAttribute("aria-invalid", "true");
    await expect(notation).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("alert")).toHaveCount(2);
    await expect(
      page.getByRole("alert").filter({
        hasText: "Invalid variable data. Check the Variables section.",
      }),
    ).toBeVisible();
    await expect(result).toHaveText(/^2\+3:.*= 5$/);
  }

  await variables.fill('{"bonus":4,"active":true}');
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(notation).not.toHaveAttribute("aria-invalid", "true");
  await expect(variables).not.toHaveAttribute("aria-invalid", "true");
  await notation.fill("$bonus+$active");
  await notation.press("Enter");
  await expect(result).toHaveText(/^\$bonus\+\$active:.*= 5$/);
});

test("roll limits apply to new rolls without replacing the previous result", async ({
  page,
}) => {
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  await page.getByRole("button", { name: "Roll limits", exact: true }).click();
  const quantity = page.getByRole("textbox", {
    name: "Maximum dice quantity",
    exact: true,
  });
  const iterations = page.getByRole("textbox", {
    name: "Maximum iterations",
    exact: true,
  });
  const generated = page.getByRole("textbox", {
    name: "Maximum generated rolls",
    exact: true,
  });
  await expect(quantity).toHaveValue("999");
  await expect(iterations).toHaveValue("1000");
  await expect(generated).toHaveValue("1000000");

  await page.getByRole("tab", { name: "Data", exact: true }).click();
  const code = page.getByRole("tabpanel", { name: "Data" }).locator("pre code");
  await quantity.fill("2");
  await notation.fill("2d6");
  await notation.press("Enter");
  await expect(code).toContainText('"notation": "2d6"');
  const previous = await code.textContent();

  for (const invalid of ["3d6", "(1+2)d6"]) {
    await notation.fill(invalid);
    await notation.press("Enter");
    await expect(page.getByRole("alert")).toContainText(/Dice quantity.*2/);
    await expect(code).toHaveText(previous!);
  }

  await iterations.fill("2");
  await generated.fill("10");
  await notation.fill("d6!>=1");
  await notation.press("Enter");
  await expect(code).toContainText('"notation": "d6!>=1"');
  expect(JSON.parse((await code.textContent())!).result.rolls).toHaveLength(3);

  await iterations.fill("10");
  await generated.fill("3");
  await notation.fill("2d6!>=1");
  await notation.press("Enter");
  await expect(code).toContainText('"notation": "2d6!>=1"');
  expect(JSON.parse((await code.textContent())!).result.rolls).toHaveLength(5);
  await expect(page.getByRole("alert")).toHaveCount(0);

  await quantity.fill("4");
  await notation.fill("4d6");
  await notation.press("Enter");
  await expect(code).toContainText('"notation": "4d6"');
  expect(JSON.parse((await code.textContent())!).result.rolls).toHaveLength(4);

  await page.getByRole("button", { name: "D6", exact: true }).click();
  await expect(code).toContainText('"notation": "d6"');
  await expect(quantity).toHaveValue("4");
  await expect(iterations).toHaveValue("10");
  await expect(generated).toHaveValue("3");
});

test("invalid roll limits are reported beside the notation and settings", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 812 });
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const roll = page.getByRole("button", { name: "Roll dice", exact: true });
  await notation.fill("2+3");
  await notation.press("Enter");
  await page.getByRole("tab", { name: "Text", exact: true }).click();
  const result = page
    .getByRole("tabpanel", { name: "Text" })
    .getByRole("status");
  await expect(result).toHaveText(/^2\+3:.*= 5$/);

  await page.getByRole("button", { name: "Roll limits", exact: true }).click();
  const fields = [
    page.getByRole("textbox", { name: "Maximum dice quantity", exact: true }),
    page.getByRole("textbox", { name: "Maximum iterations", exact: true }),
    page.getByRole("textbox", { name: "Maximum generated rolls", exact: true }),
  ];
  for (const field of fields) {
    for (const invalid of ["", "0", "-1", "1.5", "9007199254740992"]) {
      await field.fill(invalid);
      await roll.click();
      await expect(field).toHaveAttribute("aria-invalid", "true");
      await expect(notation).toHaveAttribute("aria-invalid", "true");
      await expect(page.getByRole("alert")).toHaveCount(2);
      await expect(
        page.getByRole("alert").filter({
          hasText: "Invalid roll limits. Check the Roll limits section.",
        }),
      ).toBeVisible();
      await expect(result).toHaveText(/^2\+3:.*= 5$/);
    }
    await field.fill("2");
    await expect(field).not.toHaveAttribute("aria-invalid", "true");
    await expect(notation).not.toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("alert")).toHaveCount(0);
  }
  await notation.fill("3+4");
  await notation.press("Enter");
  await expect(result).toHaveText(/^3\+4:.*= 7$/);
});

test("random engines come from the registry and seed controls follow their capabilities", async ({
  page,
}) => {
  await page.goto("/playground");
  const engine = page.getByLabel("Random engine", { exact: true });
  const seed = page.getByRole("textbox", { name: "Seed", exact: true });
  const generate = page.getByRole("button", {
    name: "Generate seed",
    exact: true,
  });
  const reset = page.getByRole("button", {
    name: "Reset random sequence",
    exact: true,
  });
  const notation = page.getByLabel("Notation", { exact: true });
  const registry = new EngineRegistry();
  const labels: Record<string, string> = {
    nativeMath: "Native Math (default)",
    mersenne: "Mersenne Twister",
    xoroshiro128plus: "Xoroshiro128plus",
    crypto: "Crypto",
  };
  await expect(engine).toContainText("Native Math (default)");
  await expect(seed).toBeHidden();
  await engine.click();
  await expect(page.getByRole("option")).toHaveCount(registry.names.length);
  await page.keyboard.press("Escape");
  await waitForSelectMenuClosed(page, engine);
  await page.getByRole("tab", { name: "Data", exact: true }).click();
  const code = page.getByRole("tabpanel", { name: "Data" }).locator("pre code");
  for (const [index, name] of registry.names.entries()) {
    await selectMenuOption(page, engine, labels[name] ?? name);
    const seedable = ["mersenne", "xoroshiro128plus"].includes(name);
    for (const control of [seed, generate, reset]) {
      if (seedable) {
        await expect(control).toBeVisible();
        await expect(control).toBeEnabled();
      } else {
        await expect(control).toBeHidden();
      }
    }
    // A different notation for each engine proves a fresh roll was made.
    const expression = `${index + 2}d6`;
    await notation.fill(expression);
    await expect(notation).toHaveValue(expression);
    await notation.press("Enter");
    await expect(code).toContainText(`"notation": "${expression}"`);
    await expect(page.getByRole("alert")).toHaveCount(0);
  }
  for (const name of ["mersenne", "xoroshiro128plus"]) {
    await selectMenuOption(page, engine, labels[name]!);
    await seed.fill("-42");
    await expect(seed).toHaveValue("-42");
    const expected = new Roller({ engine: { name, seed: -42 } });
    const rollAndCheck = async (expression: string) => {
      await notation.fill(expression);
      await notation.press("Enter");
      const result = expected.roll(expression).export();
      await expect
        .poll(async () => JSON.parse((await code.textContent())!).result)
        .toEqual(result.result);
    };
    await rollAndCheck("4d20");
    await rollAndCheck("3d20");
    const limits = page.getByRole("button", {
      name: "Roll limits",
      exact: true,
    });
    if ((await limits.getAttribute("aria-expanded")) === "false") {
      await limits.click();
    }
    await page
      .getByRole("textbox", { name: "Maximum dice quantity", exact: true })
      .fill("20");
    await rollAndCheck("5d20");
    await reset.click();
    await expect(code).toContainText('"notation": "5d20"');
    const restarted = new Roller({ engine: { name, seed: -42 } });
    await notation.fill("4d20");
    await notation.press("Enter");
    const restartedRoll = restarted.roll("4d20").export();
    await expect
      .poll(async () => JSON.parse((await code.textContent())!).result)
      .toEqual(restartedRoll.result);
    await generate.click();
    const generated = Number(await seed.inputValue());
    expect(Number.isInteger(generated)).toBe(true);
    expect(generated).toBeGreaterThanOrEqual(-2147483648);
    expect(generated).toBeLessThanOrEqual(2147483647);
    await notation.fill("6d20");
    await notation.press("Enter");
    const generatedRoll = new Roller({ engine: { name, seed: generated } })
      .roll("6d20")
      .export();
    await expect
      .poll(async () => JSON.parse((await code.textContent())!).result)
      .toEqual(generatedRoll.result);
  }
});

test("automatically generated seeds are displayed and reproduce the random sequence", async ({
  page,
}) => {
  await page.goto("/playground");
  const engine = page.getByLabel("Random engine", { exact: true });
  const seed = page.getByRole("textbox", { name: "Seed", exact: true });
  const notation = page.getByLabel("Notation", { exact: true });
  await page.getByRole("tab", { name: "Data", exact: true }).click();
  const code = page.getByRole("tabpanel", { name: "Data" }).locator("pre code");
  await expect(seed).toBeHidden();

  for (const [name, label] of [
    ["mersenne", "Mersenne Twister"],
    ["xoroshiro128plus", "Xoroshiro128plus"],
  ]) {
    // Start with an empty seed before switching to each seedable engine.
    if (name === "xoroshiro128plus") {
      await seed.fill("");
      await selectMenuOption(page, engine, "Crypto");
      await expect(seed).toBeHidden();
    }
    await selectMenuOption(page, engine, label);
    await expect(seed).toHaveValue(/^-?\d+$/);
    const generated = Number(await seed.inputValue());
    expect(generated).toBeGreaterThanOrEqual(-2147483648);
    expect(generated).toBeLessThanOrEqual(2147483647);
    const reference = new Roller({ engine: { name, seed: generated } });
    for (const expression of ["4d20", "3d20"]) {
      await notation.fill(expression);
      await notation.press("Enter");
      const expected = reference.roll(expression).export();
      await expect
        .poll(async () => JSON.parse((await code.textContent())!).result)
        .toEqual(expected.result);
      await expect(seed).toHaveValue(String(generated));
    }
    // Clearing the input before rolling must not hide the seed actually used.
    await seed.fill("");
    await notation.fill("6d20");
    await notation.press("Enter");
    await expect(seed).toHaveValue(/^-?\d+$/);
    const replacement = Number(await seed.inputValue());
    const expected = new Roller({ engine: { name, seed: replacement } })
      .roll("6d20")
      .export();
    await expect
      .poll(async () => JSON.parse((await code.textContent())!).result)
      .toEqual(expected.result);
  }
});

test("invalid seeds preserve the last result and are ignored for non-seedable engines", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 812 });
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const engine = page.getByLabel("Random engine", { exact: true });
  const seed = page.getByRole("textbox", { name: "Seed", exact: true });
  await notation.fill("2+3");
  await notation.press("Enter");
  await page.getByRole("tab", { name: "Text", exact: true }).click();
  const result = page
    .getByRole("tabpanel", { name: "Text" })
    .getByRole("status");
  await expect(result).toHaveText(/^2\+3:.*= 5$/);
  await selectMenuOption(page, engine, "Mersenne Twister");
  for (const invalid of ["abc", "1.5", "2147483648", "-2147483649"]) {
    await seed.fill(invalid);
    await notation.fill("d6");
    await notation.press("Enter");
    await expect(seed).toHaveAttribute("aria-invalid", "true");
    await expect(notation).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("alert")).toHaveCount(2);
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "Invalid seed. Check the Seed field." }),
    ).toBeVisible();
    await expect(result).toHaveText(/^2\+3:.*= 5$/);
  }
  await selectMenuOption(page, engine, "Crypto");
  await expect(seed).toBeHidden();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await notation.press("Enter");
  await expect(result).toHaveText(/^d6:/);
  await selectMenuOption(page, engine, "Mersenne Twister");
  await seed.fill("");
  await notation.press("Enter");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(result).toHaveText(/^d6:/);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`seed controls collapse without leaving a gap (${reducedMotion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/playground");
    const engine = page.getByLabel("Random engine", { exact: true });
    const controls = page.locator("#playground-seed-controls");
    const seed = page.getByRole("textbox", { name: "Seed", exact: true });
    const advanced = page.getByRole("button", {
      name: "Variables",
      exact: true,
    });
    await expect(seed).toBeHidden();
    await expect
      .poll(() =>
        controls.evaluate((element) => element.getBoundingClientRect().height),
      )
      .toBe(0);
    const collapsedTop = await advanced.evaluate(
      (element) => element.getBoundingClientRect().top + window.scrollY,
    );

    await controls.evaluate((element) => {
      element.addEventListener("animationstart", (event) => {
        element.dataset.lastAnimation = (event as AnimationEvent).animationName;
      });
    });
    await selectMenuOption(page, engine, "Mersenne Twister");
    await expect(seed).toBeVisible();
    await seed.fill("42");
    await expect(seed).toHaveValue("42");
    if (reducedMotion === "no-preference") {
      await expect(controls).toHaveAttribute(
        "data-last-animation",
        "collapsible-down",
      );
    } else {
      await expect(controls).not.toHaveAttribute("data-last-animation", /.+/);
    }
    await expect
      .poll(() =>
        advanced.evaluate(
          (element) => element.getBoundingClientRect().top + window.scrollY,
        ),
      )
      .toBeGreaterThan(collapsedTop);

    await selectMenuOption(page, engine, "Crypto");
    await expect(seed).toBeHidden();
    if (reducedMotion === "no-preference") {
      await expect(controls).toHaveAttribute(
        "data-last-animation",
        "collapsible-up",
      );
    } else {
      await expect(controls).not.toHaveAttribute("data-last-animation", /.+/);
    }
    await expect
      .poll(() =>
        controls.evaluate((element) => element.getBoundingClientRect().height),
      )
      .toBe(0);
    await expect
      .poll(() =>
        advanced.evaluate(
          (element) => element.getBoundingClientRect().top + window.scrollY,
        ),
      )
      .toBeCloseTo(collapsedTop, 1);
    await selectMenuOption(page, engine, "Mersenne Twister");
    await expect(seed).toHaveValue("42");
  });
}

test("SVG map expansion updates stored results, code and share links", async ({
  page,
}) => {
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const presenter = page.getByLabel("Presenter", { exact: true });
  const visual = page.getByRole("tabpanel", { name: "Visual" });
  const svg = visual.locator("svg.result-preview");
  const dataTab = page.getByRole("tab", { name: "Data", exact: true });
  const visualTab = page.getByRole("tab", { name: "Visual", exact: true });
  const dataPanel = page.getByRole("tabpanel", { name: "Data" });
  const data = dataPanel.locator("pre code");
  const options = page.getByRole("button", {
    name: "Presenter options",
    exact: true,
  });
  const back = page.getByRole("button", { name: "Back to configuration" });
  const expand = page.getByRole("switch", {
    name: "Expand inline rolls",
    exact: true,
  });

  await notation.fill("2d6map($$value+d8)");
  await notation.press("Enter");
  await selectMenuOption(page, presenter, "SVG");
  await expect(svg.locator("[data-modifier=map]")).toHaveCount(2);
  await expect(svg.locator("g[data-die-type]")).toHaveCount(2);
  await dataTab.click();
  await expect(data).toContainText('"mapResult"');
  const stored = JSON.parse((await data.textContent())!);
  await dataPanel.getByRole("button", { name: "Concise", exact: true }).click();
  await expect(data).toContainText('"mapResult"');
  await dataPanel.getByRole("button", { name: "Full", exact: true }).click();
  await visualTab.click();

  await options.click();
  await expect(back).toBeFocused();
  await expect(expand).toHaveAttribute("aria-checked", "false");
  await expand.focus();
  await expand.press("Space");
  await expect(expand).toHaveAttribute("aria-checked", "true");
  await expect(svg.locator(".mapped-die-result")).toHaveCount(2);
  await expect(svg.locator("g[data-die-type]")).toHaveCount(4);

  await dataTab.click();
  await expect
    .poll(async () => JSON.parse((await data.textContent())!))
    .toEqual(stored);
  await page.getByRole("tab", { name: "Code", exact: true }).click();
  await expect(
    page.getByRole("tabpanel", { name: "Code" }).locator("pre code").last(),
  ).toContainText("expandInlineRolls: true");
  await visualTab.click();
  await back.click();
  await selectMenuOption(page, presenter, "Text");
  await options.click();
  await expect(expand).toHaveAttribute("aria-checked", "false");
  await back.click();
  await selectMenuOption(page, presenter, "SVG");
  await expect(svg.locator("g[data-die-type]")).toHaveCount(4);

  await page.getByRole("button", { name: "Share", exact: true }).click();
  const link = page
    .getByRole("dialog", { name: "Share Playground" })
    .getByRole("textbox", { name: "Share link" });
  await expect(link).toHaveValue(/#play=v1\./);
  const url = await link.inputValue();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "Share Playground" }),
  ).toBeHidden();
  await page.goto(url);
  // A hash-only navigation does not remount the Playground or restore its state.
  await page.reload();
  await expect(svg.locator("g[data-die-type]")).toHaveCount(4);
  await options.click();
  await expect(expand).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Reset presenter options" }).click();
  await expect(expand).toHaveAttribute("aria-checked", "false");
  await expect(svg.locator("g[data-die-type]")).toHaveCount(2);
  await dataTab.click();
  await expect
    .poll(async () => JSON.parse((await data.textContent())!))
    .toEqual(stored);
});

test("playground preserves roll descriptions", async ({ page }) => {
  await page.goto("/playground");
  const notation = page.getByLabel("Notation", { exact: true });
  const roll = page.getByRole("button", { name: "Roll dice", exact: true });
  const result = page
    .getByRole("tabpanel", { name: "Text" })
    .getByRole("status");
  const code = page.getByRole("tabpanel", { name: "Data" }).locator("pre code");
  const cases = [
    ['2d1 "Fire damage"', "Fire damage", "block"],
    ['2d1"Fire damage"', "Fire damage", "block"],
    ["2d1 /* Fire damage */", "Fire damage", "block"],
    ["2d1/* Fire damage */", "Fire damage", "block"],
    ["2d1 // Fire damage", "Fire damage", "inline"],
    ["2d1// Fire damage", "Fire damage", "inline"],
    [String.raw`2d1 "\"ice\" \\"`, '"ice" \\', "block"],
  ] as const;

  for (const [expression, text, style] of cases) {
    await notation.fill(expression);
    await roll.click();
    await page.getByRole("tab", { name: "Text", exact: true }).click();
    await expect(result).toContainText(expression);
    await expect(result).toHaveText(/= 2$/);
    await page.getByRole("tab", { name: "Data", exact: true }).click();
    await expect(code).toContainText(JSON.stringify(expression));
    const exported = JSON.parse((await code.textContent())!);
    const restored = Roll.import(exported);
    expect(restored.description).toEqual({ text, style });
    expect(restored.total).toBe(2);
  }
});

test("legacy share links retain invalid notation", async ({ page }) => {
  const expression = "2d1 [Fire damage]";
  const encoded = await encode({ notation: expression });
  await page.goto("/playground#play=" + encoded);

  const notation = page.getByLabel("Notation", { exact: true });
  await expect(notation).toHaveValue(expression);
  await page.getByRole("button", { name: "Roll dice", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(notation).toHaveValue(expression);
  await notation.fill('2d1 "Fire damage"');
  await page.getByRole("button", { name: "Roll dice", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("load matching re-rolls and roll by keyboard", async ({ page }) => {
  await page.goto("/playground");
  const button = page.getByRole("button", { name: "Examples", exact: true });
  await expect(button).toBeEnabled();
  await button.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Roll examples" });
  await expect(
    dialog.getByText("Roll examples", { exact: true }),
  ).toBeFocused();
  await dialog
    .getByRole("searchbox", { name: "Search notation examples" })
    .fill("Re-roll matching");
  await expect(
    dialog.getByRole("button", { name: /^Re-roll matching pairs/ }),
  ).toBeVisible();
  await dialog
    .getByRole("button", { name: /^Re-roll matching sets/ })
    .press("Enter");
  await expect(
    page.getByRole("button", { name: "Roll dice", exact: true }),
  ).toBeFocused();
  await expect(
    page.getByRole("textbox", { name: "Notation", exact: true }),
  ).toHaveValue("6d6r2>=1#");
  await page.keyboard.press("Enter");
  await page.getByRole("tab", { name: "Text", exact: true }).click();
  await expect(
    page.getByRole("tabpanel", { name: "Text" }).getByRole("status"),
  ).toHaveText(/^6d6r2>=1#: .* = \d+$/);
});

test("shared replacement dice retain both matching sets on keyboard focus", async ({
  page,
  baseURL,
}) => {
  const faces = [1, 1, 1, 1, 3, 5].values();
  const roll = new Roll("2d6r#2", {
    drawDie: { drawMode: "sync", callback: () => faces.next().value! },
  });
  const svg = await openSharedSvgRoll(page, baseURL!, roll);
  const dice = svg.locator('[data-matching-sets="0:0 0:1"]');
  await expect(dice).toHaveCount(2);
  await expect(dice.first().locator(":scope > title")).toContainText(
    "matching set A; matching set B",
  );
  await svg.focus();
  await page.keyboard.press("Tab");
  await expect(dice.first()).toBeFocused();
  await expect(dice.last().locator(":scope > .matching-set-outline")).toHaveCSS(
    "stroke-opacity",
    "1",
  );
});
