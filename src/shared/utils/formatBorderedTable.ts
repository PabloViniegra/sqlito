import stringWidth from "string-width";
import type { Column } from "../../domain/sql/Column.ts";
import { formatCell, truncateCell, withSafeNames } from "./formatCell.ts";
import { computeColumnWidths, MIN_COL_WIDTH } from "./measureColumn.ts";

const CELL_PADDING = 1;

export type ColumnWindow = {
  visibleStart: number;
  visibleEnd: number;
  visibleCount: number;
  hiddenLeft: number;
  hiddenRight: number;
  hiddenColumns: number;
  maxColumnOffset: number;
};

export type BorderedTable = {
  lines: string[];
  /** rendered padded cell strings per visible row, immune to literal '|' in values */
  rowCells: string[][];
  rowNulls: boolean[][];
  hiddenColumns: number;
  hiddenLeft: number;
  hiddenRight: number;
  visibleStart: number;
  visibleEnd: number;
  maxColumnOffset: number;
};

// rendered line width = sum(widths) + chrome: cols+1 pipes and 2 padding spaces per col
const chromeWidth = (cols: number): number => 3 * cols + 1;

export function computeVisibleColumnWindow(
  columnCount: number,
  terminalWidth: number = 80,
  columnOffset: number = 0,
): ColumnWindow {
  if (columnCount <= 0) {
    return {
      visibleStart: 0,
      visibleEnd: 0,
      visibleCount: 0,
      hiddenLeft: 0,
      hiddenRight: 0,
      hiddenColumns: 0,
      maxColumnOffset: 0,
    };
  }
  // only render the columns that fit at MIN_COL_WIDTH; the rest are reported, not squeezed to 0
  const maxFit = Math.floor((terminalWidth - 1) / (MIN_COL_WIDTH + 3));
  const visibleCount = Math.max(1, Math.min(columnCount, maxFit));
  const maxColumnOffset = Math.max(0, columnCount - visibleCount);
  const visibleStart = Math.max(
    0,
    Math.min(Math.trunc(columnOffset), maxColumnOffset),
  );
  const visibleEnd = visibleStart + visibleCount;
  const hiddenLeft = visibleStart;
  const hiddenRight = columnCount - visibleEnd;
  return {
    visibleStart,
    visibleEnd,
    visibleCount,
    hiddenLeft,
    hiddenRight,
    hiddenColumns: hiddenLeft + hiddenRight,
    maxColumnOffset,
  };
}

export function formatBorderedTable(
  rawColumns: readonly Column[],
  rows: readonly unknown[][],
  terminalWidth: number = 80,
  columnOffset: number = 0,
): BorderedTable {
  const columns = withSafeNames(rawColumns);
  if (columns.length === 0) {
    return {
      lines: [],
      rowCells: [],
      rowNulls: [],
      hiddenColumns: 0,
      hiddenLeft: 0,
      hiddenRight: 0,
      visibleStart: 0,
      visibleEnd: 0,
      maxColumnOffset: 0,
    };
  }

  const win = computeVisibleColumnWindow(
    columns.length,
    terminalWidth,
    columnOffset,
  );
  const visibleColumns = columns.slice(win.visibleStart, win.visibleEnd);
  const visibleRows =
    win.hiddenColumns > 0
      ? rows.map((row) => row.slice(win.visibleStart, win.visibleEnd))
      : rows;

  const contentBudget = Math.max(
    1,
    terminalWidth - chromeWidth(win.visibleCount),
  );
  const widths = computeColumnWidths(
    visibleColumns,
    visibleRows,
    contentBudget,
  );

  const renderCell = (text: string, width: number): string =>
    " ".repeat(CELL_PADDING) +
    padVisible(truncateCell(text, width), width) +
    " ".repeat(CELL_PADDING);

  const border =
    "+" + widths.map((w) => "-".repeat(w + CELL_PADDING * 2)).join("+") + "+";

  const headerRow =
    "|" +
    visibleColumns.map((c, i) => renderCell(c.name, widths[i]!)).join("|") +
    "|";

  const rowCells = visibleRows.map((row) =>
    row.map((cell, i) => renderCell(formatCell(cell), widths[i]!)),
  );
  const rowNulls = visibleRows.map((row) =>
    row.map((cell) => cell === null || cell === undefined),
  );
  const bodyRows = rowCells.map((cells) => "|" + cells.join("|") + "|");

  return {
    lines: [border, headerRow, border, ...bodyRows, border],
    rowCells,
    rowNulls,
    hiddenColumns: win.hiddenColumns,
    hiddenLeft: win.hiddenLeft,
    hiddenRight: win.hiddenRight,
    visibleStart: win.visibleStart,
    visibleEnd: win.visibleEnd,
    maxColumnOffset: win.maxColumnOffset,
  };
}

function padVisible(text: string, width: number): string {
  const padding = Math.max(0, width - stringWidth(text));
  return text + " ".repeat(padding);
}
