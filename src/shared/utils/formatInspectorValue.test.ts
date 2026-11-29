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
      lines: ["<binary 3 bytes>"],
      typeLabel: "blob",
      isJson: false,
    });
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
