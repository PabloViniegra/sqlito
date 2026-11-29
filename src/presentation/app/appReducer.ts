import {
  HISTORY_CAP,
  type HistoryEntry,
} from "../../domain/history/HistoryEntry.ts";
import type { QueryOutcome } from "../../domain/sql/QueryOutcome.ts";
import { DEFAULT_THEME, type Theme } from "../../domain/theme/Theme.ts";
import {
  DEFAULT_VIEW_MODE,
  type ViewMode,
} from "../../domain/view/ViewMode.ts";
import {
  readlineReducer,
  type ReadlineIntent,
  type ReadlineState,
} from "./readline.ts";

export const MAX_VISIBLE_QUERIES = 5;
// each entry can hold a full result; older ones stay recallable through history
export const MAX_PAST_QUERIES = 20;

export type PastQuery = {
  id: number;
  sql: string;
  outcome: QueryOutcome;
};

export type AutocompleteContext = {
  precedingToken?: string;
  referencedTable?: string;
  scopeTables?: readonly string[];
};

export type AutocompleteState = {
  open: boolean;
  index: number;
  prefix: string;
  prefixBase?: string;
  context: AutocompleteContext;
};

export type StatusMessage = {
  text: string;
  kind: "info" | "error";
};

export type ReverseSearchState = {
  query: string;
  skip: number;
};

export type CommandPaletteState = {
  query: string;
  index: number;
};

export type InspectorScope = "cell" | "row";

export type ResultInspectorState = {
  rowIndex: number;
  colIndex: number;
  scope: InspectorScope;
  scrollOffset: number;
};

export type AppState = {
  prompt: ReadlineState;
  history: { entries: readonly HistoryEntry[] };
  pastQueries: readonly PastQuery[];
  pastQueriesScrollOffset: number;
  nextPastQueryId: number;
  autocomplete: AutocompleteState | null;
  lastOutcome: QueryOutcome | null;
  statusMessage: StatusMessage | null;
  reverseSearch: ReverseSearchState | null;
  variables: readonly [string, string][];
  favorites: readonly [string, string][];
  theme: Theme;
  viewMode: ViewMode;
  columnOffset: number;
  inspector: ResultInspectorState | null;
  commandPalette: CommandPaletteState | null;
  /** a statement is executing on the database worker */
  running: boolean;
  inTransaction: boolean;
};

export type AppEvent =
  | { type: "readline"; intent: ReadlineIntent }
  | { type: "setPrompt"; value: string }
  | { type: "queryStarted" }
  | { type: "setRunning"; running: boolean }
  | { type: "submit"; outcome: QueryOutcome; inTransaction?: boolean }
  | { type: "exit" }
  | {
      type: "openAutocomplete";
      prefix: string;
      prefixBase?: string;
      context?: AutocompleteContext;
    }
  | { type: "closeAutocomplete" }
  | { type: "moveAutocomplete"; delta: -1 | 1; count: number }
  | { type: "commitAutocomplete"; replacement: string; cursor?: number }
  | { type: "loadHistory"; entries: readonly HistoryEntry[] }
  | { type: "recordQuery"; entry: HistoryEntry; outcome: QueryOutcome }
  | { type: "recordResult"; sql: string; outcome: QueryOutcome }
  | { type: "recordError"; sql: string; outcome: QueryOutcome }
  | { type: "reverseSearchOpen" }
  | { type: "reverseSearchChange"; query: string; skip?: number }
  | { type: "reverseSearchCommit" }
  | { type: "reverseSearchCancel" }
  | { type: "exportTo"; path: string }
  | { type: "command"; line: string }
  | { type: "setVariable"; name: string; raw: string }
  | { type: "unsetVariable"; name: string }
  | { type: "loadFavorites"; favorites: readonly [string, string][] }
  | { type: "commitFavorite"; name: string; sql: string }
  | { type: "removeFavorite"; name: string }
  | { type: "setStatus"; status: StatusMessage | null }
  | { type: "setTheme"; theme: Theme }
  | { type: "setViewMode"; mode: ViewMode }
  | { type: "scrollColumns"; delta: -1 | 1; maxOffset: number }
  | { type: "setColumnOffset"; offset: number }
  | { type: "openInspector"; colCount?: number }
  | { type: "closeInspector" }
  | { type: "moveInspectorRow"; delta: number; rowCount: number }
  | { type: "moveInspectorCol"; delta: number; colCount: number }
  | { type: "toggleInspectorScope" }
  | { type: "scrollInspectorDetail"; delta: number; maxScroll: number }
  | { type: "openCommandPalette" }
  | { type: "closeCommandPalette" }
  | { type: "setCommandPaletteQuery"; query: string }
  | { type: "moveCommandPalette"; delta: -1 | 1; count: number }
  | { type: "pastQueriesPageUp" }
  | { type: "pastQueriesPageDown" };

