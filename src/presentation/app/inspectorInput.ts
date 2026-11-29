import type { Key } from "ink";
import type { QueryOutcome } from "../../domain/sql/QueryOutcome.ts";
import { computeVisibleColumnWindow } from "../../shared/utils/formatBorderedTable.ts";
import {
  formatInspectCell,
  formatInspectRow,
  inspectorInnerWidth,
} from "../../shared/utils/formatInspectorValue.ts";
import type { ResultInspectorState } from "./appReducer.ts";
import type { AppDispatch } from "./dotCommand.ts";

export type InspectorKey = Pick<
  Key,
  | "escape"
  | "return"
  | "upArrow"
  | "downArrow"
  | "leftArrow"
  | "rightArrow"
  | "pageUp"
  | "pageDown"
  | "home"
  | "end"
  | "ctrl"
>;

export type InspectorInputArgs = {
  input: string;
  key: InspectorKey;
  inspector: ResultInspectorState;
  outcome: Extract<QueryOutcome, { kind: "rows" }>;
  columnOffset: number;
  terminalWidth: number;
  detailVisibleLines: number;
  dispatch: AppDispatch;
};

export function handleInspectorInput({
  input,
  key,
  inspector,
  outcome,
  columnOffset,
  terminalWidth,
  detailVisibleLines,
  dispatch,
}: InspectorInputArgs): void {
  if (key.escape || input === "q" || (key.ctrl && input === "o")) {
    dispatch({ type: "closeInspector" });
    return;
  }

  const rowCount = outcome.rows.length;
  const colCount = outcome.columns.length;

  if (key.upArrow || input === "k") {
    dispatch({ type: "moveInspectorRow", delta: -1, rowCount });
    return;
  }
  if (key.downArrow || input === "j") {
    dispatch({ type: "moveInspectorRow", delta: 1, rowCount });
    return;
  }
  if (key.home || input === "g") {
    dispatch({
      type: "moveInspectorRow",
      delta: -inspector.rowIndex,
      rowCount,
    });
    return;
  }
  if (key.end || input === "G") {
    dispatch({
      type: "moveInspectorRow",
      delta: rowCount - 1 - inspector.rowIndex,
      rowCount,
    });
    return;
  }
  if (key.leftArrow || input === "h") {
    moveCol(
      -1,
      inspector.colIndex,
      colCount,
      columnOffset,
      terminalWidth,
      dispatch,
    );
    return;
  }
  if (key.rightArrow || input === "l") {
    moveCol(
      1,
      inspector.colIndex,
      colCount,
      columnOffset,
      terminalWidth,
      dispatch,
    );
    return;
  }
  if (key.return || input === "r" || input === " ") {
    dispatch({ type: "toggleInspectorScope" });
    return;
  }
  if (key.pageUp || input === "K") {
    const maxScroll = computeMaxDetailScroll(
      inspector,
      outcome,
      terminalWidth,
      detailVisibleLines,
    );
    dispatch({ type: "scrollInspectorDetail", delta: -1, maxScroll });
    return;
  }
  if (key.pageDown || input === "J") {
    const maxScroll = computeMaxDetailScroll(
      inspector,
      outcome,
      terminalWidth,
      detailVisibleLines,
    );
    dispatch({ type: "scrollInspectorDetail", delta: 1, maxScroll });
    return;
  }
}

function moveCol(
  delta: -1 | 1,
  currentCol: number,
  colCount: number,
  columnOffset: number,
  terminalWidth: number,
  dispatch: AppDispatch,
): void {
  if (colCount <= 0) return;
  const nextCol = Math.max(0, Math.min(colCount - 1, currentCol + delta));
  dispatch({ type: "moveInspectorCol", delta, colCount });
  const win = computeVisibleColumnWindow(colCount, terminalWidth, columnOffset);
  if (nextCol < win.visibleStart) {
    dispatch({ type: "setColumnOffset", offset: nextCol });
  } else if (nextCol >= win.visibleEnd) {
    dispatch({
      type: "setColumnOffset",
      offset: Math.max(0, nextCol - win.visibleCount + 1),
    });
  }
}

function computeMaxDetailScroll(
  inspector: ResultInspectorState,
  outcome: Extract<QueryOutcome, { kind: "rows" }>,
  terminalWidth: number,
  detailVisibleLines: number,
): number {
  const row = outcome.rows[inspector.rowIndex] ?? [];
  const innerWidth = inspectorInnerWidth(terminalWidth);
  const totalLines =
    inspector.scope === "row"
      ? formatInspectRow(outcome.columns, row, innerWidth).length
      : formatInspectCell(row[inspector.colIndex], innerWidth).lines.length;
  return Math.max(0, totalLines - Math.max(1, detailVisibleLines));
}
