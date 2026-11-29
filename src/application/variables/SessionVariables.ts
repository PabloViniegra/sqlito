const VALID_NAME = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

export class InvalidVariableName extends Error {
  constructor(name: string) {
    super(`invalid variable name: ${name}`);
    this.name = "InvalidVariableName";
  }
}

export type VariableValue = string | number | bigint | null;

type Entry = { raw: string; value: VariableValue };

export class SessionVariables {
  private readonly store = new Map<string, Entry>();

  set(name: string, raw: string): void {
    if (!VALID_NAME.test(name)) throw new InvalidVariableName(name);
    this.store.set(name, { raw, value: detectValue(raw) });
  }

  unset(name: string): boolean {
    return this.store.delete(name);
  }

  entries() {
    const snapshot: Record<string, VariableValue> = {};
    for (const [name, entry] of this.store) snapshot[name] = entry.value;
    return snapshot;
  }

  list(): readonly [string, string][] {
    return [...this.store].map(([name, entry]) => [name, entry.raw]);
  }
}

const INTEGER = /^[+-]?(0|[1-9]\d*)$/;
const DECIMAL = /^[+-]?(0|[1-9]\d*)?(\.\d+)?([eE][+-]?\d+)?$/;

function detectValue(raw: string): VariableValue {
  if (raw === "true") return 1n;
  if (raw === "false") return 0n;
  if (raw === "null") return null;
  const quoted = raw.match(/^'(.*)'$|^"(.*)"$/s);
  if (quoted !== null) return quoted[1] ?? quoted[2] ?? "";
  // bigint binds as INTEGER; a JS number would bind as REAL
  if (INTEGER.test(raw)) return BigInt(raw);
  if (/\d/.test(raw) && DECIMAL.test(raw)) return Number(raw);
  return raw;
}
