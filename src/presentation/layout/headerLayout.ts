import { normalizeTerminalColumns } from "./terminalDimensions.ts";

export const HEADER_LINES = 6;
export const FULL_HEADER_MIN_COLUMNS = 50;
export const FULL_HEADER_MIN_ROWS = 25;
export const COMPACT_HEADER_LINES = 3;

export function isCompactHeader(columns: number, rows: number): boolean {
  return (
    normalizeTerminalColumns(columns) < FULL_HEADER_MIN_COLUMNS ||
    rows < FULL_HEADER_MIN_ROWS
  );
}

export function headerLines(columns: number, rows: number): number {
  if (normalizeTerminalColumns(columns) < 6) return 1;
  return isCompactHeader(columns, rows) ? COMPACT_HEADER_LINES : HEADER_LINES;
}
