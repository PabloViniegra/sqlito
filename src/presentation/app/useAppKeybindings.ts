import { useInput, useStdout, usePaste } from "ink";
import { useRef, type MutableRefObject } from "react";
import type { QueryOutcome } from "../../domain/sql/QueryOutcome.ts";
import { computeVisibleColumnWindow } from "../../shared/utils/formatBorderedTable.ts";
import { usePromptInput } from "../hooks/usePromptInput.ts";
import type { AppState } from "./appReducer.ts";
import { deriveAutocompleteContext } from "./autocompleteContext.ts";
import { handleAutocompleteInput } from "./autocompleteInput.ts";
import { clearScreen } from "./clearScreen.ts";
import { handleCommandPaletteInput } from "./commandPaletteInput.ts";
import { handleDotCommand, type AppDispatch } from "./dotCommand.ts";
import { handleInspectorInput } from "./inspectorInput.ts";
import { promptKeymapReadlineIntent } from "./promptKeymap.ts";
import { recallError } from "./recallError.ts";
import { handleReverseSearchInput } from "./reverseSearchInput.ts";
import type { ReadlineState } from "./readline.ts";
import { useDotCommandDeps } from "./useDotCommandDeps.ts";
import { useNavigateHistory } from "./useNavigateHistory.ts";
import { useSubmitQuery } from "./useSubmitQuery.ts";
import type { AppDeps } from "./useAppDeps.ts";

