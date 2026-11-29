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

describe("App prompt keys", () => {
  let app: TestApp;

  afterEach(async () => {
    await app.cleanup();
  });

  it("applies Ctrl+U while the autocomplete popup is open", async () => {
    app = await mountTestApp({ setup: "CREATE TABLE zebra (a)" });
    await app.send("SELECT * FROM zeb");
    await app.send("\t");
    expect(app.frame()).toContain("zebra");

    await app.send("\x15");

    expect(app.frame()).not.toContain("FROM zeb");
  });

  it("inserts a newline on Ctrl+J instead of submitting", async () => {
    app = await mountTestApp();
    await app.send("SELECT 1");

    await app.send("\n");
    await app.send("+ 1 AS two");

    expect(app.frame()).toMatch(/SELECT 1\s*\n.*\+ 1 AS two/);
    expect(app.frame()).not.toContain("OK");
  });
});
