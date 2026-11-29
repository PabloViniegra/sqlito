import {
  COMMAND_DESCRIPTORS,
  type CommandDescriptor,
} from "../../application/commands/commandRegistry.ts";
import {
  DEFAULT_PROMPT_PREFIX,
  derivePromptLayout,
  promptLineCount,
  promptPrefixForViewport,
  promptEffectiveWidth,
} from "../components/derivePromptLayout.ts";
import { headerLines } from "../layout/headerLayout.ts";
import {
  OVERLAY_CHROME_LINES,
  overlayLineCount,
} from "../layout/overlayLayout.ts";
import { normalizeTerminalColumns } from "../layout/terminalDimensions.ts";
import { MAX_VISIBLE_QUERIES, type AppState } from "./appReducer.ts";
import {
  countWrappedLines,
  layoutResults,
  type ResultsLayout,
} from "./resultsLayout.ts";
import { pastQueriesViewport } from "./pastQueriesViewport.ts";
import type { AppDeps } from "./useAppDeps.ts";
import stringWidth from "string-width";

const ALL_COMMANDS: readonly CommandDescriptor[] =
  Object.values(COMMAND_DESCRIPTORS);

function filterCommands(query: string): CommandDescriptor[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") return [...ALL_COMMANDS];
  return ALL_COMMANDS.filter(
    (command) =>
      command.name.toLowerCase().includes(needle) ||
      command.description.toLowerCase().includes(needle),
  );
}

export type AppLayout = {
  prefix: string | undefined;
  suggestions: ReturnType<AppDeps["autocomplete"]["suggest"]>;
  paletteMatches: readonly CommandDescriptor[];
  autocompleteMaxLines: number;
  paletteMaxLines: number;
  inspectorMaxLines: number;
  inspectorDetailLines: number;
  statusMaxLines: number;
  compactStatus: boolean;
  headerVisible: boolean;
  statusVisible: boolean;
  promptVisible: boolean;
  resultsView: ResultsLayout;
};

type ResultsLayoutInput = {
  state: AppState;
  deps: AppDeps;
  columns: number;
  rows: number;
};

export function calculateResultsLayout({
  state,
  deps,
  columns,
  rows,
}: ResultsLayoutInput): AppLayout {
  const terminalWidth = normalizeTerminalColumns(columns);
  const prefix =
    state.reverseSearch !== null
      ? `(reverse-i-search)\`${state.reverseSearch.query}\`: `
      : undefined;

  const popup = state.autocomplete;
  const suggestions =
    popup === null
      ? []
      : deps.autocomplete.suggest(popup.prefix, popup.context);

  const palette = state.commandPalette;
  const paletteMatches = palette === null ? [] : filterCommands(palette.query);

  const pastQueriesView = pastQueriesViewport(
    state.pastQueries,
    MAX_VISIBLE_QUERIES,
    state.pastQueriesScrollOffset,
  );

  const promptPrefix = promptPrefixForViewport(
    prefix ?? DEFAULT_PROMPT_PREFIX,
    terminalWidth,
  );
  const promptLayout = derivePromptLayout(
    state.prompt,
    promptEffectiveWidth(terminalWidth, stringWidth(promptPrefix)),
  );
  const promptLines = promptLineCount(
    promptLayout,
    terminalWidth,
    promptPrefix,
  );
  const inspector = state.inspector;
  const overlayActive =
    palette !== null || popup !== null || inspector !== null;
  const inputLines = overlayActive ? 1 : promptLines;
  const nominalHeaderLines = headerLines(terminalWidth, rows);
  const headerVisible = rows >= nominalHeaderLines + inputLines;
  const headerSlotLines = headerVisible ? nominalHeaderLines : 0;
  const availableStatusLines = Math.max(0, rows - headerSlotLines - inputLines);
  const baseStatusLines = availableStatusLines > 0 ? 2 : 0;
  // long dot-command output (.help, .tables) must not starve the results area
  const messageCap = Math.max(
    1,
    Math.floor(availableStatusLines / 2) - baseStatusLines,
  );
  const desiredStatusLines =
    baseStatusLines +
    (state.statusMessage === null
      ? 0
      : Math.min(
          messageCap,
          countWrappedLines(state.statusMessage.text, terminalWidth - 4),
        ));
  const statusMaxLines = Math.min(availableStatusLines, desiredStatusLines);
  const statusVisible = statusMaxLines > 0;
  const compactStatus = statusMaxLines === 1;
  const statusLines = statusMaxLines;
  const fixedLines = headerSlotLines + statusLines;
  const paletteMaxLines =
    palette === null
      ? 0
      : overlayLineCount(
          paletteMatches.length,
          OVERLAY_CHROME_LINES.commandPalette,
          Math.max(0, rows - fixedLines),
        );
  const autocompleteWithPromptLines = Math.max(
    0,
    rows - fixedLines - promptLines,
  );
  const autocompleteReplacesPrompt =
    popup !== null && palette === null && autocompleteWithPromptLines < 1;
  const autocompleteMaxLines =
    popup === null || palette !== null
      ? 0
      : overlayLineCount(
          suggestions.length,
          OVERLAY_CHROME_LINES.autocomplete,
          autocompleteReplacesPrompt
            ? Math.max(0, rows - fixedLines)
            : autocompleteWithPromptLines,
        );
  const inspectorActive =
    inspector !== null && palette === null && popup === null;
  const inspectorAvailable = Math.max(0, rows - fixedLines);
  const inspectorMaxLines = !inspectorActive
    ? 0
    : inspectorAvailable <= 6
      ? Math.min(inspectorAvailable, 5)
      : Math.min(10, Math.max(5, Math.floor(inspectorAvailable / 2)));
  const inspectorDetailLines = Math.max(
    1,
    inspectorMaxLines - OVERLAY_CHROME_LINES.inspector,
  );
  const promptVisible =
    palette === null && !autocompleteReplacesPrompt && !inspectorActive;
  const promptSlotLines = promptVisible
    ? promptLines
    : palette !== null
      ? paletteMaxLines
      : inspectorActive
        ? inspectorMaxLines
        : 0;

  const resultsView = layoutResults(
    pastQueriesView.visible,
    pastQueriesView.overflowAbove,
    rows - fixedLines - promptSlotLines - autocompleteMaxLines,
  );

  return {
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
  };
}
