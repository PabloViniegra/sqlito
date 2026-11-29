export type SuggestionKind = "keyword" | "table" | "column";

export type Suggestion = {
  label: string;
  detail?: string;
  kind: SuggestionKind;
};

export type AutocompleteContext = {
  inLiteralOrComment?: true;
  precedingToken?: string;
  referencedTable?: string;
  scopeTables?: readonly string[];
  preferScopeColumns?: true;
};
