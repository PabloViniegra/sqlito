import { spawn } from "node:child_process";

export class ClipboardUnavailable extends Error {
  constructor(
    message = "no clipboard available (no DISPLAY or WAYLAND_DISPLAY)",
  ) {
    super(message);
    this.name = "ClipboardUnavailable";
  }
}

export function linuxClipboardCommands(
  env: NodeJS.ProcessEnv,
): readonly (readonly string[])[] {
  if (env.WAYLAND_DISPLAY) return [["wl-copy"]];
  if (env.DISPLAY) {
    return [
      ["xclip", "-selection", "clipboard"],
      ["xsel", "--clipboard", "--input"],
    ];
  }
  return [];
}

/**
 * wl-copy and xclip fork a server that owns the selection; it inherits any
 * stdout/stderr pipe, so waiting for the pipes to close (as clipboardy does)
 * hangs until another program takes the clipboard. Only stdin is piped and
 * the write settles on the tool's own exit.
 */
export async function writeThroughCommands(
  commands: readonly (readonly string[])[],
  text: string,
): Promise<void> {
  for (const [command, ...args] of commands) {
    if (command === undefined) continue;
    if ((await runOnce(command, args, text)) === "done") return;
  }
  throw new ClipboardUnavailable(
    commands.length === 0
      ? undefined
      : `no clipboard tool found (tried ${commands.map((c) => c[0]).join(", ")})`,
  );
}

function runOnce(
  command: string,
  args: readonly string[],
  text: string,
): Promise<"done" | "missing"> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["pipe", "ignore", "ignore"] });
    child.on("error", (err: NodeJS.ErrnoException) => {
      if (err.code === "ENOENT") resolve("missing");
      else reject(err);
    });
    child.on("exit", (code) => {
      if (code === 0) resolve("done");
      else reject(new Error(`${command} exited with code ${code ?? "null"}`));
    });
    child.stdin.on("error", () => {});
    child.stdin.end(text);
  });
}

// importing clipboardy costs ~90 ms of cold start and only .copy needs it
export const systemClipboard = {
  async write(text: string): Promise<void> {
    if (process.platform === "linux") {
      return writeThroughCommands(linuxClipboardCommands(process.env), text);
    }
    return (await import("clipboardy")).default.write(text);
  },
};
