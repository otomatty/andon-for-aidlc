import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CAPTURE_TIMESTAMP,
  doctorSourceDigests,
  expectedFromUpstream,
  normalizeCaptureTimes,
  stageDoctorWorkspace,
} from "./capture-doctor-fixtures.ts";
import * as captureTools from "./capture-doctor-fixtures.ts";
import { checkCandidate, compareRecordedCaptures } from "./check-doctor-candidate.ts";
import { readFrom, updateVersionDeclarations, workflowsTarget } from "./lib/workflows-pin.ts";
import {
  checkDoctorEvidence,
  DOCTOR_FIXTURES,
  DOCTOR_PLATFORMS,
  DOCTOR_REGISTRY,
  type DoctorRegistry,
  type EvidenceFile,
  type ExpectedDoctor,
  hash,
  type DoctorRelease,
} from "./doctor-evidence.ts";
import { prepareUpdate } from "./prepare-workflows-update.ts";
import * as syncDocs from "./sync-official-docs.ts";
import * as syncShells from "./sync-workflows-shell.ts";
import { recordDoctorCandidates } from "./record-doctor-candidate.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = workflowsTarget(readFrom(root));
const registry = JSON.parse(
  readFileSync(path.join(root, DOCTOR_REGISTRY), "utf8"),
) as DoctorRegistry;
const reviewed = registry.releases[target.version];
if (!reviewed?.captures) throw new Error("target process evidence required");
const known: DoctorRelease = reviewed;
const priorVersion = "2.11.3";
const prior = registry.releases[priorVersion];
if (!prior) throw new Error("prior process contract required");
const newDependency = "core/tools/new-diagnostic.ts";
const accept = { allPlatforms: true, acceptDependencyReview: true };
const temps: string[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const temp of temps.splice(0)) rmSync(temp, { recursive: true, force: true });
});
function temp() {
  const value = mkdtempSync(path.join(tmpdir(), "doctor-candidate-"));
  temps.push(value);
  return value;
}
function candidate(platform: string = process.platform, dir = temp()) {
  mkdirSync(dir, { recursive: true });
  const value = structuredClone(known);
  value.captures = value.captures?.filter((c) => c.platform === platform);
  for (const capture of value.captures ?? [])
    for (const field of ["stdout", "stderr", "expected"] as const) {
      const source = path.join(root, DOCTOR_FIXTURES, capture[field].path);
      capture[field].path = path.basename(source);
      cpSync(source, path.join(dir, capture[field].path));
    }
  const save = () => writeFileSync(path.join(dir, "candidate.json"), JSON.stringify(value));
  save();
  return { dir, value, save };
}
function workspace() {
  const dir = temp();
  for (const file of [
    DOCTOR_REGISTRY,
    "docs/official-docs.manifest.json",
    ".claude/tools/aidlc-lib.ts",
    ".claude/tools/data/stage-graph.json",
    ".aidlc-version",
    "docs/reference/en/04-stages/construction.md",
    "docs/reference/en/04-stages/inception.md",
    "docs/reference/en/04-stages/ideation.md",
    "docs/reference/en/04-stages/initialization.md",
    "docs/reference/en/04-stages/operation.md",
    "packages/docs-bridge/data/artifact-map.json",
    "README.md",
    "AGENTS.md",
    "packages/docs-bridge/data/bridge-map.json",
    "packages/docs-bridge/data/agent-map.json",
    "packages/shared-types/src/workflows-management.ts",
  ]) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    cpSync(path.join(root, file), path.join(dir, file));
  }
  return dir;
}
function allCandidates(parent = temp()) {
  return DOCTOR_PLATFORMS.map((platform) => candidate(platform, path.join(parent, platform)));
}
function registryAt(dir: string): DoctorRegistry {
  return JSON.parse(readFileSync(path.join(dir, DOCTOR_REGISTRY), "utf8"));
}
function setRegistry(dir: string, releases: DoctorRegistry["releases"]) {
  writeFileSync(path.join(dir, DOCTOR_REGISTRY), JSON.stringify({ schemaVersion: 1, releases }));
}
function editFile(dir: string, file: EvidenceFile, edit: (source: string) => string) {
  const filename = path.join(dir, file.path);
  const updated = edit(readFileSync(filename, "utf8"));
  writeFileSync(filename, updated);
  file.sha256 = hash(updated);
}
function editExpected(dir: string, file: EvidenceFile, edit: (expected: ExpectedDoctor) => void) {
  editFile(dir, file, (source) => {
    const expected = JSON.parse(source) as ExpectedDoctor;
    edit(expected);
    return JSON.stringify(expected);
  });
}

