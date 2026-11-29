import cliTruncate from "cli-truncate";
import { blobHex } from "../../domain/sql/blobHex.ts";

const BLOB_PREVIEW_BYTES = 8;
// C0/C1 controls, DEL, bidi overrides/isolates and invisible zero-width marks;
// U+200D stays because emoji sequences depend on it
const UNSAFE_CHARS =
  /[\u0000-\u001f\u007f-\u009f\u061c\u200b\u200c\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;
const UNSAFE_EXCEPT_NEWLINE =
  /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u061c\u200b\u200c\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;
const NAMED_ESCAPES: Readonly<Record<string, string>> = {
  "\n": "\\n",
  "\r": "\\r",
  "\t": "\\t",
};

function escapeChar(ch: string): string {
  const named = NAMED_ESCAPES[ch];
  if (named !== undefined) return named;
  const code = ch.codePointAt(0)!;
  return code <= 0xff
    ? `\\x${code.toString(16).padStart(2, "0")}`
    : `\\u{${code.toString(16)}}`;
}

export function sanitizeText(text: string, keepNewlines = false): string {
  return text.replace(
    keepNewlines ? UNSAFE_EXCEPT_NEWLINE : UNSAFE_CHARS,
    escapeChar,
  );
}

export function withSafeNames<T extends { readonly name: string }>(
  columns: readonly T[],
): T[] {
  return columns.map((c) => ({ ...c, name: sanitizeText(c.name) }));
}

export function formatBlob(
  bytes: Uint8Array,
  maxBytes = BLOB_PREVIEW_BYTES,
): string {
  const more = bytes.length > maxBytes ? "…" : "";
  return `x'${blobHex(bytes, maxBytes)}${more}' (${bytes.length} B)`;
}

export function formatCell<T>(value: T): string {
  if (value === null || value === undefined) return "NULL";
  if (value instanceof Uint8Array) return formatBlob(value);
  if (typeof value === "string") return sanitizeText(value);
  if (isSimpleCell(value)) return String(value);
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

function isSimpleCell<T>(
  value: T,
): value is T & (string | number | bigint | boolean) {
  return (
    typeof value === "boolean" ||
    typeof value === "bigint" ||
    typeof value === "number" ||
    typeof value === "string"
  );
}

export function truncateCell(value: string, maxWidth: number): string {
  if (maxWidth <= 0) return "";
  return cliTruncate(value, maxWidth, { truncationCharacter: "…" });
}
