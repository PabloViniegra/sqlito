import BetterSqlite3 from "better-sqlite3";
import { render } from "ink";
import type { Database } from "../../domain/database/Database.ts";
import { App } from "../../presentation/app/App.tsx";
import { BetterSqliteDatabase } from "../../infrastructure/sqlite/BetterSqliteDatabase.ts";
import { SqliteSchemaRepository } from "../../infrastructure/sqlite/SqliteSchemaRepository.ts";
import { fakeStdin, fakeStdout } from "./inkTestStreams.ts";
import { untilQuiet } from "./test-helpers.ts";

export type TestApp = {
  driver: BetterSqlite3.Database;
  db: Database;
  frame: () => string;
  output: () => string;
  send: (data: string) => Promise<void>;
  cleanup: () => Promise<void>;
  exited: () => boolean;
};

/** Mounts the real App over a better-sqlite3 connection; callers isolate XDG dirs. */
export async function mountTestApp({
  file = ":memory:",
  setup = "",
  columns = 120,
  rows = 40,
  wrapDb = (db) => db,
  readonly = false,
}: {
  file?: string;
  setup?: string;
  columns?: number;
  rows?: number;
  wrapDb?: (db: Database) => Database;
  readonly?: boolean;
} = {}): Promise<TestApp> {
  const driver = new BetterSqlite3(file);
  if (setup !== "") driver.exec(setup);
  const db = wrapDb(new BetterSqliteDatabase(driver));
  const schema = new SqliteSchemaRepository(db);
  const stdout = fakeStdout(columns, rows);
  const stdin = fakeStdin();
  // SAFETY: the fake streams satisfy the surface Ink uses at runtime.
  const instance = render(
    <App db={db} schema={schema} dbPath={file} readonly={readonly} />,
    {
      stdin: stdin as NodeJS.ReadStream,
      stdout: stdout as NodeJS.WriteStream,
      exitOnCtrlC: false,
      patchConsole: false,
      interactive: true,
    },
  );
  let exited = false;
  void instance.waitUntilExit().finally(() => (exited = true));
  await untilQuiet(() => stdout.frames.length);
  return {
    exited: () => exited,
    driver,
    db,
    frame: () => stdout.frames[stdout.frames.length - 1] ?? "",
    output: () => stdout.buffer,
    async send(data: string) {
      stdin.write(data);
      await untilQuiet(() => stdout.frames.length);
    },
    async cleanup() {
      instance.unmount();
      await new Promise((r) => setImmediate(r));
      driver.close();
    },
  };
}
