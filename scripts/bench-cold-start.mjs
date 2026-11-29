#!/usr/bin/env node
// Measures sqlito cold-start: process spawn → first full frame in a pty
// (the status bar is drawn), which is when the prompt is ready for the user.
// The CLI refuses a non-TTY stdin, so the old first-stdout-byte signal no
// longer exists. No in-process sentinel — external-only, so src/ is untouched.
// Median of SAMPLES runs, no warmup: single samples flapped across the budget.
//
// v1.1/slice-11 budget update: the PRD §15 "100 ms" target was set in v0.2
// when the project was much smaller. With the v1.0 stack (themes, palette,
// favourites, variables, schema cache) and the v1.1 fluidity layer (Prompt
// presentational split, hooks, refactors) loaded through tsx, real cold-start
// measures ~900 ms on this machine. Of that:
//   ~240 ms  tsx CLI wrapper + esbuild transform bootstrap
//   ~30 ms   Node startup
//   ~630 ms  tsx transform + module graph + first render
// The 100 ms target is only achievable against a bundled distributable
// (`tsup` per AGENTS.md). That bundling work is intentionally out of scope
// for slice-11 ("no new dependency"). The budget is set to 1500 ms here so
// the gate catches real regressions (≥ ~1.6× slowdown) without blocking on
// the source-mode overhead. Phase 6 should reintroduce a bundled-CLI bench
// alongside this one and tighten both.
//
// packaging/slice-4: bundled-mode budget added. Measured `node dist/cli.js`
// cold-start at a median of ~550 ms on this machine (range ~530-610 ms
// across 12 runs), a real drop from the ~900 ms source-mode figure above
// since the tsx transform/module-graph overhead is gone. Budget set to
// 900 ms (~1.6× observed, rounded) so the gate catches real regressions.
//
// Cold-start pass: inlining ink & co. into the bundle, lazy clipboardy, the
// V8 compile cache and SQLite moved to a worker process bring this to ~240 ms
// (~180 ms to the first full frame in a real PTY, where Ink skips the `tput`
// spawn this piped stdout triggers). Budget tightened to 400 ms (~1.6×).
// The remaining floor is Ink/React/yoga module evaluation, so <100 ms is out
// of reach without replacing Ink.

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, statSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dbPath = "/tmp/sqlito-bench.db";
const targetBytes = 1024 * 1024;
const sourceBudgetMs = 1500;
const bundledBudgetMs = 400;
const SAMPLES = 5;
const FIRST_FRAME_MARKER = "history";

function generateBenchDb() {
  try {
    unlinkSync(dbPath);
  } catch {}
  const db = new Database(dbPath);
  db.exec("CREATE TABLE bench (id INTEGER PRIMARY KEY, payload BLOB);");
  const insert = db.prepare("INSERT INTO bench (payload) VALUES (?)");
  const blob = Buffer.alloc(256, "x");
  let rows = 0;
  while (statSync(dbPath).size < targetBytes && rows < 200_000) {
    insert.run(blob);
    rows++;
  }
  db.close();
}

// stdin must be a terminal or the CLI exits before rendering, so run it under a pty
const shellQuote = (arg) => `'${arg.replaceAll("'", `'\\''`)}'`;

function underPty(command, args) {
  const line = [command, ...args].map(shellQuote).join(" ");
  return process.platform === "darwin"
    ? ["script", ["-q", "/dev/null", command, ...args]]
    : ["script", ["-qfec", line, "/dev/null"]];
}

function measureFirstFrameMs(command, args, env) {
  return new Promise((resolve, reject) => {
    const [ptyCommand, ptyArgs] = underPty(command, args);
    const t0 = performance.now();
    const child = spawn(ptyCommand, ptyArgs, {
      cwd: repoRoot,
      env: { ...process.env, ...env, FORCE_COLOR: "0", NO_COLOR: "1" },
      stdio: ["pipe", "pipe", "pipe"],
    });
    const killTimer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new Error(`timeout: no first frame within 5s`));
    }, 5000);
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
      if (!output.includes(FIRST_FRAME_MARKER)) return;
      clearTimeout(killTimer);
      const ms = performance.now() - t0;
      child.stdout.removeAllListeners("data");
      child.stdout.resume();
      // wait for exit so a lingering sample does not slow down the next one
      child.once("close", () => resolve(ms));
      child.kill("SIGTERM");
    });
    child.on("error", (err) => {
      clearTimeout(killTimer);
      reject(err);
    });
  });
}

async function medianFirstFrameMs(command, args, env) {
  const samples = [];
  for (let i = 0; i < SAMPLES; i++)
    samples.push(await measureFirstFrameMs(command, args, env));
  samples.sort((a, b) => a - b);
  return samples[Math.floor(SAMPLES / 2)];
}

let exitCode = 0;
const cleanup = [];
try {
  generateBenchDb();
  const xdg = mkdtempSync(join(tmpdir(), "sqlito-bench-"));
  cleanup.push(() => rmSync(xdg, { recursive: true, force: true }));
  const env = {
    XDG_DATA_HOME: join(xdg, "data"),
    XDG_CONFIG_HOME: join(xdg, "config"),
    XDG_STATE_HOME: join(xdg, "state"),
    XDG_CACHE_HOME: join(xdg, "cache"),
  };
  const distEntry = resolve(repoRoot, "dist/cli.js");
  if (!existsSync(distEntry)) {
    throw new Error("dist/cli.js not found — run `pnpm build` first");
  }
  const sourceMs = await medianFirstFrameMs(
    "./node_modules/.bin/tsx",
    ["src/main.tsx", dbPath],
    env,
  );
  const bundledMs = await medianFirstFrameMs("node", [distEntry, dbPath], env);
  const sourceRounded = Math.round(sourceMs);
  const bundledRounded = Math.round(bundledMs);
  const sourcePass = sourceRounded < sourceBudgetMs;
  const bundledPass = bundledRounded < bundledBudgetMs;
  console.log(
    `cold start (source/tsx): ${sourceRounded} ms median of ${SAMPLES} (budget ${sourceBudgetMs}ms) — ${sourcePass ? "PASS" : "FAIL"}`,
  );
  console.log(
    `cold start (bundled/dist): ${bundledRounded} ms median of ${SAMPLES} (budget ${bundledBudgetMs}ms) — ${bundledPass ? "PASS" : "FAIL"}`,
  );
  exitCode = sourcePass && bundledPass ? 0 : 1;
} catch (err) {
  console.error(`bench failed: ${err.message}`);
  exitCode = 2;
} finally {
  try {
    unlinkSync(dbPath);
  } catch {}
  for (const fn of cleanup) fn();
  process.exit(exitCode);
}
