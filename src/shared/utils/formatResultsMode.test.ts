import stringWidth from "string-width";
import { describe, expect, it } from "vitest";
import type { Column } from "../../domain/sql/Column.ts";
import { formatRowsForMode } from "./formatResultsMode.ts";

const cols: Column[] = [
  { name: "id", type: "INTEGER" },
  { name: "name", type: "TEXT" },
];
const rows: unknown[][] = [
  [1, "Ada"],
  [2, "Grace"],
];

describe("formatRowsForMode", () => {
  it("formats vertical mode with record headers and aligned keys", () => {
    const res = formatRowsForMode(cols, rows, "vertical", 40);
    expect(res.mode).toBe("vertical");
    expect(res.lines[0]).toContain("-[ RECORD 1 ]");
    expect(res.lines[1]).toBe("id   | 1");
    expect(res.lines[2]).toBe("name | Ada");
    expect(res.lines[3]).toContain("-[ RECORD 2 ]");
    for (const line of res.lines) {
      expect(stringWidth(line)).toBeLessThanOrEqual(40);
    }
  });

  it("formats json mode as pretty-printed JSON array", () => {
    const res = formatRowsForMode(cols, rows, "json", 80);
    expect(res.lines.join("\n")).toContain('"name": "Ada"');
    expect(JSON.parse(res.lines.join("\n"))).toEqual([
      { id: 1, name: "Ada" },
      { id: 2, name: "Grace" },
    ]);
  });

  it("formats jsonl mode as one JSON object per row", () => {
    const res = formatRowsForMode(cols, rows, "jsonl", 80);
    expect(res.lines).toEqual([
      '{"id":1,"name":"Ada"}',
      '{"id":2,"name":"Grace"}',
    ]);
  });

  it("handles bigint and Uint8Array safely in json/jsonl", () => {
    const res = formatRowsForMode(
      [
        { name: "big", type: null },
        { name: "bin", type: null },
      ],
      [[42n, new Uint8Array([1, 2])]],
      "jsonl",
      80,
    );
    expect(res.lines).toEqual(['{"big":"42","bin":"<binary>"}']);
  });

  it("disambiguates duplicate column names in json and jsonl modes", () => {
    const res = formatRowsForMode(
      [
        { name: "id", type: "INTEGER" },
        { name: "id", type: "INTEGER" },
      ],
      [[1, 2]],
      "jsonl",
      80,
    );
    expect(res.lines).toEqual(['{"id":1,"id_2":2}']);
  });

  it("formats markdown mode with pipe delimiters and horizontal scroll", () => {
    const wideCols: Column[] = Array.from({ length: 8 }, (_, i) => ({
      name: `col_${i}`,
      type: null,
    }));
    const wideRows = [Array.from({ length: 8 }, (_, i) => `v|${i}`)];
    const res = formatRowsForMode(wideCols, wideRows, "markdown", 40, 2);
    expect(res.visibleStart).toBe(2);
    expect(res.hiddenLeft).toBe(2);
    expect(res.lines[0]).toContain("col_2");
    expect(res.lines[1]).toMatch(/^\| -+/);
    expect(res.lines[2]).toContain("v\\|2");
    for (const line of res.lines) {
      expect(stringWidth(line)).toBeLessThanOrEqual(40);
    }
  });
});
