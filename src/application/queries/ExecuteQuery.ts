import {
  DatabaseError,
  QueryCancelled,
  type BindParams,
  type Database,
  type StatementResult,
} from "../../domain/database/Database.ts";
import { classifySideEffect } from "../../domain/sql/classifySideEffect.ts";
import {
  firstKeyword,
  stripSqlComments,
} from "../../domain/sql/stripSqlComments.ts";
import type { QueryOutcome } from "../../domain/sql/QueryOutcome.ts";

const TRANSACTION_KEYWORDS = new Set([
  "BEGIN",
  "COMMIT",
  "END",
  "ROLLBACK",
  "SAVEPOINT",
  "RELEASE",
]);

/** Rows kept in memory per result; .export re-runs read-only queries in full. */
export const MAX_RESULT_ROWS = 1000;

export class ExecuteQuery {
  private readonly db: Database;
  private readonly bindParams: () => BindParams;

  constructor(db: Database, bindParams: () => BindParams = () => ({})) {
    this.db = db;
    this.bindParams = bindParams;
  }

  async execute(sql: string): Promise<QueryOutcome> {
    const trimmed = sql.trim();
    if (trimmed === "") return { kind: "error", message: "empty query" };
    if (stripSqlComments(trimmed).trim() === "") {
      return {
        kind: "error",
        message: "nothing to run: the input is only comments",
      };
    }

    const params = this.bindParams();
    let result: StatementResult;
    try {
      result = await this.db.execute(trimmed, params, {
        maxRows: MAX_RESULT_ROWS,
      });
    } catch (err) {
      return toError(err);
    }

    if (result.kind === "rows") {
      return {
        kind: "rows",
        columns: result.columns,
        rows: result.rows,
        ...(!result.readonly && { writes: true }),
        ...(result.truncated && { truncated: true }),
        ...(result.totalRows !== undefined && { totalRows: result.totalRows }),
        ...(result.truncated &&
          result.readonly && { rerun: { sql: trimmed, params } }),
      };
    }
    if (TRANSACTION_KEYWORDS.has(firstKeyword(trimmed) ?? "")) {
      return { kind: "transaction" };
    }
    if (classifySideEffect(trimmed)) return { kind: "side-effect" };
    return {
      kind: "affected",
      changes: result.changes,
      lastInsertRowid: result.lastInsertRowid,
    };
  }
}

function toError<T>(err: T): QueryOutcome {
  if (err instanceof QueryCancelled) {
    return {
      kind: "error",
      cancelled: true,
      message: `${err.message}; connection reset, any open transaction was rolled back`,
    };
  }
  if (err instanceof Error) {
    const message = rewriteBindError(err.message);
    return err instanceof DatabaseError && err.code !== undefined
      ? { kind: "error", code: err.code, message }
      : { kind: "error", message };
  }
  return { kind: "error", message: String(err) };
}

function rewriteBindError(message: string): string {
  if (message.includes("contains more than one statement")) {
    return "sqlito runs one statement at a time; submit each one separately";
  }
  const match = message.match(/Missing named parameter "([^"]+)"/);
  const name = match?.[1];
  if (
    message.includes("Too few parameter values") ||
    (name !== undefined && /^\d+$/.test(name))
  ) {
    return "positional parameters (? and ?N) are not supported; use :name with .set name <value>";
  }
  if (name === undefined) return message;
  return `variable :${name} is not defined (.set ${name} <value>)`;
}
