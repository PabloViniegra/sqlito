import { describe, expect, it } from "vitest";
import { clipWrappedText } from "./clipWrappedText.ts";

describe("clipWrappedText", () => {
  it("returns text that already fits unchanged", () => {
    expect(clipWrappedText("a\nb", 10, 2)).toBe("a\nb");
  });

  it("keeps whole lines and reports the hidden ones", () => {
    expect(clipWrappedText("a\nb\nc\nd", 10, 3)).toBe("a\nb\n… +2 more lines");
  });

  it("counts wrapped lines against the budget", () => {
    expect(clipWrappedText("aaaaaaaaaaaa\nb\nc", 6, 3)).toBe(
      "aaaaaaaaaaaa\n… +2 more lines",
    );
  });
});

describe("clipWrappedText with an oversized line", () => {
  it("truncates the first line instead of hiding everything", () => {
    expect(clipWrappedText(`${"a".repeat(30)}\nb`, 10, 3)).toBe(
      `${"a".repeat(19)}…\n… +1 more line`,
    );
  });

  it("gives a lone oversized line every row", () => {
    expect(clipWrappedText("a".repeat(30), 10, 2)).toBe(`${"a".repeat(19)}…`);
  });
});
