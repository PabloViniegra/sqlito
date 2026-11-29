import { plural } from "../../shared/utils/plural.ts";
import type { ExportCsv } from "../../application/commands/ExportCsv.ts";
import type { CopyCsv } from "../../application/commands/CopyCsv.ts";
import { COMMAND_DESCRIPTORS } from "../../application/commands/commandRegistry.ts";
import { HELP_TEXT } from "../../application/commands/helpText.ts";
import {
  parseDotCommand,
  type DotCommand,
} from "../../application/commands/parseCommand.ts";
import type { SchemaPrettyPrint } from "../../application/queries/SchemaPrettyPrint.ts";
import type { RunExplain } from "../../application/queries/RunExplain.ts";
import type { SaveFavorite } from "../../application/favorites/SaveFavorite.ts";
import type { RunFavorite } from "../../application/favorites/RunFavorite.ts";
import type { ForgetFavorite } from "../../application/favorites/ForgetFavorite.ts";
import type { SwitchTheme } from "../../application/theme/SwitchTheme.ts";
import { THEME_NAMES } from "../../domain/theme/Theme.ts";
import {
  InvalidVariableName,
  type SessionVariables,
} from "../../application/variables/SessionVariables.ts";
import type { PlanNode } from "../../domain/sql/PlanNode.ts";
import type { QueryOutcome } from "../../domain/sql/QueryOutcome.ts";
import {
  formatAvailableViewModes,
  parseViewMode,
  type ViewMode,
} from "../../domain/view/ViewMode.ts";
import cliTruncate from "cli-truncate";
import type { AppEvent, StatusMessage } from "./appReducer.ts";

export type AppDispatch = (event: AppEvent) => void;

export type DotCommandDeps = {
  dispatch: AppDispatch;
  exportCsv: ExportCsv;
  copyCsv: CopyCsv;
  schema: SchemaPrettyPrint;
  lastOutcome: QueryOutcome | null;
  onQuit: () => void;
  sessionVars: SessionVariables;
  variables: readonly [string, string][];
  runExplain: RunExplain;
  lastSql: string;
  showResult: (sql: string, outcome: QueryOutcome) => void;
  saveFavorite: SaveFavorite;
  runFavorite: RunFavorite;
  forgetFavorite: ForgetFavorite;
  favorites: readonly [string, string][];
  switchTheme: SwitchTheme;
  viewMode: ViewMode;
  themeName: string;
  expandedRowsOutcome: Extract<QueryOutcome, { kind: "rows" }> | null;
};

const FAVORITE_SQL_WIDTH = 60;

type CommandHandler<K extends DotCommand["kind"]> = (
  command: Extract<DotCommand, { kind: K }>,
  deps: DotCommandDeps,
) => void | Promise<void>;

type CommandEntry<K extends DotCommand["kind"]> =
  (typeof COMMAND_DESCRIPTORS)[K] & { run: CommandHandler<K> };

type CommandRegistry = { [K in DotCommand["kind"]]: CommandEntry<K> };

export const COMMAND_REGISTRY: CommandRegistry = {
  tables: {
    ...COMMAND_DESCRIPTORS.tables,
    run: async (_command, deps) =>
      setStatus(deps, await deps.schema.tables(), "info"),
  },
  schema: {
    ...COMMAND_DESCRIPTORS.schema,
    run: async (command, deps) => {
      const result = await deps.schema.schema(command.table);
      if (result.ok) setStatus(deps, result.text, "info");
      else setStatus(deps, result.error, "error");
    },
  },
  indexes: {
    ...COMMAND_DESCRIPTORS.indexes,
    run: async (_command, deps) =>
      setStatus(deps, await deps.schema.indexes(), "info"),
  },
  help: {
    ...COMMAND_DESCRIPTORS.help,
    run: (_command, deps) => setStatus(deps, HELP_TEXT, "info"),
  },
  quit: {
    ...COMMAND_DESCRIPTORS.quit,
    run: (_command, deps) => deps.onQuit(),
  },
  set: {
    ...COMMAND_DESCRIPTORS.set,
    run: (command, deps) => runSet(deps, command.name, command.raw),
  },
  unset: {
    ...COMMAND_DESCRIPTORS.unset,
    run: (command, deps) => runUnset(deps, command.name),
  },
  vars: {
    ...COMMAND_DESCRIPTORS.vars,
    run: (_command, deps) =>
      setStatus(deps, formatVars(deps.variables), "info"),
  },
  explain: {
    ...COMMAND_DESCRIPTORS.explain,
    run: (_command, deps) => runExplain(deps),
  },
  save: {
    ...COMMAND_DESCRIPTORS.save,
    run: (command, deps) => runSave(deps, command.name),
  },
  favorites: {
    ...COMMAND_DESCRIPTORS.favorites,
    run: (_command, deps) =>
      setStatus(deps, formatFavorites(deps.favorites), "info"),
  },
  run: {
    ...COMMAND_DESCRIPTORS.run,
    run: (command, deps) => runFavorite(deps, command.name),
  },
  forget: {
    ...COMMAND_DESCRIPTORS.forget,
    run: (command, deps) => forgetFavorite(deps, command.name),
  },
  export: {
    ...COMMAND_DESCRIPTORS.export,
    run: (command, deps) => runExport(deps, command.path),
  },
  theme: {
    ...COMMAND_DESCRIPTORS.theme,
    run: (command, deps) => runTheme(deps, command.name),
  },
  mode: {
    ...COMMAND_DESCRIPTORS.mode,
    run: (command, deps) => runMode(deps, command.name),
  },
  inspect: {
    ...COMMAND_DESCRIPTORS.inspect,
    run: (_command, deps) => runInspect(deps),
  },
  copy: {
    ...COMMAND_DESCRIPTORS.copy,
    run: (_command, deps) => runCopy(deps),
  },
};

