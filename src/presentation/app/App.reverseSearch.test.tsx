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

describe("App reverse search", () => {
  let app: TestApp;

  afterEach(async () => {
    await app.cleanup();
  });

  it("shows the search term and steps to older matches on repeated Ctrl+R", async () => {
    app = await mountTestApp();
    for (const sql of [
      "SELECT 'one' AS a;",
      "SELECT 'two' AS a;",
      "SELECT 3;",
    ]) {
      await app.send(sql);
      await app.send("\r");
    }

    await app.send("\x12");
    await app.send("'");
    expect(app.frame()).toMatch(/search\)`'`:\s*SELECT 'two' AS a;/);

    await app.send("\x12");

    expect(app.frame()).toMatch(/search\)`'`:\s*SELECT 'one' AS a;/);
  });
});
