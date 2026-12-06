import assert from "node:assert/strict";
import { test } from "node:test";
import { formatRollStatistic } from "../../app/utils/format-roll-statistic.ts";

test("rounds statistics to at most four decimal places", () => {
  assert.equal(formatRollStatistic(13.6666666666667, "en-GB"), "13.6667");
  assert.equal(formatRollStatistic(-2.56789, "en-GB"), "-2.5679");
  assert.equal(formatRollStatistic(0.29999999999999993, "en-GB"), "0.3");
  assert.equal(formatRollStatistic(3.5, "en-GB"), "3.5");
  assert.equal(formatRollStatistic(7, "en-GB"), "7");
  assert.equal(formatRollStatistic(0, "en-GB"), "0");
  assert.equal(formatRollStatistic(0.000049, "en-GB"), "0");
});

test("uses locale-specific number separators and the default locale", () => {
  assert.equal(formatRollStatistic(1234.56789, "en-GB"), "1,234.5679");
  assert.equal(formatRollStatistic(1234.56789, "de-DE"), "1.234,5679");
  assert.equal(
    formatRollStatistic(1234.56789),
    (1234.56789).toLocaleString(undefined, { maximumFractionDigits: 4 }),
  );
});

test("distinguishes unavailable statistics from an absent roll", () => {
  assert.equal(formatRollStatistic(null), "N/A");
  assert.equal(formatRollStatistic(undefined), "—");
});
