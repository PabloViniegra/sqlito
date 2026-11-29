import type { DotCommand } from "./parseCommand.ts";

export type CommandDescriptor = {
  name: string;
  description: string;
  requiresArguments?: true;
};

export const COMMAND_DESCRIPTORS = {
  tables: { name: ".tables", description: "List user tables" },
  schema: {
    name: ".schema [table]",
    description: "Show CREATE statements (all tables, or one + its indexes)",
  },
  indexes: { name: ".indexes", description: "List indexes with their table" },
  set: {
    name: ".set <name> <val>",
    description: "Define a session variable (use :name in queries)",
    requiresArguments: true,
  },
  unset: {
    name: ".unset <name>",
    description: "Remove a session variable",
    requiresArguments: true,
  },
  vars: { name: ".vars", description: "List active session variables" },
  explain: {
    name: ".explain",
    description: "Re-run the last query with EXPLAIN QUERY PLAN",
  },
  save: {
    name: ".save <name>",
    description: "Save the last query as a favorite",
    requiresArguments: true,
  },
  favorites: { name: ".favorites", description: "List saved favorites" },
  run: {
    name: ".run <name>",
    description: "Load a favorite's SQL into the prompt",
    requiresArguments: true,
  },
  forget: {
    name: ".forget <name>",
    description: "Delete a favorite",
    requiresArguments: true,
  },
  theme: {
    name: ".theme [name]",
    description: "Switch the active theme (default, high-contrast)",
  },
  mode: {
    name: ".mode [name]",
    description: "Switch output mode (table, vertical, json, jsonl, markdown)",
  },
  inspect: {
    name: ".inspect",
    description: "Inspect rows and cells of the last result (^O)",
  },
  export: {
    name: ".export <path>",
    description: "Export the last result to CSV",
    requiresArguments: true,
  },
  copy: {
    name: ".copy",
    description: "Copy the last result to the clipboard as CSV",
  },
  help: { name: ".help", description: "Show this reference" },
  quit: {
    name: ".quit",
    description: "Close the database and exit (alias: .exit)",
  },
} satisfies { [K in DotCommand["kind"]]: CommandDescriptor };
