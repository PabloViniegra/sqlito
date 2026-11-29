import { Box, Text } from "ink";
import { useReducer } from "react";
import type { Database } from "../../domain/database/Database.ts";
import type { SchemaRepository } from "../../domain/schema/SchemaRepository.ts";
import { AutocompletePopup } from "../components/AutocompletePopup.tsx";
import { CommandPalette } from "../components/CommandPalette.tsx";
import { Header } from "../components/Header.tsx";
import { Prompt } from "../components/Prompt.tsx";
import { ResultInspector } from "../components/ResultInspector.tsx";
import { ResultsTable } from "../components/ResultsTable.tsx";
import { StatusBar } from "../components/StatusBar.tsx";
import { useViewportSize } from "../hooks/useViewportSize.ts";
import { appReducer, initialState } from "./appReducer.ts";
import { useAppDeps } from "./useAppDeps.ts";
import { useAppKeybindings } from "./useAppKeybindings.ts";
import { calculateResultsLayout } from "./useResultsLayout.ts";

type Props = {
  db: Database;
  schema: SchemaRepository;
  dbPath: string;
  readonly?: boolean;
};

export type AppComponents = {
  Header: typeof Header;
  Prompt: typeof Prompt;
  ResultsTable: typeof ResultsTable;
  StatusBar: typeof StatusBar;
};

export function createApp(components: AppComponents) {
  return function AppView({ db, schema, dbPath, readonly = false }: Props) {
    const { rows, columns } = useViewportSize();
    const [state, dispatch] = useReducer(appReducer, initialState);
    const deps = useAppDeps({ db, schema, dispatch });
    const {
      prefix,
      suggestions,
      paletteMatches,
      autocompleteMaxLines,
      paletteMaxLines,
      inspectorMaxLines,
      inspectorDetailLines,
      statusMaxLines,
      compactStatus,
      headerVisible,
      statusVisible,
      promptVisible,
      resultsView,
    } = calculateResultsLayout({ state, deps, columns, rows });

    const expanded = resultsView.expanded;
    const expandedRowsOutcome =
      expanded !== null && expanded.outcome.kind === "rows"
        ? expanded.outcome
        : null;
    useAppKeybindings({
      deps,
      state,
      dispatch,
      columns,
      expandedRowsOutcome,
      inspectorDetailLines,
    });

    const popup = state.autocomplete;
    const palette = state.commandPalette;
    const inspector = state.inspector;

    return (
      <Box flexDirection="column" height={rows}>
        {headerVisible ? (
          <components.Header
            dbPath={dbPath}
            theme={state.theme}
            columns={columns}
            rows={rows}
          />
        ) : null}
        <Box flexGrow={1} />
        {expanded !== null && (
          <Box
            flexDirection="column"
            flexShrink={1}
            overflowY="hidden"
            minHeight={0}
          >
            {resultsView.showIndicator ? (
              <Text color={state.theme.tokens.muted}>
                ↑ {resultsView.hiddenAbove} more · PgUp
              </Text>
            ) : null}
            {resultsView.collapsed.map((item) => (
              <components.ResultsTable
                key={item.id}
                outcome={item.outcome}
                sql={item.sql}
                theme={state.theme}
                columns={columns}
                variant="compact"
              />
            ))}
            <components.ResultsTable
              key={expanded.id}
              outcome={expanded.outcome}
              sql={expanded.sql}
              theme={state.theme}
              columns={columns}
              maxLines={resultsView.expandedMaxLines}
              viewMode={state.viewMode}
              columnOffset={state.columnOffset}
              selectedRowIndex={
                inspector !== null && expandedRowsOutcome !== null
                  ? inspector.rowIndex
                  : null
              }
              selectedColIndex={
                inspector !== null && expandedRowsOutcome !== null
                  ? inspector.colIndex
                  : null
              }
            />
          </Box>
        )}
        {inspector !== null &&
        inspectorMaxLines > 0 &&
        expandedRowsOutcome !== null &&
        expandedRowsOutcome.rows.length > 0 &&
        palette === null &&
        popup === null ? (
          <ResultInspector
            outcome={expandedRowsOutcome}
            inspector={inspector}
            theme={state.theme}
            columns={columns}
            maxLines={inspectorMaxLines}
          />
        ) : null}
        {popup !== null && autocompleteMaxLines > 0 && palette === null ? (
          <Box width={columns} flexDirection="column" overflowX="hidden">
            <AutocompletePopup
              suggestions={suggestions}
              index={popup.index}
              theme={state.theme}
              columns={columns}
              maxLines={autocompleteMaxLines}
            />
          </Box>
        ) : null}
        {palette !== null && paletteMaxLines > 0 ? (
          <CommandPalette
            commands={paletteMatches}
            query={palette.query}
            index={palette.index}
            theme={state.theme}
            columns={columns}
            maxLines={paletteMaxLines}
          />
        ) : null}
        {promptVisible ? (
          <components.Prompt
            readlineState={state.prompt}
            viewportColumns={columns}
            prefix={prefix}
            theme={state.theme}
          />
        ) : null}
        {statusVisible ? (
          <components.StatusBar
            dbPath={[
              state.inTransaction ? "TX" : null,
              readonly ? "RO" : null,
              dbPath,
            ]
              .filter((part) => part !== null)
              .join(" · ")}
            theme={state.theme}
            statusMessage={state.statusMessage}
            historyCount={state.history.entries.length}
            favoritesCount={state.favorites.length}
            columns={columns}
            lastOutcome={state.lastOutcome}
            running={state.running}
            viewMode={state.viewMode}
            compact={compactStatus}
            maxLines={statusMaxLines}
          />
        ) : null}
      </Box>
    );
  };
}
