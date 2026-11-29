import BetterSqlite3 from "better-sqlite3";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { render } from "ink";

const dataHome = mkdtempSync(join(tmpdir(), "sqlito-test-"));
const configHome = mkdtempSync(join(tmpdir(), "sqlito-test-"));
process.env.XDG_DATA_HOME = dataHome;
process.env.XDG_CONFIG_HOME = configHome;
import { afterEach, describe, expect, it } from "vitest";
import { App } from "./App.tsx";
import { BetterSqliteDatabase } from "../../infrastructure/sqlite/BetterSqliteDatabase.ts";
import { SqliteSchemaRepository } from "../../infrastructure/sqlite/SqliteSchemaRepository.ts";
import { untilQuiet } from "../../shared/utils/test-helpers.ts";
import { fakeStdin, fakeStdout } from "../../shared/utils/inkTestStreams.ts";

let cleanup: (() => void) | undefined;

afterEach(() => {
  cleanup?.();
  cleanup = undefined;
});

async function mountFrame(): Promise<string> {
  const driver = new BetterSqlite3(":memory:");
  const db = new BetterSqliteDatabase(driver);
  const schema = new SqliteSchemaRepository(db);
  const stdout = fakeStdout(160, 30);
  const stdin = fakeStdin();
  // SAFETY: the fake streams satisfy the surface Ink uses at runtime.
  const instance = render(<App db={db} schema={schema} dbPath=":memory:" />, {
    stdin: stdin as NodeJS.ReadStream,
    stdout: stdout as NodeJS.WriteStream,
    exitOnCtrlC: false,
    patchConsole: false,
    interactive: true,
  });
  cleanup = () => {
    instance.unmount();
    driver.close();
  };
  await untilQuiet(() => stdout.frames.length);
  return stdout.frames[stdout.frames.length - 1] ?? "";
}

describe("App storage warnings", () => {
  it("shows a corrupt config file in the status bar", async () => {
    mkdirSync(join(configHome, "sqlito"), { recursive: true });
    writeFileSync(join(configHome, "sqlito", "config.json"), "{ nope");

    expect(await mountFrame()).toMatch(/config file .* corrupt/);
  });

  it("keeps running and warns when the history file cannot be read", async () => {
    mkdirSync(join(dataHome, "sqlito", "history.jsonl"), { recursive: true });

    expect(await mountFrame()).toMatch(/history .*unreadable/);
  });
});
