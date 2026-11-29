import { randomUUID } from "node:crypto";

export function tempPathFor(dest: string): string {
  return `${dest}.${randomUUID()}.tmp`;
}
