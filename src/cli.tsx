import { Command } from "commander";
import { render, type Instance } from "ink";
import pkg from "../package.json" with { type: "json" };
import type { Database } from "./domain/database/Database.ts";
import type { SchemaRepository } from "./domain/schema/SchemaRepository.ts";
import { App } from "./presentation/app/App.tsx";
import { SqliteSchemaRepository } from "./infrastructure/sqlite/SqliteSchemaRepository.ts";
import { WorkerDatabase } from "./infrastructure/sqlite/WorkerDatabase.ts";
import { resolveDatabaseTarget } from "./infrastructure/sqlite/resolveDatabaseTarget.ts";

export type MountOptions = {
  stdin?: NodeJS.ReadStream;
  stdout?: NodeJS.WriteStream;
  patchConsole?: boolean;
  interactive?: boolean;
};

export function mountApp(
  handle: {
    db: Database;
    schema: SchemaRepository;
    dbPath: string;
    readonly?: boolean;
  },
  options: MountOptions = {},
): Instance {
  // Ink 7 has no <FullScreen> component (public exports are Box, Text, Static,
  // Transform, Newline, Spacer only). The `alternateScreen` render option is
  // the canonical alternate-screen entry; it emits \x1b[?1049h on mount and
  // \x1b[?1049l + \x1b[?25h on unmount. PRD §Modules `useFullscreenApp.ts`
  // was authored against a non-existent API; this flag replaces it.
  return render(
    <App
      db={handle.db}
      schema={handle.schema}
      dbPath={handle.dbPath}
      readonly={handle.readonly === true}
    />,
    {
      alternateScreen: true,
      // ^C must reach the app: it cancels a running query and quits otherwise
      exitOnCtrlC: false,
      ...(options.stdin !== undefined && { stdin: options.stdin }),
      ...(options.stdout !== undefined && { stdout: options.stdout }),
      ...(options.patchConsole !== undefined && {
        patchConsole: options.patchConsole,
      }),
      ...(options.interactive !== undefined && {
        interactive: options.interactive,
      }),
    },
  );
}

const SIGNAL_EXIT_CODES = { SIGHUP: 129, SIGTERM: 143 } as const;

type SignalTarget = {
  on(signal: keyof typeof SIGNAL_EXIT_CODES, listener: () => void): void;
  exit(code: number): void;
};

// A worker blocked in native SQLite never sees its parent die, so the parent
// must kill it before exiting or it keeps running (and locking) as an orphan.
export function installSignalHandlers(
  app: { unmount: () => void; terminate: () => void },
  proc: SignalTarget = process,
): void {
  for (const [signal, code] of Object.entries(SIGNAL_EXIT_CODES)) {
    // SAFETY: Object.entries widens the literal keys of SIGNAL_EXIT_CODES to string.
    proc.on(signal as keyof typeof SIGNAL_EXIT_CODES, () => {
      app.unmount();
      app.terminate();
      proc.exit(code);
    });
  }
}

export function run(argv: readonly string[]): void {
  const program = new Command();
  program
    .name("sqlito")
    .version(pkg.version)
    .argument("<database>", "path to a SQLite database file")
    .option("--readonly", "open the database read-only")
    .action((databaseArg: string, options: { readonly?: boolean }) => {
      const target = resolveDatabaseTarget(databaseArg);
      if (!target.ok) {
        process.stderr.write(
          `sqlito: cannot open database '${databaseArg}': ${target.reason}\n`,
        );
        process.exit(1);
        return;
      }
      if (process.stdin.isTTY !== true) {
        process.stderr.write(
          "sqlito: stdin is not a terminal; sqlito is interactive only\n",
        );
        process.exit(1);
        return;
      }
      const dbPath = target.path;
      const db = new WorkerDatabase(dbPath, {
        readonly: options.readonly === true,
        fileMustExist: dbPath !== ":memory:",
      });
      const schema = new SqliteSchemaRepository(db);
      const instance = mountApp({
        db,
        schema,
        dbPath,
        readonly: options.readonly === true,
      });
      installSignalHandlers({
        unmount: () => instance.unmount(),
        terminate: () => db.terminate(),
      });
    });

  program.parse(argv);
}
