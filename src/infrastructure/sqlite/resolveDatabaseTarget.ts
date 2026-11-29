import { closeSync, openSync, readSync, statSync } from "node:fs";
import { resolve } from "node:path";

export type DatabaseTarget =
  { ok: true; path: string } | { ok: false; reason: string };

const MEMORY = ":memory:";
const SQLITE_HEADER = "SQLite format 3\u0000";

/**
 * Validates the CLI argument synchronously so a wrong path fails before the
 * UI mounts instead of on the first query, without waiting for the worker.
 */
export function resolveDatabaseTarget(
  arg: string,
  cwd: string = process.cwd(),
): DatabaseTarget {
  if (arg === MEMORY) return { ok: true, path: MEMORY };
  if (arg.trim() === "") return { ok: false, reason: "no database path given" };
  const path = resolve(cwd, arg);
  let size: number;
  try {
    const stats = statSync(path);
    if (stats.isDirectory()) return { ok: false, reason: "is a directory" };
    if (!stats.isFile()) return { ok: false, reason: "not a regular file" };
    size = stats.size;
  } catch (err) {
    return { ok: false, reason: describeFsError(err) };
  }
  if (size === 0) return { ok: true, path };
  let header: string;
  try {
    header = readHeader(path);
  } catch (err) {
    return { ok: false, reason: describeFsError(err) };
  }
  if (header !== SQLITE_HEADER) {
    return { ok: false, reason: "not a SQLite database" };
  }
  return { ok: true, path };
}

function readHeader(path: string): string {
  const fd = openSync(path, "r");
  try {
    const buffer = Buffer.alloc(SQLITE_HEADER.length);
    const read = readSync(fd, buffer, 0, buffer.length, 0);
    return buffer.subarray(0, read).toString("latin1");
  } finally {
    closeSync(fd);
  }
}

function describeFsError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? err.code
      : undefined;
  if (code === "ENOENT") return "no such file";
  if (code === "EACCES" || code === "EPERM") return "permission denied";
  return err instanceof Error ? err.message : String(err);
}
