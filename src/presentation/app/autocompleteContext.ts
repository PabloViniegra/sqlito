import type { AutocompleteContext } from "../../application/autocomplete/Suggestion.ts";
import { SQL_KEYWORDS } from "../../domain/sql/keywords.ts";
import { stripSqlComments } from "../../domain/sql/stripSqlComments.ts";

type FromClause = {
  name: string;
  alias?: string;
};

type TableRef = FromClause & { via: string };

const BT = "`";
const IDENT = String.raw`"(?:[^"]|"")*"|${BT}(?:[^${BT}]|${BT}${BT})*${BT}|\[[^\]]*\]|[\p{L}_][\p{L}\p{N}_$]*`;
const KEYWORDS = new Set(SQL_KEYWORDS.map((kw) => kw.toUpperCase()));
const NOT_KEYWORD = String.raw`(?!(?:${[...KEYWORDS].join("|")})\b)`;
const TABLE_REF = new RegExp(
  String.raw`\b(FROM|JOIN)\s+(${IDENT})(?:\s+(?:AS\s+)?${NOT_KEYWORD}(${IDENT}))?`,
  "iyu",
);
const COMPLETION_TOKEN = new RegExp(
  String.raw`(--[^\n]*|/\*[\s\S]*?(?:\*/|$)|'(?:[^']|'')*(?:'|$))|"(?:[^"]|"")*(?:"|$)|${BT}(?:[^${BT}]|${BT}${BT})*(?:${BT}|$)|\[[^\]]*(?:\]|$)|[\p{L}\p{N}_$]+|\.`,
  "gu",
);
const TABLE_POSITION_KEYWORDS = new Set([
  "FROM",
  "JOIN",
  "INTO",
  "UPDATE",
  "TABLE",
]);
const EXPRESSION_POSITION_KEYWORDS = new Set([
  "SELECT",
  "DISTINCT",
  "WHERE",
  "ON",
  "HAVING",
  "BY",
  "AND",
  "OR",
  "WHEN",
  "THEN",
  "ELSE",
]);

export function unquoteIdentifier(id: string): string {
  const first = id[0];
  const last = id[id.length - 1];
  if (id.length >= 2 && first === '"' && last === '"') {
    return id.slice(1, -1).replaceAll('""', '"');
  }
  if (id.length >= 2 && first === "`" && last === "`") {
    return id.slice(1, -1).replaceAll("``", "`");
  }
  if (id.length >= 2 && first === "[" && last === "]") return id.slice(1, -1);
  return id;
}

export function parseTableRefs(sql: string): TableRef[] {
  const stripped = stripSqlComments(sql);
  const refs: TableRef[] = [];
  for (const token of stripped.matchAll(COMPLETION_TOKEN)) {
    const via = token[0].toUpperCase();
    if (via !== "FROM" && via !== "JOIN") continue;
    TABLE_REF.lastIndex = token.index;
    const match = TABLE_REF.exec(stripped);
    if (match === null) continue;
    const name = unquoteIdentifier(match[2]);
    const alias = match[3];
    refs.push(
      alias === undefined
        ? { via, name }
        : { via, name, alias: unquoteIdentifier(alias) },
    );
  }
  return refs;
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

type CompletionToken = {
  start: number;
  end: number;
  prefix: string;
  qualifier?: string;
  inLiteralOrComment?: true;
};

export function completionTokenAtCursor(
  prompt: string,
  cursor: number,
): CompletionToken {
  const empty = { start: cursor, end: cursor, prefix: "" };
  let previous: { identifier: string; end: number } | undefined;
  let qualified: { identifier: string; start: number } | undefined;
  for (const match of prompt.matchAll(COMPLETION_TOKEN)) {
    const [token, literalOrComment] = match;
    const start = match.index;
    if (start > cursor) break;
    const end = start + token.length;
    if (token === ".") {
      qualified =
        previous?.end === start
          ? { identifier: previous.identifier, start: end }
          : undefined;
    } else if (end >= cursor) {
      if (literalOrComment !== undefined) {
        return start < cursor ? { ...empty, inLiteralOrComment: true } : empty;
      }
      return {
        start,
        end,
        prefix: token.slice(0, cursor - start),
        qualifier:
          qualified?.start === start ? qualified.identifier : undefined,
      };
    }
    previous =
      token === "." || literalOrComment !== undefined
        ? undefined
        : { identifier: token, end };
  }
  return qualified?.start === cursor
    ? { ...empty, qualifier: qualified.identifier }
    : empty;
}

type DerivedAutocomplete = {
  prefix: string;
  context: AutocompleteContext;
};

export function deriveAutocompleteContext(
  prompt: string,
  cursor = prompt.length,
): DerivedAutocomplete {
  const token = completionTokenAtCursor(prompt, cursor);
  if (token.inLiteralOrComment) {
    return { prefix: "", context: { inLiteralOrComment: true } };
  }
  if (token.qualifier !== undefined) {
    const ref = findReferencedTable(prompt, token.qualifier);
    if (ref !== undefined) {
      return {
        prefix: token.prefix,
        context: { referencedTable: ref },
      };
    }
  }
  const qualifier = token.qualifier === undefined ? "" : `${token.qualifier}.`;
  const previousWord = prompt
    .slice(0, token.start - qualifier.length)
    .match(/(?:^|[^\p{L}\p{N}_$])([\p{L}_]+)\s+$/u)?.[1]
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
    ...(scopeTables.length > 0 &&
      token.prefix === "" &&
      previousWord !== undefined &&
      EXPRESSION_POSITION_KEYWORDS.has(previousWord) && {
        preferScopeColumns: true,
      }),
  };
  return { prefix: qualifier + token.prefix, context };
}
