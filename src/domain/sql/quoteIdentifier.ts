import { SQL_KEYWORDS } from "./keywords.ts";

const RESERVED = new Set(SQL_KEYWORDS.map((kw) => kw.toUpperCase()));

export function quoteIdentifier(name: string): string {
  if (
    /^[\p{L}_][\p{L}\p{N}_$]*$/u.test(name) &&
    !RESERVED.has(name.toUpperCase())
  ) {
    return name;
  }
  return `"${name.replaceAll('"', '""')}"`;
}
