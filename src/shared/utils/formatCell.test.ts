import stringWidth from "string-width";
import { describe, expect, it } from "vitest";
import { formatCell, truncateCell } from "./formatCell.ts";

describe("formatCell", () => {
  it('renders null as the literal "NULL"', () => {
    expect(formatCell(null)).toBe("NULL");
  });

  it('renders undefined as the literal "NULL"', () => {
    expect(formatCell(undefined)).toBe("NULL");
  });

  it("renders bigint as its numeric string", () => {
    expect(formatCell(42n)).toBe("42");
    expect(formatCell(BigInt("9007199254740993"))).toBe("9007199254740993");
  });

  it("renders finite numbers as their string form", () => {
    expect(formatCell(0)).toBe("0");
    expect(formatCell(-3.14)).toBe("-3.14");
  });

  it('renders booleans as "true" / "false"', () => {
    expect(formatCell(true)).toBe("true");
    expect(formatCell(false)).toBe("false");
  });

  it("returns plain strings unchanged", () => {
    expect(formatCell("Ada")).toBe("Ada");
    expect(formatCell("")).toBe("");
  });

  it("shows terminal escapes stored in data instead of emitting them", () => {
    const styled = "\u001b[31mhello\u001b[39m";
    expect(formatCell(styled)).toBe("\\x1b[31mhello\\x1b[39m");
    expect(formatCell("\u001b]8;;http://x\u001b\\")).not.toContain("\u001b");
  });

  it("makes layout-breaking characters visible", () => {
    expect(formatCell("a\nb\rc\td")).toBe("a\\nb\\rc\\td");
    expect(formatCell("\b\u0007\u007f\u009b")).toBe("\\x08\\x07\\x7f\\x9b");
    expect(formatCell("\u202eevil")).toBe("\\u{202e}evil");
    expect(formatCell("a\u200bb\ufeff")).toBe("a\\u{200b}b\\u{feff}");
  });

  it("keeps emoji joiner sequences intact", () => {
    expect(formatCell("👩\u200d💻")).toBe("👩\u200d💻");
  });

  it("falls back to JSON.stringify for nested objects", () => {
    expect(formatCell({ a: 1 })).toBe('{"a":1}');
    expect(formatCell([1, 2])).toBe("[1,2]");
  });

  it("renders blobs as a hex literal with their size", () => {
    expect(formatCell(Buffer.from("hi"))).toBe("x'6869' (2 B)");
    expect(formatCell(new Uint8Array([0xde, 0xad, 0xbe, 0xef]))).toBe(
      "x'DEADBEEF' (4 B)",
    );
  });

  it("abbreviates long blobs after eight bytes", () => {
    const blob = new Uint8Array(Array.from({ length: 20 }, (_, i) => i));
    expect(formatCell(blob)).toBe("x'0001020304050607…' (20 B)");
  });
});

describe("truncateCell", () => {
  it("returns short strings unchanged", () => {
    expect(truncateCell("hello", 10)).toBe("hello");
  });

  it("returns the original when width equals the visible width", () => {
    expect(truncateCell("hello", 5)).toBe("hello");
  });

  it("truncates over-width strings with an ellipsis", () => {
    const result = truncateCell("hello world", 6);
    expect(result.endsWith("…")).toBe(true);
    expect(stringWidth(result)).toBeLessThanOrEqual(6);
  });

  it("preserves visible width when ANSI styles wrap the text", () => {
    const styled = "\u001b[31mfoo bar baz qux\u001b[39m";
    const result = truncateCell(styled, 6);
    expect(stringWidth(result)).toBeLessThanOrEqual(6);
    expect(result.includes("…")).toBe(true);
  });

  it("returns an empty string when maxWidth is zero or negative", () => {
    expect(truncateCell("anything", 0)).toBe("");
    expect(truncateCell("anything", -1)).toBe("");
  });
});
