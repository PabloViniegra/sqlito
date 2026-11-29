import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.XDG_DATA_HOME = mkdtempSync(join(tmpdir(), "sqlito-test-"));
process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), "sqlito-test-"));
import { afterEach, describe, expect, it } from "vitest";
import {
  mountTestApp,
  type TestApp,
} from "../../shared/utils/mountTestApp.tsx";

describe("App chunked input", () => {
  let app: TestApp;

  afterEach(async () => {
    await app.cleanup();
  });

  it("submits when typed text and Enter arrive in one chunk", async () => {
    app = await mountTestApp();

    await app.send("SELECT 41 + 1 AS answer;\r");

    expect(app.frame()).toContain("42");
    expect(app.frame()).not.toContain("SELECT 41 + 1 AS answer;\r");
  });

  it("applies each key of a repeated navigation chunk in the inspector", async () => {
    app = await mountTestApp({
      setup:
        "CREATE TABLE t (n); INSERT INTO t VALUES (10),(11),(12),(13),(14);",
    });
    await app.send("SELECT n FROM t;");
    await app.send("\r");
    await app.send("\x0f");

    await app.send("jjj");

    expect(app.frame()).toMatch(/row 4\s*\/\s*5|4\s*\/\s*5/);
  });
});
