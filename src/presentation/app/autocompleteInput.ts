import type { GetAutocompleteSuggestions } from "../../application/autocomplete/GetAutocompleteSuggestions.ts";
import type { Suggestion } from "../../application/autocomplete/Suggestion.ts";
import { quoteIdentifier } from "../../domain/sql/quoteIdentifier.ts";
import type { AutocompleteState } from "./appReducer.ts";
import {
  deriveAutocompleteContext,
  trailingToken,
} from "./autocompleteContext.ts";
import type { AppDispatch } from "./dotCommand.ts";
import type { OverlayKey } from "./overlayKey.ts";
import { promptKeymapReadlineIntent } from "./promptKeymap.ts";
import { readlineReducer, type ReadlineState } from "./readline.ts";

export function handleAutocompleteInput(args: {
  input: string;
  key: OverlayKey;
  autocomplete: GetAutocompleteSuggestions;
  prompt: ReadlineState;
  popup: AutocompleteState;
  dispatch: AppDispatch;
}): void {
  const { input, key, autocomplete: ac, prompt, popup, dispatch } = args;
  const suggestions = ac.suggest(popup.prefix, popup.context);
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
    const picked = suggestions[popup.index];
    if (picked === undefined) {
      dispatch({ type: "closeAutocomplete" });
      return;
    }
    const before = prompt.text.slice(0, prompt.cursor);
    const head = before.slice(0, before.length - trailingToken(before).length);
    const completed = head + (popup.prefixBase ?? "") + insertText(picked);
    dispatch({
      type: "commitAutocomplete",
      replacement: completed + prompt.text.slice(prompt.cursor),
      cursor: completed.length,
    });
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
    const intent =
      key.backspace || key.delete
        ? ({ type: "Backspace" } as const)
        : ({ type: "Insert", ch: input } as const);
    dispatch({ type: "readline", intent });
    const next = readlineReducer(prompt, intent);
    const derived = deriveAutocompleteContext(next.text, next.cursor);
    dispatch({
      type: "openAutocomplete",
      prefix: derived.prefix,
      prefixBase: derived.prefixBase,
      context: derived.context,
    });
  }
}

function insertText(suggestion: Suggestion): string {
  return suggestion.kind === "keyword"
    ? suggestion.label
    : quoteIdentifier(suggestion.label);
}
