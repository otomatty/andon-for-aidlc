import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const AIDLC_VERSION_RE = /export\s+const\s+AIDLC_VERSION\s*=\s*(["'])([^"']+)\1/;

/**
 * The version is read from an external repository and then interpolated into
 * the report filename, the manifest and the PR title, so it is untrusted input
 * that reaches a path. Anything but a plain semver is refused rather than
 * sanitised: `2.6.1/../../guide/ja/getting-started` would otherwise write the
 * report over a hand-written translation, after the ja drift check has passed.
 * The accepted shape is a full semver -- prerelease and build metadata are
 * independent, as in scripts/bump-extension-version.ts -- so a legitimate
 * `2.7.0-rc.1+build.5` upstream does not stall the sync. None of what it admits
 * is a path separator.
 */
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

const STATE_VERSION_RE = /export\s+const\s+CURRENT_STATE_VERSION\s*=\s*(["'])(\d+)\1/;
const WORKSPACE_CURRENT_RE = /export\s+const\s+CURRENT_STATE_VERSION\s*=\s*(\d+)/;
const WORKSPACE_SUPPORTED_RE = /export\s+const\s+SUPPORTED_STATE_VERSIONS\s*=\s*\[([^\]]*)\]/;

// Prose, so each fact is matched on its own rather than as one sentence
// shape: a reworded paragraph should still be checked, not silently skipped.
const AGENTS_VERSION_RE = /AI-DLC Workflows\s+\*{0,2}(\d+\.\d+\.\d+)/d;
const AGENTS_STATE_VERSION_RE = /State Version\s+\*{0,2}(\d+)/d;
const AGENTS_STAGES_RE = /\*{0,2}(\d+)\*{0,2}\s+stages/d;

/**
 * The one README line that states the pin outright. Anchored on the phrase
 * rather than a line number or an HTML comment: a marker nobody can see is a
 * marker the next editor deletes, and this line is meant to be read.
 *
 * The line must BEGIN with the bolded phrase. Matching it anywhere on a line
 * also matched the README's own table row describing this check, which carries
 * no version -- so deleting the real declaration left the check reading that
 * row, reporting a stale pin instead of the missing declaration it should have.
 */
const README_DECLARATION_RE = /^\*\*対応 aidlc-workflows バージョン.*$/m;
/**
 * Every `aidlc-workflows <semver>` mention anywhere in the README. The
 * declaration alone is not enough: the version was also stated in the opening
 * summary and in the prerequisites list, and all three drifted together. The
 * State Version and stage count are deliberately NOT scanned file-wide -- the
 * prerequisites legitimately name State Version 7 as read-compatible, so a
 * whole-file scan for those two would report a stale pin that is not one.
 */
const README_VERSION_RE = /(aidlc-workflows\s*\*{0,2})(\d+\.\d+\.\d+)/g;
const README_PIN_RE = /(\d+\.\d+\.\d+)/d;
const README_STAGES_RE = /\*{0,2}(\d+)\*{0,2}\s*ステージ/d;
const INSTALLER_TARGET_RE = /WORKFLOWS_TARGET_VERSION\s*=\s*["']([^"']+)["']/d;
const EXPORTED_INSTALLER_TARGET_RE = new RegExp(`^export const ${INSTALLER_TARGET_RE.source}`, "m");
const MAP_VERSION_RE = /"sourceVersion"\s*:\s*("(?:[^"\\]|\\.)*")/d;

function readmeLines(source: string) {
  const lines = source.split(/(\r?\n)/);
  return { lines, declaration: lines.findIndex((line) => README_DECLARATION_RE.test(line)) };
}

export function parseAidlcVersion(source: string): string | null {
  const match = AIDLC_VERSION_RE.exec(source);
  const value = match?.[2];
  if (value === undefined || !SEMVER_RE.test(value)) return null;
  return value;
}

/** Upstream's `CURRENT_STATE_VERSION` is a *string* literal; ours is a number. */
export function parseUpstreamStateVersion(source: string): number | null {
  const raw = STATE_VERSION_RE.exec(source)?.[2];
  if (raw === undefined) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

/**
 * This repository's own constants, which are numeric and plural: one current
 * version plus the set the reader parser still accepts. Returns null rather
 * than a partial reading -- a half-parsed set would silently narrow what the
 * check thinks is supported.
 */
export function parseWorkspaceStateVersions(
  source: string,
): { current: number; supported: number[] } | null {
  const currentRaw = WORKSPACE_CURRENT_RE.exec(source)?.[1];
  const supportedRaw = WORKSPACE_SUPPORTED_RE.exec(source)?.[1];
  if (currentRaw === undefined || supportedRaw === undefined) return null;
  const current = Number(currentRaw);
  if (!Number.isSafeInteger(current)) return null;
  const supported: number[] = [];
  for (const piece of supportedRaw.split(",")) {
    const trimmed = piece.trim();
    if (trimmed === "") continue;
    const value = Number(trimmed);
    if (!Number.isSafeInteger(value)) return null;
    supported.push(value);
  }
  if (supported.length === 0) return null;
  return { current, supported: [...supported].sort((a, b) => a - b) };
}

export type AgentsDeclaration = {
  version: string | null;
  stateVersion: number | null;
  stages: number | null;
};

/**
 * The three facts `AGENTS.md` states in prose. Each is independent: a missing
 * one reads as "not declared" and is simply not checked, so a rewording that
 * drops one fact never turns into a false finding about it.
 */
export function parseAgentsDeclaration(source: string): AgentsDeclaration {
  const number = (raw: string | undefined): number | null => {
    if (raw === undefined) return null;
    const value = Number(raw);
    return Number.isSafeInteger(value) ? value : null;
  };
  return {
    version: AGENTS_VERSION_RE.exec(source)?.[1] ?? null,
    stateVersion: number(AGENTS_STATE_VERSION_RE.exec(source)?.[1]),
    stages: number(AGENTS_STAGES_RE.exec(source)?.[1]),
  };
}

export type ReadmeDeclaration = {
  /** False when the README states no supported version at all. */
  declared: boolean;
  version: string | null;
  stateVersion: number | null;
  stages: number | null;
  /**
   * Every version named OUTSIDE the declaration line, distinct and sorted so
   * the finding reads the same on every run. Compared against upstream by the
   * caller rather than against the declaration: what matters is whether the
   * README's prose matches the framework, and a declaration that states no
   * version of its own has nothing to compare against.
   */
  otherVersions: string[];
};

/**
 * What `README.md` claims about the framework revision it targets. Unlike
 * `parseAgentsDeclaration`, a MISSING declaration is reported rather than
 * skipped: this check exists because the README's version claim went unchecked
 * for six minor versions, and a rewording that drops the line would otherwise
 * silently switch the check off again.
 */
export function parseReadmeDeclaration(source: string): ReadmeDeclaration {
  const number = (raw: string | undefined): number | null => {
    if (raw === undefined) return null;
    const value = Number(raw);
    return Number.isSafeInteger(value) ? value : null;
  };
  const { lines, declaration } = readmeLines(source);
  const line = lines[declaration] ?? "";
  const mentioned = new Set<string>();
  for (const [index, sourceLine] of lines.entries()) {
    if (index === declaration) continue;
    for (const match of sourceLine.matchAll(README_VERSION_RE)) {
      const found = match[2];
      if (found !== undefined) mentioned.add(found);
    }
  }

  return {
    declared: declaration !== -1,
    version: README_PIN_RE.exec(line)?.[1] ?? null,
    stateVersion: number(AGENTS_STATE_VERSION_RE.exec(line)?.[1]),
    stages: number(README_STAGES_RE.exec(line)?.[1]),
    otherVersions: [...mentioned].sort((a, b) => a.localeCompare(b)),
  };
}

export function parseInstallerTarget(source: string, requireExport = false): string | null {
  const pattern = requireExport ? EXPORTED_INSTALLER_TARGET_RE : INSTALLER_TARGET_RE;
  return pattern.exec(source)?.[1] ?? null;
}

/** The `sourceVersion` string the docs-bridge maps are expected to carry. */
export function expectedSourceVersion(version: string, stateVersion: number): string {
  return `aidlc ${version} (State Version ${stateVersion})`;
}

export type ReadText = (relativePath: string) => string;
export const readFrom =
  (root: string): ReadText =>
  (file) =>
    readFileSync(path.join(root, file), "utf8");

/** Required declarations never silently disappear when a source file is reformatted. */
export function workflowsTarget(read: ReadText) {
  const manifest = JSON.parse(read("docs/official-docs.manifest.json"));
  if (!/^\d+\.\d+\.\d+$/.test(manifest.sourceVersion ?? "")) {
    throw new Error("manifest: sourceVersion must be a stable release");
  }
  if (!/^[a-f0-9]{40}$/.test(manifest.upstreamSha ?? "")) {
    throw new Error("manifest: upstreamSha must be a full commit SHA");
  }
  const stateVersion = parseUpstreamStateVersion(read(".claude/tools/aidlc-lib.ts"));
  if (stateVersion === null) throw new Error("Claude engine State Version is missing");
  const version: string = manifest.sourceVersion;
  const upstreamSha: string = manifest.upstreamSha;
  return {
    version,
    upstreamSha,
    stateVersion,
    sourceVersion: expectedSourceVersion(version, stateVersion),
  };
}

export function readStageCount(read: ReadText): number {
  const graph = JSON.parse(read(".claude/tools/data/stage-graph.json"));
  if (!Array.isArray(graph)) throw new Error("Claude stage graph must be an array");
  return graph.length;
}

function replaceField(source: string, pattern: RegExp, value: string | number, label: string) {
  const range = pattern.exec(source)?.indices?.[1];
  if (range === undefined) throw new Error(`Missing version declaration field in ${label}`);
  const [start, end] = range;
  return source.slice(0, start) + value + source.slice(end);
}

/** Stamp authored declarations, with optional output from the artifact-map generator. */
export function updateVersionDeclarations(
  root: string,
  {
    check = false,
    renderArtifactMap,
  }: {
    check?: boolean;
    renderArtifactMap?: (sourceVersion: string) => string;
  } = {},
): string[] {
  const read = readFrom(root);
  const target = workflowsTarget(read);
  const stages = readStageCount(read);
  const changes = new Map<string, string>();
  const edit = (file: string, change: (source: string) => string) => {
    const source = read(file);
    const next = change(source);
    if (next !== source) changes.set(file, next);
  };

  edit("AGENTS.md", (source) => {
    const version = replaceField(source, AGENTS_VERSION_RE, target.version, "AGENTS.md");
    const state = replaceField(version, AGENTS_STATE_VERSION_RE, target.stateVersion, "AGENTS.md");
    return replaceField(state, AGENTS_STAGES_RE, stages, "AGENTS.md");
  });
  edit("README.md", (source) => {
    const { lines, declaration } = readmeLines(source);
    const line = lines[declaration];
    if (line === undefined) throw new Error("Missing README.md version declaration");
    const version = replaceField(line, README_PIN_RE, target.version, "README.md");
    const state = replaceField(version, AGENTS_STATE_VERSION_RE, target.stateVersion, "README.md");
    lines[declaration] = replaceField(state, README_STAGES_RE, stages, "README.md");
    return lines
      .map((text, index) =>
        index === declaration
          ? text
          : text.replace(README_VERSION_RE, (_match, prefix: string) => prefix + target.version),
      )
      .join("");
  });

  for (const map of ["bridge-map", "agent-map"]) {
    const file = `packages/docs-bridge/data/${map}.json`;
    edit(file, (source) => {
      const next = replaceField(source, MAP_VERSION_RE, JSON.stringify(target.sourceVersion), file);
      if (JSON.parse(next).sourceVersion !== target.sourceVersion) {
        throw new Error(`Could not stamp top-level sourceVersion in ${file}`);
      }
      return next;
    });
  }
  edit("packages/shared-types/src/workflows-management.ts", (source) =>
    replaceField(source, INSTALLER_TARGET_RE, target.version, "WORKFLOWS_TARGET_VERSION"),
  );
  const shellVersion = ".aidlc-version";
  if (!existsSync(path.join(root, shellVersion)) || read(shellVersion).trim() !== target.version) {
    changes.set(shellVersion, `${target.version}\n`);
  }
  if (renderArtifactMap) {
    const file = "packages/docs-bridge/data/artifact-map.json";
    const next = renderArtifactMap(target.sourceVersion);
    if (!existsSync(path.join(root, file)) || read(file) !== next) changes.set(file, next);
  }

  if (!check) {
    for (const [file, next] of changes) writeFileSync(path.join(root, file), next);
  }
  return [...changes.keys()];
}
