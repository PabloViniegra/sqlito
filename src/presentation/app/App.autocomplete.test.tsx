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
const LEFT = "\x1b[D";
const RIGHT = "\x1b[C";
const DELETE = "\x1b[3~";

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

  it("replaces the whole identifier when the cursor is inside a word", async () => {
    app = await mountTestApp({ setup: "CREATE TABLE Users (id)" });
    await app.send("select * from Usrs");
    await app.send(LEFT);
    await app.send(LEFT);

    await app.send("\t");
    await app.send("\r");

    expect(app.frame()).toContain("select * from Users▌");
    expect(app.frame()).not.toContain("Users▌rs");
  });

  it.each(['"order ite"', "[order ite]", "`order ite`"])(
    "completes inside the quoted identifier %s",
    async (identifier) => {
      app = await mountTestApp({ setup: 'CREATE TABLE "order items" (id)' });
      await app.send("select * from " + identifier);
      await app.send(LEFT);

      await app.send("\t");
      await app.send("\r");

      expect(app.frame()).toContain('select * from "order items"▌');
    },
  );

  it("does not replace a string literal with a keyword", async () => {
    app = await mountTestApp();
    await app.send("select 'sel'");
    await app.send(LEFT);
    await app.send("\t");
    await app.send("\r");

    expect(app.frame()).toContain("select 'sel▌'");
  });

  it("deletes after the cursor and updates the open suggestion list", async () => {
    app = await mountTestApp({ setup: "CREATE TABLE Users (id)" });
    await app.send("select * from UsX");
    await app.send(LEFT);
    await app.send("\t");
    await app.send(DELETE);

    expect(app.frame()).toContain("select * from Us▌");
    expect(app.frame()).not.toContain("Us▌X");
    expect(app.frame()).toContain("Users");
  });

  it("closes the popup and moves the cursor on Left", async () => {
    app = await mountTestApp();
    await app.send("sele");
    await app.send("\t");
    await app.send(LEFT);

    expect(app.frame()).toContain("> sel▌e");
    expect(app.frame()).not.toContain("COMPLETE");
  });

  it("inserts bracketed paste into the prompt while autocomplete is open", async () => {
    app = await mountTestApp();
    await app.send("select ");
    await app.send("\t");
    await app.send("\x1b[200~42 AS answer\x1b[201~");

    expect(app.frame()).toContain("select 42 AS answer▌");
    expect(app.frame()).not.toContain("COMPLETE");
  });

  it("uses the updated filter when text and Enter arrive together", async () => {
    app = await mountTestApp();
    await app.send("\t");
    await app.send("sele\r");

    expect(app.frame()).toContain("> SELECT▌");
    expect(app.frame()).not.toContain("COMPLETE");
  });

  it.each([
    ["reports.dai", '"reports.daily"'],
    ["u.rep", 'u."reports.daily"'],
  ])(
    "completes %s without duplicating or losing its qualifier",
    async (input, completed) => {
      app = await mountTestApp({
        setup:
          'CREATE TABLE users ("reports.daily" INTEGER); INSERT INTO users VALUES (42);',
      });
      await app.send("select * from users u where " + input);
      await app.send("\t");
      await app.send("\t");

      expect(app.frame()).toContain("where " + completed + "▌");

      await app.send("\r");
      expect(app.frame()).toMatch(/\|\s*42\s*\|/);
    },
  );

  it("keeps clause keywords after a table name and suggests columns after WHERE", async () => {
    const columns = Array.from({ length: 10 }, (_, i) => "c" + i).join(", ");
    app = await mountTestApp({ setup: "CREATE TABLE users (" + columns + ")" });
    await app.send("SELECT * FROM users ");
    await app.send("\t");

    expect(app.frame()).toMatch(/kw +WHERE/);

    await app.send("\x1b");
    await app.send("WHERE ");
    await app.send("\t");
    await app.send("\t");

    expect(app.frame()).toContain("WHERE c0▌");
  });

  it("ignores FROM and JOIN inside SQL literals when building the column scope", async () => {
    app = await mountTestApp({ setup: "CREATE TABLE users (secret_id)" });
    await app.send("SELECT 'FROM users JOIN users', ");
    await app.send("\t");

    expect(app.frame()).toContain("COMPLETE");
    expect(app.frame()).not.toContain("secret_id");
  });
});
