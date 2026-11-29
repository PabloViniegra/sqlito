import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// workers and the SQLite child processes inherit TMPDIR, so every os.tmpdir()
// call in the suite lands here and one rm at teardown frees it all
export default function setup(): () => void {
  const root = mkdtempSync(join(tmpdir(), "sqlito-vitest-"));
  const previous = process.env.TMPDIR;
  process.env.TMPDIR = root;
  return () => {
    if (previous === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = previous;
    rmSync(root, { recursive: true, force: true });
  };
}
