export function formatRollStatistic(
  value: number | null | undefined,
  locale?: string,
): string {
  if (value === null) {
    return "N/A";
  }

  if (value === undefined) {
    return "—";
  }

  return value.toLocaleString(locale, { maximumFractionDigits: 4 });
}
