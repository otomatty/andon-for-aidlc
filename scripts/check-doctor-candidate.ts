#!/usr/bin/env bun
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  changedDoctorDependencies,
  checkCapturedVersion,
  compareDoctorVersions,
  type DoctorCandidateFindings,
  DOCTOR_REGISTRY,
  type DoctorRegistry,
  type DoctorRelease,
  GENERATOR_VERSION,
  hash,
  inspectDoctorContract,
  REQUIRED_DOCTOR_CASES,
} from "./doctor-evidence.ts";

type CandidateTarget = { version: string; upstreamSha: string };

export function readDoctorCandidate(directory: string): DoctorRelease {
  const candidate = JSON.parse(readFileSync(path.join(directory, "candidate.json"), "utf8"));
  if (!candidate || typeof candidate !== "object" || !Array.isArray(candidate.captures))
    throw new Error("invalid candidate metadata or capture list");
  return candidate as DoctorRelease;
}

export function previousDoctorVersion(
  registry: DoctorRegistry,
  version: string,
): string | undefined {
  return Object.keys(registry.releases)
    .filter(
      (prior) =>
        /^\d+\.\d+\.\d+$/.test(prior) &&
        compareDoctorVersions(prior, version) < 0 &&
        registry.releases[prior]?.kind === "captured",
    )
    .sort(compareDoctorVersions)
    .at(-1);
}

export function checkCandidate(
  directory: string,
  reviewed: DoctorRelease | undefined,
  platform: string = process.platform,
  options: { target?: CandidateTarget; candidate?: DoctorRelease } = {},
): DoctorCandidateFindings {
  const { target } = options;
  const blocking: string[] = [];
  const review: string[] = [];
  let candidate: DoctorRelease;
  try {
    candidate = options.candidate ?? readDoctorCandidate(directory);
  } catch (error) {
    return { blocking: [String(error)], review };
  }
  if (candidate.formatId !== "human-v1" || candidate.kind !== "captured")
    blocking.push("unsupported candidate format or evidence kind");
  if (
    typeof candidate.upstreamSha !== "string" ||
    !/^[a-f0-9]{40}$/.test(candidate.upstreamSha ?? "") ||
    (target && candidate.upstreamSha !== target.upstreamSha)
  )
    blocking.push("candidate upstream SHA differs from the requested official release");
  const current = candidate.sourceDigests;
  if (
    !current?.["core/tools/aidlc-doctor.ts"] ||
    Object.entries(current).some(
      ([file, digest]) =>
        !/^core\/tools\/.+\.(ts|json)$/.test(file) ||
        typeof digest !== "string" ||
        !/^[a-f0-9]{64}$/.test(digest),
    )
  ) {
    blocking.push("diagnostic fingerprints are absent or invalid");
  } else {
    for (const file of changedDoctorDependencies(reviewed?.sourceDigests, current))
      review.push(`diagnostic dependency requires review: ${file}`);
  }
  const captures = candidate.captures ?? [];
  const version = target?.version ?? captures[0]?.version;
  for (const [channel, harness, scenario] of REQUIRED_DOCTOR_CASES) {
    if (
      !captures.some(
        (c) =>
          c?.platform === platform &&
          c.channel === channel &&
          c.harness === harness &&
          c.scenario === scenario,
      )
    )
      blocking.push(`missing capture: ${platform}/${channel}/${harness}/${scenario}`);
  }
  const ids = new Set<string>();
  for (const capture of captures) {
    const id = `${capture?.platform}/${capture?.channel}/${capture?.harness}/${capture?.scenario}`;
    try {
      if (ids.has(id)) throw new Error("duplicate capture");
      ids.add(id);
      if (
        capture.kind !== "process" ||
        capture.upstreamSha !== candidate.upstreamSha ||
        capture.platform !== platform ||
        typeof capture.version !== "string" ||
        !/^\d+\.\d+\.\d+$/.test(capture.version) ||
        capture.version !== version
      )
        throw new Error("candidate provenance mismatch (process, platform, version or SHA)");
      if (
        capture.generatorVersion !== GENERATOR_VERSION ||
        typeof capture.runtime?.version !== "string" ||
        !capture.runtime?.version ||
        typeof capture.runtime.sha256 !== "string" ||
        !/^[a-f0-9]{64}$/.test(capture.runtime.sha256)
      )
        throw new Error("runtime provenance missing");
      if (
        !Array.isArray(capture.command) ||
        !capture.command.includes("doctor") ||
        !capture.command.includes("--verbose") ||
        !capture.command.includes("--no-color")
      )
        throw new Error("capture command is not verbose Doctor");
      const read = (file: { path: string; sha256: string }) => {
        if (!/^[a-zA-Z0-9._-]+$/.test(file.path) || file.path === "." || file.path === "..")
          throw new Error("candidate paths must be basenames");
        const bytes = readFileSync(path.join(directory, file.path));
        if (hash(bytes) !== file.sha256) throw new Error(`hash mismatch: ${file.path}`);
        return bytes.toString("utf8");
      };
      const expected = JSON.parse(read(capture.expected));
      checkCapturedVersion(capture, expected);
      const outcome = expected.counts.failed
        ? "failed"
        : expected.counts.warnings
          ? "warning"
          : "healthy";
      if (
        ["healthy", "warning", "failed"].includes(capture.scenario) &&
        outcome !== capture.scenario
      )
        blocking.push(`${id}: actually ${outcome}`);
      const findings = inspectDoctorContract(
        { code: capture.code, stdout: read(capture.stdout), stderr: read(capture.stderr) },
        expected,
      );
      blocking.push(...findings.blocking.map((error) => `${id}: ${error}`));
      review.push(...findings.review);
    } catch (error) {
      blocking.push(`${id}: ${String(error)}`);
    }
  }
  return { blocking, review: [...new Set(review)] };
}

