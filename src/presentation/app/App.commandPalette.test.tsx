import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  mountTestApp,
  type TestApp,
} from "../../shared/utils/mountTestApp.tsx";

process.env.XDG_DATA_HOME = mkdtempSync(join(tmpdir(), "sqlito-test-"));
process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), "sqlito-test-"));

const CTRL_P = "\x10";
const ENTER = "\r";

describe("App command palette", () => {
  let app: TestApp;

  afterEach(async () => {
    await app.cleanup();
  });

  it("loads a command that needs arguments for editing and runs it from the prompt", async () => {
    app = await mountTestApp();
    await app.send(CTRL_P);
    await app.send(".set");
    await app.send(ENTER);

    expect(app.frame()).toContain("> .set ▌");
    expect(app.frame()).not.toContain("missing name");

    await app.send("answer 42");
    await app.send(ENTER);
    expect(app.frame()).toContain("set :answer = 42");
  });

  it.each([".tables", ".tables\r"])(
    "runs %j and preserves the SQL draft",
    async (input) => {
      app = await mountTestApp({ setup: "CREATE TABLE palette_table (id)" });
      await app.send("SELECT id FROM ");
      await app.send(CTRL_P);
      await app.send(input);
      if (!input.endsWith(ENTER)) await app.send(ENTER);

      expect(app.frame()).toContain("palette_table");
      expect(app.frame()).toContain("SELECT id FROM ");
      expect(app.frame()).not.toContain("COMMAND");
    },
  );

  it("opens the inspector even when the palette hides the result", async () => {
    app = await mountTestApp({ columns: 80, rows: 11 });
    await app.send("SELECT 42 AS answer;");
    await app.send(ENTER);
    await app.send(CTRL_P);
    await app.send(".inspect");
    await app.send(ENTER);

    expect(app.frame()).toContain("INSPECT");
    expect(app.frame()).toContain("42");
    expect(app.frame()).not.toContain("No rows to inspect");
  });

  it("uses bracketed paste with a trailing return as a filter and preserves the draft", async () => {
    app = await mountTestApp();
    await app.send("SELECT keep_this");
    await app.send(CTRL_P);
    await app.send("\x1b[200~.quit\r\x1b[201~");

    expect(app.exited()).toBe(false);
    expect(app.frame()).toContain("> .quit");
    expect(app.frame()).toContain("1 match");

    await app.send("\x1b");
    expect(app.frame()).toContain("> SELECT keep_this▌");
  });
});
