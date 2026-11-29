import { Box, Text } from "ink";
import { memo } from "react";
import stringWidth from "string-width";
import type { QueryOutcome } from "../../domain/sql/QueryOutcome.ts";
import { outcomeTag, type OutcomeTag } from "../../domain/sql/outcomeTag.ts";
import { firstKeyword } from "../../domain/sql/stripSqlComments.ts";
import { plural } from "../../shared/utils/plural.ts";
import type { Theme } from "../../domain/theme/Theme.ts";
import {
  DEFAULT_VIEW_MODE,
  type ViewMode,
} from "../../domain/view/ViewMode.ts";
import { truncateCell } from "../../shared/utils/formatCell.ts";
import {
  formatRowsForMode,
  type FormattedRowsResult,
} from "../../shared/utils/formatResultsMode.ts";
import {
  normalizeLayoutLines,
  normalizeTerminalColumns,
} from "../layout/terminalDimensions.ts";
import { buildCard, type SelectedCell } from "./ResultsTable/card.tsx";

type Props = {
  outcome: QueryOutcome;
  sql: string;
  theme: Theme;
  columns: number;
  /** hard cap on rendered lines; the body clamps itself to honor it */
  maxLines?: number;
  /** compact renders only the one-line header */
  variant?: "full" | "compact";
  viewMode?: ViewMode;
  columnOffset?: number;
  selectedRowIndex?: number | null;
  selectedColIndex?: number | null;
};

// full-card chrome outside the body: header line + two rules
const CARD_CHROME = 3;
const MIN_FULL_CARD_LINES = 4;

function ResultsTableImpl({
  outcome,
  sql,
  theme,
  columns: terminalWidth,
  maxLines,
  variant = "full",
  viewMode = DEFAULT_VIEW_MODE,
  columnOffset = 0,
  selectedRowIndex = null,
  selectedColIndex = null,
}: Props) {
  const selectedCell: SelectedCell | null =
    selectedRowIndex !== null && selectedColIndex !== null
      ? { rowIndex: selectedRowIndex, colIndex: selectedColIndex }
      : null;
  terminalWidth = normalizeTerminalColumns(terminalWidth);
  const tag = outcomeTag(outcome);
  const kind = classify(sql, outcome);
  const formatted =
    outcome.kind === "rows"
      ? formatRowsForMode(
          outcome.columns,
          outcome.rows,
          viewMode,
          terminalWidth,
          columnOffset,
        )
      : null;
  const metadata = formatMetadata(outcome, formatted, viewMode);
  const keyword = tag === "ERROR" || tag === "PLAN" ? null : kind;
  const sqlLabel = truncateCell(
    sql,
    sqlBudget(terminalWidth, tag, keyword, metadata),
  );

  const header = (
    <Box width={terminalWidth} height={1} overflowX="hidden" overflowY="hidden">
      <Text color={theme.tokens.primary}>▎ </Text>
      <Text color={tagColor(theme, tag)}>{tag}</Text>
      {keyword === null ? null : (
        <Text color={theme.tokens.primary}> {keyword}</Text>
      )}
      <Text color={theme.tokens.muted}> · {metadata}</Text>
      {sqlLabel === "" ? null : (
        <Text color={theme.tokens.dim}> · {sqlLabel}</Text>
      )}
    </Box>
  );

  const budget =
    maxLines === undefined
      ? Number.POSITIVE_INFINITY
      : normalizeLayoutLines(maxLines);
  if (variant === "compact" || budget < MIN_FULL_CARD_LINES) {
    return capped(header, terminalWidth, budget, maxLines !== undefined);
  }

  const rule = "─".repeat(terminalWidth);
  const card = buildCard(
    outcome,
    terminalWidth,
    theme,
    formatted,
    budget - CARD_CHROME,
    kind,
    selectedCell,
  );

  const cardView = (
    <Box flexDirection="column">
      {header}
      <Text color={theme.tokens.border}>{rule}</Text>
      {card.body}
      {card.footer === null ? null : (
        <Box>
          <Text color={card.footer.color}>▎ </Text>
          <Text color={card.footer.color}>{card.footer.text}</Text>
        </Box>
      )}
      <Text color={theme.tokens.border}>{rule}</Text>
    </Box>
  );
  return capped(cardView, terminalWidth, budget, maxLines !== undefined);
}

function formatMetadata(
  outcome: QueryOutcome,
  formatted: FormattedRowsResult | null,
  viewMode: ViewMode,
): string {
  const base = metadataFor(outcome);
  if (outcome.kind !== "rows" || formatted === null) return base;
  const parts = [base];
  if (viewMode !== "table") parts.push(viewMode);
  if (formatted.hiddenLeft > 0) {
    parts.push(
      `cols ${formatted.visibleStart + 1}-${formatted.visibleEnd}/${outcome.columns.length}`,
    );
  } else if (formatted.hiddenColumns > 0) {
    parts.push(`+${formatted.hiddenColumns} more cols`);
  }
  return parts.join(" · ");
}

function capped(
  content: React.ReactElement,
  terminalWidth: number,
  lines: number,
  shouldCap: boolean,
): React.ReactElement {
  if (!shouldCap || !Number.isFinite(lines)) return content;
  return (
    <Box
      width={terminalWidth}
      height={lines}
      minHeight={0}
      overflowX="hidden"
      overflowY="hidden"
    >
      {content}
    </Box>
  );
}

function tagColor(theme: Theme, tag: OutcomeTag): string {
  switch (tag) {
    case "READ":
      return theme.tokens.success;
    case "WRITE":
      return theme.tokens.writes;
    case "DDL":
    case "TX":
      return theme.tokens.success;
    case "ERROR":
      return theme.tokens.error;
    case "PLAN":
      return theme.tokens.primary;
  }
}

function sqlBudget(
  terminalWidth: number,
  tag: OutcomeTag,
  keyword: string | null,
  metadata: string,
): number {
  const fixedBeforeSql = `▎ ${tag}${keyword === null ? "" : ` ${keyword}`} · ${metadata} · `;
  return Math.max(0, terminalWidth - stringWidth(fixedBeforeSql));
}

function classify(sql: string, outcome: QueryOutcome): string {
  if (outcome.kind === "error") return "ERROR";
  if (outcome.kind === "plan") return "PLAN";
  const trimmed = sql.trim();
  if (trimmed.startsWith(".")) {
    return trimmed.split(/\s+/)[0]!.slice(1).toUpperCase() || "COMMAND";
  }
  return firstKeyword(trimmed) ?? "QUERY";
}

function metadataFor(outcome: QueryOutcome): string {
  switch (outcome.kind) {
    case "rows":
      if (outcome.totalRows !== undefined) {
        return `${outcome.rows.length} of ${plural(outcome.totalRows, "row")}`;
      }
      if (outcome.truncated === true) return `${outcome.rows.length}+ rows`;
      return plural(outcome.rows.length, "row");
    case "affected":
      return `${plural(outcome.changes, "row")} affected`;
    case "side-effect":
      return "side effect";
    case "transaction":
      return "transaction";
    case "plan":
      return `${outcome.nodes.length} node${outcome.nodes.length === 1 ? "" : "s"}`;
    case "error":
      return outcome.cancelled === true ? "cancelled" : "failed";
  }
}

export const ResultsTable = memo(ResultsTableImpl);
