import stringWidth from "string-width";
import type { Column } from "../../domain/sql/Column.ts";
import {
  formatBlob,
  formatCell,
  sanitizeText,
  truncateCell,
  withSafeNames,
} from "./formatCell.ts";
import { wrapPrompt } from "./wrapPrompt.ts";

export const INSPECTOR_HORIZONTAL_PADDING = 2;

export function inspectorInnerWidth(terminalWidth: number): number {
  return Math.max(1, terminalWidth - INSPECTOR_HORIZONTAL_PADDING);
}

export type FormattedInspectCell = {
  lines: string[];
  typeLabel: string;
  isJson: boolean;
};

function wrapText(text: string, width: number): string[] {
  const w = Math.max(1, width);
  return text
    .split("\n")
    .flatMap((seg) => wrapPrompt({ text: seg, viewportColumns: w }).rows);
}

function tryPrettyJson(raw: string): string | null {
  const trimmed = raw.trim();
  if (
    !(trimmed.startsWith("{") && trimmed.endsWith("}")) &&
    !(trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (typeof parsed === "object" && parsed !== null) {
      return JSON.stringify(parsed, null, 2);
    }
    return null;
  } catch {
    return null;
  }
}

export function formatInspectCell(
  value: unknown,
  width: number,
): FormattedInspectCell {
  const safeWidth = Math.max(1, width);
  if (value === null || value === undefined) {
    return { lines: ["NULL"], typeLabel: "null", isJson: false };
  }
  if (value instanceof Uint8Array) {
    return {
      lines: wrapText(formatBlob(value, value.length), safeWidth),
      typeLabel: "blob",
      isJson: false,
    };
  }
  if (typeof value === "string") {
    const pretty = tryPrettyJson(value);
    if (pretty !== null) {
      return {
        lines: wrapText(pretty, safeWidth),
        typeLabel: "json",
        isJson: true,
      };
    }
    return {
      lines: wrapText(sanitizeText(value, true), safeWidth),
      typeLabel: "text",
      isJson: false,
    };
  }
  if (typeof value === "number" || typeof value === "bigint") {
    return {
      lines: wrapText(String(value), safeWidth),
      typeLabel: "number",
      isJson: false,
    };
  }
  if (typeof value === "boolean") {
    return {
      lines: [String(value)],
      typeLabel: "boolean",
      isJson: false,
    };
  }
  return {
    lines: wrapText(formatCell(value), safeWidth),
    typeLabel: "value",
    isJson: false,
  };
}

export function formatInspectRow(
  rawColumns: readonly Column[],
  row: readonly unknown[],
  width: number,
): string[] {
  const columns = withSafeNames(rawColumns);
  if (columns.length === 0) return [];
  const safeWidth = Math.max(1, width);
  const longestKey = columns.reduce(
    (max, col) => Math.max(max, stringWidth(col.name)),
    0,
  );
  const keyBudget = Math.max(
    1,
    Math.min(longestKey, Math.floor(safeWidth / 3)),
  );
  const divider = safeWidth >= keyBudget + 4 ? " | " : "|";
  const valueWidth = Math.max(1, safeWidth - keyBudget - stringWidth(divider));
  const lines: string[] = [];

  for (let i = 0; i < columns.length; i++) {
    const key = truncateCell(columns[i]!.name, keyBudget);
    const paddedKey =
      key + " ".repeat(Math.max(0, keyBudget - stringWidth(key)));
    const cell = formatInspectCell(row[i], valueWidth);
    const continuation = " ".repeat(keyBudget) + divider;
    for (let j = 0; j < cell.lines.length; j++) {
      const line =
        j === 0
          ? paddedKey + divider + cell.lines[j]!
          : continuation + cell.lines[j]!;
      lines.push(truncateCell(line, safeWidth));
    }
  }
  return lines;
}
