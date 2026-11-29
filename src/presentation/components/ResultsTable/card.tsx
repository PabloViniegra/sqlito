import { plural } from "../../../shared/utils/plural.ts";
import { Box, Text } from "ink";
import type { ReactNode } from "react";
import type { QueryOutcome } from "../../../domain/sql/QueryOutcome.ts";
import type { Theme } from "../../../domain/theme/Theme.ts";
import { truncateCell } from "../../../shared/utils/formatCell.ts";
import { formatPlanTree } from "../../../shared/utils/formatPlanTree.ts";
import type { FormattedRowsResult } from "../../../shared/utils/formatResultsMode.ts";
import { keyedLines } from "../../../shared/utils/keyedLines.ts";
import { wrapPrompt } from "../../../shared/utils/wrapPrompt.ts";
import { buildRowsCard } from "./rowsCard.tsx";

export type SelectedCell = {
  rowIndex: number;
  colIndex: number;
};

export type CardContent = {
  body: ReactNode;
  footer: { text: string; color: string } | null;
};

export function buildCard(
  outcome: QueryOutcome,
  terminalWidth: number,
  theme: Theme,
  formatted: FormattedRowsResult | null,
  bodyBudget: number,
  keyword: string,
  selectedCell: SelectedCell | null = null,
): CardContent {
  switch (outcome.kind) {
    case "rows":
      return buildRowsCard(
        outcome,
        formatted,
        bodyBudget,
        keyword,
        theme,
        selectedCell,
      );
    case "affected":
      return buildAffectedCard(outcome, keyword, theme);
    case "side-effect":
    case "transaction":
      return buildSideEffectCard(bodyBudget, theme);
    case "plan":
      return buildPlanCard(outcome, terminalWidth, bodyBudget, theme);
    case "error":
      return buildErrorCard(outcome, terminalWidth, bodyBudget, theme);
  }
}

function buildAffectedCard(
  outcome: Extract<QueryOutcome, { kind: "affected" }>,
  keyword: string,
  theme: Theme,
): CardContent {
  // lastInsertRowid is connection-level state in SQLite: stale (and
  // misleading) for anything that isn't an actual insert
  const inserts = keyword === "INSERT" || keyword === "REPLACE";
  const rowid =
    inserts && Number(outcome.lastInsertRowid) > 0
      ? ` · rowid ${outcome.lastInsertRowid.toString()}`
      : "";
  return {
    body: (
      <Text>
        <Text color={theme.tokens.success}>✓ {keyword} OK · </Text>
        <Text color={theme.tokens.writes} bold>
          {outcome.changes === 0
            ? "0 rows matched"
            : plural(outcome.changes, "row")}
        </Text>
        {rowid === "" ? null : (
          <Text color={theme.tokens.success}>{rowid}</Text>
        )}
      </Text>
    ),
    footer: null,
  };
}

function buildSideEffectCard(bodyBudget: number, theme: Theme): CardContent {
  return {
    body:
      bodyBudget >= 2 ? (
        <Text color={theme.tokens.muted} italic>
          done
        </Text>
      ) : null,
    footer: { text: "OK", color: theme.tokens.success },
  };
}

function buildPlanCard(
  outcome: Extract<QueryOutcome, { kind: "plan" }>,
  terminalWidth: number,
  bodyBudget: number,
  theme: Theme,
): CardContent {
  const lines = formatPlanTree(outcome.nodes, terminalWidth);
  if (lines.length + 1 <= bodyBudget) {
    return {
      body: renderPlanLines(lines, theme),
      footer: { text: "OK", color: theme.tokens.success },
    };
  }
  const shown = Math.max(0, bodyBudget - 1);
  return {
    body: renderPlanLines(lines.slice(0, shown), theme),
    footer: {
      text: `… +${lines.length - shown} more nodes`,
      color: theme.tokens.dim,
    },
  };
}

function buildErrorCard(
  outcome: Extract<QueryOutcome, { kind: "error" }>,
  terminalWidth: number,
  bodyBudget: number,
  theme: Theme,
): CardContent {
  const hasCode = outcome.code !== undefined && outcome.code.length > 0;
  const gutterWidth = Math.max(1, terminalWidth - 2);
  const messageLines = outcome.message
    .split("\n")
    .flatMap(
      (segment) =>
        wrapPrompt({ text: segment, viewportColumns: gutterWidth }).rows,
    );
  const messageBudget = Math.max(1, bodyBudget - (hasCode ? 1 : 0));
  const showCode = hasCode && bodyBudget >= 2;
  const clipped = messageLines.length > messageBudget;
  const shown = clipped ? messageLines.slice(0, messageBudget) : messageLines;
  if (clipped) {
    const lastIdx = shown.length - 1;
    shown[lastIdx] = truncateCell(`${shown[lastIdx]!} …`, gutterWidth);
  }
  return {
    body: (
      <Box flexDirection="column">
        {showCode ? (
          <Box>
            <Text color={theme.tokens.muted}>! </Text>
            <Text color={theme.tokens.error}>{outcome.code}</Text>
          </Box>
        ) : null}
        {keyedLines(shown).map(({ line, key }) => (
          <Box key={key}>
            <Text color={theme.tokens.muted}>! </Text>
            <Text color={theme.tokens.error}>{line}</Text>
          </Box>
        ))}
      </Box>
    ),
    footer: null,
  };
}

function renderPlanLines(lines: readonly string[], theme: Theme): ReactNode {
  return keyedLines(lines).map(({ line, key }) => (
    <Text key={key} color={theme.tokens.muted}>
      {line}
    </Text>
  ));
}
