#!/usr/bin/env bun
/**
 * Mirror the upstream aidlc-workflows docs tree into the packaged `en` snapshot
 * and re-pin `docs/official-docs.manifest.json`.
 *
 * Usage:
 *   bun scripts/sync-official-docs.ts --upstream <checkout> --upstream-sha <sha>
 *     [--workspace <root>] [--pr-body <file>] [--extra-section <file>]
 *     [--now <ISO-8601>]
 *
 * The script does no network I/O: `--upstream` is a checkout someone else
 * fetched (the workflow clones it; a human can point at a local clone). That
 * keeps the whole sync a pure filesystem operation, testable and re-runnable.
 *
 * `en` is a mirror — upstream is the source of truth and a page upstream
 * deleted is deleted here, together with its `ja` translation, which would
 * otherwise be served forever with no English original. `ja` is otherwise
 * never touched: it is hand-written and the run fails loud if it drifts by
 * anything other than those orphan deletions.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { readChangelogPages } from "../packages/official-docs/src/changelog.ts";
import {
  buildDiffReport,
  type DiffEntry,
  formatDiffReport,
  inlineCode,
  resolveUpstreamDocsRoot,
  walkContentFiles,
} from "../packages/official-docs/src/diff-report.ts";
import {
  DOC_SECTIONS,
  isDocSection,
  upstreamSectionSource,
} from "../packages/official-docs/src/roots.ts";
import type { DocSection } from "../packages/official-docs/src/types.ts";
import {
  UPSTREAM_REPO_SLUG,
  UPSTREAM_REPO_URL,
  upstreamBlobUrl,
} from "../packages/shared-types/src/index.ts";
import { regenerateArtifactMap } from "./build-artifact-map.ts";
import { regenerateDocsIndex } from "./build-docs-index.ts";
import { unportablePaths } from "./lib/portable-paths.ts";
import { parseAidlcVersion } from "./lib/workflows-pin.ts";

export { unportablePaths } from "./lib/portable-paths.ts";
export { parseAidlcVersion } from "./lib/workflows-pin.ts";

/**
 * Pages this repository owns inside the mirrored `en` tree. They do not exist
 * upstream and must survive the mirror: `packages/official-docs/src/stage-map.ts`
 * deep-links seven stage slugs at them (`GET /api/official-docs/stage/:slug`),
 * and the anchors those links use (`#approval-gates`, `#feature-scope`) exist
 * only here. Drop one only in the same change that re-points those map entries.
 */
export const LOCAL_ONLY_DOC_PATHS: ReadonlySet<string> = new Set([
  "guide/getting-started.md",
  "reference/scopes.md",
  "overview/release-highlights.md",
]);

/** Where upstream records the framework version, relative to the checkout root. */
const UPSTREAM_VERSION_REL = path.join("dist", "claude", ".claude", "tools", "aidlc-version.ts");

const MANIFEST_REL = path.join("docs", "official-docs.manifest.json");

export type SyncPlan = {
  /** DocPaths to copy from upstream into `docs/<section>/en`. */
  writes: string[];
  /** DocPaths to remove from `docs/<section>/en`. */
  enDeletes: string[];
  /** DocPaths whose `ja` translation is orphaned by an `en` delete. */
  jaDeletes: string[];
  /** DocPaths absent upstream that are kept because this repo owns them. */
  preserved: string[];
};

export type PinnedManifest = {
  sourceVersion: string;
  source: string;
  capturedAt: string;
  upstreamSha?: string;
};

/**
 * Turn a diff report into the file operations that make `en` match upstream.
 * Pure: every fs decision this script makes is visible here.
 */
export function planSync(
  entries: readonly DiffEntry[],
  localOnly: ReadonlySet<string> = LOCAL_ONLY_DOC_PATHS,
): SyncPlan {
  const plan: SyncPlan = { writes: [], enDeletes: [], jaDeletes: [], preserved: [] };
  for (const entry of entries) {
    // Before the status, not inside one branch of it: these paths are owned by
    // this repository whatever upstream does with them. Should upstream ever
    // publish a page at one of these names, the entry arrives as added or
    // modified and an overwrite would silently take the custom anchors
    // stage-map.ts links to. The diff report still shows the collision.
    if (localOnly.has(entry.path)) {
      plan.preserved.push(entry.path);
      continue;
    }
    switch (entry.status) {
      case "added":
      case "modified":
        plan.writes.push(entry.path);
        break;
      case "removed":
        plan.enDeletes.push(entry.path);
        if (entry.jaPresent) plan.jaDeletes.push(entry.path);
        break;
      case "unchanged":
        break;
      default: {
        const exhaustive: never = entry.status;
        throw new Error(`unhandled diff status: ${String(exhaustive)}`);
      }
    }
  }
  return plan;
}

