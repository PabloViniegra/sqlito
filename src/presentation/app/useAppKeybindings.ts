import { useInput, useStdout, usePaste, type Key } from "ink";
import { useRef, type MutableRefObject } from "react";
import type { QueryOutcome } from "../../domain/sql/QueryOutcome.ts";
import { computeVisibleColumnWindow } from "../../shared/utils/formatBorderedTable.ts";
import { usePromptInput } from "../hooks/usePromptInput.ts";
import type { AppState } from "./appReducer.ts";
import { deriveAutocompleteContext } from "./autocompleteContext.ts";
import { handleAutocompleteInput } from "./autocompleteInput.ts";
import { clearScreenSequence } from "./clearScreen.ts";
import { handleCommandPaletteInput } from "./commandPaletteInput.ts";
import { handleDotCommand, type AppDispatch } from "./dotCommand.ts";
import { handleInspectorInput } from "./inspectorInput.ts";
import { promptKeymapReadlineIntent } from "./promptKeymap.ts";
import { recallError } from "./recallError.ts";
import { handleReverseSearchInput } from "./reverseSearchInput.ts";
import { readlineReducer, type ReadlineState } from "./readline.ts";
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
  const { write: writeToStdout } = useStdout();

  const promptBeforeReverseRef = useRef<string>("");
  const lastSuccessfulSqlRef = useRef<string>("");
  const lastFailedSqlRef = useRef<string>("");
  const quitArmedRef = useRef(false);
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
    const quitArmed = quitArmedRef.current;
    quitArmedRef.current = false;
    if (key.ctrl && input === "l") {
      // Ink skips frames equal to the last one; its write() replays that
      // frame after the data, so the cleared screen is repainted at once.
      writeToStdout(clearScreenSequence());
      dispatch({ type: "setStatus", status: null });
      return;
    }
    if (key.ctrl && input === "c") {
      if (!state.running) {
        if (state.prompt.text !== "" && !overlayActive) {
          dispatch({ type: "setPrompt", value: "" });
          return;
        }
        if (state.inTransaction && !quitArmed) {
          quitArmedRef.current = true;
          dispatch({
            type: "setStatus",
            status: {
              text: "transaction open; quitting rolls it back. ^C again to quit",
              kind: "error",
            },
          });
          return;
        }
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
      // a chunk of several plain keys (fast typing, ssh, tmux) carries no key flags
      const keys = isPlainChunk(input, key) ? [...input] : [input];
      for (const k of keys)
        handleInspectorInput({
          input: k,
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
        skip: state.reverseSearch.skip,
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
        prompt: state.prompt,
        popup: state.autocomplete,
        dispatch,
      });
      return;
    }
    if (key.escape && state.statusMessage !== null) {
      dispatch({ type: "setStatus", status: null });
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
      const ac = deriveAutocompleteContext(
        state.prompt.text,
        state.prompt.cursor,
      );
      dispatch({
        type: "openAutocomplete",
        prefix: ac.prefix,
        prefixBase: ac.prefixBase,
        context: ac.context,
      });
      return;
    }
  });

  const submitLine = (text: string): void => {
    const sql = text.trim();
    if (sql === "") return;
    if (state.running) {
      dispatch({
        type: "setStatus",
        status: {
          text: "still running; Enter again once it finishes, or ^C to cancel",
          kind: "info",
        },
      });
      return;
    }
    setHistoryCursor(0);
    if (sql.startsWith(".")) {
      void handleDotCommand(sql, dotCommandDeps);
      dispatch({ type: "command", line: sql });
      return;
    }
    void submitQuery(sql);
  };

  usePromptInput(overlayActive, (input, key) => {
    const promptIntent = promptKeymapReadlineIntent(input, key);
    if (promptIntent !== null) {
      dispatch({ type: "readline", intent: promptIntent });
      return;
    }
    if (key.return) {
      submitLine(state.prompt.text);
      return;
    }
    if (isPlainChunk(input, key)) {
      const typedThenEnter = /^([^\r\n]*)\r$/.exec(input);
      if (typedThenEnter === null) {
        dispatch({ type: "readline", intent: { type: "Paste", text: input } });
        return;
      }
      const intent = { type: "Insert", ch: typedThenEnter[1] ?? "" } as const;
      dispatch({ type: "readline", intent });
      submitLine(readlineReducer(state.prompt, intent).text);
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

function isPlainChunk(input: string, key: Key): boolean {
  return (
    input.length > 1 && !key.ctrl && !key.meta && !input.startsWith("\u001B")
  );
}
