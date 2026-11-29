import { blobHex } from "../sql/blobHex.ts";

const NEEDS_QUOTING = /[",\n\r]/;

export function escapeCsvField<T>(value: T): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Uint8Array) return `X'${blobHex(value)}'`;
  const str = String(value);
  if (!NEEDS_QUOTING.test(str)) return str;
  return `"${str.replace(/"/g, '""')}"`;
}