/** `guide/agents/x.md` → `{ section: "guide", relFile: "agents/x.md" }`. */
function splitDocPath(docPath: string): { section: DocSection; relFile: string } {
  const slash = docPath.indexOf("/");
  if (slash < 0) throw new Error(`malformed DocPath: ${docPath}`);
  const section = docPath.slice(0, slash);
  // Every DocPath here comes from buildDiffReport, which only ever emits the
  // sections it walked. An unknown one means the two disagree about the
  // section list -- a bug that must stop the mirror, not silently write to a
  // directory named after untrusted input.
  if (!isDocSection(section)) throw new Error(`unknown DocPath section: ${docPath}`);
  return { section, relFile: docPath.slice(slash + 1) };
}

function localePath(workspaceRoot: string, docPath: string, locale: "en" | "ja"): string {
  const { section, relFile } = splitDocPath(docPath);
  return path.join(workspaceRoot, "docs", section, locale, ...relFile.split("/"));
}

/**
 * Where one DocPath's English source sits in the upstream checkout. Not simply
 * `<docs>/<section>/<relFile>`: `overview/README.md` mirrors the loose
 * `docs/README.md`, which has no section directory of its own.
 */
function upstreamPath(upstreamDocsRoot: string, docPath: string): string {
  const { section, relFile } = splitDocPath(docPath);
  const { relDir } = upstreamSectionSource(section);
  return path.join(upstreamDocsRoot, relDir, ...relFile.split("/"));
}

/** Snapshot every `ja` file so the run can prove it only removed orphans. */
function jaHashes(workspaceRoot: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const section of DOC_SECTIONS) {
    const files = walkContentFiles(path.join(workspaceRoot, "docs", section, "ja"));
    for (const [rel, hash] of files) out.set(`${section}/${rel}`, hash);
  }
  return out;
}

/**
 * Every `ja` path that differs between two snapshots, in either direction.
 * The mirror is only ever allowed to remove orphans, so anything else here is
 * a bug in this script and must stop the run.
 */
export function jaDrift(
  before: ReadonlyMap<string, string>,
  after: ReadonlyMap<string, string>,
): string[] {
  const drifted = new Set<string>();
  for (const [docPath, hash] of before) {
    if (after.get(docPath) !== hash) drifted.add(docPath);
  }
  for (const docPath of after.keys()) {
    if (!before.has(docPath)) drifted.add(docPath);
  }
  return [...drifted].sort((a, b) => a.localeCompare(b));
}

export function applySync(input: {
  workspaceRoot: string;
  upstreamDocsRoot: string;
  plan: SyncPlan;
  changelogPages?: ReadonlyMap<string, string>;
}): void {
  const { workspaceRoot, upstreamDocsRoot, plan } = input;
  // Deletions first. Upstream can replace a directory `topic/` with a file
  // named `topic` (or the reverse), which reaches the plan as a write plus the
  // deletions of everything that used to live there. Writing first would hit
  // the stale entry -- EISDIR copying onto a directory, ENOTDIR creating one
  // under a file -- and kill the whole scheduled sync on that revision.
  for (const docPath of plan.enDeletes) {
    rmSync(localePath(workspaceRoot, docPath, "en"), { force: true });
  }
  for (const docPath of plan.jaDeletes) {
    rmSync(localePath(workspaceRoot, docPath, "ja"), { force: true });
  }
  for (const docPath of plan.writes) {
    const dest = localePath(workspaceRoot, docPath, "en");
    // Ordering alone does not clear a directory-turned-file: its pages are
    // gone but the empty directory still occupies the destination name.
    rmSync(dest, { recursive: true, force: true });
    mkdirSync(path.dirname(dest), { recursive: true });
    const generated = input.changelogPages?.get(docPath);
    if (generated !== undefined) writeFileSync(dest, generated);
    else copyFileSync(upstreamPath(upstreamDocsRoot, docPath), dest);
  }
}

