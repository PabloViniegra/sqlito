import { describe, expect, it, vi } from "vitest";
import type { QueryOutcome } from "../../domain/sql/QueryOutcome.ts";
import { handleInspectorInput, type InspectorKey } from "./inspectorInput.ts";

const emptyKey: InspectorKey = {
  escape: false,
  return: false,
  upArrow: false,
  downArrow: false,
  leftArrow: false,
  rightArrow: false,
  pageUp: false,
  pageDown: false,
  home: false,
  end: false,
  ctrl: false,
};

const outcome: Extract<QueryOutcome, { kind: "rows" }> = {
  kind: "rows",
  columns: Array.from({ length: 10 }, (_, i) => ({
    name: `col_${i}`,
    type: "TEXT",
  })),
  rows: [
    Array.from({ length: 10 }, (_, i) => `r0c${i}`),
    Array.from({ length: 10 }, (_, i) => `r1c${i}`),
  ],
};

describe("handleInspectorInput", () => {
  it("closes on Esc, q, or Ctrl+O", () => {
    for (const [input, key] of [
      ["", { ...emptyKey, escape: true }],
      ["q", emptyKey],
      ["o", { ...emptyKey, ctrl: true }],
    ] as const) {
      const dispatch = vi.fn();
      handleInspectorInput({
        input,
        key,
        inspector: { rowIndex: 0, colIndex: 0, scope: "cell", scrollOffset: 0 },
        outcome,
        columnOffset: 0,
        terminalWidth: 40,
        detailVisibleLines: 4,
        dispatch,
      });
      expect(dispatch).toHaveBeenCalledWith({ type: "closeInspector" });
    }
  });

  it("moves rows with arrows and j/k", () => {
    const dispatch = vi.fn();
    handleInspectorInput({
      input: "j",
      key: emptyKey,
      inspector: { rowIndex: 0, colIndex: 0, scope: "cell", scrollOffset: 0 },
      outcome,
      columnOffset: 0,
      terminalWidth: 40,
      detailVisibleLines: 4,
      dispatch,
    });
    expect(dispatch).toHaveBeenCalledWith({
      type: "moveInspectorRow",
      delta: 1,
      rowCount: 2,
    });
  });

  it("auto-scrolls columns when moving past the visible window", () => {
    const dispatch = vi.fn();
    // at terminalWidth 40, visibleCount is 5 (cols 0..4); moving from 4 -> 5 shifts columnOffset to 1
    handleInspectorInput({
      input: "",
      key: { ...emptyKey, rightArrow: true },
      inspector: { rowIndex: 0, colIndex: 4, scope: "cell", scrollOffset: 0 },
      outcome,
      columnOffset: 0,
      terminalWidth: 40,
      detailVisibleLines: 4,
      dispatch,
    });
    expect(dispatch).toHaveBeenCalledWith({
      type: "moveInspectorCol",
      delta: 1,
      colCount: 10,
    });
    expect(dispatch).toHaveBeenCalledWith({
      type: "setColumnOffset",
      offset: 1,
    });
  });

  it("toggles cell/row scope on r or Enter", () => {
    const dispatch = vi.fn();
    handleInspectorInput({
      input: "r",
      key: emptyKey,
      inspector: { rowIndex: 0, colIndex: 0, scope: "cell", scrollOffset: 0 },
      outcome,
      columnOffset: 0,
      terminalWidth: 40,
      detailVisibleLines: 4,
      dispatch,
    });
    expect(dispatch).toHaveBeenCalledWith({ type: "toggleInspectorScope" });
  });

  it("scrolls detail lines with PageDown/PageUp using inspectorInnerWidth", () => {
    const dispatch = vi.fn();
    const longOutcome: Extract<QueryOutcome, { kind: "rows" }> = {
      kind: "rows",
      columns: [{ name: "note", type: "TEXT" }],
      rows: [["a".repeat(60)]],
    };
    // width 22 -> innerWidth 20 -> 60 chars wraps to 3 lines; detailVisibleLines=2 -> maxScroll=1
    handleInspectorInput({
      input: "",
      key: { ...emptyKey, pageDown: true },
      inspector: { rowIndex: 0, colIndex: 0, scope: "cell", scrollOffset: 0 },
      outcome: longOutcome,
      columnOffset: 0,
      terminalWidth: 22,
      detailVisibleLines: 2,
      dispatch,
    });
    expect(dispatch).toHaveBeenCalledWith({
      type: "scrollInspectorDetail",
      delta: 1,
      maxScroll: 1,
    });
  });
});
