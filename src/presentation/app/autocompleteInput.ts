import type { Key } from "ink";
import type { GetAutocompleteSuggestions } from "../../application/autocomplete/GetAutocompleteSuggestions.ts";
import type {
  AutocompleteContext,
  Suggestion,
} from "../../application/autocomplete/Suggestion.ts";
import { quoteIdentifier } from "../../domain/sql/quoteIdentifier.ts";
import type { AutocompleteState } from "./appReducer.ts";
import {
  completionTokenAtCursor,
  deriveAutocompleteContext,
} from "./autocompleteContext.ts";
import type { AppDispatch } from "./dotCommand.ts";
import { promptKeymapReadlineIntent } from "./promptKeymap.ts";
import { readlineReducer, type ReadlineState } from "./readline.ts";

export function handleAutocompleteInput(args: {
  input: string;
  key: Key;
  autocomplete: GetAutocompleteSuggestions;
  suggestions: readonly Suggestion[];
  prompt: ReadlineState;
  popup: AutocompleteState;
  dispatch: AppDispatch;
}): void {
  const { input, key, autocomplete, suggestions, prompt, popup, dispatch } =
    args;
  if (key.escape) {
    dispatch({ type: "closeAutocomplete" });
    return;
  }
  const editing = promptKeymapReadlineIntent(input, key);
  if (editing !== null) {
    dispatch({ type: "closeAutocomplete" });
    dispatch({ type: "readline", intent: editing });
    return;
  }
  if (key.return || key.tab) {
    commitAutocomplete(
      prompt,
      suggestions[popup.index],
      popup.context,
      dispatch,
    );
    return;
  }
  if (key.upArrow) {
    dispatch({
      type: "moveAutocomplete",
      delta: -1,
      count: suggestions.length,
    });
    return;
  }
  if (key.downArrow) {
    dispatch({ type: "moveAutocomplete", delta: 1, count: suggestions.length });
    return;
  }
  if (key.backspace || key.delete || (input && !key.ctrl && !key.meta)) {
    const typedThenEnter = /^([^\r\n]+)\r$/.exec(input);
    const intent = key.backspace
      ? ({ type: "Backspace" } as const)
      : key.delete
        ? ({ type: "Delete" } as const)
        : ({ type: "Insert", ch: typedThenEnter?.[1] ?? input } as const);
    const next = readlineReducer(prompt, intent);
    const derived = deriveAutocompleteContext(next.text, next.cursor);
    if (typedThenEnter !== null) {
      const picked = autocomplete.suggest(derived.prefix, derived.context)[0];
      commitAutocomplete(next, picked, derived.context, dispatch);
      return;
    }
    dispatch({ type: "readline", intent });
    dispatch({ type: "openAutocomplete", ...derived });
  }
}

function commitAutocomplete(
  prompt: ReadlineState,
  picked: Suggestion | undefined,
  context: AutocompleteContext,
  dispatch: AppDispatch,
): void {
  if (picked === undefined) {
    dispatch({
      type: "commitAutocomplete",
      replacement: prompt.text,
      cursor: prompt.cursor,
    });
    return;
  }
  const { start, end, qualifier } = completionTokenAtCursor(
    prompt.text,
    prompt.cursor,
  );
  const replaceStart =
    qualifier !== undefined && context.referencedTable === undefined
      ? start - qualifier.length - 1
      : start;
  const completed = prompt.text.slice(0, replaceStart) + insertText(picked);
  dispatch({
    type: "commitAutocomplete",
    replacement: completed + prompt.text.slice(end),
    cursor: completed.length,
  });
}

function insertText(suggestion: Suggestion): string {
  return suggestion.kind === "keyword"
    ? suggestion.label
    : quoteIdentifier(suggestion.label);
}
