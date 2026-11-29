import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { z } from "zod";
import {
  HISTORY_CAP,
  type HistoryEntry,
} from "../../domain/history/HistoryEntry.ts";
import { newestFirst } from "../../domain/history/historyView.ts";
import {
  PRIVATE_FILE_MODE,
  atomicWrite,
  errorCode,
  isEnoent,
  warnOnStderr,
} from "./atomicWrite.ts";

const HistoryEntrySchema = z.object({
  sql: z.string(),
  outcome: z.enum(["ok", "affected", "side-effect", "plan", "error"]),
  timestamp: z.number(),
}) satisfies z.ZodType<HistoryEntry>;

export class XdgHistoryRepository {
  private readonly path: string;
  private entries: HistoryEntry[] = [];
  private loaded = false;
  private loadError: unknown = undefined;
  private pending: Promise<unknown> = Promise.resolve();

  private readonly warn: (message: string) => void;

  constructor(path: string, warn: (message: string) => void = warnOnStderr) {
    this.path = path;
    this.warn = warn;
  }

  async append(entry: HistoryEntry): Promise<void> {
    return this.serialise(async () => {
      await this.load();
      if (this.loadError !== undefined) throw this.loadError;
      const last = this.entries[this.entries.length - 1];
      if (last !== undefined && last.sql === entry.sql) return;
      this.entries.push(entry);
      if (this.entries.length > HISTORY_CAP) {
        this.entries = this.entries.slice(-HISTORY_CAP);
        await atomicWrite(this.path, serialiseJsonl(this.entries));
        return;
      }
      await mkdir(dirname(this.path), { recursive: true });
      await writeFile(this.path, `${JSON.stringify(entry)}\n`, {
        flag: "a",
        mode: PRIVATE_FILE_MODE,
      });
    });
  }

  async recent(limit: number): Promise<readonly HistoryEntry[]> {
    return this.serialise(async () => {
      await this.load();
      return newestFirst(this.entries, limit);
    });
  }

  async search(
    substring: string,
    limit: number,
  ): Promise<readonly HistoryEntry[]> {
    return this.serialise(async () => {
      await this.load();
      const haystack = substring.toLowerCase();
      const matches = this.entries.filter((e) =>
        e.sql.toLowerCase().includes(haystack),
      );
      return newestFirst(matches, limit);
    });
  }

  private async load(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    let raw: string;
    try {
      raw = await readFile(this.path, "utf8");
    } catch (err) {
      if (!isEnoent(err)) {
        this.loadError = err;
        this.warn(
          `history file at ${this.path} is unreadable; running without history (${errorCode(err)})`,
        );
      }
      return;
    }
    this.entries = parseJsonl(raw);
    if (this.entries.length > HISTORY_CAP) {
      this.entries = this.entries.slice(-HISTORY_CAP);
    }
  }

  // Single-flight queue: every operation chains onto the previous one so
  // the in-memory `entries` array and the on-disk file stay in lockstep
  // under concurrent appends.
  private async serialise<T>(op: () => Promise<T>): Promise<T> {
    const previous = this.pending;
    let resolveNext: () => void = () => {};
    this.pending = new Promise<void>((resolve) => {
      resolveNext = resolve;
    });
    try {
      await previous;
      return await op();
    } finally {
      resolveNext();
    }
  }
}

function serialiseJsonl(entries: readonly HistoryEntry[]): string {
  return entries.map((e) => JSON.stringify(e)).join("\n") + "\n";
}

function parseJsonl(raw: string): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "") continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      // a torn concurrent append/rewrite must not brick the whole history
      continue;
    }
    const entry = HistoryEntrySchema.safeParse(parsed);
    if (entry.success) out.push(entry.data);
  }
  return out;
}
