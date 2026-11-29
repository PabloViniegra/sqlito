import stringWidth from "string-width";
import type { Column } from "../../domain/sql/Column.ts";
import { formatCell } from "./formatCell.ts";

export const MIN_COL_WIDTH = 4;

/**
 * Distributes a pure content budget (no borders, padding or gaps — the
 * caller owns all chrome) across columns.
 */
export function computeColumnWidths(
  columns: readonly Column[],
  rows: readonly unknown[][],
  contentBudget: number,
): number[] {
  if (columns.length === 0) return [];

  const desired = columns.map((col, i) => {
    const headerWidth = stringWidth(col.name);
    let valueWidth = 0;
    for (const row of rows) {
      const w = stringWidth(formatCell(row[i]));
      if (w > valueWidth) valueWidth = w;
    }
    return Math.max(headerWidth, valueWidth);
  });

  const available = Math.max(columns.length, contentBudget);
  const sumDesired = desired.reduce((a, b) => a + b, 0);
  if (sumDesired <= available) return desired;

  // max-min fair share: narrow columns keep their full width and only the
  // columns wider than an equal split compete for what is left
  const widths = new Array<number>(columns.length).fill(0);
  const order = [...desired.keys()].sort(
    (a, b) => desired[a]! - desired[b]! || b - a,
  );
  let remaining = available;
  order.forEach((col, rank) => {
    const share = Math.floor(remaining / (order.length - rank));
    widths[col] = Math.min(desired[col]!, share);
    remaining -= widths[col]!;
  });
  for (const col of [...order].reverse()) {
    if (remaining <= 0) break;
    const grow = Math.min(remaining, desired[col]! - widths[col]!);
    widths[col]! += grow;
    remaining -= grow;
  }

  return widths;
}
