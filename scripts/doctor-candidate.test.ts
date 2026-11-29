import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  CAPTURE_TIMESTAMP,
  doctorSourceDigests,
  expectedFromUpstream,
  normalizeCaptureTimes,
  stageDoctorWorkspace,
} from "./capture-doctor-fixtures.ts";
import { checkCandidate, compareRecordedCaptures } from "./check-doctor-candidate.ts";
import { readFrom, updateVersionDeclarations, workflowsTarget } from "./lib/workflows-pin.ts";
import {
  DOCTOR_FIXTURES,
  DOCTOR_REGISTRY,
  type DoctorRegistry,
  type DoctorRelease,
} from "./doctor-evidence.ts";
import { recordDoctorCandidates } from "./record-doctor-candidate.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = workflowsTarget(readFrom(root));
const registry = JSON.parse(
  readFileSync(path.join(root, DOCTOR_REGISTRY), "utf8"),
) as DoctorRegistry;
const reviewed = registry.releases[target.version];
if (!reviewed?.captures) throw new Error("target process evidence required");
const known: DoctorRelease = reviewed;
const temps: string[] = [];
afterEach(() => {
  for (const temp of temps.splice(0)) rmSync(temp, { recursive: true, force: true });
});
function temp() {
  const value = mkdtempSync(path.join(tmpdir(), "doctor-candidate-"));
  temps.push(value);
  return value;
}
function candidate() {
  const dir = temp();
  const value = structuredClone(known);
  value.captures = value.captures?.filter((c) => c.platform === process.platform);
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
  it("accepts real OS captures and rejects new or changed diagnostic dependencies", () => {
    const fixture = candidate();
    expect(checkCandidate(fixture.dir, known)).toEqual([]);
    fixture.value.sourceDigests = {
      ...fixture.value.sourceDigests,
      "core/tools/new-diagnostic.ts": "0".repeat(64),
    };
    fixture.save();
    expect(checkCandidate(fixture.dir, known)).toContain(
      "diagnostic dependency requires review: core/tools/new-diagnostic.ts",
    );
  });
  it("does not accept a fixture renamed to a future version", () => {
    const fixture = candidate();
    for (const capture of fixture.value.captures ?? []) capture.version = "999.0.0";
    fixture.save();
    expect(checkCandidate(fixture.dir, known).join("\n")).toContain("runtime stamp");
  });
  it("registers checked captures, but refuses changed source and duplicate OS inputs before registration", () => {
    const fixture = candidate();
    const dir = workspace();
    recordDoctorCandidates(dir, [fixture.dir], target.version);
    const saved = JSON.parse(readFileSync(path.join(dir, DOCTOR_REGISTRY), "utf8"));
    expect(saved.releases[target.version].captures).toHaveLength(27);
    expect(() => recordDoctorCandidates(dir, [fixture.dir, fixture.dir], target.version)).toThrow(
      "duplicate candidate platform",
    );
    // A CI recording run whose other legs uploaded nothing must not commit one OS alone.
    expect(() =>
      recordDoctorCandidates(dir, [fixture.dir], target.version, { allPlatforms: true }),
    ).toThrow("missing candidate platform");
    fixture.value.sourceDigests = {};
    fixture.save();
    expect(() => recordDoctorCandidates(dir, [fixture.dir], target.version)).toThrow(
      "requires review",
    );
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
