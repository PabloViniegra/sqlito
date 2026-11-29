import { BuildPlanTree } from "../../domain/sql/BuildPlanTree.ts";
import { isReadOnly } from "../../domain/sql/isReadOnly.ts";
import { firstKeyword } from "../../domain/sql/stripSqlComments.ts";
import type { QueryOutcome } from "../../domain/sql/QueryOutcome.ts";
import type { ExecuteQuery } from "./ExecuteQuery.ts";

export class RunExplain {
  private readonly executeQuery: ExecuteQuery;

  constructor(executeQuery: ExecuteQuery) {
    this.executeQuery = executeQuery;
  }

  async explainLast(sql: string): Promise<QueryOutcome> {
    const trimmed = sql.trim();
    if (trimmed === "") {
      return { kind: "error", message: "no previous query to explain" };
    }
    const keyword = firstKeyword(trimmed);
    if (keyword === "EXPLAIN" || keyword === "PRAGMA") {
      return {
        kind: "error",
        message: ".explain plans the last SELECT; the last query was not one",
      };
    }
    if (!isReadOnly(trimmed)) {
      return { kind: "error", message: "cannot explain a write statement" };
    }
    const outcome = await this.executeQuery.execute(
      `EXPLAIN QUERY PLAN ${trimmed}`,
    );
    if (outcome.kind === "rows") {
      return { kind: "plan", nodes: BuildPlanTree(outcome.rows) };
    }
    return outcome;
  }
}