function addUntranslatedDiagnostic(fixture: ReturnType<typeof candidate>) {
  const capture = fixture.value.captures?.find(
    (c) => c.channel === "copy" && c.scenario === "warning",
  );
  if (!capture) throw new Error("warning capture required");
  const label = "Future diagnostic: original text";
  const remedy = "Perform the future original remedy.";
  const expected = JSON.parse(
    readFileSync(path.join(fixture.dir, capture.expected.path), "utf8"),
  ) as ExpectedDoctor;
  const check = expected.checks.find((c) => c.originalFix);
  if (!check?.originalFix) throw new Error("warning remedy required");
  editFile(fixture.dir, capture.stdout, (text) =>
    text.replace(check.originalLabel, label).replace(check.originalFix!, remedy),
  );
  editExpected(fixture.dir, capture.expected, (data) => {
    const row = data.checks.find((c) => c.originalLabel === check.originalLabel);
    if (!row) throw new Error("warning row required");
    row.originalLabel = label;
    row.originalFix = remedy;
  });
  fixture.save();
  return [`untranslated label: ${label}`, `untranslated remedy: ${remedy}`];
}

describe("Doctor update candidate", () => {
  it("requires fresh process evidence to reproduce the committed report and runtime", () => {
    const fixture = candidate();
    expect(compareRecordedCaptures(fixture.value, known)).toEqual([]);
    const first = fixture.value.captures?.[0];
    if (!first) throw new Error("capture required");
    first.stdout.sha256 = "0".repeat(64);
    first.runtime.sha256 = "1".repeat(64);
    const errors = compareRecordedCaptures(fixture.value, known).join("\n");
    expect(errors).toContain("stdout differs");
    expect(errors).toContain("runtime/exit code differs");
  });
  it("puts a changed dependency in review and requires explicit acceptance to create a contract", () => {
    const dir = workspace();
    const fixtures = allCandidates();
    const files = fixtures.map((fixture) => fixture.dir);
    const fixture = fixtures[0]!;
    const platform = DOCTOR_PLATFORMS[0];
    expect(checkCandidate(fixture.dir, known, platform)).toEqual({ blocking: [], review: [] });
    for (const item of fixtures) {
      item.value.sourceDigests = { ...prior.sourceDigests, [newDependency]: "0".repeat(64) };
      item.save();
    }
    const findings = checkCandidate(fixture.dir, prior, platform);
    expect(findings).toEqual({
      blocking: [],
      review: [`diagnostic dependency requires review: ${newDependency}`],
    });
    setRegistry(dir, { [priorVersion]: prior });
    expect(recordDoctorCandidates(dir, files, priorVersion).recorded).toBe(false);
    expect(registryAt(dir).releases[target.version]).toBeUndefined();
    expect(existsSync(path.join(dir, DOCTOR_FIXTURES))).toBe(false);
    const output = vi.spyOn(console, "log");
    // The dispatch passes the target version. The recorder finds its prior contract.
    expect(recordDoctorCandidates(dir, files, target.version, accept).recorded).toBe(true);
    const saved = registryAt(dir).releases;
    expect(saved[priorVersion]).toEqual(prior);
    expect(saved[target.version]).toMatchObject({
      formatId: fixture.value.formatId,
      kind: fixture.value.kind,
      upstreamSha: fixture.value.upstreamSha,
      sourceDigests: fixture.value.sourceDigests,
      dependencyReview: { comparedWithVersion: priorVersion, changedFileCount: 1 },
    });
    expect(saved[target.version]?.captures).toHaveLength(27);
    expect(output).toHaveBeenCalledWith(
      expect.stringContaining(
        `${target.version} dependency review against ${priorVersion}: 1 changed files, 0 untranslated`,
      ),
    );
  });
  it("does not accept a fixture renamed to a future version", () => {
    const fixture = candidate();
    for (const capture of fixture.value.captures ?? []) capture.version = "999.0.0";
    fixture.save();
    expect(checkCandidate(fixture.dir, known).blocking.join("\n")).toContain("runtime stamp");
    expect(
      checkCandidate(fixture.dir, known, process.platform, { target }).blocking.join("\n"),
    ).toContain("candidate provenance mismatch");
  });
  it("refreshes checked captures while preserving the target contract and existing OS rules", () => {
    const fixture = candidate();
    const dir = workspace();
    expect(recordDoctorCandidates(dir, [fixture.dir], target.version).recorded).toBe(true);
    expect(registryAt(dir).releases[target.version]?.captures).toHaveLength(27);
    expect(() => recordDoctorCandidates(dir, [fixture.dir, fixture.dir], target.version)).toThrow(
      "duplicate candidate platform",
    );
    for (const options of [{ allPlatforms: true }, { acceptDependencyReview: true }]) {
      expect(() => recordDoctorCandidates(dir, [fixture.dir], target.version, options)).toThrow(
        "missing candidate platform",
      );
    }
    fixture.value.sourceDigests = {
      ...fixture.value.sourceDigests,
      [newDependency]: "0".repeat(64),
    };
    fixture.save();
    expect(recordDoctorCandidates(dir, [fixture.dir], target.version).recorded).toBe(false);
    expect(registryAt(dir).releases[target.version]?.sourceDigests).toEqual(known.sourceDigests);
    fixture.value.sourceDigests = {};
    fixture.save();
    expect(() => recordDoctorCandidates(dir, [fixture.dir], target.version)).toThrow(
      "fingerprints are absent or invalid",
    );
  });
  it("registers parsed untranslated labels and remedies while the release gate rejects them", () => {
    const dir = workspace();
    setRegistry(dir, { [priorVersion]: prior, [target.version]: known });
    mkdirSync(path.join(dir, DOCTOR_FIXTURES, "captured"), { recursive: true });
    cpSync(
      path.join(root, DOCTOR_FIXTURES, "captured", priorVersion),
      path.join(dir, DOCTOR_FIXTURES, "captured", priorVersion),
      { recursive: true },
    );
    const files = allCandidates();
    const fixture = files[0]!;
    const translations = addUntranslatedDiagnostic(fixture);
    expect(checkCandidate(fixture.dir, known, DOCTOR_PLATFORMS[0])).toEqual({
      blocking: [],
      review: translations,
    });
    const directories = files.map((item) => item.dir);
    expect(
      recordDoctorCandidates(dir, directories, target.version, { allPlatforms: true }),
    ).toMatchObject({
      recorded: true,
      review: translations,
    });
    const output = vi.spyOn(console, "log");
    expect(recordDoctorCandidates(dir, directories, target.version, accept).recorded).toBe(true);
    expect(output).toHaveBeenCalledWith(expect.stringContaining("2 untranslated labels/remedies"));
    const errors = checkDoctorEvidence(dir, target);
    expect(errors).toHaveLength(2);
    for (const translation of translations)
      expect(errors).toEqual(expect.arrayContaining([expect.stringContaining(translation)]));
  });
  it.each([
    [
      "unparsed output",
      (fixture: ReturnType<typeof candidate>) => {
        const capture = fixture.value.captures![0]!;
        editFile(fixture.dir, capture.stdout, (text) => text + "\nUnrecognized output line\n");
      },
    ],
    [
      "counts differ",
      (fixture: ReturnType<typeof candidate>) => {
        editExpected(fixture.dir, fixture.value.captures![0]!.expected, (expected) => {
          expected.counts.passed += 1;
        });
      },
    ],
    [
      "hash mismatch",
      (fixture: ReturnType<typeof candidate>) => {
        fixture.value.captures![0]!.stdout.sha256 = "0".repeat(64);
      },
    ],
    [
      "missing capture",
      (fixture: ReturnType<typeof candidate>) => {
        fixture.value.captures!.pop();
      },
    ],
  ] as const)("blocks registration for %s even with acceptance", (message, change) => {
    const dir = workspace();
    const files = allCandidates();
    const fixture = files[0]!;
    change(fixture);
    fixture.save();
    expect(checkCandidate(fixture.dir, known, DOCTOR_PLATFORMS[0]).blocking.join("\n")).toContain(
      message,
    );
    expect(() =>
      recordDoctorCandidates(
        dir,
        files.map((f) => f.dir),
        target.version,
        accept,
      ),
    ).toThrow(message);
    expect(registryAt(dir)).toEqual(registry);
    expect(existsSync(path.join(dir, DOCTOR_FIXTURES))).toBe(false);
  });
  it("rejects mismatched OS fingerprints even with acceptance", () => {
    const dir = workspace();
    const files = allCandidates();
    const fixture = files[0]!;
    fixture.value.sourceDigests = {
      ...fixture.value.sourceDigests,
      [newDependency]: "0".repeat(64),
    };
    fixture.save();
    expect(() =>
      recordDoctorCandidates(
        dir,
        files.map((f) => f.dir),
        target.version,
        accept,
      ),
    ).toThrow("fingerprints disagree across candidate platforms");
    expect(registryAt(dir)).toEqual(registry);
  });
  it("normalizes only AIDLC_VERSION and notices a new source dependency", () => {
    const dir = temp();
    mkdirSync(path.join(dir, "core/tools"), { recursive: true });
    const file = path.join(dir, "core/tools/aidlc-version.ts");
    writeFileSync(file, 'export const AIDLC_VERSION = "2.9.0";\n');
    const before = doctorSourceDigests(dir);
    writeFileSync(file, 'export const AIDLC_VERSION = "2.10.0";\n');
    expect(doctorSourceDigests(dir)).toEqual(before);
    writeFileSync(path.join(dir, "core/tools/added.ts"), "export const diagnostic = 'new';\n");
    expect(Object.keys(doctorSourceDigests(dir))).toContain("core/tools/added.ts");
  });
  it("updates authored version declarations without touching the extension release version", () => {
    const dir = workspace();
    for (const file of [".aidlc-version", ".claude/tools/data/stage-graph.json"]) {
      mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      cpSync(path.join(root, file), path.join(dir, file));
    }
    const manifest = path.join(dir, "docs/official-docs.manifest.json");
    const current = JSON.parse(readFileSync(manifest, "utf8"));
    writeFileSync(manifest, JSON.stringify({ ...current, sourceVersion: "999.0.0" }));
    updateVersionDeclarations(dir);
    for (const map of ["bridge-map", "agent-map"])
      expect(
        JSON.parse(readFileSync(path.join(dir, `packages/docs-bridge/data/${map}.json`), "utf8"))
          .sourceVersion,
      ).toBe(`aidlc 999.0.0 (State Version ${target.stateVersion})`);
    expect(
      readFileSync(path.join(dir, "packages/shared-types/src/workflows-management.ts"), "utf8"),
    ).toContain('WORKFLOWS_TARGET_VERSION = "999.0.0"');
    expect(readFileSync(path.join(dir, "AGENTS.md"), "utf8")).toContain("AI-DLC Workflows 999.0.0");
  });
});