function dispatchCommand<K extends DotCommand["kind"]>(
  command: Extract<DotCommand, { kind: K }>,
  deps: DotCommandDeps,
): void | Promise<void> {
  return COMMAND_REGISTRY[command.kind].run(command, deps);
}

export async function handleDotCommand(
  line: string,
  deps: DotCommandDeps,
): Promise<void> {
  const parsed = parseDotCommand(line);
  if (!parsed.ok) {
    setStatus(deps, parsed.error, "error");
    return;
  }
  try {
    const pending = dispatchCommand(parsed.command, deps);
    if (pending === undefined) return;
    // async commands may hold the database, so ^C must cancel rather than quit
    deps.dispatch({ type: "setRunning", running: true });
    try {
      await pending;
    } finally {
      deps.dispatch({ type: "setRunning", running: false });
    }
  } catch (err) {
    setStatus(deps, err instanceof Error ? err.message : String(err), "error");
  }
}

async function runSave(deps: DotCommandDeps, name: string): Promise<void> {
  const sql = deps.lastSql.trim();
  if (sql === "") {
    setStatus(deps, "nothing to save (run a query first)", "error");
    return;
  }
  let replaced: boolean;
  try {
    ({ replaced } = await deps.saveFavorite.save(name, sql));
  } catch (err) {
    setStatus(deps, err instanceof Error ? err.message : String(err), "error");
    return;
  }
  deps.dispatch({ type: "commitFavorite", name, sql });
  setStatus(deps, `${replaced ? "replaced" : "saved"} ${name}`, "info");
}

async function runFavorite(deps: DotCommandDeps, name: string): Promise<void> {
  let sql: string | undefined;
  try {
    sql = await deps.runFavorite.get(name);
  } catch (err) {
    setStatus(deps, err instanceof Error ? err.message : String(err), "error");
    return;
  }
  if (sql === undefined) {
    setStatus(deps, `no favorite named ${name}`, "error");
    return;
  }
  deps.dispatch({ type: "setPrompt", value: sql });
  setStatus(deps, `loaded ${name}`, "info");
}

async function forgetFavorite(
  deps: DotCommandDeps,
  name: string,
): Promise<void> {
  let existed: boolean;
  try {
    existed = await deps.forgetFavorite.forget(name);
  } catch (err) {
    setStatus(deps, err instanceof Error ? err.message : String(err), "error");
    return;
  }
  if (!existed) {
    setStatus(deps, `no favorite named ${name}`, "error");
    return;
  }
  deps.dispatch({ type: "removeFavorite", name });
  setStatus(deps, `forgot ${name}`, "info");
}

function formatFavorites(favorites: readonly [string, string][]): string {
  if (favorites.length === 0) return "No favorites";
  return [...favorites]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, sql]) => `${name}: ${cliTruncate(sql, FAVORITE_SQL_WIDTH)}`)
    .join("\n");
}

