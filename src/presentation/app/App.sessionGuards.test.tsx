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

describe("App session guards", () => {
  let app: TestApp;

  afterEach(async () => {
    await app.cleanup();
  });

  it("marks an open transaction in the status bar until it ends", async () => {
    app = await mountTestApp({ setup: "CREATE TABLE t (a)" });

    await app.send("BEGIN;");
    await app.send("\r");
    expect(app.frame()).toMatch(/TX · :memory:/);

    await app.send("COMMIT;");
    await app.send("\r");
    expect(app.frame()).not.toMatch(/TX · :memory:/);
  });

  it("marks a read-only session in the status bar", async () => {
    app = await mountTestApp({ readonly: true });

    expect(app.frame()).toMatch(/\bRO\b/);
  });

  it("clears a draft on the first Ctrl+C instead of quitting", async () => {
    app = await mountTestApp();
    await app.send("SELECT half typed");

    await app.send("\x03");

    expect(app.exited()).toBe(false);
    expect(app.frame()).not.toContain("half typed");
  });

  it("asks for a second Ctrl+C before quitting with an open transaction", async () => {
    app = await mountTestApp();
    await app.send("BEGIN;");
    await app.send("\r");

    await app.send("\x03");
    expect(app.exited()).toBe(false);
    expect(app.frame()).toMatch(/transaction.*\^C again/i);

    await app.send("\x03");
    expect(app.exited()).toBe(true);
  });

  it("quits on Ctrl+C when nothing would be lost", async () => {
    app = await mountTestApp();

    await app.send("\x03");

    expect(app.exited()).toBe(true);
  });
});
