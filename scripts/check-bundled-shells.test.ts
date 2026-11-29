import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkBundledShells } from "./check-bundled-shells.ts";
import { hash } from "./doctor-evidence.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});
function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), "bundled-shells-"));
  roots.push(root);
  const upstream = path.join(root, "official");
  const workspace = path.join(root, "guide");
  const write = (file: string, text: string) => {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  const adapter = ".cursor/hooks/aidlc-cursor-adapter.ts";
  write(
    path.join(upstream, "dist/claude/.claude/tools/aidlc-version.ts"),
    'export const AIDLC_VERSION = "2.9.0";\n',
  );
  write(
    path.join(workspace, ".claude/tools/aidlc-version.ts"),
    'export const AIDLC_VERSION = "2.9.0";\n',
  );
  write(path.join(upstream, "dist/cursor", adapter), "official\n");
  write(path.join(workspace, adapter), "reviewed patch\n");
  const patch = "scripts/shell-patches/adapter.patch";
  write(
    path.join(workspace, patch),
    "--- a/source\n+++ b/source\n@@ -1 +1 @@\n-official\n+reviewed patch\n",
  );
  const hashes: Record<string, { upstreamSha256: string; workspaceSha256: string }> = {
    [adapter]: {
      upstreamSha256: hash("official\n"),
      workspaceSha256: hash("reviewed patch\n"),
    },
  };
  const table = { patches: { "adapter.patch": { [adapter]: "test patch" } }, hashes };
  const writeTable = () =>
    write(path.join(workspace, "scripts/workflows-shell-overrides.json"), JSON.stringify(table));
  writeTable();
  return { workspace, upstream, write, adapter, patch, table, writeTable };
}
describe("official shell parity", () => {
  it("accepts only the reviewed source and local patch pair", () => {
    const f = fixture();
    expect(checkBundledShells(f.workspace, f.upstream)).toEqual([]);
    f.write(path.join(f.upstream, "dist/cursor", f.adapter), "changed upstream\n");
    expect(checkBundledShells(f.workspace, f.upstream)).toContain(
      `bundled shell differs from official release: ${f.adapter}`,
    );
  });
  it("detects a local edit and a deleted required engine file", () => {
    const f = fixture();
    f.write(path.join(f.workspace, f.adapter), "unreviewed patch\n");
    const file = ".claude/tools/aidlc-version.ts";
    rmSync(path.join(f.workspace, file));
    const errors = checkBundledShells(f.workspace, f.upstream);
    expect(errors).toContain(`bundled shell differs from official release: ${f.adapter}`);
    expect(errors).toContain(`bundled shell differs from official release: ${file}`);
  });
  it("requires every registered patch file", () => {
    const f = fixture();
    rmSync(path.join(f.workspace, f.patch));
    expect(checkBundledShells(f.workspace, f.upstream)).toContain(
      "shell patch file is missing or not a regular file: adapter.patch",
    );
  });

  it("requires exactly the registered targets in the generated hashes", () => {
    const f = fixture();
    f.table.hashes[".claude/old.ts"] = f.table.hashes[f.adapter]!;
    delete f.table.hashes[f.adapter];
    f.writeTable();
    expect(checkBundledShells(f.workspace, f.upstream)).toEqual(
      expect.arrayContaining([
        `shell patch target has no hashes: ${f.adapter}`,
        "shell override hashes have no patch target: .claude/old.ts",
      ]),
    );
  });
});
