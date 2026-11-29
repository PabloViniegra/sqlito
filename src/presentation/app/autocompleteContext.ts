import type { AutocompleteContext } from "../../application/autocomplete/Suggestion.ts";
import { SQL_KEYWORDS } from "../../domain/sql/keywords.ts";
import { stripSqlComments } from "../../domain/sql/stripSqlComments.ts";

type FromClause = {
  name: string;
  alias?: string;
};

type TableRef = FromClause & { via: string };

const BT = "`";
const IDENT = String.raw`"(?:[^"]|"")+"|${BT}[^${BT}]+${BT}|\[[^\]]+\]|[\p{L}_][\p{L}\p{N}_$]*`;
const KEYWORDS = new Set(SQL_KEYWORDS.map((kw) => kw.toUpperCase()));
const NOT_KEYWORD = String.raw`(?!(?:${[...KEYWORDS].join("|")})\b)`;
const TABLE_REF = new RegExp(
  String.raw`\b(FROM|JOIN)\s+(${IDENT})(?:\s+(?:AS\s+)?${NOT_KEYWORD}(${IDENT}))?`,
  "giu",
);
const PART = String.raw`(?:"(?:[^"]|"")*"|${BT}[^${BT}]*${BT}|\[[^\]]*\]|[\p{L}\p{N}_$]+)`;
const TRAILING_TOKEN = new RegExp(
  String.raw`(?:${PART}\.)*(?:"[^"\s]*|[\p{L}\p{N}_$]*)$`,
  "u",
);
const TABLE_POSITION_KEYWORDS = new Set([
  "FROM",
  "JOIN",
  "INTO",
  "UPDATE",
  "TABLE",
]);

export function unquoteIdentifier(id: string): string {
  const first = id[0];
  const last = id[id.length - 1];
  if (id.length >= 2 && first === '"' && last === '"') {
    return id.slice(1, -1).replaceAll('""', '"');
  }
  if (id.length >= 2 && first === "`" && last === "`") return id.slice(1, -1);
  if (id.length >= 2 && first === "[" && last === "]") return id.slice(1, -1);
  return id;
}

export function parseTableRefs(sql: string): TableRef[] {
  return [...stripSqlComments(sql).matchAll(TABLE_REF)].map((match) => {
    const via = (match[1] ?? "").toUpperCase();
    const name = unquoteIdentifier(match[2] ?? "");
    const alias = match[3];
    return alias === undefined
      ? { via, name }
      : { via, name, alias: unquoteIdentifier(alias) };
  });
}

export function parseFromClause(sql: string): FromClause | undefined {
  const last = parseTableRefs(sql).findLast((ref) => ref.via === "FROM");
  if (last === undefined) return undefined;
  return last.alias === undefined
    ? { name: last.name }
    : { name: last.name, alias: last.alias };
}

export function findReferencedTable(
  prompt: string,
  identifier: string,
): string | undefined {
  const id = unquoteIdentifier(identifier).toLowerCase();
  const refs = parseTableRefs(prompt);
  const byAlias = refs.find((ref) => ref.alias?.toLowerCase() === id);
  return (byAlias ?? refs.find((ref) => ref.name.toLowerCase() === id))?.name;
}

export function trailingToken(before: string): string {
  return before.match(TRAILING_TOKEN)?.[0] ?? "";
}

type DerivedAutocomplete = {
  prefix: string;
  prefixBase?: string;
  context: AutocompleteContext;
};

export function deriveAutocompleteContext(
  prompt: string,
  cursor = prompt.length,
): DerivedAutocomplete {
  const before = prompt.slice(0, cursor);
  const trailing = trailingToken(before);
  const dotIdx = trailing.lastIndexOf(".");
  if (dotIdx >= 0) {
    const id = trailing.slice(0, dotIdx);
    const ref = findReferencedTable(prompt, id);
    if (ref !== undefined) {
      return {
        prefix: trailing.slice(dotIdx + 1),
        prefixBase: `${id}.`,
        context: { referencedTable: ref },
      };
    }
  }
  const previousWord = before
    .slice(0, before.length - trailing.length)
    .match(/([\p{L}_]+)\s+$/u)?.[1]
    ?.toUpperCase();
  const scopeTables = [
    ...new Set(parseTableRefs(prompt).map((ref) => ref.name)),
  ];
  const context: AutocompleteContext = {
    ...(previousWord !== undefined &&
      TABLE_POSITION_KEYWORDS.has(previousWord) && {
        precedingToken: previousWord,
      }),
    ...(scopeTables.length > 0 && { scopeTables }),
  };
  return { prefix: trailing, context };
}