describe("prepare workflows update", () => {
  it.each([false, true])(
    "keeps shell, docs and version updates and reports Doctor findings (blocking: %s)",
    async (blocking) => {
      const dir = workspace();
      const capturesRoot = path.join(dir, "logs/doctor-captures");
      const captures = allCandidates(capturesRoot);
      for (const fixture of captures) {
        fixture.value.sourceDigests = { ...prior.sourceDigests, [newDependency]: "0".repeat(64) };
        fixture.save();
      }
      const untranslated = addUntranslatedDiagnostic(captures[0]!);
      if (blocking) {
        const fixture = captures[0]!;
        fixture.value.captures!.pop();
        fixture.save();
      }
      const upstream = temp();
      cpSync(
        path.join(root, ".claude/aidlc-common/stages"),
        path.join(dir, ".claude/aidlc-common/stages"),
        { recursive: true },
      );
      mkdirSync(path.join(upstream, "core/tools"), { recursive: true });
      cpSync(
        path.join(root, ".claude/tools/aidlc-lib.ts"),
        path.join(upstream, "core/tools/aidlc-lib.ts"),
      );
      setRegistry(dir, { [priorVersion]: prior });
      const manifestPath = "docs/official-docs.manifest.json";
      const manifest = JSON.parse(readFileSync(path.join(root, manifestPath), "utf8"));
      writeFileSync(
        path.join(dir, manifestPath),
        JSON.stringify({
          ...manifest,
          sourceVersion: priorVersion,
          upstreamSha: prior.upstreamSha,
        }),
      );
      writeFileSync(path.join(dir, ".aidlc-version"), `${priorVersion}\n`);
      vi.spyOn(captureTools, "verifyUpstream").mockReturnValue({
        version: target.version,
        upstreamSha: target.upstreamSha,
      });
      const shells = vi.spyOn(syncShells, "runCli").mockImplementation(() => {
        for (const harness of [".claude", ".cursor"]) {
          const shell = path.join(dir, harness, "tools");
          mkdirSync(shell, { recursive: true });
          writeFileSync(
            path.join(shell, "aidlc-version.ts"),
            `export const AIDLC_VERSION = "${target.version}";\n`,
          );
        }
        return { status: 0, stdout: "", stderr: "" };
      });
      const docs = vi.spyOn(syncDocs, "runCliWithIndex").mockImplementation(async () => {
        writeFileSync(path.join(dir, manifestPath), JSON.stringify(manifest));
        return { status: 0, stdout: "", stderr: "" };
      });
      const prepared = prepareUpdate(dir, upstream, capturesRoot);
      if (blocking) await expect(prepared).rejects.toThrow("missing capture");
      else await expect(prepared).resolves.toBeUndefined();
      expect(shells).toHaveBeenCalledBefore(docs);
      for (const harness of [".claude", ".cursor"])
        expect(readFileSync(path.join(dir, harness, "tools/aidlc-version.ts"), "utf8")).toContain(
          target.version,
        );
      expect(workflowsTarget(readFrom(dir)).version).toBe(target.version);
      expect(readFileSync(path.join(dir, ".aidlc-version"), "utf8").trim()).toBe(target.version);
      expect(registryAt(dir).releases).toEqual({ [priorVersion]: prior });
      const report = readFileSync(path.join(dir, "logs/doctor-review.md"), "utf8");
      expect(report).toContain(newDependency);
      for (const item of untranslated) expect(report).toContain(item);
      if (blocking) {
        expect(report).toContain("Blocking");
        expect(report).toContain("missing capture");
        expect(report).not.toContain("--accept-dependency-review");
      } else {
        expect(report).toContain(
          `bun scripts/record-doctor-candidate.ts --all-platforms --accept-dependency-review ${priorVersion}`,
        );
      }
    },
  );
});

