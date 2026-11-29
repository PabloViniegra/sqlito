import {
  COMMAND_DESCRIPTORS,
  type CommandDescriptor,
} from "../../application/commands/commandRegistry.ts";
import type { CommandPaletteState } from "./appReducer.ts";
import type { AppDispatch } from "./dotCommand.ts";
import type { OverlayKey } from "./overlayKey.ts";

const ALL_COMMANDS: readonly CommandDescriptor[] =
  Object.values(COMMAND_DESCRIPTORS);

export function filterCommands(query: string): CommandDescriptor[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") return [...ALL_COMMANDS];
  return ALL_COMMANDS.filter(
    (command) =>
      command.name.toLowerCase().includes(needle) ||
      command.description.toLowerCase().includes(needle),
  );
}

export function handleCommandPaletteInput(args: {
  input: string;
  key: OverlayKey;
  palette: CommandPaletteState;
  dispatch: AppDispatch;
  runCommand: (line: string) => boolean;
}): void {
  const { input, key, palette, dispatch, runCommand } = args;
  if (key.escape) {
    dispatch({ type: "closeCommandPalette" });
    return;
  }
  const typedThenEnter =
    !key.ctrl && !key.meta && !input.includes("\u001B")
      ? /^([^\r\n]+)\r$/.exec(input)
      : null;
  const query =
    typedThenEnter === null ? palette.query : palette.query + typedThenEnter[1];
  const matches = filterCommands(query);
  if (key.return || typedThenEnter !== null) {
    const picked = matches[typedThenEnter === null ? palette.index : 0];
    if (picked === undefined) {
      dispatch({ type: "closeCommandPalette" });
      return;
    }
    const base = picked.name.split(/\s+/)[0];
    if (picked.requiresArguments) {
      dispatch({ type: "setPrompt", value: `${base} ` });
    } else if (!runCommand(base)) {
      if (typedThenEnter !== null) {
        dispatch({ type: "setCommandPaletteQuery", query });
      }
      return;
    }
    dispatch({ type: "closeCommandPalette" });
    return;
  }
  if (key.upArrow) {
    dispatch({ type: "moveCommandPalette", delta: -1, count: matches.length });
    return;
  }
  if (key.downArrow) {
    dispatch({ type: "moveCommandPalette", delta: 1, count: matches.length });
    return;
  }
  if (key.backspace || key.delete) {
    dispatch({
      type: "setCommandPaletteQuery",
      query: palette.query.slice(0, -1),
    });
    return;
  }
  if (input && !key.ctrl && !key.meta) {
    dispatch({
      type: "setCommandPaletteQuery",
      query: palette.query + input,
    });
  }
}
