import { Text } from "ink";
import type { ReactNode } from "react";
import type { QueryOutcome } from "../../../domain/sql/QueryOutcome.ts";
import type { Theme } from "../../../domain/theme/Theme.ts";
import type { FormattedRowsResult } from "../../../shared/utils/formatResultsMode.ts";
import { keyedLines } from "../../../shared/utils/keyedLines.ts";
import type { CardContent, SelectedCell } from "./card.tsx";

export function buildRowsCard(
  outcome: Extract<QueryOutcome, { kind: "rows" }>,
  formatted: FormattedRowsResult | null,
  bodyBudget: number,
  keyword: string,
  theme: Theme,
  selectedCell: SelectedCell | null,
): CardContent {
  const lines = formatted === null ? [] : formatted.lines;
  const capped = outcome.truncated === true ? " · capped, rest not loaded" : "";
  const baseFooter =
    outcome.writes === true
      ? `✓ ${keyword} OK · ${outcome.rows.length} rows returned`
      : outcome.rows.length > 0
        ? "OK"
        : null;
  const okFooter = baseFooter === null ? null : baseFooter + capped;
  const needed = lines.length + (okFooter === null ? 0 : 1);

  if (formatted !== null && formatted.mode !== "table") {
    if (needed <= bodyBudget) {
      return {
        body: renderPlainModeLines(lines, formatted.mode, theme),
        footer:
          okFooter === null
            ? null
            : { text: okFooter, color: theme.tokens.success },
      };
    }
    const shown = Math.max(0, bodyBudget - 1);
    const hidden = lines.length - shown;
    return {
      body: renderPlainModeLines(lines.slice(0, shown), formatted.mode, theme),
      footer: {
        text:
          (hidden > 0
            ? `… +${hidden} more lines (${outcome.rows.length} rows)`
            : `${outcome.rows.length} rows`) + capped,
        color: theme.tokens.dim,
      },
    };
  }

  const table = formatted?.table ?? null;
  if (needed <= bodyBudget) {
    return {
      body: renderTableLines(
        lines,
        theme,
        0,
        selectedCell,
        table?.visibleStart ?? 0,
        table?.rowCells ?? [],
        table?.rowNulls ?? [],
      ),
      footer:
        okFooter === null
          ? null
          : { text: okFooter, color: theme.tokens.success },
    };
  }
  // clamp: table frame is 4 lines, plus one truncation footer
  const shownRows = Math.max(0, bodyBudget - 5);
  const maxStart = Math.max(0, outcome.rows.length - shownRows);
  const rowStart =
    selectedCell === null || shownRows === 0
      ? 0
      : Math.max(0, Math.min(selectedCell.rowIndex - shownRows + 1, maxStart));
  const hiddenRows = outcome.rows.length - shownRows;
  const clamped =
    bodyBudget >= 5
      ? [
          ...lines.slice(0, 3),
          ...lines.slice(3 + rowStart, 3 + rowStart + shownRows),
          lines[lines.length - 1]!,
        ]
      : [];
  return {
    body: renderTableLines(
      clamped,
      theme,
      rowStart,
      selectedCell,
      table?.visibleStart ?? 0,
      table?.rowCells ?? [],
      table?.rowNulls ?? [],
    ),
    footer: {
      text:
        (hiddenRows > 0
          ? `… +${hiddenRows} more rows (${outcome.rows.length} ${outcome.truncated === true ? "loaded" : "total"})`
          : `${outcome.rows.length} rows`) + capped,
      color: theme.tokens.dim,
    },
  };
}

function renderTableLines(
  lines: readonly string[],
  theme: Theme,
  rowStart: number,
  selectedCell: SelectedCell | null,
  visibleColStart: number,
  rowCells: readonly (readonly string[])[],
  rowNulls: readonly (readonly boolean[])[],
): ReactNode {
  const last = lines.length - 1;
  return keyedLines(lines).map(({ line, key }, i) => {
    const isHeader = i === 1;
    const isBorder = i === 0 || i === 2 || i === last;
    const dataRowIndex = i >= 3 && i < last ? rowStart + (i - 3) : -1;
    const isSelectedRow =
      selectedCell !== null && dataRowIndex === selectedCell.rowIndex;

    if (isSelectedRow) {
      const targetCol = selectedCell.colIndex - visibleColStart;
      const cells = rowCells[dataRowIndex];
      if (cells !== undefined && targetCol >= 0 && targetCol < cells.length) {
        const before =
          targetCol === 0 ? "|" : `|${cells.slice(0, targetCol).join("|")}|`;
        const after =
          targetCol === cells.length - 1
            ? "|"
            : `|${cells.slice(targetCol + 1).join("|")}|`;
        return (
          <Text key={key} color={theme.tokens.primary} bold>
            {before}
            <Text color={theme.tokens.primary} bold inverse>
              {cells[targetCol]}
            </Text>
            {after}
          </Text>
        );
      }
      return (
        <Text key={key} color={theme.tokens.primary} bold>
          {line}
        </Text>
      );
    }

    const cells = rowCells[dataRowIndex];
    const nulls = rowNulls[dataRowIndex];
    if (cells !== undefined && nulls?.includes(true) === true) {
      return (
        <Text key={key} color={theme.tokens.dim}>
          {"|"}
          {cells.map((cell, c) => (
            // oxlint-disable-next-line react/no-array-index-key
            <Text key={c}>
              {nulls[c] === true ? (
                <Text color={theme.tokens.muted} italic>
                  {cell}
                </Text>
              ) : (
                cell
              )}
              {"|"}
            </Text>
          ))}
        </Text>
      );
    }

    return (
      <Text
        key={key}
        color={
          isHeader
            ? theme.tokens.primary
            : isBorder
              ? theme.tokens.border
              : theme.tokens.dim
        }
        bold={isHeader}
      >
        {line}
      </Text>
    );
  });
}

function renderPlainModeLines(
  lines: readonly string[],
  mode: FormattedRowsResult["mode"],
  theme: Theme,
): ReactNode {
  return keyedLines(lines).map(({ line, key }, i) => {
    const isRecordHeader = mode === "vertical" && line.startsWith("-[ RECORD ");
    const isMarkdownHeader = mode === "markdown" && i === 0;
    const isMarkdownDivider = mode === "markdown" && i === 1;
    return (
      <Text
        key={key}
        color={
          isRecordHeader || isMarkdownHeader
            ? theme.tokens.primary
            : isMarkdownDivider
              ? theme.tokens.border
              : theme.tokens.dim
        }
        bold={isRecordHeader || isMarkdownHeader}
      >
        {line}
      </Text>
    );
  });
}
