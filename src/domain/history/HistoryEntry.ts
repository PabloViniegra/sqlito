export const HISTORY_CAP = 1000;

export type HistoryOutcome =
  "ok" | "affected" | "side-effect" | "plan" | "error";

export type HistoryEntry = {
  sql: string;
  outcome: HistoryOutcome;
  timestamp: number;
};