async function runExplain(deps: DotCommandDeps): Promise<void> {
  const outcome = await deps.runExplain.explainLast(deps.lastSql);
  if (outcome.kind === "error") {
    setStatus(deps, outcome.message, "error");
    return;
  }
  deps.showResult(`EXPLAIN QUERY PLAN ${deps.lastSql}`, outcome);
  const count = outcome.kind === "plan" ? countPlanNodes(outcome.nodes) : 0;
  setStatus(deps, `explained: ${plural(count, "node")}`, "info");
}

function countPlanNodes(nodes: readonly PlanNode[]): number {
  return nodes.reduce(
    (total, node) => total + 1 + countPlanNodes(node.children),
    0,
  );
}

function runSet(deps: DotCommandDeps, name: string, raw: string): void {
  try {
    deps.sessionVars.set(name, raw);
  } catch (err) {
    if (err instanceof InvalidVariableName) {
      setStatus(deps, err.message, "error");
      return;
    }
    throw err;
  }
  deps.dispatch({ type: "setVariable", name, raw });
  setStatus(deps, `set :${name} = ${raw}`, "info");
}

function runUnset(deps: DotCommandDeps, name: string): void {
  if (!deps.sessionVars.unset(name)) {
    setStatus(deps, `:${name} is not set`, "error");
    return;
  }
  deps.dispatch({ type: "unsetVariable", name });
  setStatus(deps, `unset :${name}`, "info");
}

function formatVars(variables: readonly [string, string][]): string {
  if (variables.length === 0) return "No variables set";
  return variables.map(([name, raw]) => `:${name} = ${raw}`).join("\n");
}

async function runExport(deps: DotCommandDeps, path: string): Promise<void> {
  if (deps.lastOutcome === null) {
    setStatus(deps, "No tabular result to export", "error");
    return;
  }
  if (deps.lastOutcome.kind !== "rows") {
    setStatus(deps, "No tabular result to export", "error");
    return;
  }
  setStatus(deps, `Exporting to ${path}… (^C to cancel)`, "info");
  try {
    const result = await deps.exportCsv.run(deps.lastOutcome, path);
    const note = result.partial ? " (loaded rows only)" : "";
    setStatus(
      deps,
      `Exported ${result.rowsWritten} rows to ${result.path}${note}`,
      "info",
    );
  } catch (err) {
    setStatus(deps, err instanceof Error ? err.message : String(err), "error");
  }
}

async function runCopy(deps: DotCommandDeps): Promise<void> {
  if (deps.lastOutcome === null || deps.lastOutcome.kind !== "rows") {
    setStatus(deps, "No tabular result to copy", "error");
    return;
  }
  try {
    const result = await deps.copyCsv.run(deps.lastOutcome);
    setStatus(deps, `Copied ${result.rowsWritten} rows to clipboard`, "info");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // clipboardy errors can be multi-line (e.g. xsel install instructions); StatusBar is single-line (ADR-0003)
    setStatus(deps, message.split("\n")[0], "error");
  }
}

async function runTheme(deps: DotCommandDeps, name?: string): Promise<void> {
  if (name === undefined) {
    setStatus(
      deps,
      `theme: ${deps.themeName} (available: ${THEME_NAMES.join(", ")})`,
      "info",
    );
    return;
  }
  try {
    const theme = await deps.switchTheme.switch(name);
    deps.dispatch({ type: "setTheme", theme });
    setStatus(deps, `theme set to ${theme.name}`, "info");
  } catch (err) {
    setStatus(deps, err instanceof Error ? err.message : String(err), "error");
  }
}

function runMode(deps: DotCommandDeps, name?: string): void {
  if (name === undefined) {
    setStatus(
      deps,
      `mode: ${deps.viewMode} (available: ${formatAvailableViewModes()})`,
      "info",
    );
    return;
  }
  const parsed = parseViewMode(name);
  if (parsed === null) {
    setStatus(
      deps,
      `unknown mode: ${name} (expected: ${formatAvailableViewModes()})`,
      "error",
    );
    return;
  }
  deps.dispatch({ type: "setViewMode", mode: parsed });
  setStatus(deps, `mode set to ${parsed}`, "info");
}

function runInspect(deps: DotCommandDeps): void {
  const target = deps.expandedRowsOutcome;
  if (target === null || target.rows.length === 0) {
    setStatus(deps, "No rows to inspect", "error");
    return;
  }
  deps.dispatch({ type: "openInspector", colCount: target.columns.length });
}

function setStatus(
  deps: DotCommandDeps,
  text: string,
  kind: StatusMessage["kind"],
): void {
  deps.dispatch({ type: "setStatus", status: { text, kind } });
}
