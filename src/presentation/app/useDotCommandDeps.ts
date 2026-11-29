import { useMemo } from "react";
import type { QueryOutcome } from "../../domain/sql/QueryOutcome.ts";
import { historyKindFor } from "../../domain/sql/historyKind.ts";
import type { AppDispatch, DotCommandDeps } from "./dotCommand.ts";
import type { AppState } from "./appReducer.ts";
import type { MutableRefObject } from "react";
import type { AppDeps } from "./useAppDeps.ts";

export function useDotCommandDeps({
  deps,
  state,
  dispatch,
  lastSuccessfulSqlRef,
  expandedRowsOutcome,
}: {
  deps: AppDeps;
  state: AppState;
  dispatch: AppDispatch;
  lastSuccessfulSqlRef: MutableRefObject<string>;
  expandedRowsOutcome: Extract<QueryOutcome, { kind: "rows" }> | null;
}): DotCommandDeps {
  return useMemo(
    () => ({
      dispatch,
      exportCsv: deps.exportCsv,
      copyCsv: deps.copyCsv,
      schema: deps.schemaPrettyPrint,
      lastOutcome: state.lastOutcome,
      onQuit: deps.quit,
      sessionVars: deps.sessionVars,
      variables: state.variables,
      runExplain: deps.runExplain,
      // read when a command runs, not when the deps are built during render
      get lastSql() {
        return lastSuccessfulSqlRef.current;
      },
      showResult: (resultSql, outcome) =>
        dispatch({
          type: "recordQuery",
          entry: {
            sql: resultSql,
            outcome: historyKindFor(outcome),
            timestamp: Date.now(),
          },
          outcome,
        }),
      saveFavorite: deps.saveFavorite,
      runFavorite: deps.runFavorite,
      forgetFavorite: deps.forgetFavorite,
      favorites: state.favorites,
      switchTheme: deps.switchTheme,
      viewMode: state.viewMode,
      expandedRowsOutcome,
    }),
    [
      deps.exportCsv,
      deps.copyCsv,
      deps.schemaPrettyPrint,
      deps.quit,
      deps.sessionVars,
      deps.runExplain,
      deps.saveFavorite,
      deps.runFavorite,
      deps.forgetFavorite,
      deps.switchTheme,
      dispatch,
      state.lastOutcome,
      state.variables,
      state.favorites,
      state.viewMode,
      expandedRowsOutcome,
      lastSuccessfulSqlRef,
    ],
  );
}
