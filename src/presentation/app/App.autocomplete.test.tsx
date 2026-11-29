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

const HOME = "\x01";
const RIGHT = "\x1b[C";

describe("App header in a short terminal", () => {
  let app: TestApp;

  afterEach(async () => {
    await app.cleanup();
  });

  it("drops the logo below 25 rows so results keep the space", async () => {
    app = await mountTestApp({ rows: 20 });

    expect(app.frame()).toContain("SQLITO");
    expect(app.frame()).not.toContain("█████");
  });

  it("keeps the logo in a tall terminal", async () => {
    app = await mountTestApp({ rows: 40 });

    expect(app.frame()).toContain("█████");
  });
});

describe("App autocomplete", () => {
  let app: TestApp;

  afterEach(async () => {
    await app.cleanup();
  });

  async function moveCursorTo(column: number): Promise<void> {
    await app.send(HOME);
    for (let i = 0; i < column; i++) await app.send(RIGHT);
  }

  it("completes the word at the cursor, not the end of the prompt", async () => {
    app = await mountTestApp({ setup: "CREATE TABLE Users (id)" });
    await app.send("select * from  where id = 1");
    await moveCursorTo(14);

    await app.send("Use");
    await app.send("\t");
    await app.send("\r");

    expect(app.frame()).toContain("select * from Users▌ where id = 1");
  });

  it("types at the cursor while the popup is open", async () => {
    app = await mountTestApp({ setup: "CREATE TABLE Users (id)" });
    await app.send("select * from  where id = 1");
    await moveCursorTo(14);

    await app.send("Us");
    await app.send("\t");
    await app.send("e");

    expect(app.frame()).toContain("select * from Use▌ where id = 1");
  });

  it("quotes a completed name that is not a bare identifier", async () => {
    app = await mountTestApp({ setup: 'CREATE TABLE "order items" (id)' });
    await app.send("select * from ord");

    await app.send("\t");
    await app.send("\r");

    expect(app.frame()).toContain('select * from "order items"');
  });
});
