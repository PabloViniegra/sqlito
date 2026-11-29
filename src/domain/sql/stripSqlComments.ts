export const CLOSING_QUOTE: Readonly<Record<string, string>> = {
  "'": "'",
  '"': '"',
  "`": "`",
  "[": "]",
};

export function stripSqlComments(sql: string): string {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i] ?? "";
    const closing = CLOSING_QUOTE[ch];
    if (closing !== undefined) {
      const end = quotedEnd(sql, i, closing);
      out += sql.slice(i, end);
      i = end;
      continue;
    }
    if (ch === "-" && sql[i + 1] === "-") {
      const newline = sql.indexOf("\n", i);
      i = newline === -1 ? sql.length : newline;
      continue;
    }
    if (ch === "/" && sql[i + 1] === "*") {
      const close = sql.indexOf("*/", i + 2);
      out += " ";
      i = close === -1 ? sql.length : close + 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function quotedEnd(sql: string, start: number, closing: string): number {
  let i = start + 1;
  while (i < sql.length) {
    if (sql[i] === closing) {
      // a doubled quote is an escaped quote, except for ] which cannot be escaped
      if (closing !== "]" && sql[i + 1] === closing) {
        i += 2;
        continue;
      }
      return i + 1;
    }
    i++;
  }
  return sql.length;
}

export function firstKeyword(sql: string): string | null {
  const match = stripSqlComments(sql).match(/^\s*([A-Za-z]+)/);
  return match?.[1]?.toUpperCase() ?? null;
}
