export const VIEW_MODES = [
  "table",
  "vertical",
  "json",
  "jsonl",
  "markdown",
] as const;

export type ViewMode = (typeof VIEW_MODES)[number];

export const DEFAULT_VIEW_MODE: ViewMode = "table";

export function parseViewMode(raw: string): ViewMode | null {
  const normalized = raw.trim().toLowerCase();
  return VIEW_MODES.find((mode) => mode === normalized) ?? null;
}

export function formatAvailableViewModes(): string {
  return VIEW_MODES.join(", ");
}