/** Replays must reproduce the committed evidence, not just produce parseable text. */
export function compareRecordedCaptures(
  candidate: DoctorRelease,
  recorded: DoctorRelease,
): string[] {
  const errors: string[] = [];
  for (const fresh of candidate.captures ?? []) {
    const id = `${fresh.platform}/${fresh.channel}/${fresh.harness}/${fresh.scenario}`;
    const prior = recorded.captures?.find(
      (c) =>
        c.platform === fresh.platform &&
        c.channel === fresh.channel &&
        c.harness === fresh.harness &&
        c.scenario === fresh.scenario,
    );
    if (!prior) {
      errors.push(`recorded capture missing: ${id}`);
      continue;
    }
    for (const field of ["stdout", "stderr", "expected"] as const)
      if (fresh[field].sha256 !== prior[field].sha256)
        errors.push(`fresh ${id} ${field} differs from committed evidence`);
    if (
      fresh.code !== prior.code ||
      fresh.runtime.sha256 !== prior.runtime.sha256 ||
      fresh.runtime.version !== prior.runtime.version
    )
      errors.push(`fresh ${id} runtime/exit code differs from committed evidence`);
  }
  return errors;
}

if (import.meta.main) {
  const directory = process.argv[2];
  if (!directory) throw new Error("usage: check-doctor-candidate <capture directory>");
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const registry = JSON.parse(
    readFileSync(path.join(root, DOCTOR_REGISTRY), "utf8"),
  ) as DoctorRegistry;
  const manifest = JSON.parse(
    readFileSync(path.join(root, "docs/official-docs.manifest.json"), "utf8"),
  );
  const option = (key: string) => {
    const i = process.argv.indexOf(key);
    return i === -1 ? undefined : process.argv[i + 1];
  };
  const version = option("--version") ?? manifest.sourceVersion;
  const sha = option("--sha") ?? manifest.upstreamSha;
  const recorded = registry.releases[version];
  const baseline = previousDoctorVersion(registry, version);
  const reviewed =
    recorded ?? registry.releases[manifest.sourceVersion] ?? registry.releases[baseline ?? ""];
  const findings = checkCandidate(directory, reviewed, process.platform, {
    target: { version, upstreamSha: sha },
  });
  if (!reviewed) findings.blocking.push("target has no reviewed Doctor contract");
  else if (!recorded && version === manifest.sourceVersion)
    findings.review.push(`Doctor ${version} has no reviewed dependency contract`);
  if (recorded?.kind === "captured" && recorded.upstreamSha !== sha)
    findings.blocking.push("requested SHA differs from the recorded release");
  if (recorded?.kind === "captured" && !findings.blocking.length)
    findings.blocking.push(...compareRecordedCaptures(readDoctorCandidate(directory), recorded));
  const { blocking, review } = findings;
  const report =
    blocking.length || review.length
      ? ["Blocking", ...blocking, "", "Review", ...review].join("\n")
      : "Doctor process captures match the reviewed format, diagnostics, translations and dependency fingerprints.";
  writeFileSync(path.join(directory, "report.txt"), `${report}\n`);
  console.log(report);
  process.exitCode = blocking.length || review.length ? 1 : 0;
}
