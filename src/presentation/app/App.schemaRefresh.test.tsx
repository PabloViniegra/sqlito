import BetterSqlite3 from "better-sqlite3";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.XDG_DATA_HOME = mkdtempSync(join(tmpdir(), "sqlito-test-"));
process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), "sqlito-test-"));
import { describe, expect, it } from "vitest";
import { mountTestApp } from "../../shared/utils/mountTestApp.tsx";

describe("App schema refresh", () => {
  it("offers a table another connection created once any query has run", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "sqlito-db-")), "shared.db");
    const app = await mountTestApp({ file, setup: "CREATE TABLE mine (a)" });
    const other = new BetterSqlite3(file);
    try {
      other.exec("CREATE TABLE external_one (b)");

      await app.send("SELECT 1;");
      await app.send("\r");
      await app.send("SELECT * FROM exte");
      await app.send("\t");

      expect(app.frame()).toContain("external_one");
    } finally {
      other.close();
      await app.cleanup();
    }
  });
});