export function readPinnedManifest(workspaceRoot: string): PinnedManifest | null {
  const file = path.join(workspaceRoot, MANIFEST_REL);
  if (!existsSync(file)) return null;
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (parsed === null || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    const sourceVersion = record.sourceVersion;
    const source = record.source;
    const capturedAt = record.capturedAt;
    if (
      typeof sourceVersion !== "string" ||
      typeof source !== "string" ||
      typeof capturedAt !== "string"
    ) {
      return null;
    }
    const upstreamSha = record.upstreamSha;
    return {
      sourceVersion,
      source,
      capturedAt,
      ...(typeof upstreamSha === "string" && upstreamSha.trim() !== ""
        ? { upstreamSha: upstreamSha.trim() }
        : {}),
    };
  } catch {
    return null;
  }
}

/** Key order matches the committed file so a re-pin is a minimal diff. */
export function formatManifest(input: {
  sourceVersion: string;
  upstreamSha: string;
  capturedAt: string;
}): string {
  return `${JSON.stringify(
    {
      sourceVersion: input.sourceVersion,
      source: "aidlc-workflows",
      capturedAt: input.capturedAt,
      upstreamSha: input.upstreamSha,
    },
    null,
    2,
  )}\n`;
}

/**
 * PR body: the pin change first (what a reviewer decides on), then the diff
 * report, which already reads as a translate-PR checklist.
 *
 * `extraSection` is markdown another script produced about the same pin --
 * today the compatibility check in `check-workflows-drift.ts`. It goes above
 * the review checklist, not below the report: the report is long enough that a
 * reviewer scrolling to the end would miss a blocking finding.
 */
export function formatPrBody(input: {
  version: string;
  upstreamSha: string;
  previousVersion: string | null;
  previousSha: string | null;
  plan: SyncPlan;
  report: string;
  extraSection?: string | null;
}): string {
  const lines = [
    `Automated mirror of [${UPSTREAM_REPO_SLUG}](${UPSTREAM_REPO_URL}) docs (default branch).`,
    "",
    "| Field | Previous | New |",
    "|-------|----------|-----|",
    `| AIDLC_VERSION | ${input.previousVersion ?? "_(none)_"} | ${input.version} |`,
    `| UPSTREAM_SHA | ${input.previousSha ? `\`${input.previousSha}\`` : "_(none)_"} | \`${input.upstreamSha}\` |`,
    "",
    `Changelog: ${upstreamBlobUrl("CHANGELOG.md")}`,
    "",
    "## What this PR changed",
    "",
    `- \`en\` pages written: ${input.plan.writes.length}`,
    `- \`en\` pages deleted: ${input.plan.enDeletes.length}`,
    `- \`ja\` orphan translations deleted: ${input.plan.jaDeletes.length}`,
  ];
  if (input.plan.preserved.length > 0) {
    lines.push(
      `- kept (owned by this repo, not upstream): ${input.plan.preserved
        .map((docPath) => inlineCode(docPath))
        .join(", ")}`,
    );
  }
  if (input.extraSection !== undefined && input.extraSection !== null) {
    const trimmed = input.extraSection.trim();
    if (trimmed !== "") lines.push("", trimmed);
  }
  lines.push(
    "",
    "## Review checklist",
    "",
    "- [ ] `ja` translations added or refreshed for the added/modified pages below",
    "- [ ] `README.md` の対応バージョン宣言と本文中の版数がこのピンを指している",
    "- [ ] `packages/docs-bridge/data/*.json` `sourceVersion` still accurate for this pin",
    "- [ ] `packages/official-docs/src/stage-map.ts` targets still resolve",
    "",
    "The quality gate (`bun run check`) ran in the sync job before this PR was opened.",
    "",
    "---",
    "",
    input.report,
  );
  return `${lines.join("\n")}`;
}

class UsageError extends Error {
  constructor() {
    super(USAGE);
    this.name = "UsageError";
  }
}

const USAGE = `Usage:
  bun scripts/sync-official-docs.ts --upstream <checkout> --upstream-sha <sha>
    [--workspace <root>] [--pr-body <file>] [--extra-section <file>]
    [--now <ISO-8601>]
`;

function flagValue(argv: string[], name: string): string | undefined {
  const idx = argv.indexOf(name);
  if (idx < 0) return undefined;
  const value = argv[idx + 1];
  if (value === undefined || value.startsWith("-")) throw new UsageError();
  return value;
}

