import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import BetterSqlite3 from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resolveDatabaseTarget } from "./resolveDatabaseTarget.ts";

describe("resolveDatabaseTarget", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "sqlito-target-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("opens :memory: as an in-memory database", () => {
    expect(resolveDatabaseTarget(":memory:", dir)).toEqual({
      ok: true,
      path: ":memory:",
    });
  });

  it("accepts an existing SQLite file", () => {
    const file = join(dir, "real.db");
    new BetterSqlite3(file).exec("CREATE TABLE t (a)");

    expect(resolveDatabaseTarget("real.db", dir)).toEqual({
      ok: true,
      path: file,
    });
  });

  it("accepts an empty file, which SQLite treats as a new database", () => {
    writeFileSync(join(dir, "empty.db"), "");

    expect(resolveDatabaseTarget("empty.db", dir)).toMatchObject({ ok: true });
  });

  it("rejects an empty path instead of opening the working directory", () => {
    expect(resolveDatabaseTarget("", dir)).toEqual({
      ok: false,
      reason: "no database path given",
    });
  });

  it("explains that a missing file does not exist", () => {
    expect(resolveDatabaseTarget("nope.db", dir)).toEqual({
      ok: false,
      reason: "no such file",
    });
  });

  it("rejects a directory", () => {
    mkdirSync(join(dir, "folder"));

    expect(resolveDatabaseTarget("folder", dir)).toEqual({
      ok: false,
      reason: "is a directory",
    });
  });

  it("rejects a file that is not a SQLite database", () => {
    writeFileSync(join(dir, "notes.txt"), "hello, this is plain text");

    expect(resolveDatabaseTarget("notes.txt", dir)).toEqual({
      ok: false,
      reason: "not a SQLite database",
    });
  });
});
