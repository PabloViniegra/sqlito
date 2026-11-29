import cliTruncate from "cli-truncate";
import stringWidth from "string-width";
import { plural } from "./plural.ts";

const wrappedHeight = (line: string, width: number): number =>
  Math.max(1, Math.ceil(stringWidth(line) / width));

export function clipWrappedText(
  text: string,
  width: number,
  maxLines: number,
): string {
  const w = Math.max(1, width);
  const lines = text.split("\n");
  const total = lines.reduce((acc, line) => acc + wrappedHeight(line, w), 0);
  if (total <= maxLines) return text;
  const kept: string[] = [];
  let used = 0;
  let hidden = 0;
  for (const [i, line] of lines.entries()) {
    const rest = lines.length - i - 1;
    const budget = maxLines - used - (rest > 0 ? 1 : 0);
    const height = wrappedHeight(line, w);
    if (height <= budget) {
      kept.push(line);
      used += height;
      continue;
    }
    if (budget > 0) kept.push(cliTruncate(line, budget * w));
    hidden = budget > 0 ? rest : rest + 1;
    break;
  }
  if (hidden > 0) kept.push(`… +${plural(hidden, "more line")}`);
  return kept.join("\n");
}
