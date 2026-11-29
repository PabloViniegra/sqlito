import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.XDG_DATA_HOME = mkdtempSync(join(tmpdir(), "sqlito-test-"));
process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), "sqlito-test-"));
import stripAnsi from "strip-ansi";
import { afterEach, describe, expect, it } from "vitest";
import {
  mountTestApp,
  type TestApp,
} from "../../shared/utils/mountTestApp.tsx";

const ROWS = 30;
const MANY_TABLES = Array.from(
  { length: 200 },
  (_, i) => `CREATE TABLE tbl_${String(i).padStart(4, "0")} (id);`,
).join("\n");

describe("App long dot-command output", () => {
  let app: TestApp;

  afterEach(async () => {
    await app.cleanup();
  });

  const lines = () => stripAnsi(app.frame()).split("\n");

  it("keeps .tables with many tables inside the terminal", async () => {
    app = await mountTestApp({ setup: MANY_TABLES, rows: ROWS });
    await app.send(".tables\r");

    expect(lines().length).toBeLessThanOrEqual(ROWS);
    expect(app.frame()).toMatch(/more lines/);
    expect(lines().some((l) => l.includes("history ·"))).toBe(true);
  });

  it("leaves the previous result visible while .help is shown", async () => {
    app = await mountTestApp({ rows: 24 });
    await app.send("SELECT 4242 AS answer\r");
    await app.send(".help\r");

    expect(app.frame()).toContain("4242");
  });

  it("dismisses the help text with Esc", async () => {
    app = await mountTestApp({ rows: ROWS });
    await app.send(".help\r");
    expect(app.frame()).toContain("Commands:");

    await app.send("\x1b");

    expect(app.frame()).not.toContain("Commands:");
  });

  it("closes an open overlay with a single Esc while a message is shown", async () => {
    app = await mountTestApp({ rows: ROWS });
    await app.send(".help\r");
    await app.send("\x12");
    expect(app.frame()).toContain("(reverse-i-search)");

    await app.send("\x1b");

    expect(app.frame()).not.toContain("(reverse-i-search)");
  });
});
