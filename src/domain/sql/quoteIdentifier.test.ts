import { describe, expect, it } from "vitest";
import { quoteIdentifier } from "./quoteIdentifier.ts";

describe("quoteIdentifier", () => {
  it("leaves bare identifiers alone, unicode included", () => {
    expect(quoteIdentifier("users")).toBe("users");
    expect(quoteIdentifier("café")).toBe("café");
  });

  it("quotes names with spaces, keywords and embedded quotes", () => {
    expect(quoteIdentifier("order items")).toBe('"order items"');
    expect(quoteIdentifier("order")).toBe('"order"');
    expect(quoteIdentifier('a"b')).toBe('"a""b"');
    expect(quoteIdentifier("1st")).toBe('"1st"');
  });
});
