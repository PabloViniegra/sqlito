import { useInput, useStdout, usePaste, type Key } from "ink";
import { useRef, type MutableRefObject } from "react";
import type { Suggestion } from "../../application/autocomplete/Suggestion.ts";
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
  focusedRowsOutcome,
  suggestions,
  inspectorDetailLines,
}: {
  deps: AppDeps;
  state: AppState;
  dispatch: AppDispatch;
  columns: number;
  focusedRowsOutcome: Extract<QueryOutcome, { kind: "rows" }> | null;
  suggestions: readonly Suggestion[];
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
    expandedRowsOutcome: focusedRowsOutcome,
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

  const canSubmit = (): boolean => {
    if (!state.running) return true;
    dispatch({
      type: "setStatus",
      status: {
        text: "still running; Enter again once it finishes, or ^C to cancel",
        kind: "info",
      },
    });
    return false;
  };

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
      if (focusedRowsOutcome === null || focusedRowsOutcome.rows.length === 0) {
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
          outcome: focusedRowsOutcome,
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
        runCommand: (line) => {
          if (!canSubmit()) return false;
          void handleDotCommand(line, dotCommandDeps);
          return true;
        },
      });
      return;
    }
    if (state.autocomplete !== null) {
      handleAutocompleteInput({
        input,
        key,
        autocomplete: deps.autocomplete,
        suggestions,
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
      if (focusedRowsOutcome !== null && focusedRowsOutcome.rows.length > 0) {
        dispatch({
          type: "openInspector",
          colCount: focusedRowsOutcome.columns.length,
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
      focusedRowsOutcome !== null &&
      (state.viewMode === "table" || state.viewMode === "markdown")
    ) {
      const { maxColumnOffset } = computeVisibleColumnWindow(
        focusedRowsOutcome.columns.length,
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
        ...ac,
      });
      return;
    }
  });

  const submitLine = (text: string): void => {
    const sql = text.trim();
    if (sql === "" || !canSubmit()) return;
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
      if (state.commandPalette !== null) {
        dispatch({
          type: "setCommandPaletteQuery",
          query: state.commandPalette.query + text.replace(/[\r\n]+/g, " "),
        });
        return;
      }
      if (state.autocomplete !== null) dispatch({ type: "closeAutocomplete" });
      dispatch({ type: "readline", intent: { type: "Paste", text } });
    },
    {
      isActive:
        !overlayActive ||
        state.autocomplete !== null ||
        state.commandPalette !== null,
    },
  );
}

function isPlainChunk(input: string, key: Key): boolean {
  return (
    input.length > 1 && !key.ctrl && !key.meta && !input.startsWith("\u001B")
  );
}