describe("capture normalization", () => {
  it("replaces each run's UTC timestamps so fresh captures reproduce the evidence", () => {
    const first = "  ok    Hooks last fired: record-human-turn 2026-10-09T04:27:38Z\n";
    const second = "  ok    Hooks last fired: record-human-turn 2026-10-09T05:45:08.123Z\n";
    expect(normalizeCaptureTimes(first)).toBe(normalizeCaptureTimes(second));
    expect(normalizeCaptureTimes(first)).toContain(`record-human-turn ${CAPTURE_TIMESTAMP}`);
    expect(normalizeCaptureTimes("version 2.11.0 (2026-10-08)")).toBe(
      "version 2.11.0 (2026-10-08)",
    );
  });
});

describe("capture preparation", () => {
  it.each([
    { channel: "copy", files: ["aidlc/settings.json"] },
    { channel: "native", files: [".claude/settings.json", ".gitignore", "aidlc/settings.json"] },
  ] as const)("stages the $channel workspace for the seed commit", ({ channel, files }) => {
    const cwd = temp();
    const env = {
      ...process.env,
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: path.join(cwd, ".git", "fixture-global-config"),
    };
    execFileSync("git", ["init", "--quiet"], { cwd, env, stdio: "ignore" });
    mkdirSync(path.join(cwd, "aidlc"));
    mkdirSync(path.join(cwd, ".claude"));
    writeFileSync(path.join(cwd, "aidlc/settings.json"), "{}\n");
    writeFileSync(path.join(cwd, ".claude/settings.json"), "{}\n");
    writeFileSync(path.join(cwd, ".gitignore"), "ignored.txt\n");
    writeFileSync(path.join(cwd, "ignored.txt"), "ignored\n");

    stageDoctorWorkspace("git", cwd, env, channel);

    const staged = execFileSync("git", ["ls-files", "--cached", "-z"], {
      cwd,
      env,
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf8",
    });
    expect(staged.split("\0").filter(Boolean)).toEqual(files);
  });

  it.each([true, false])(
    "counts a workflow warning once when present in upstream checks: %s",
    (inChecks) => {
      const label = "[plan-marker-malformed] The plan marker is malformed.";
      const fix = "Correct the marker.";
      const checks = [{ pass: true, label: "Project runtime stamp: 2.11.5 (claude)" }];
      const finding = {
        pass: false,
        severity: "warn",
        label,
        fix,
      };
      const expected = expectedFromUpstream(
        inChecks ? [...checks, finding] : checks,
        [
          {
            id: "plan-marker-malformed",
            severity: "warning",
            summary: "The plan marker is malformed.",
            remedy: fix,
          },
        ],
        0,
        "aidlc",
      );
      expect(expected.counts).toEqual({ passed: 1, warnings: 1, failed: 0 });
      expect(expected.checks).toHaveLength(2);
      expect(expected.checks[1]).toEqual({
        section: "project",
        status: "warn",
        originalLabel: label,
        originalFix: fix,
      });
    },
  );
});
