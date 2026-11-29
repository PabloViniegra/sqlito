import BetterSqlite3 from "better-sqlite3";
import { render } from "ink";
import stripAnsi from "strip-ansi";
import { describe, expect, it } from "vitest";
import { BetterSqliteDatabase } from "../../infrastructure/sqlite/BetterSqliteDatabase.ts";
import { SqliteSchemaRepository } from "../../infrastructure/sqlite/SqliteSchemaRepository.ts";
import { fakeStdin, fakeStdout } from "../../shared/utils/inkTestStreams.ts";
import { App } from "./App.tsx";

const ENTER = "\r";
const ESC = "\u001B";
const CTRL_O = String.fromCharCode(0x0f);
const SHIFT_RIGHT = "\u001B[1;2C";

const tick = () => new Promise<void>((r) => setImmediate(r));
const settle = () => new Promise<void>((r) => setTimeout(r, 30));

async function mountApp(columns = 60, rows = 24) {
  const driver = new BetterSqlite3(":memory:");
  driver.exec(
    `CREATE TABLE items (
      id INTEGER,
      c1 TEXT, c2 TEXT, c3 TEXT, c4 TEXT, c5 TEXT, c6 TEXT, c7 TEXT, c8 TEXT,
      payload TEXT
    );
    INSERT INTO items VALUES (
      1, 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', '{"role":"admin"}'
    );
    INSERT INTO items VALUES (
      2, 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'plain-second'
    );`,
  );
  const db = new BetterSqliteDatabase(driver);
  const schema = new SqliteSchemaRepository(db);
  const stdout = fakeStdout(columns, rows);
  const stdin = fakeStdin();
  // SAFETY: Ink's render accepts Node streams; FakeStdin/FakeStdout satisfy that surface at runtime.
  const instance = render(<App db={db} schema={schema} dbPath=":memory:" />, {
    // SAFETY: FakeStdin implements the readable stream surface used by Ink.
    stdin: stdin as NodeJS.ReadStream,
    // SAFETY: FakeStdout implements the writable stream surface used by Ink.
    stdout: stdout as NodeJS.WriteStream,
    exitOnCtrlC: false,
    patchConsole: false,
    interactive: true,
  });
  await settle();
  const output = () => stripAnsi(stdout.buffer).replace(/\r/g, "");
  return {
    output,
    async send(data: string) {
      stdin.write(data);
      await settle();
    },
    async waitFor(needle: string, timeoutMs = 2000) {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (output().includes(needle)) return;
        await settle();
      }
      expect(output()).toContain(needle);
    },
    async cleanup() {
      instance.unmount();
      await tick();
      driver.close();
    },
  };
}

describe("App view modes, horizontal scroll, and result inspector", () => {
  it("switches output modes via .mode", async () => {
    const app = await mountApp(80, 24);
    try {
      await app.send("SELECT id, payload FROM items WHERE id = 1");
      await app.send(ENTER);
      await app.waitFor("1 rows");

      await app.send(".mode vertical");
      await app.send(ENTER);
      await app.waitFor("-[ RECORD 1 ]");
      expect(app.output()).toContain("mode set to vertical");

      await app.send(".mode jsonl");
      await app.send(ENTER);
      await app.waitFor('{"id":1,');
    } finally {
      await app.cleanup();
    }
  });

  it("scrolls wide tables horizontally with Shift+Right", async () => {
    const app = await mountApp(44, 24);
    try {
      await app.send("SELECT * FROM items WHERE id = 1");
      await app.send(ENTER);
      await app.waitFor("more cols");

      await app.send(SHIFT_RIGHT);
      await app.waitFor("cols 2-");

      // opening inspector while horizontally scrolled lands on the first visible column
      await app.send(CTRL_O);
      await app.waitFor("INSPECT");
      expect(app.output()).toContain("row 1/1 · c1 (2/10)");
    } finally {
      await app.cleanup();
    }
  });

  it("opens the result inspector with Ctrl+O, navigates cells, toggles row view, and closes with Esc", async () => {
    const app = await mountApp(80, 24);
    try {
      await app.send("SELECT id, payload FROM items");
      await app.send(ENTER);
      await app.waitFor("2 rows");

      await app.send(CTRL_O);
      await app.waitFor("INSPECT");
      expect(app.output()).toContain("row 1/2 · id (1/2)");

      await app.send("l");
      await app.waitFor('"role": "admin"');

      await app.send("j");
      await app.waitFor("row 2/2 · payload (2/2)");
      expect(app.output()).toContain("plain-second");

      await app.send("r");
      await app.waitFor("row 2/2 · full row");

      await app.send(ESC);
      await app.send("SELECT 99 AS after_inspect");
      await app.send(ENTER);
      await app.waitFor("after_inspect");
      expect(app.output()).toContain("99");
    } finally {
      await app.cleanup();
    }
  });
});
