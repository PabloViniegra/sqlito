import chalk from "chalk";
import stripAnsi from "strip-ansi";
import stringWidth from "string-width";
import { describe, expect, it } from "vitest";
import type { CommandDescriptor } from "../../application/commands/commandRegistry.ts";
import {
  DEFAULT_THEME,
  HIGH_CONTRAST_THEME,
} from "../../domain/theme/Theme.ts";
import { CommandPalette } from "./CommandPalette.tsx";
import { renderInkFrame as captureRaw } from "./renderInkFrame.ts";

chalk.level = 1;

async function capture(node: React.ReactElement): Promise<string> {
  return stripAnsi(await captureRaw(node)).replace(/\r/g, "");
}

const CMD = (name: string, description: string): CommandDescriptor => ({
  name,
  description,
});

describe("CommandPalette", () => {
  it("renders the command list with names and descriptions", async () => {
    const frame = await capture(
      <CommandPalette
        commands={[
          CMD(".tables", "List user tables"),
          CMD(".indexes", "List indexes with their table"),
        ]}
        query=""
        index={0}
        theme={DEFAULT_THEME}
      />,
    );

    expect(frame).toContain(".tables");
    expect(frame).toContain("List user tables");
    expect(frame).toContain(".indexes");
    expect(frame).toContain("List indexes with their table");
  });

  it("shows the current query typed so far", async () => {
    const frame = await capture(
      <CommandPalette
        commands={[CMD(".save <name>", "Save the last query as a favorite")]}
        query="sav"
        index={0}
        theme={DEFAULT_THEME}
      />,
    );

    expect(frame).toContain("sav");
  });

  it("renders the empty state when there are no matches", async () => {
    const frame = await capture(
      <CommandPalette
        commands={[]}
        query="zzzzz"
        index={0}
        theme={DEFAULT_THEME}
      />,
    );

    expect(frame).toContain("(no matches)");
    expect(frame).toContain("Esc");
  });

  it("shows movement/run/close hints", async () => {
    const frame = await capture(
      <CommandPalette
        commands={[CMD(".tables", "List user tables")]}
        query=""
        index={0}
        theme={DEFAULT_THEME}
      />,
    );

    expect(frame).toContain("↑↓");
    expect(frame).toContain("Enter");
    expect(frame).toContain("Esc");
  });

  it("renders different items highlighted at different indices without error", async () => {
    const first = await capture(
      <CommandPalette
        commands={[
          CMD(".tables", "List user tables"),
          CMD(".vars", "List active session variables"),
        ]}
        query=""
        index={0}
        theme={DEFAULT_THEME}
      />,
    );
    const second = await capture(
      <CommandPalette
        commands={[
          CMD(".tables", "List user tables"),
          CMD(".vars", "List active session variables"),
        ]}
        query=""
        index={1}
        theme={DEFAULT_THEME}
      />,
    );

    expect(first).toContain(".tables");
    expect(second).toContain(".vars");
  });

  it("caps rendered rows so a large command list can't overflow the terminal (regression)", async () => {
    // A palette that renders every match unconditionally grows the live
    // region past the terminal's row count as soon as there are enough
    // registered commands. Ink then falls back to a full clearTerminal +
    // repaint on every keystroke (ink.js's shouldClearTerminalForFrame),
    // which is the "se rompe, se refresca, parpadea" flicker — reproducible
    // on any terminal, since it's pure row arithmetic.
    const commands = Array.from({ length: 30 }, (_, i) =>
      CMD(`.cmd${i}`, `Command number ${i}`),
    );

    const frame = await capture(
      <CommandPalette
        commands={commands}
        query=""
        index={0}
        theme={DEFAULT_THEME}
      />,
    );

    // 5 framework lines (header / rule / query / rule / hint) plus the
    // bounded visible window must stay well below a typical 24-row terminal.
    const rowCount = frame.split("\n").length;
    expect(rowCount).toBeLessThan(20);
  });

  it("keeps the selected command visible when its index is scrolled past the visible window (regression)", async () => {
    const commands = Array.from({ length: 30 }, (_, i) =>
      CMD(`.cmd${i}`, `Command number ${i}`),
    );

    const frame = await capture(
      <CommandPalette
        commands={commands}
        query=""
        index={29}
        theme={DEFAULT_THEME}
      />,
    );

    expect(frame).toContain(".cmd29");
  });

  it("renders the help hint with muted color tokens and bold key labels", async () => {
    const frame = await captureRaw(
      <CommandPalette
        commands={[CMD(".tables", "List user tables")]}
        query=""
        index={0}
        theme={HIGH_CONTRAST_THEME}
      />,
    );

    expect(frame).toContain("↑↓");
    expect(frame).toContain("move");
    expect(frame).toContain("Enter");
    expect(frame).toContain("Esc");
    expect(frame).toMatch(/\u001b\[90m/);
    expect(frame).toMatch(/\u001b\[1m/);
  });

  it("truncates rows and hints to a narrow terminal", async () => {
    const frame = await capture(
      <CommandPalette
        commands={[
          CMD(
            ".schema [table]",
            "Show CREATE statements for all tables or one table and its indexes",
          ),
        ]}
        query="schema"
        index={0}
        theme={DEFAULT_THEME}
        columns={30}
        maxLines={10}
      />,
    );

    for (const line of frame.split("\n")) {
      expect(stringWidth(line)).toBeLessThanOrEqual(30);
    }
  });

  it("keeps the selected command visible in compact mode with a long filter", async () => {
    const frame = await capture(
      <CommandPalette
        commands={[CMD(".schema [table]", "Show CREATE statements")]}
        query="Show CREATE statements"
        index={0}
        theme={DEFAULT_THEME}
        columns={30}
        maxLines={1}
      />,
    );

    expect(frame).toContain(".schema");
  });

  it("caps every chrome line at a very narrow width", async () => {
    const frame = await capture(
      <CommandPalette
        commands={[CMD(".schema [table]", "Show CREATE statements")]}
        query="schema"
        index={0}
        theme={DEFAULT_THEME}
        columns={15}
        maxLines={6}
      />,
    );

    expect(frame.replace(/\n+$/, "").split("\n")).toHaveLength(6);
    for (const line of frame.split("\n")) {
      expect(stringWidth(line)).toBeLessThanOrEqual(15);
    }
  });

  it("caps the empty state at its physical line budget", async () => {
    const frame = await capture(
      <CommandPalette
        commands={[]}
        query="missing"
        index={0}
        theme={DEFAULT_THEME}
        columns={5}
        maxLines={6}
      />,
    );

    expect(frame.replace(/\n+$/, "").split("\n")).toHaveLength(6);
    for (const line of frame.split("\n")) {
      expect(stringWidth(line)).toBeLessThanOrEqual(5);
    }
  });
});
