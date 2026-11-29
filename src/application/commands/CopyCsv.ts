import type { Database } from "../../domain/database/Database.ts";
import { NoTabularOutcome, renderCsv } from "../../domain/schema/renderCsv.ts";
import type { QueryOutcome } from "../../domain/sql/QueryOutcome.ts";

export { NoTabularOutcome };

export type CopyCsvResult = { rowsWritten: number };
export type ClipboardWriter = { write: (text: string) => Promise<void> };

export class ClipboardTimeout extends Error {
  constructor(ms: number) {
    super(`clipboard did not respond within ${ms / 1000}s`);
    this.name = "ClipboardTimeout";
  }
}

export class CopyTooLarge extends Error {
  constructor() {
    super("result too large for the clipboard; use .export <file> instead");
    this.name = "CopyTooLarge";
  }
}

const CLIPBOARD_TIMEOUT_MS = 5000;

export class CopyCsv {
  private readonly db: Database;
  private readonly clipboardWriter: ClipboardWriter;
  private readonly timeoutMs: number;

  constructor(
    db: Database,
    clipboardWriter: ClipboardWriter,
    timeoutMs = CLIPBOARD_TIMEOUT_MS,
  ) {
    this.db = db;
    this.clipboardWriter = clipboardWriter;
    this.timeoutMs = timeoutMs;
  }

  async run(outcome: QueryOutcome): Promise<CopyCsvResult> {
    if (outcome.kind !== "rows") throw new NoTabularOutcome("copy");
    let { columns, rows } = outcome;
    if (outcome.rerun !== undefined) {
      const full = await this.db.execute(
        outcome.rerun.sql,
        outcome.rerun.params,
      );
      if (full.kind === "rows" && full.truncated === true) {
        throw new CopyTooLarge();
      }
      if (full.kind === "rows") ({ columns, rows } = full);
    }
    const csv = renderCsv(
      columns.map((c) => c.name),
      rows,
    );
    await withTimeout(this.clipboardWriter.write(csv), this.timeoutMs);
    return { rowsWritten: rows.length };
  }
}

async function withTimeout(work: Promise<void>, ms: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ClipboardTimeout(ms)), ms);
  });
  try {
    await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
