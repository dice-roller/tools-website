import type { Page } from "@playwright/test";

export async function loadLegacyExample(page: Page) {
  await page.getByRole("button", { name: "Load example" }).click();
  await page.getByRole("menuitem", { name: "Legacy roll (v5)" }).click();
}
