import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ClipboardUnavailable,
  linuxClipboardCommands,
  writeThroughCommands,
} from "./systemClipboard.ts";

describe("linuxClipboardCommands", () => {
  it("uses wl-copy on Wayland", () => {
    expect(linuxClipboardCommands({ WAYLAND_DISPLAY: "wayland-0" })).toEqual([
      ["wl-copy"],
    ]);
  });

  it("tries xclip then xsel on X11", () => {
    expect(linuxClipboardCommands({ DISPLAY: ":0" })).toEqual([
      ["xclip", "-selection", "clipboard"],
      ["xsel", "--clipboard", "--input"],
    ]);
  });

  it("has nothing to offer without a display server", () => {
    expect(linuxClipboardCommands({})).toEqual([]);
  });
});

describe("writeThroughCommands", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "sqlito-clip-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("resolves once the tool exits even if it leaves a daemon behind", async () => {
    const out = join(dir, "clip.txt");
    // like wl-copy: read stdin, then fork a long-lived server and exit
    const daemonising = ["sh", "-c", 'cat > "$0"; sleep 3 &', out];
    const started = Date.now();

    await writeThroughCommands([daemonising], "a,b\n1,2\n");

    expect(Date.now() - started).toBeLessThan(1500);
    expect(readFileSync(out, "utf8")).toBe("a,b\n1,2\n");
  });

  it("falls back to the next tool when one is not installed", async () => {
    const out = join(dir, "clip.txt");

    await writeThroughCommands(
      [["sqlito-no-such-clipboard-tool"], ["sh", "-c", 'cat > "$0"', out]],
      "x",
    );

    expect(readFileSync(out, "utf8")).toBe("x");
  });

  it("fails fast when there is no clipboard to talk to", async () => {
    await expect(writeThroughCommands([], "x")).rejects.toBeInstanceOf(
      ClipboardUnavailable,
    );
  });

  it("reports a tool that exits with an error", async () => {
    await expect(
      writeThroughCommands([["sh", "-c", "cat >/dev/null; exit 3"]], "x"),
    ).rejects.toThrow(/exited with code 3/);
  });
});