export const initialState: AppState = {
  prompt: { text: "", cursor: 0 },
  history: { entries: [] },
  pastQueries: [],
  pastQueriesScrollOffset: 0,
  nextPastQueryId: 1,
  autocomplete: null,
  lastOutcome: null,
  statusMessage: null,
  reverseSearch: null,
  variables: [],
  favorites: [],
  theme: DEFAULT_THEME,
  viewMode: DEFAULT_VIEW_MODE,
  columnOffset: 0,
  inspector: null,
  commandPalette: null,
  running: false,
  inTransaction: false,
};

function wrapIndex(raw: number, count: number): number {
  return ((raw % count) + count) % count;
}

export function appReducer(state: AppState, event: AppEvent): AppState {
  switch (event.type) {
    case "readline":
      return { ...state, prompt: readlineReducer(state.prompt, event.intent) };
    case "setPrompt":
      return {
        ...state,
        prompt: readlineReducer(state.prompt, {
          type: "Reset",
          text: event.value,
        }),
      };
    case "queryStarted":
      return {
        ...state,
        running: true,
        prompt: readlineReducer(state.prompt, { type: "Reset", text: "" }),
        statusMessage: { text: "running… (^C to cancel)", kind: "info" },
      };
    case "setRunning":
      return { ...state, running: event.running };
    case "submit": {
      const next: AppState = {
        ...state,
        running: false,
        inTransaction: event.inTransaction ?? state.inTransaction,
        statusMessage: null,
        lastOutcome: event.outcome,
        pastQueriesScrollOffset: 0,
        columnOffset: 0,
        inspector: null,
      };
      if (state.reverseSearch !== null) next.reverseSearch = null;
      return next;
    }
    case "setStatus": {
      if (event.status === null) {
        if (state.pastQueriesScrollOffset > 0) {
          return {
            ...state,
            statusMessage: null,
            pastQueriesScrollOffset: 0,
            columnOffset: 0,
            inspector: null,
          };
        }
        return { ...state, statusMessage: null, pastQueriesScrollOffset: 0 };
      }
      return { ...state, statusMessage: event.status };
    }
    case "pastQueriesPageUp": {
      const maxOffset = Math.max(
        0,
        state.pastQueries.length - MAX_VISIBLE_QUERIES,
      );
      if (state.pastQueriesScrollOffset >= maxOffset) return state;
      return {
        ...state,
        pastQueriesScrollOffset: state.pastQueriesScrollOffset + 1,
        columnOffset: 0,
        inspector: null,
      };
    }
    case "pastQueriesPageDown":
      if (state.pastQueriesScrollOffset <= 0) return state;
      return {
        ...state,
        pastQueriesScrollOffset: state.pastQueriesScrollOffset - 1,
        columnOffset: 0,
        inspector: null,
      };
    case "exit":
      return state;
    case "openAutocomplete":
      return {
        ...state,
        autocomplete: {
          open: true,
          index: 0,
          prefix: event.prefix,
          prefixBase: event.prefixBase,
          context: event.context ?? {},
        },
      };
    case "closeAutocomplete":
      return { ...state, autocomplete: null };
    case "moveAutocomplete": {
      if (state.autocomplete === null) return state;
      if (event.count <= 0) return state;
      const wrapped = wrapIndex(
        state.autocomplete.index + event.delta,
        event.count,
      );
      return {
        ...state,
        autocomplete: { ...state.autocomplete, index: wrapped },
      };
    }
    case "commitAutocomplete":
      return {
        ...state,
        prompt: readlineReducer(state.prompt, {
          type: "Reset",
          text: event.replacement,
          cursor: event.cursor,
        }),
        autocomplete: null,
      };
    case "loadHistory":
      return {
        ...state,
        history: { entries: event.entries },
      };
    case "recordQuery": {
      const nextEntries = [...state.history.entries, event.entry].slice(
        -HISTORY_CAP,
      );
      return {
        ...appendPastQuery(state, event.entry.sql, event.outcome),
        history: { entries: nextEntries },
      };
    }
    case "recordResult":
      return appendPastQuery(state, event.sql, event.outcome);
    case "recordError": {
      // errors show in the results flow but stay out of the ↑/Ctrl+R recall corpus
      return appendPastQuery(state, event.sql, event.outcome);
    }
    case "reverseSearchOpen":
      return { ...state, reverseSearch: { query: "", skip: 0 } };
    case "reverseSearchChange":
      if (state.reverseSearch === null) return state;
      return {
        ...state,
        reverseSearch: { query: event.query, skip: event.skip ?? 0 },
      };
    case "reverseSearchCommit":
      return { ...state, reverseSearch: null };
    case "reverseSearchCancel":
      return { ...state, reverseSearch: null };
    case "exportTo":
      return state;
    case "command":
      return {
        ...state,
        prompt: readlineReducer(state.prompt, { type: "Reset", text: "" }),
      };
    case "setVariable": {
      const pair: [string, string] = [event.name, event.raw];
      const index = state.variables.findIndex(([n]) => n === event.name);
      const variables =
        index === -1
          ? [...state.variables, pair]
          : state.variables.map((v, i) => (i === index ? pair : v));
      return { ...state, variables };
    }
    case "unsetVariable":
      return {
        ...state,
        variables: state.variables.filter(([n]) => n !== event.name),
      };
    case "loadFavorites":
      return { ...state, favorites: event.favorites };
    case "commitFavorite": {
      const pair: [string, string] = [event.name, event.sql];
      const index = state.favorites.findIndex(([n]) => n === event.name);
      const favorites =
        index === -1
          ? [...state.favorites, pair]
          : state.favorites.map((f, i) => (i === index ? pair : f));
      return { ...state, favorites };
    }
    case "removeFavorite":
      return {
        ...state,
        favorites: state.favorites.filter(([n]) => n !== event.name),
      };
    case "setTheme":
      return { ...state, theme: event.theme };
    case "setViewMode":
      return { ...state, viewMode: event.mode, columnOffset: 0 };
    case "scrollColumns": {
      const clampedCurrent = Math.min(state.columnOffset, event.maxOffset);
      const nextOffset = Math.max(
        0,
        Math.min(event.maxOffset, clampedCurrent + event.delta),
      );
      if (nextOffset === state.columnOffset) return state;
      return { ...state, columnOffset: nextOffset };
    }
    case "setColumnOffset": {
      const nextOffset = Math.max(0, Math.trunc(event.offset));
      if (nextOffset === state.columnOffset) return state;
      return { ...state, columnOffset: nextOffset };
    }
    case "openInspector": {
      const maxCol =
        event.colCount !== undefined && event.colCount > 0
          ? event.colCount - 1
          : Number.POSITIVE_INFINITY;
      const startCol = Math.max(0, Math.min(state.columnOffset, maxCol));
      return {
        ...state,
        autocomplete: null,
        commandPalette: null,
        reverseSearch: null,
        inspector: {
          rowIndex: 0,
          colIndex: startCol,
          scope: "cell",
          scrollOffset: 0,
        },
      };
    }
    case "closeInspector":
      return { ...state, inspector: null };
    case "moveInspectorRow": {
      if (state.inspector === null || event.rowCount <= 0) return state;
      const nextRow = Math.max(
        0,
        Math.min(event.rowCount - 1, state.inspector.rowIndex + event.delta),
      );
      if (nextRow === state.inspector.rowIndex) return state;
      return {
        ...state,
        inspector: { ...state.inspector, rowIndex: nextRow, scrollOffset: 0 },
      };
    }
    case "moveInspectorCol": {
      if (state.inspector === null || event.colCount <= 0) return state;
      const nextCol = Math.max(
        0,
        Math.min(event.colCount - 1, state.inspector.colIndex + event.delta),
      );
      if (nextCol === state.inspector.colIndex) return state;
      return {
        ...state,
        inspector: { ...state.inspector, colIndex: nextCol, scrollOffset: 0 },
      };
    }
    case "toggleInspectorScope": {
      if (state.inspector === null) return state;
      return {
        ...state,
        inspector: {
          ...state.inspector,
          scope: state.inspector.scope === "cell" ? "row" : "cell",
          scrollOffset: 0,
        },
      };
    }
    case "scrollInspectorDetail": {
      if (state.inspector === null) return state;
      const nextScroll = Math.max(
        0,
        Math.min(
          Math.max(0, event.maxScroll),
          state.inspector.scrollOffset + event.delta,
        ),
      );
      if (nextScroll === state.inspector.scrollOffset) return state;
      return {
        ...state,
        inspector: { ...state.inspector, scrollOffset: nextScroll },
      };
    }
    case "openCommandPalette":
      return { ...state, commandPalette: { query: "", index: 0 } };
    case "closeCommandPalette":
      return { ...state, commandPalette: null };
    case "setCommandPaletteQuery":
      if (state.commandPalette === null) return state;
      return {
        ...state,
        commandPalette: { query: event.query, index: 0 },
      };
    case "moveCommandPalette": {
      if (state.commandPalette === null) return state;
      if (event.count <= 0) return state;
      const wrapped = wrapIndex(
        state.commandPalette.index + event.delta,
        event.count,
      );
      return {
        ...state,
        commandPalette: { ...state.commandPalette, index: wrapped },
      };
    }
    default: {
      const _exhaustive: never = event;
      return _exhaustive;
    }
  }
}

export type { ReadlineState };

function appendPastQuery(
  state: AppState,
  sql: string,
  outcome: QueryOutcome,
): AppState {
  const id = state.nextPastQueryId;
  return {
    ...state,
    pastQueries: [...state.pastQueries, { id, sql, outcome }].slice(
      -MAX_PAST_QUERIES,
    ),
    nextPastQueryId: id + 1,
  };
}
