import { lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import { hash } from "./doctor-evidence.ts";

export const SHELL_OVERRIDES = "scripts/workflows-shell-overrides.json";
export const SHELL_PATCH_DIR = "scripts/shell-patches";

type ShellHashes = { upstreamSha256: string; workspaceSha256: string };
type ShellOverrides = {
  patches: Record<string, Record<string, string>>;
  hashes: Record<string, ShellHashes>;
};

const lf = (content: string) => content.replace(/\r\n/g, "\n");
export const shellHash = (content: string) => hash(lf(content));

export function readShellOverrides(root: string): ShellOverrides {
  const table: ShellOverrides = JSON.parse(readFileSync(path.join(root, SHELL_OVERRIDES), "utf8"));
  const targets = new Set<string>();
  for (const [file, files] of Object.entries(table.patches)) {
    if (!/^[\w-]+\.patch$/.test(file) || Object.keys(files).length === 0)
      throw new Error(`invalid shell patch entry: ${file}`);
    for (const [target, reason] of Object.entries(files)) {
      // These paths are workspace relative and portable across all CI OSes.
      if (
        !/^\.(?:claude|cursor)(?:\/[\w.-]+)+$/.test(target) ||
        target.split("/").some((part) => part === "." || part === "..") ||
        targets.has(target.toLowerCase()) ||
        typeof reason !== "string" ||
        reason.trim() === ""
      )
        throw new Error(`invalid or duplicate shell patch target: ${file} → ${target}`);
      targets.add(target.toLowerCase());
    }
  }
  return table;
}

export function shellPatchFile(root: string, file: string): string {
  const filename = path.join(root, SHELL_PATCH_DIR, file);
  if (!lstatSync(filename, { throwIfNoEntry: false })?.isFile())
    throw new Error(`shell patch file is missing or not a regular file: ${file}`);
  return filename;
}

type HunkLine = { kind: string; text: string };

export function applyUnifiedDiff(source: string, patch: string): string {
  const lines = lf(source).match(/[^\n]*\n|[^\n]+$/g) ?? [];
  const diff = lf(patch).replace(/\n$/, "").split("\n");
  if (!diff[0]?.startsWith("--- ") || !diff[1]?.startsWith("+++ ") || diff.length < 3)
    throw new Error("expected a unified diff for one file with at least one hunk");

  const result: string[] = [];
  let cursor = 0;
  let index = 2;
  for (let hunk = 1; index < diff.length; hunk++) {
    const header = diff[index++]!;
    const range = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@(?: .*)?$/.exec(header);
    const fail = (reason: string): never => {
      throw new Error(`hunk ${hunk} (${header}): ${reason}`);
    };
    if (!range) return fail("invalid unified diff header");

    const body: HunkLine[] = [];
    while (index < diff.length && !diff[index]?.startsWith("@@")) {
      const line = diff[index++]!;
      const prev = body.at(-1);
      if (line === "\\ No newline at end of file" && prev?.text.endsWith("\n")) {
        prev.text = prev.text.slice(0, -1);
      } else if (line === "" || /^[ +-]/.test(line)) {
        // Unified diff writers can omit the space on an empty context line.
        body.push({ kind: line[0] ?? " ", text: `${line.slice(1)}\n` });
      } else {
        return fail("invalid unified diff line");
      }
    }

    const before = body.filter(({ kind }) => kind !== "+");
    if (
      before.length !== Number(range[1] ?? 1) ||
      body.filter(({ kind }) => kind !== "-").length !== Number(range[2] ?? 1)
    )
      return fail("line counts differ from the unified diff header");

    if (before.length === 0) return fail("hunk has no source lines to match");

    // For insertion-only hunks the old lines can still match after upstream
    // takes the fix, especially if the addition is at the edge of the hunk.
    if (
      body.every(({ kind }) => kind !== "-") &&
      lines.some((_, start) => body.every(({ text }, i) => lines[start + i] === text))
    ) {
      return fail("added lines are already present with this context");
    }

    // Prefer full context. If none matches, allow one changed outer context
    // line, preserving its source text. Every deletion and remaining context
    // line must match, and the hunk must still have an anchor.
    const exact: number[] = [];
    const fuzzy: number[] = [];
    const skipFirst = body[0]?.kind === " ";
    const skipLast = body.at(-1)?.kind === " ";
    for (let start = 0; start + before.length <= lines.length; start++) {
      const matchesAt = (skip = -1) =>
        before.every(({ text }, i) => i === skip || text === lines[start + i]);
      if (matchesAt()) exact.push(start);
      else if (
        before.length > 1 &&
        ((skipFirst && matchesAt(0)) || (skipLast && matchesAt(before.length - 1)))
      )
        fuzzy.push(start);
    }
    const matches = exact.length > 0 ? exact : fuzzy;
    if (matches.length === 0) return fail("no matching source lines");
    if (matches.length > 1) return fail("ambiguous match in the upstream file");
    const start = matches[0]!;
    if (start < cursor) return fail("match overlaps an earlier hunk or is out of order");

    while (cursor < start) result.push(lines[cursor++]!);
    for (const { kind, text } of body) {
      if (kind === "+") result.push(text);
      else {
        if (kind === " ") result.push(lines[cursor]!);
        cursor++;
      }
    }
  }
  return result.concat(lines.slice(cursor)).join("");
}

/** Prepare every patched output before the mirror writes any shell files. */
export function planShellPatches(root: string, readUpstream: (target: string) => string) {
  const { patches } = readShellOverrides(root);
  const hashes: ShellOverrides["hashes"] = {};
  const contents = new Map<string, string>();
  const report: string[] = [];
  for (const [file, targets] of Object.entries(patches)) {
    let patch: string;
    try {
      patch = readFileSync(shellPatchFile(root, file), "utf8");
    } catch (error) {
      throw new Error(
        `shell_patch=failed ${file}: ${error instanceof Error ? error.message : error}`,
      );
    }
    for (const target of Object.keys(targets)) {
      try {
        const source = readUpstream(target);
        const content = applyUnifiedDiff(source, patch);
        const upstreamSha256 = shellHash(source);
        const workspaceSha256 = shellHash(content);
        if (upstreamSha256 === workspaceSha256) throw new Error("patch makes no changes");
        hashes[target] = { upstreamSha256, workspaceSha256 };
        contents.set(target, content);
        report.push(`applied ${file} → ${target}`);
      } catch (error) {
        throw new Error(
          `shell_patch=failed ${file} → ${target}: ${error instanceof Error ? error.message : error}`,
        );
      }
    }
  }
  return { contents, report, overrides: `${JSON.stringify({ patches, hashes }, null, 2)}\n` };
}
