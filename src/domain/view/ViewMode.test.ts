import { describe, expect, it } from "vitest";
import {
  DEFAULT_VIEW_MODE,
  formatAvailableViewModes,
  parseViewMode,
  VIEW_MODES,
} from "./ViewMode.ts";

describe("ViewMode", () => {
  it("defaults to table", () => {
    expect(DEFAULT_VIEW_MODE).toBe("table");
  });

  it("parses every supported mode case-insensitively", () => {
    for (const mode of VIEW_MODES) {
      expect(parseViewMode(mode)).toBe(mode);
      expect(parseViewMode(`  ${mode.toUpperCase()}  `)).toBe(mode);
    }
  });

  it("returns null for unknown modes", () => {
    expect(parseViewMode("csv")).toBeNull();
    expect(parseViewMode("")).toBeNull();
  });

  it("formats available modes as a comma-separated list", () => {
    expect(formatAvailableViewModes()).toBe(
      "table, vertical, json, jsonl, markdown",
    );
  });
});
