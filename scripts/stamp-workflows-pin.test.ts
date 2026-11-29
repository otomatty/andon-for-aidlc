import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { checkMetadata } from "./check-workflows-compatibility.ts";
import { readFrom } from "./lib/workflows-pin.ts";
import { runCli } from "./stamp-workflows-pin.ts";

describe("stamp-workflows-pin", () => {
  it("reports and stamps every stale file, then passes the gate without further writes", () => {
    const root = mkdtempSync(path.join(tmpdir(), "stamp-workflows-pin-"));
    try {
      const write = (file: string, value: string) => {
        const absolute = path.join(root, file);
        mkdirSync(path.dirname(absolute), { recursive: true });
        writeFileSync(absolute, value);
      };
      const pinned = { sourceVersion: "2.12.0", upstreamSha: "a".repeat(40) };
      write("docs/official-docs.manifest.json", JSON.stringify(pinned));
      write("docs/official-docs.index.json", JSON.stringify(pinned));
      for (const distribution of ["claude", "cursor"]) {
        write(`.${distribution}/tools/aidlc-version.ts`, 'export const AIDLC_VERSION = "2.12.0";');
        write(`.${distribution}/tools/aidlc-lib.ts`, 'export const CURRENT_STATE_VERSION = "9";');
        write(
          `.${distribution}/tools/data/aidlc-stamp.json`,
          JSON.stringify({
            schemaVersion: 1,
            frameworkVersion: pinned.sourceVersion,
            distribution,
            harnessDir: `.${distribution}`,
          }),
        );
      }
      write(
        "packages/shared-types/src/index.ts",
        [
          "export const CURRENT_STATE_VERSION = 9;",
          "export const SUPPORTED_STATE_VERSIONS = [8, 9];",
        ].join("\n"),
      );
      write(
        ".claude/tools/data/stage-graph.json",
        JSON.stringify([{ number: "1", slug: "example", phase: "ideation", produces: [] }]),
      );

      const staleSourceVersion = "aidlc 2.11.5 (State Version 8)";
      const old: Record<string, string> = {
        "AGENTS.md": "Uses **AI-DLC Workflows 2.11.5** (State Version **8**, 33 stages).\n",
        "README.md": [
          "**対応 aidlc-workflows バージョン: 2.11.4**（State Version **8** / **33** ステージ）",
          "aidlc-workflows **2.11.3** and aidlc-workflows 2.11.5",
          "State Version **8** is readable. Andon 2.11.5.",
          "",
        ].join("\r\n"),
        "packages/docs-bridge/data/bridge-map.json": JSON.stringify({
          sourceVersion: staleSourceVersion,
          stages: {},
        }),
        "packages/docs-bridge/data/agent-map.json": JSON.stringify({
          sourceVersion: staleSourceVersion,
          agents: {},
        }),
        "packages/docs-bridge/data/artifact-map.json": JSON.stringify({
          sourceVersion: staleSourceVersion,
        }),
        "packages/shared-types/src/workflows-management.ts":
          "export const WORKFLOWS_TARGET_VERSION = '2.11.5';\n",
        ".aidlc-version": "2.11.5\n",
      };
      for (const [file, value] of Object.entries(old)) write(file, value);
      const extensionPackage = "packages/vscode-extension/package.json";
      write(extensionPackage, '{"version":"2.11.5"}\n');

      const read = readFrom(root);
      const files = Object.keys(old);
      const snapshot = () => files.map(read);
      const before = snapshot();
      const check = runCli(["--check"], root);
      expect(check.status).toBe(1);
      expect(check.stdout.split("\n").slice(1).sort()).toEqual([...files].sort());
      expect(snapshot()).toEqual(before);

      expect(runCli([], root).status).toBe(0);
      expect(checkMetadata(read)).toEqual([]);
      expect(read("README.md")).toBe(
        [
          "**対応 aidlc-workflows バージョン: 2.12.0**（State Version **9** / **1** ステージ）",
          "aidlc-workflows **2.12.0** and aidlc-workflows 2.12.0",
          "State Version **8** is readable. Andon 2.11.5.",
          "",
        ].join("\r\n"),
      );
      expect(read("packages/docs-bridge/data/artifact-map.json")).toContain('"example":');
      expect(read(extensionPackage)).toBe('{"version":"2.11.5"}\n');

      const after = snapshot();
      const upToDate = { status: 0, stdout: "workflows pin: up to date" };
      expect(runCli(["--check"], root)).toEqual(upToDate);
      expect(runCli([], root)).toEqual(upToDate);
      expect(snapshot()).toEqual(after);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
