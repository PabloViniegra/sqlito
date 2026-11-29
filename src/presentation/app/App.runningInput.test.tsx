import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.XDG_DATA_HOME = mkdtempSync(join(tmpdir(), "sqlito-test-"));
process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), "sqlito-test-"));
import { describe, expect, it } from "vitest";
import { mountTestApp } from "../../shared/utils/mountTestApp.tsx";

describe("App input while a query runs", () => {
  it("keeps the next query and says why Enter did not run it", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const app = await mountTestApp({
      wrapDb: (db) =>
        // SAFETY: the prototype is the real Database, so every method not overridden here still resolves
        Object.assign(Object.create(db) as typeof db, {
          execute: async (...args: Parameters<typeof db.execute>) => {
            await gate;
            return db.execute(...args);
          },
        }),
    });
    try {
      await app.send("SELECT 1;");
      await app.send("\r");
      await app.send("SELECT 2;");
      await app.send("\r");

      expect(app.frame()).toContain("SELECT 2;");
      expect(app.frame()).toMatch(/still running/i);
      release();
    } finally {
      release();
      await app.cleanup();
    }
  });
});