function run(argv: string[]): string[] {
  const upstream = flagValue(argv, "--upstream");
  const upstreamSha = flagValue(argv, "--upstream-sha");
  if (upstream === undefined || upstreamSha === undefined) throw new UsageError();

  const workspaceRoot = path.resolve(
    flagValue(argv, "--workspace") ?? path.join(import.meta.dirname, ".."),
  );
  const upstreamRoot = path.resolve(upstream);
  const nowRaw = flagValue(argv, "--now");
  const now = nowRaw === undefined ? new Date() : new Date(nowRaw);
  if (Number.isNaN(now.getTime())) throw new Error(`invalid --now value: ${nowRaw}`);
  // Read every flag before the first write. A malformed one has to fail while
  // the snapshot is still untouched -- this run mirrors, deletes and re-pins,
  // and there is no half-applied state worth leaving behind.
  const prBodyPath = flagValue(argv, "--pr-body");
  // Parsing the flag is not enough: the write itself happens last, so an
  // undeliverable destination would also fail after the mirror. Claim the
  // directory AND the file now -- creating the parent alone still lets a
  // destination that is an existing directory fail with EISDIR at the end,
  // once the mirror, the manifest and the report have all been written.
  if (prBodyPath !== undefined) {
    const resolved = path.resolve(prBodyPath);
    mkdirSync(path.dirname(resolved), { recursive: true });
    writeFileSync(resolved, "");
  }
  // Read here, not at the point of use: an unreadable section would otherwise
  // fail after the mirror, the manifest and the report have all been written.
  const extraSectionPath = flagValue(argv, "--extra-section");
  let extraSection: string | null = null;
  if (extraSectionPath !== undefined) {
    const resolved = path.resolve(extraSectionPath);
    if (!existsSync(resolved)) throw new Error(`no such --extra-section file: ${resolved}`);
    extraSection = readFileSync(resolved, "utf8");
  }

  const versionFile = path.join(upstreamRoot, UPSTREAM_VERSION_REL);
  if (!existsSync(versionFile)) {
    throw new Error(`upstream checkout has no ${UPSTREAM_VERSION_REL} (looked in ${upstreamRoot})`);
  }
  const version = parseAidlcVersion(readFileSync(versionFile, "utf8"));
  if (version === null) throw new Error(`could not read AIDLC_VERSION from ${versionFile}`);

  const upstreamDocsRoot = resolveUpstreamDocsRoot(upstreamRoot);
  const changelogPages = readChangelogPages(upstreamRoot);
  if (!changelogPages.has(`overview/releases/${version}.md`)) {
    throw new Error(`CHANGELOG.md is missing the pinned release ${version}`);
  }
  const previous = readPinnedManifest(workspaceRoot);

  // Built before the mirror runs: the report is the record of what changed,
  // so it has to see the old snapshot.
  const report = buildDiffReport({
    workspaceRoot,
    upstreamRoot,
    now,
    workspaceLabel: ".",
    upstreamLabel: `awslabs/aidlc-workflows@${upstreamSha.slice(0, 12)}`,
  });
  // Judge the OUTCOME, not the cause. A section reaches the mirror empty when it
  // is absent, replaced by a file, left as an uninitialised submodule (a gitlink
  // materialises as a real empty directory), or fetched by a sparse checkout
  // that came back with nothing -- and every one of those makes the diff call
  // the whole section removed, deleting the English pages AND their ja
  // translations. Nothing downstream notices: the ja drift check passes because
  // those deletions are planned, and the snapshot and TOC tests assert on
  // reference/scopes.md, which is the preserved local-only stub. One check for
  // the class beats a list of causes to keep extending.
  const emptySections = DOC_SECTIONS.filter(
    (section) =>
      // 2.8 removed the RFC book. Keep reading older snapshots, but mirror its deletion.
      !(
        section === "rfcs" &&
        Number(version.split(".")[0]) >= 2 &&
        (Number(version.split(".")[0]) > 2 || Number(version.split(".")[1]) >= 8)
      ) &&
      !report.entries.some(
        (entry) =>
          entry.status !== "removed" &&
          entry.path.startsWith(`${section}/`) &&
          !changelogPages.has(entry.path),
      ),
  );
  if (emptySections.length > 0) {
    throw new Error(
      `upstream docs section has no pages: ${emptySections.join(", ")} (checked ${upstreamDocsRoot})`,
    );
  }

  const reportMarkdown = formatDiffReport(report);
  const plan = planSync(report.entries);

  // Before the first write: the mirror runs on Linux and would happily create a
  // path that Windows cannot check out, and the sync PR is precisely the change
  // that may never see the three-OS matrix. The set is everything that will
  // EXIST after the sync, which is not the same as everything upstream sends:
  // a preserved local-only page stays on disk with status `removed`, so
  // upstream publishing a case variant of one would collide with a page this
  // check never saw.
  const surviving = [
    ...report.entries.filter((entry) => entry.status !== "removed").map((entry) => entry.path),
    ...plan.preserved,
  ];
  const unportable = unportablePaths(surviving);
  if (unportable.length > 0) {
    throw new Error(`paths are not portable across supported OSes: ${unportable.join(", ")}`);
  }

  // The report name is generated, not mirrored, so the check above never sees
  // it. Two versions differing only in metadata case (`2.7.0+BUILD` then
  // `2.7.0+build`) would leave two review files a case-insensitive worktree
  // cannot hold apart -- and docs/reviews rides along in the sync commit.
  const reportName = `official-docs-diff-${version}.md`;
  const reviewsDir = path.join(workspaceRoot, "docs", "reviews");
  const existingReviews = existsSync(reviewsDir) ? readdirSync(reviewsDir) : [];
  const reportClash = unportablePaths([...existingReviews, reportName]);
  if (reportClash.length > 0) {
    throw new Error(`report name collides with an existing review: ${reportClash.join(", ")}`);
  }

  const jaBefore = jaHashes(workspaceRoot);
  applySync({ workspaceRoot, upstreamDocsRoot, plan, changelogPages });
  const drift = jaDrift(jaBefore, jaHashes(workspaceRoot));
  const expectedDrift = new Set(plan.jaDeletes);
  const unexpected = drift.filter((docPath) => !expectedDrift.has(docPath));
  if (unexpected.length > 0) {
    throw new Error(`ja tree changed outside orphan cleanup: ${unexpected.join(", ")}`);
  }

  writeFileSync(
    path.join(workspaceRoot, MANIFEST_REL),
    formatManifest({
      sourceVersion: version,
      upstreamSha,
      capturedAt: now.toISOString().replace(/\.\d{3}Z$/, "Z"),
    }),
  );

  // The per-artifact descriptions on the stage cards are derived from the very
  // snapshot this run just replaced, so they are regenerated here rather than
  // left for the reviewer to notice. Version claims stay owned by bridge-map;
  // only the descriptions move. `tests/artifact-map.test.ts` fails on a stale
  // file, which is what catches a workspace where this legitimately no-ops.
  regenerateArtifactMap(workspaceRoot);

  const reportRel = path.join("docs", "reviews", reportName);
  const reportPath = path.join(workspaceRoot, reportRel);
  mkdirSync(path.dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, reportMarkdown);

  if (prBodyPath !== undefined) {
    writeFileSync(
      path.resolve(prBodyPath),
      formatPrBody({
        version,
        upstreamSha,
        previousVersion: previous?.sourceVersion ?? null,
        previousSha: previous?.upstreamSha ?? null,
        plan,
        report: reportMarkdown,
        extraSection,
      }),
    );
  }

  return [
    `version=${version}`,
    `sha=${upstreamSha}`,
    `previous_version=${previous?.sourceVersion ?? ""}`,
    `previous_sha=${previous?.upstreamSha ?? ""}`,
    `added=${report.counts.added}`,
    `removed=${report.counts.removed}`,
    `modified=${report.counts.modified}`,
    `unchanged=${report.counts.unchanged}`,
    `translate_pending=${report.counts.added + report.counts.modified}`,
    `report=${reportRel.split(path.sep).join("/")}`,
  ];
}

export function runCli(argv: string[]): { status: number; stdout: string; stderr: string } {
  try {
    return { status: 0, stdout: `${run(argv).join("\n")}\n`, stderr: "" };
  } catch (error) {
    if (error instanceof UsageError) return { status: 1, stdout: "", stderr: USAGE };
    const message = error instanceof Error ? error.message : String(error);
    return { status: 1, stdout: "", stderr: `${message}\n` };
  }
}

export async function runCliWithIndex(
  argv: string[],
): Promise<{ status: number; stdout: string; stderr: string }> {
  const result = runCli(argv);
  if (result.status === 0) {
    try {
      await regenerateDocsIndex(
        path.resolve(flagValue(argv, "--workspace") ?? path.join(import.meta.dirname, "..")),
      );
    } catch (error) {
      return {
        status: 1,
        stdout: "",
        stderr: `${error instanceof Error ? error.message : String(error)}\n`,
      };
    }
  }
  return result;
}

if (import.meta.main) {
  const result = await runCliWithIndex(process.argv.slice(2));
  if (result.stdout !== "") process.stdout.write(result.stdout);
  if (result.stderr !== "") process.stderr.write(result.stderr);
  process.exit(result.status);
}
