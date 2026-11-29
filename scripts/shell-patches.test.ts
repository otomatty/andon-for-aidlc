import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { hash } from "./doctor-evidence.ts";
import { applyUnifiedDiff, readShellOverrides, SHELL_OVERRIDES } from "./shell-patches.ts";
import { runCli } from "./sync-workflows-shell.ts";

const original = "heading\nkeep above\nold\nkeep below\nending\n";
const patched = original.replace("old", "new");
const patch = [
  "--- a/source",
  "+++ b/source",
  "@@ -1,5 +1,5 @@",
  " heading",
  " keep above",
  "-old",
  "+new",
  " keep below",
  " ending",
  "",
].join("\n");

describe("applyUnifiedDiff", () => {
  it("applies a unified diff and writes LF with CRLF input", () => {
    expect(applyUnifiedDiff(original.replaceAll("\n", "\r\n"), patch)).toBe(patched);
  });

  it("locates the hunk after lines are inserted upstream", () => {
    expect(applyUnifiedDiff(`inserted\n${original}`, patch)).toBe(`inserted\n${patched}`);
  });

  it("preserves a changed outer context line when the rest matches uniquely", () => {
    const source = original.replace("ending", "new ending");
    expect(applyUnifiedDiff(source, patch)).toBe(source.replace("old", "new"));
  });

  it("identifies the hunk when an inner context line changed", () => {
    expect(() => applyUnifiedDiff(original.replace("keep below", "changed"), patch)).toThrow(
      "hunk 1 (@@ -1,5 +1,5 @@): no matching source lines",
    );
  });

  it("identifies the hunk when the deleted line changed", () => {
    expect(() => applyUnifiedDiff(patched, patch)).toThrow("hunk 1");
  });

  it("rejects an insertion already present upstream even when the old context still matches", () => {
    const insertion = "--- a/source\n+++ b/source\n@@ -1 +1,2 @@\n context\n+inserted\n";
    expect(applyUnifiedDiff("context\n", insertion)).toBe("context\ninserted\n");
    expect(() => applyUnifiedDiff("context\ninserted\n", insertion)).toThrow(
      "hunk 1 (@@ -1 +1,2 @@): added lines are already present",
    );
  });

  it("rejects repeated context even when one match is at the original line number", () => {
    expect(() => applyUnifiedDiff(original.repeat(2), patch)).toThrow(
      "hunk 1 (@@ -1,5 +1,5 @@): ambiguous match",
    );
  });

  it("rejects multiple matches at the allowed fuzz level", () => {
    expect(() => applyUnifiedDiff(original.replace("heading", "changed").repeat(2), patch)).toThrow(
      "hunk 1 (@@ -1,5 +1,5 @@): ambiguous match",
    );
  });

  it("preserves a missing final newline", () => {
    expect(
      applyUnifiedDiff(
        "old",
        "--- a/source\n+++ b/source\n@@ -1 +1 @@\n-old\n\\ No newline at end of file\n+new\n\\ No newline at end of file\n",
      ),
    ).toBe("new");
  });
});

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

it("mirrors one patch into both targets, regenerates hashes and repeats without changes", () => {
  const root = mkdtempSync(path.join(tmpdir(), "shell-patches-"));
  roots.push(root);
  const upstream = path.join(root, "upstream");
  const workspace = path.join(root, "workspace");
  const write = (file: string, content: string) => {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  };
  const targets = [".claude/tools/patched.ts", ".cursor/tools/patched.ts"];
  for (const distribution of ["claude", "cursor"]) {
    const harness = path.join(upstream, "dist", distribution, `.${distribution}`);
    write(path.join(harness, "tools/aidlc-version.ts"), 'export const AIDLC_VERSION = "2.11.5";\n');
    write(path.join(harness, "tools/patched.ts"), original);
  }
  write(path.join(workspace, targets[0]!), patched);
  write(path.join(workspace, targets[1]!), "an unrelated workspace edit\n");
  write(path.join(workspace, "scripts/shell-patches/shared.patch"), patch);
  const patches = {
    "shared.patch": Object.fromEntries(targets.map((target) => [target, "test patch"])),
  };
  const tablePath = path.join(workspace, SHELL_OVERRIDES);
  write(tablePath, JSON.stringify({ patches, hashes: {} }));
  const body = path.join(root, "pr.md");
  const args = [
    "--upstream",
    upstream,
    "--upstream-sha",
    "fixture",
    "--workspace",
    workspace,
    "--pr-body",
    body,
  ];

  const first = runCli(args);
  expect(first.stderr).toBe("");
  expect(first.stdout).toContain("changed=true");
  for (const target of targets) {
    expect(readFileSync(path.join(workspace, target), "utf8")).toBe(patched);
    expect(readFileSync(body, "utf8")).toContain(`applied shared.patch → ${target}`);
  }
  const hashes = Object.fromEntries(
    targets.map((target) => [
      target,
      { upstreamSha256: hash(original), workspaceSha256: hash(patched) },
    ]),
  );
  expect(readShellOverrides(workspace)).toEqual({ patches, hashes });

  const table = readFileSync(tablePath, "utf8");
  const second = runCli(args);
  expect(second.stderr).toBe("");
  expect(second.stdout).toContain("changed=false");
  expect(readFileSync(tablePath, "utf8")).toBe(table);
  for (const target of targets) {
    expect(readFileSync(path.join(workspace, target), "utf8")).toBe(patched);
  }
});
