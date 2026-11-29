import BetterSqlite3 from "better-sqlite3";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { render } from "ink";

const dataHome = mkdtempSync(join(tmpdir(), "sqlito-test-"));
process.env.XDG_DATA_HOME = dataHome;
process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), "sqlito-test-"));
import { describe, expect, it } from "vitest";
import { App } from "./App.tsx";
import { BetterSqliteDatabase } from "../../infrastructure/sqlite/BetterSqliteDatabase.ts";
import { SqliteSchemaRepository } from "../../infrastructure/sqlite/SqliteSchemaRepository.ts";
import { untilQuiet } from "../../shared/utils/test-helpers.ts";
import { fakeStdin, fakeStdout } from "../../shared/utils/inkTestStreams.ts";

const UP = "\u001B[A";

describe("App history after a restart", () => {
  it("recalls the most recent persisted query first on ↑", async () => {
    mkdirSync(join(dataHome, "sqlito"), { recursive: true });
    writeFileSync(
      join(dataHome, "sqlito", "history.jsonl"),
      [
        { sql: "SELECT 'oldest'", outcome: "ok", timestamp: 1 },
        { sql: "SELECT 'newest'", outcome: "ok", timestamp: 2 },
      ]
        .map((e) => JSON.stringify(e))
        .join("\n") + "\n",
    );
    const driver = new BetterSqlite3(":memory:");
    const db = new BetterSqliteDatabase(driver);
    const schema = new SqliteSchemaRepository(db);
    const stdout = fakeStdout(100, 30);
    const stdin = fakeStdin();
    // SAFETY: the fake streams satisfy the surface Ink uses at runtime.
    const instance = render(<App db={db} schema={schema} dbPath=":memory:" />, {
      stdin: stdin as NodeJS.ReadStream,
      stdout: stdout as NodeJS.WriteStream,
      exitOnCtrlC: false,
      patchConsole: false,
      interactive: true,
    });
    try {
      await untilQuiet(() => stdout.frames.length);
      stdin.write(UP);
      await untilQuiet(() => stdout.frames.length);

      const frame = stdout.frames[stdout.frames.length - 1] ?? "";
      expect(frame).toContain("SELECT 'newest'");
    } finally {
      instance.unmount();
      driver.close();
    }
  });
});
