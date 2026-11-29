import stringWidth from "string-width";
import type { Column } from "../../domain/sql/Column.ts";
import type { ViewMode } from "../../domain/view/ViewMode.ts";
import {
  computeVisibleColumnWindow,
  formatBorderedTable,
  type BorderedTable,
} from "./formatBorderedTable.ts";
import { blobHex } from "../../domain/sql/blobHex.ts";
import { formatCell, truncateCell, withSafeNames } from "./formatCell.ts";
import { computeColumnWidths } from "./measureColumn.ts";
import { wrapPrompt } from "./wrapPrompt.ts";

export type FormattedRowsResult = {
  mode: ViewMode;
  lines: string[];
  hiddenColumns: number;
  hiddenLeft: number;
  hiddenRight: number;
  visibleStart: number;
  visibleEnd: number;
  maxColumnOffset: number;
  /** present only for table mode, used for cell highlighting */
  table: BorderedTable | null;
};

export function formatRowsForMode(
  columns: readonly Column[],
  rows: readonly unknown[][],
  mode: ViewMode,
  terminalWidth: number = 80,
  columnOffset: number = 0,
): FormattedRowsResult {
  switch (mode) {
    case "table": {
      const table = formatBorderedTable(
        columns,
        rows,
        terminalWidth,
        columnOffset,
      );
      return {
        mode,
        lines: table.lines,
        hiddenColumns: table.hiddenColumns,
        hiddenLeft: table.hiddenLeft,
        hiddenRight: table.hiddenRight,
        visibleStart: table.visibleStart,
        visibleEnd: table.visibleEnd,
        maxColumnOffset: table.maxColumnOffset,
        table,
      };
    }
    case "vertical":
      return {
        mode,
        lines: formatVerticalRows(columns, rows, terminalWidth),
        hiddenColumns: 0,
        hiddenLeft: 0,
        hiddenRight: 0,
        visibleStart: 0,
        visibleEnd: columns.length,
        maxColumnOffset: 0,
        table: null,
      };
    case "json":
      return {
        mode,
        lines: formatJsonRows(columns, rows, terminalWidth),
        hiddenColumns: 0,
        hiddenLeft: 0,
        hiddenRight: 0,
        visibleStart: 0,
        visibleEnd: columns.length,
        maxColumnOffset: 0,
        table: null,
      };
    case "jsonl":
      return {
        mode,
        lines: formatJsonlRows(columns, rows, terminalWidth),
        hiddenColumns: 0,
        hiddenLeft: 0,
        hiddenRight: 0,
        visibleStart: 0,
        visibleEnd: columns.length,
        maxColumnOffset: 0,
        table: null,
      };
    case "markdown":
      return formatMarkdownRows(columns, rows, terminalWidth, columnOffset);
  }
}

type JsonValue = string | number | boolean | null | object;

// SAFETY: Node >=22 ships JSON.rawJSON (engines field); lib.d.ts lacks it. JSON has
// no literal for these, so they would otherwise become strings or null
const { rawJSON } = JSON as JSON & { rawJSON: (text: string) => object };

function rowToObject(
  columns: readonly Column[],
  row: readonly unknown[],
): Record<string, JsonValue> {
  const record: Record<string, JsonValue> = {};
  const counts = new Map<string, number>();
  for (let i = 0; i < columns.length; i++) {
    const base = columns[i]!.name;
    const seen = (counts.get(base) ?? 0) + 1;
    counts.set(base, seen);
    const key = seen === 1 ? base : `${base}_${seen}`;
    record[key] = normalizeJsonValue(row[i]);
  }
  return record;
}

function normalizeJsonValue(value: unknown): JsonValue {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" && !Number.isFinite(value)) {
    return rawJSON(value > 0 ? "1e999" : "-1e999");
  }
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (typeof value === "bigint") return rawJSON(value.toString());
  if (value instanceof Uint8Array) return { $blob: blobHex(value) };
  return formatCell(value);
}

function wrapToWidth(text: string, width: number): string[] {
  const w = Math.max(1, width);
  return text
    .split("\n")
    .flatMap((seg) => wrapPrompt({ text: seg, viewportColumns: w }).rows);
}

