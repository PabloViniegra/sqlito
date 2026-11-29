import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.XDG_DATA_HOME = mkdtempSync(join(tmpdir(), "sqlito-test-"));
process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), "sqlito-test-"));
import stripAnsi from "strip-ansi";
import { describe, expect, it } from "vitest";
import { mountTestApp } from "../../shared/utils/mountTestApp.tsx";
import { clearScreenSequence } from "./clearScreen.ts";

describe("App Ctrl+L", () => {
  it("repaints the frame after clearing even when nothing else changed", async () => {
    const app = await mountTestApp();
    try {
      const before = app.frame();

      await app.send("\x0c");

      const output = app.output();
      const afterClear = output.slice(
        output.lastIndexOf(clearScreenSequence()) +
          clearScreenSequence().length,
      );
      expect(stripAnsi(afterClear).replace(/\r/g, "")).toContain(before.trim());
    } finally {
      await app.cleanup();
    }
  });
});
