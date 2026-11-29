export function blobHex(bytes: Uint8Array, maxBytes = bytes.length): string {
  let hex = "";
  const end = Math.min(bytes.length, maxBytes);
  for (let i = 0; i < end; i++) {
    hex += bytes[i]!.toString(16).padStart(2, "0");
  }
  return hex.toUpperCase();
}