function formatVerticalRows(
  rawColumns: readonly Column[],
  rows: readonly unknown[][],
  terminalWidth: number,
): string[] {
  const columns = withSafeNames(rawColumns);
  if (columns.length === 0 || rows.length === 0) return [];
  const width = Math.max(1, terminalWidth);
  const longestKey = columns.reduce(
    (max, col) => Math.max(max, stringWidth(col.name)),
    0,
  );
  const maxKeyBudget = Math.max(1, Math.min(longestKey, Math.floor(width / 3)));
  const sep = " | ";
  const sepWidth = width >= maxKeyBudget + 4 ? stringWidth(sep) : 1;
  const valueWidth = Math.max(1, width - maxKeyBudget - sepWidth);
  const lines: string[] = [];

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]!;
    const headerPrefix = `-[ RECORD ${r + 1} ]`;
    const dashCount = Math.max(0, width - stringWidth(headerPrefix));
    lines.push(truncateCell(headerPrefix + "-".repeat(dashCount), width));

    for (let c = 0; c < columns.length; c++) {
      const colName = truncateCell(columns[c]!.name, maxKeyBudget);
      const paddedKey =
        colName + " ".repeat(Math.max(0, maxKeyBudget - stringWidth(colName)));
      const rawValue = formatCell(row[c]);
      const wrapped = wrapToWidth(rawValue, valueWidth);
      const divider = width >= maxKeyBudget + 4 ? sep : "|";
      const continuationPrefix = " ".repeat(maxKeyBudget) + divider;
      for (let i = 0; i < wrapped.length; i++) {
        const line =
          i === 0
            ? paddedKey + divider + wrapped[i]!
            : continuationPrefix + wrapped[i]!;
        lines.push(truncateCell(line, width));
      }
    }
  }
  return lines;
}

function formatJsonRows(
  columns: readonly Column[],
  rows: readonly unknown[][],
  terminalWidth: number,
): string[] {
  const records = rows.map((row) => rowToObject(columns, row));
  const json = JSON.stringify(records, null, 2);
  return wrapToWidth(json, terminalWidth);
}

function formatJsonlRows(
  columns: readonly Column[],
  rows: readonly unknown[][],
  terminalWidth: number,
): string[] {
  const width = Math.max(1, terminalWidth);
  return rows.map((row) =>
    truncateCell(JSON.stringify(rowToObject(columns, row)), width),
  );
}

function escapeMarkdownCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, "\\n");
}

function formatMarkdownRows(
  rawColumns: readonly Column[],
  rows: readonly unknown[][],
  terminalWidth: number,
  columnOffset: number,
): FormattedRowsResult {
  const columns = withSafeNames(rawColumns);
  if (columns.length === 0) {
    return {
      mode: "markdown",
      lines: [],
      hiddenColumns: 0,
      hiddenLeft: 0,
      hiddenRight: 0,
      visibleStart: 0,
      visibleEnd: 0,
      maxColumnOffset: 0,
      table: null,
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
  const chrome = 3 * win.visibleCount + 1;
  const contentBudget = Math.max(1, terminalWidth - chrome);
  const widths = computeColumnWidths(
    visibleColumns,
    visibleRows,
    contentBudget,
  ).map((w) => Math.max(3, w));

  const renderCell = (text: string, width: number): string => {
    const truncated = truncateCell(escapeMarkdownCell(text), width);
    const pad = Math.max(0, width - stringWidth(truncated));
    return ` ${truncated}${" ".repeat(pad)} `;
  };

  const header =
    "|" +
    visibleColumns.map((c, i) => renderCell(c.name, widths[i]!)).join("|") +
    "|";
  const divider =
    "|" + widths.map((w) => ` ${"-".repeat(Math.max(3, w))} `).join("|") + "|";
  const body = visibleRows.map(
    (row) =>
      "|" +
      row.map((cell, i) => renderCell(formatCell(cell), widths[i]!)).join("|") +
      "|",
  );

  return {
    mode: "markdown",
    lines: [header, divider, ...body].map((l) =>
      truncateCell(l, terminalWidth),
    ),
    hiddenColumns: win.hiddenColumns,
    hiddenLeft: win.hiddenLeft,
    hiddenRight: win.hiddenRight,
    visibleStart: win.visibleStart,
    visibleEnd: win.visibleEnd,
    maxColumnOffset: win.maxColumnOffset,
    table: null,
  };
}
