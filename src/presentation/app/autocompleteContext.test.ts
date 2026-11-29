import { describe, expect, it } from "vitest";
import {
  deriveAutocompleteContext,
  findReferencedTable,
  parseFromClause,
  completionTokenAtCursor,
} from "./autocompleteContext.ts";

describe("parseFromClause", () => {
  it("returns the table name when FROM has no alias", () => {
    expect(parseFromClause("SELECT * FROM users")).toEqual({ name: "users" });
  });

  it("returns the table name and alias when FROM has an alias", () => {
    expect(parseFromClause("SELECT * FROM users u")).toEqual({
      name: "users",
      alias: "u",
    });
  });

  it("returns the alias when FROM uses the AS keyword", () => {
    expect(parseFromClause("SELECT * FROM users AS u")).toEqual({
      name: "users",
      alias: "u",
    });
  });

  it("strips line comments before parsing", () => {
    expect(
      parseFromClause("SELECT 1;\n-- FROM skip\nSELECT * FROM users"),
    ).toEqual({
      name: "users",
    });
  });

  it("strips block comments before parsing", () => {
    expect(parseFromClause("/* FROM skip */ SELECT * FROM users")).toEqual({
      name: "users",
    });
  });

  it("returns the last FROM clause when there are multiple", () => {
    expect(
      parseFromClause("SELECT * FROM users u JOIN orders o ON u.id = o.uid"),
    ).toEqual({ name: "users", alias: "u" });
  });

  it("matches case-insensitively", () => {
    expect(parseFromClause("select * from Users")).toEqual({ name: "Users" });
  });

  it("returns undefined when there is no FROM clause", () => {
    expect(parseFromClause("SELECT 1")).toBeUndefined();
  });

  it("returns undefined when the trailing identifier is incomplete", () => {
    expect(parseFromClause("SELECT * FROM")).toBeUndefined();
  });
});

describe("findReferencedTable", () => {
  it("returns the table name when the identifier matches the alias", () => {
    expect(findReferencedTable("SELECT * FROM users u", "u")).toBe("users");
  });

  it("returns the table name when the identifier matches the table name", () => {
    expect(findReferencedTable("SELECT * FROM users", "users")).toBe("users");
  });

  it("returns undefined when the identifier is unrelated", () => {
    expect(findReferencedTable("SELECT * FROM users u", "z")).toBeUndefined();
  });

  it("returns undefined when there is no FROM clause", () => {
    expect(findReferencedTable("SELECT 1", "users")).toBeUndefined();
  });
});

describe("deriveAutocompleteContext", () => {
  it("returns the trailing token as prefix and no context for empty sql", () => {
    const ac = deriveAutocompleteContext("");
    expect(ac).toEqual({ prefix: "", context: {} });
  });

  it("returns the trailing token as prefix for plain keywords", () => {
    const ac = deriveAutocompleteContext("SELE");
    expect(ac).toEqual({ prefix: "SELE", context: {} });
  });

  it("resolves the alias with an empty column prefix", () => {
    const ac = deriveAutocompleteContext("SELECT * FROM users u.");
    expect(ac).toEqual({
      prefix: "",
      context: { referencedTable: "users" },
    });
  });

  it("returns the filter portion after the dot in prefix 'u.i'", () => {
    const ac = deriveAutocompleteContext("SELECT * FROM users u.i");
    expect(ac).toEqual({
      prefix: "i",
      context: { referencedTable: "users" },
    });
  });

  it("matches table name without alias when prefix is just '<name>.'", () => {
    const ac = deriveAutocompleteContext("SELECT * FROM users.");
    expect(ac).toEqual({
      prefix: "",
      context: { referencedTable: "users" },
    });
  });

  it("falls back to plain prefix when identifier is unknown", () => {
    const unrelated = deriveAutocompleteContext("SELECT * FROM users u. z.");
    expect(unrelated).toEqual({
      prefix: "z.",
      context: { scopeTables: ["users"] },
    });
  });

  it("preserves uppercase typing and resolves it to the alias", () => {
    const ac = deriveAutocompleteContext("SELECT * FROM users U.");
    expect(ac).toEqual({
      prefix: "",
      context: { referencedTable: "users" },
    });
  });
});

describe("deriveAutocompleteContext resolves qualified columns", () => {
  const referenced = (prompt: string, cursor?: number) =>
    deriveAutocompleteContext(prompt, cursor).context.referencedTable;

  it("matches the alias regardless of case", () => {
    expect(referenced("select * from users U where u.")).toBe("users");
  });

  it("accepts unicode table names and aliases", () => {
    expect(referenced("select * from café ç where ç.")).toBe("café");
  });

  it("unquotes a quoted table name", () => {
    expect(referenced('select * from "order items" oi where oi.')).toBe(
      "order items",
    );
  });

  it("qualifies through the quoted table name itself", () => {
    const ac = deriveAutocompleteContext(
      'select * from "order items" where "order items".q',
    );
    expect(ac).toEqual({
      prefix: "q",
      context: { referencedTable: "order items" },
    });
  });

  it("resolves an alias declared by a JOIN", () => {
    expect(referenced("select * from a join tbl_1 t on t.")).toBe("tbl_1");
  });

  it("does not treat a clause keyword as an alias", () => {
    expect(referenced("select * from users where users.")).toBe("users");
  });

  it("stops the token at a comma", () => {
    const ac = deriveAutocompleteContext("select u.id,u. from users u", 14);
    expect(ac).toEqual({
      prefix: "",
      context: { referencedTable: "users" },
    });
  });
});

describe("deriveAutocompleteContext uses the cursor", () => {
  it("takes the word before the cursor, not the end of the prompt", () => {
    const ac = deriveAutocompleteContext("select * from Use where x = 1", 17);
    expect(ac.prefix).toBe("Use");
    expect(ac.context.precedingToken).toBe("FROM");
  });

  it("lists the tables in scope for unqualified column completion", () => {
    const ac = deriveAutocompleteContext("select na from users u join posts p");
    expect(ac).toEqual({
      prefix: "p",
      context: { scopeTables: ["users", "posts"] },
    });
    expect(
      deriveAutocompleteContext("select na from users u join posts p", 9),
    ).toEqual({ prefix: "na", context: { scopeTables: ["users", "posts"] } });
  });
});

describe("completionTokenAtCursor", () => {
  it("keeps the qualifier outside the replacement span", () => {
    const prompt = 'from "order items"."qty.so"';
    const start = prompt.indexOf('"qty');

    expect(completionTokenAtCursor(prompt, start + 5)).toEqual({
      start,
      end: prompt.length,
      prefix: '"qty.',
      qualifier: '"order items"',
    });
  });

  it("blocks completion inside a comment", () => {
    expect(deriveAutocompleteContext("select 1 -- sel")).toEqual({
      prefix: "",
      context: { inLiteralOrComment: true },
    });
  });

  it("inserts at the cursor without consuming whitespace", () => {
    expect(completionTokenAtCursor("from ", 5)).toEqual({
      start: 5,
      end: 5,
      prefix: "",
    });
  });
});
