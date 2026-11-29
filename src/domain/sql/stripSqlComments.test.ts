import { describe, expect, it } from "vitest";
import { firstKeyword, stripSqlComments } from "./stripSqlComments.ts";

describe("stripSqlComments", () => {
  it("removes comments, leaving a block comment as the whitespace SQLite reads it as", () => {
    expect(stripSqlComments("SELECT 1 -- note\n/* more */ + 2")).toBe(
      "SELECT 1 \n  + 2",
    );
  });

  it("treats a line-comment marker inside a block comment as part of the block", () => {
    expect(stripSqlComments("/* -- */ DROP TABLE t")).toBe("  DROP TABLE t");
  });

  it("keeps comment markers inside string literals and quoted identifiers", () => {
    const sql = `SELECT '-- no', "a/*b", [c--d], \`e*/f\` FROM t`;

    expect(stripSqlComments(sql)).toBe(sql);
  });

  it("keeps doubled quotes inside a literal", () => {
    const sql = "SELECT 'it''s -- fine'";

    expect(stripSqlComments(sql)).toBe(sql);
  });

  it("drops an unterminated block comment to the end", () => {
    expect(stripSqlComments("SELECT 1 /* open")).toBe("SELECT 1  ");
  });
});

describe("firstKeyword", () => {
  it("returns the first keyword after comments, upper-cased", () => {
    expect(firstKeyword("/* -- */\n  drop table t")).toBe("DROP");
  });

  it("returns null for comment-only or blank input", () => {
    expect(firstKeyword("-- nothing here")).toBeNull();
    expect(firstKeyword("   ")).toBeNull();
  });
});
