import type { SchemaRepository } from "../../domain/schema/SchemaRepository.ts";
import type { Table } from "../../domain/schema/Table.ts";
import { SQL_KEYWORDS } from "../../domain/sql/keywords.ts";
import type { AutocompleteContext, Suggestion } from "./Suggestion.ts";

export type { AutocompleteContext, Suggestion } from "./Suggestion.ts";
export { type SchemaRepository } from "../../domain/schema/SchemaRepository.ts";

export class GetAutocompleteSuggestions {
  private readonly schema: SchemaRepository;

  constructor(schema: SchemaRepository) {
    this.schema = schema;
  }

  suggest(prefix: string, context: AutocompleteContext): Suggestion[] {
    if (context.inLiteralOrComment) return [];
    const haystack = toHaystack(prefix);
    if (context.referencedTable !== undefined) {
      const table = this.find(context.referencedTable);
      if (table !== undefined) {
        return rank(columnsOf([table], haystack), haystack);
      }
    }

    const keywords = /^["`[]/.test(prefix.trimStart()) ? [] : SQL_KEYWORDS;
    const keywordMatches = keywords
      .filter((kw) => matches(haystack, kw.toLowerCase()))
      .map<Suggestion>((label) => ({ label, kind: "keyword" }));
    const tables = this.schema.listTables();
    const tableMatches = tables
      .filter((t) => matches(haystack, t.name.toLowerCase()))
      .map<Suggestion>((t) => ({
        label: t.name,
        kind: "table" as const,
        detail: t.kind,
      }));

    if (context.precedingToken !== undefined) {
      const ordered = [...rank(tableMatches, haystack), ...keywordMatches];
      return haystack === "" ? ordered.slice(0, EMPTY_PREFIX_LIMIT) : ordered;
    }
    const scopeNames =
      haystack === "" && !context.preferScopeColumns
        ? []
        : (context.scopeTables ?? []);
    const scope = scopeNames
      .map((name) => this.find(name))
      .filter((t): t is Table => t !== undefined);
    if (haystack === "") {
      return [
        ...rank(columnsOf(scope, haystack), haystack),
        ...keywordMatches,
        ...tableMatches,
      ].slice(0, EMPTY_PREFIX_LIMIT);
    }
    if (scope.length > 0) {
      return [
        ...rank(columnsOf(scope, haystack), haystack),
        ...rank([...keywordMatches, ...tableMatches], haystack),
      ];
    }
    return rank(
      [...keywordMatches, ...tableMatches, ...columnsOf(tables, haystack)],
      haystack,
    );
  }

  private find(name: string): Table | undefined {
    const exact = this.schema.describe(name);
    if (exact !== undefined) return exact;
    const lower = name.toLowerCase();
    return this.schema.listTables().find((t) => t.name.toLowerCase() === lower);
  }
}

const EMPTY_PREFIX_LIMIT = 10;

function toHaystack(prefix: string): string {
  const text = prefix.trimStart();
  const doubleQuoted = /^"((?:[^"]|"")*)/.exec(text);
  if (doubleQuoted !== null)
    return doubleQuoted[1].replaceAll('""', '"').toLowerCase();
  const backtickQuoted = /^`((?:[^`]|``)*)/.exec(text);
  if (backtickQuoted !== null)
    return backtickQuoted[1].replaceAll("``", "`").toLowerCase();
  const bracketQuoted = /^\[([^\]]*)/.exec(text);
  if (bracketQuoted !== null) return bracketQuoted[1].toLowerCase();
  return text.trimEnd().toLowerCase();
}

function columnsOf(tables: readonly Table[], haystack: string): Suggestion[] {
  const seen = new Set<string>();
  const out: Suggestion[] = [];
  for (const table of tables) {
    for (const c of table.columns) {
      if (seen.has(c.name) || !matches(haystack, c.name.toLowerCase())) {
        continue;
      }
      seen.add(c.name);
      out.push({
        label: c.name,
        kind: "column",
        detail: c.type === null ? undefined : c.type,
      });
    }
  }
  return out;
}

function matches(haystack: string, candidate: string): boolean {
  if (haystack === "") return true;
  return candidate.startsWith(haystack) || candidate.includes(haystack);
}

function rank(suggestions: Suggestion[], haystack: string): Suggestion[] {
  return [...suggestions].sort((a, b) => {
    const aPrefix = a.label.toLowerCase().startsWith(haystack) ? 0 : 1;
    const bPrefix = b.label.toLowerCase().startsWith(haystack) ? 0 : 1;
    if (aPrefix !== bPrefix) return aPrefix - bPrefix;
    if (a.label.length !== b.label.length)
      return a.label.length - b.label.length;
    return a.label.localeCompare(b.label);
  });
}