export function useAppKeybindings({
  deps,
  state,
  dispatch,
  columns,
  expandedRowsOutcome,
  inspectorDetailLines,
}: {
  deps: AppDeps;
  state: AppState;
  dispatch: AppDispatch;
  columns: number;
  expandedRowsOutcome: Extract<QueryOutcome, { kind: "rows" }> | null;
  inspectorDetailLines: number;
}): void {
  const { stdout } = useStdout();

  const promptBeforeReverseRef = useRef<string>("");
  const lastSuccessfulSqlRef = useRef<string>("");
  const lastFailedSqlRef = useRef<string>("");
  const stashedPromptRef: MutableRefObject<ReadlineState | null> =
    useRef<ReadlineState | null>(null);

  const dotCommandDeps = useDotCommandDeps({
    deps,
    state,
    dispatch,
    lastSuccessfulSqlRef,
    expandedRowsOutcome,
  });
  const submitQuery = useSubmitQuery({
    deps,
    dispatch,
    lastSuccessfulSqlRef,
    lastFailedSqlRef,
  });
  const { navigateHistory, setHistoryCursor } = useNavigateHistory({
    state,
    dispatch,
    stashedPromptRef,
  });

  const overlayActive =
    state.autocomplete !== null ||
    state.commandPalette !== null ||
    state.reverseSearch !== null ||
    state.inspector !== null;

  useInput((input, key) => {
    if (key.ctrl && input === "l") {
      // Ink only writes a frame when it differs from the last one it
      // rendered, so a raw terminal clear needs a real state change behind
      // it or the screen stays blank until something else touches state.
      if (stdout !== undefined) clearScreen(stdout);
      dispatch({ type: "setStatus", status: null });
      return;
    }
    if (key.ctrl && input === "c") {
      if (!state.running) {
        deps.quit();
        return;
      }
      // the replacement connection starts without temp tables or ATTACHed schemas
      if (deps.db.cancel()) void deps.schema.refresh();
      return;
    }
    if (state.inspector !== null) {
      if (
        expandedRowsOutcome === null ||
        expandedRowsOutcome.rows.length === 0
      ) {
        dispatch({ type: "closeInspector" });
        return;
      }
      handleInspectorInput({
        input,
        key,
        inspector: state.inspector,
        outcome: expandedRowsOutcome,
        columnOffset: state.columnOffset,
        terminalWidth: columns,
        detailVisibleLines: inspectorDetailLines,
        dispatch,
      });
      return;
    }
    if (key.pageUp && state.pastQueries.length > 0) {
      dispatch({ type: "pastQueriesPageUp" });
      return;
    }
    if (key.pageDown && state.pastQueries.length > 0) {
      dispatch({ type: "pastQueriesPageDown" });
      return;
    }
    if (state.reverseSearch !== null) {
      handleReverseSearchInput({
        input,
        key,
        promptBeforeReverse: promptBeforeReverseRef.current,
        query: state.reverseSearch.query,
        entries: state.history.entries,
        dispatch,
      });
      return;
    }
    if (state.commandPalette !== null) {
      handleCommandPaletteInput({
        input,
        key,
        palette: state.commandPalette,
        dispatch,
        deps: dotCommandDeps,
      });
      return;
    }
    if (state.autocomplete !== null) {
      handleAutocompleteInput({
        input,
        key,
        autocomplete: deps.autocomplete,
        prompt: state.prompt.text,
        popup: state.autocomplete,
        dispatch,
      });
      return;
    }
    if (key.ctrl && input === "r") {
      promptBeforeReverseRef.current = state.prompt.text;
      dispatch({ type: "reverseSearchOpen" });
      return;
    }
    if (key.ctrl && input === "p") {
      dispatch({ type: "openCommandPalette" });
      return;
    }
    if (key.ctrl && input === "o") {
      if (expandedRowsOutcome !== null && expandedRowsOutcome.rows.length > 0) {
        dispatch({
          type: "openInspector",
          colCount: expandedRowsOutcome.columns.length,
        });
      } else {
        dispatch({
          type: "setStatus",
          status: { text: "No rows to inspect", kind: "error" },
        });
      }
      return;
    }
    if (
      key.shift &&
      (key.leftArrow || key.rightArrow) &&
      expandedRowsOutcome !== null &&
      (state.viewMode === "table" || state.viewMode === "markdown")
    ) {
      const { maxColumnOffset } = computeVisibleColumnWindow(
        expandedRowsOutcome.columns.length,
        columns,
        state.columnOffset,
      );
      if (maxColumnOffset > 0) {
        dispatch({
          type: "scrollColumns",
          delta: key.leftArrow ? -1 : 1,
          maxOffset: maxColumnOffset,
        });
      }
      return;
    }
    if (key.tab) {
      const ac = deriveAutocompleteContext(state.prompt.text);
      dispatch({
        type: "openAutocomplete",
        prefix: ac.prefix,
        prefixBase: ac.prefixBase,
        context: ac.context,
      });
      return;
    }
  });

  usePromptInput(overlayActive, (input, key) => {
    const promptIntent = promptKeymapReadlineIntent(input, key);
    if (promptIntent !== null) {
      dispatch({ type: "readline", intent: promptIntent });
      return;
    }
    if (key.return) {
      const sql = state.prompt.text.trim();
      if (sql === "" || state.running) return;
      setHistoryCursor(0);
      if (sql.startsWith(".")) {
        void handleDotCommand(sql, dotCommandDeps);
        dispatch({ type: "command", line: sql });
        return;
      }
      void submitQuery(sql);
      return;
    }
    if (key.upArrow) {
      const recalled = recallError({
        prompt: state.prompt,
        failedSql: lastFailedSqlRef.current,
        direction: "up",
      });
      if (recalled !== null) {
        dispatch({
          type: "readline",
          intent: {
            type: "Reset",
            text: recalled.text,
            cursor: recalled.cursor,
          },
        });
        setHistoryCursor(0);
        stashedPromptRef.current = null;
        return;
      }
      navigateHistory("up");
      return;
    }
    if (key.downArrow) {
      navigateHistory("down");
      return;
    }
    if (key.leftArrow && !key.shift) {
      dispatch({ type: "readline", intent: { type: "MoveLeft" } });
      return;
    }
    if (key.rightArrow && !key.shift) {
      dispatch({ type: "readline", intent: { type: "MoveRight" } });
      return;
    }
    if (key.home) {
      dispatch({ type: "readline", intent: { type: "MoveHome" } });
      return;
    }
    if (key.end) {
      dispatch({ type: "readline", intent: { type: "MoveEnd" } });
      return;
    }
    if (key.backspace) {
      dispatch({ type: "readline", intent: { type: "Backspace" } });
      return;
    }
    if (key.delete) {
      dispatch({ type: "readline", intent: { type: "Delete" } });
      return;
    }
    if (input && !key.ctrl && !key.meta && !key.tab) {
      dispatch({ type: "readline", intent: { type: "Insert", ch: input } });
    }
  });

  usePaste(
    (text) => {
      dispatch({ type: "readline", intent: { type: "Paste", text } });
    },
    { isActive: !overlayActive },
  );
}
