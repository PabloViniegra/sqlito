import { Box, Text } from "ink";
import { memo } from "react";
import type { QueryOutcome } from "../../domain/sql/QueryOutcome.ts";
import type { Theme } from "../../domain/theme/Theme.ts";
import { truncateCell } from "../../shared/utils/formatCell.ts";
import {
  formatInspectCell,
  formatInspectRow,
  inspectorInnerWidth,
} from "../../shared/utils/formatInspectorValue.ts";
import { keyedLines } from "../../shared/utils/keyedLines.ts";
import type { ResultInspectorState } from "../app/appReducer.ts";
import { OVERLAY_CHROME_LINES } from "../layout/overlayLayout.ts";
import {
  normalizeLayoutLines,
  normalizeTerminalColumns,
} from "../layout/terminalDimensions.ts";

type Props = {
  outcome: Extract<QueryOutcome, { kind: "rows" }>;
  inspector: ResultInspectorState;
  theme: Theme;
  columns: number;
  maxLines: number;
};

const CHROME_LINES = OVERLAY_CHROME_LINES.inspector;

function ResultInspectorImpl({
  outcome,
  inspector,
  theme,
  columns,
  maxLines,
}: Props) {
  const terminalWidth = normalizeTerminalColumns(columns);
  const visibleLines = normalizeLayoutLines(maxLines);
  if (visibleLines <= 0) return null;

  const rowCount = outcome.rows.length;
  const colCount = outcome.columns.length;
  const rowIndex = Math.max(0, Math.min(rowCount - 1, inspector.rowIndex));
  const colIndex = Math.max(0, Math.min(colCount - 1, inspector.colIndex));
  const row = outcome.rows[rowIndex] ?? [];
  const colName = outcome.columns[colIndex]?.name ?? "";
  const innerWidth = inspectorInnerWidth(terminalWidth);

  const cell = formatInspectCell(row[colIndex], innerWidth);
  const allLines =
    inspector.scope === "row"
      ? formatInspectRow(outcome.columns, row, innerWidth)
      : cell.lines;

  const rowPosition = `row ${rowIndex + 1}/${rowCount}${outcome.truncated === true ? "+" : ""}`;
  const headerMeta =
    inspector.scope === "row"
      ? `${rowPosition} · full row`
      : `${rowPosition} · ${colName} (${colIndex + 1}/${colCount}) · ${cell.typeLabel}`;

  if (visibleLines < CHROME_LINES + 1) {
    return (
      <Text color={theme.tokens.muted} wrap="truncate-end">
        {truncateCell(
          `INSPECT · ${headerMeta} · ${allLines[0] ?? ""}`,
          terminalWidth,
        )}
      </Text>
    );
  }

  const bodyBudget = Math.max(1, visibleLines - CHROME_LINES);
  const maxScroll = Math.max(0, allLines.length - bodyBudget);
  const scroll = Math.max(0, Math.min(inspector.scrollOffset, maxScroll));
  const visibleBody = allLines.slice(scroll, scroll + bodyBudget);
  const scrollMeta =
    allLines.length > bodyBudget
      ? ` · lines ${scroll + 1}-${scroll + visibleBody.length}/${allLines.length}`
      : "";
  const rule = "─".repeat(terminalWidth);

  return (
    <Box
      width={terminalWidth}
      height={Number.isFinite(visibleLines) ? visibleLines : undefined}
      minHeight={0}
      flexDirection="column"
      overflowX="hidden"
      overflowY="hidden"
    >
      <Box
        width={terminalWidth}
        height={1}
        overflowX="hidden"
        overflowY="hidden"
      >
        <Text color={theme.tokens.primary}>▎ </Text>
        <Text color={theme.tokens.primary} bold>
          INSPECT
        </Text>
        <Text color={theme.tokens.muted}>
          {truncateCell(
            ` · ${headerMeta}${scrollMeta}`,
            Math.max(0, terminalWidth - 9),
          )}
        </Text>
      </Box>
      <Text color={theme.tokens.border}>{rule}</Text>
      {keyedLines(visibleBody).map(({ line, key }) => (
        <Box
          key={key}
          width={terminalWidth}
          height={1}
          overflowX="hidden"
          overflowY="hidden"
        >
          <Text color={theme.tokens.dim}>
            {"  "}
            {truncateCell(line, innerWidth)}
          </Text>
        </Box>
      ))}
      <Text color={theme.tokens.border}>{rule}</Text>
      <Box
        width={terminalWidth}
        height={1}
        overflowX="hidden"
        overflowY="hidden"
      >
        <Text color={theme.tokens.muted} wrap="truncate-end">
          {truncateCell(
            `↑↓/jk row  ←→/hl col  r ${inspector.scope === "cell" ? "row" : "cell"}  PgUp/Dn scroll  Esc close`,
            terminalWidth,
          )}
        </Text>
      </Box>
    </Box>
  );
}

export const ResultInspector = memo(ResultInspectorImpl);
