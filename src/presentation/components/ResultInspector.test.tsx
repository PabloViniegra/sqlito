import { describe, expect, it } from "vitest";
import { DEFAULT_THEME } from "../../domain/theme/Theme.ts";
import { plain, renderInkFrame } from "./renderInkFrame.ts";
import { ResultInspector } from "./ResultInspector.tsx";

const outcome = {
  kind: "rows" as const,
  columns: [
    { name: "id", type: "INTEGER" },
    { name: "payload", type: "TEXT" },
  ],
  rows: [
    [1, '{"name":"Ada","active":true}'],
    [2, "plain text"],
  ],
};

describe("ResultInspector", () => {
  it("says the row total is capped when the result was truncated", async () => {
    const frame = plain(
      await renderInkFrame(
        <ResultInspector
          outcome={{ ...outcome, truncated: true }}
          inspector={{
            rowIndex: 0,
            colIndex: 0,
            scope: "cell",
            scrollOffset: 0,
          }}
          theme={DEFAULT_THEME}
          columns={60}
          maxLines={10}
        />,
        { columns: 60 },
      ),
    );

    expect(frame).toContain("row 1/2+ ");
  });

  it("renders pretty-printed JSON in cell scope", async () => {
    const frame = plain(
      await renderInkFrame(
        <ResultInspector
          outcome={outcome}
          inspector={{
            rowIndex: 0,
            colIndex: 1,
            scope: "cell",
            scrollOffset: 0,
          }}
          theme={DEFAULT_THEME}
          columns={60}
          maxLines={10}
        />,
        { columns: 60 },
      ),
    );
    expect(frame).toContain("INSPECT");
    expect(frame).toContain("row 1/2 · payload (2/2) · json");
    expect(frame).toContain('"name": "Ada"');
  });

  it("renders all columns in row scope", async () => {
    const frame = plain(
      await renderInkFrame(
        <ResultInspector
          outcome={outcome}
          inspector={{
            rowIndex: 1,
            colIndex: 0,
            scope: "row",
            scrollOffset: 0,
          }}
          theme={DEFAULT_THEME}
          columns={60}
          maxLines={10}
        />,
        { columns: 60 },
      ),
    );
    expect(frame).toContain("row 2/2 · full row");
    expect(frame).toContain("id      | 2");
    expect(frame).toContain("payload | plain text");
  });

  it("collapses to a single summary line when maxLines is tight", async () => {
    const frame = plain(
      await renderInkFrame(
        <ResultInspector
          outcome={outcome}
          inspector={{
            rowIndex: 0,
            colIndex: 0,
            scope: "cell",
            scrollOffset: 0,
          }}
          theme={DEFAULT_THEME}
          columns={50}
          maxLines={2}
        />,
        { columns: 50 },
      ),
    );
    expect(frame.trimEnd().split("\n").length).toBe(1);
    expect(frame).toContain("INSPECT");
  });
});
