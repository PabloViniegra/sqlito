import stringWidth from "string-width";
import { describe, expect, it } from "vitest";
import { formatInspectCell, formatInspectRow } from "./formatInspectorValue.ts";

describe("formatInspectCell", () => {
  it("pretty-prints valid JSON strings", () => {
    const res = formatInspectCell('{"role":"admin","active":true}', 40);
    expect(res.isJson).toBe(true);
    expect(res.typeLabel).toBe("json");
    expect(res.lines).toEqual([
      "{",
      '  "role": "admin",',
      '  "active": true',
      "}",
    ]);
  });

  it("leaves invalid JSON strings as plain text", () => {
    const res = formatInspectCell("{not json", 40);
    expect(res.isJson).toBe(false);
    expect(res.typeLabel).toBe("text");
    expect(res.lines).toEqual(["{not json"]);
  });

  it("formats NULL, numbers, and blobs", () => {
    expect(formatInspectCell(null, 40)).toEqual({
      lines: ["NULL"],
      typeLabel: "null",
      isJson: false,
    });
    expect(formatInspectCell(42, 40).typeLabel).toBe("number");
    expect(formatInspectCell(new Uint8Array([1, 2, 3]), 40)).toEqual({
      lines: ["x'010203' (3 B)"],
      typeLabel: "blob",
      isJson: false,
    });
  });

  it("shows every byte of a blob", () => {
    const blob = new Uint8Array(Array.from({ length: 12 }, (_, i) => i));
    expect(formatInspectCell(blob, 80).lines).toEqual([
      "x'000102030405060708090A0B' (12 B)",
    ]);
  });

  it("keeps line breaks but escapes other control characters", () => {
    expect(formatInspectCell("a\u001b[31m\rb\tc\nd", 40).lines).toEqual([
      "a\\x1b[31m\\rb\\tc",
      "d",
    ]);
  });

  it("wraps long text within the given width", () => {
    const res = formatInspectCell("a".repeat(50), 20);
    expect(res.lines.length).toBeGreaterThan(1);
    for (const line of res.lines) {
      expect(stringWidth(line)).toBeLessThanOrEqual(20);
    }
  });
});

describe("formatInspectRow", () => {
  it("formats all columns of a row as aligned key-value pairs", () => {
    const lines = formatInspectRow(
      [
        { name: "id", type: "INTEGER" },
        { name: "meta", type: "TEXT" },
      ],
      [7, '{"ok":true}'],
      40,
    );
    expect(lines[0]).toBe("id   | 7");
    expect(lines[1]).toBe("meta | {");
    expect(lines[2]).toContain('"ok": true');
    for (const line of lines) {
      expect(stringWidth(line)).toBeLessThanOrEqual(40);
    }
  });
});

describe("formatInspectRow column names", () => {
  it("escapes control characters in a column name", () => {
    const out = formatInspectRow(
      [{ name: "a\nb\u001b[2J", type: null }],
      [1],
      80,
    ).join("\n");

    expect(out).not.toContain("\u001b");
    expect(out).toContain("a\\nb\\x1b[2J");
  });
});
