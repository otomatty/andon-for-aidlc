#!/usr/bin/env bun
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  checkCandidate,
  previousDoctorVersion,
  readDoctorCandidate,
} from "./check-doctor-candidate.ts";
import { readFrom, workflowsTarget } from "./lib/workflows-pin.ts";
import {
  changedDoctorDependencies,
  DOCTOR_FIXTURES,
  DOCTOR_PLATFORMS,
  DOCTOR_REGISTRY,
  type DoctorCandidateFindings,
  type DoctorCapture,
  type DoctorRegistry,
  type DoctorRelease,
} from "./doctor-evidence.ts";

export class DoctorCandidateError extends Error {
  constructor(readonly findings: DoctorCandidateFindings) {
    super([...findings.blocking, ...findings.review].join("\n"));
  }
}

export function recordDoctorCandidates(
  root: string,
  directories: string[],
  reviewedVersion: string,
  options: { allPlatforms?: boolean; acceptDependencyReview?: boolean } = {},
): { recorded: boolean; review: string[]; comparedWithVersion: string } {
  const target = workflowsTarget(readFrom(root));
  const registry = JSON.parse(
    readFileSync(path.join(root, DOCTOR_REGISTRY), "utf8"),
  ) as DoctorRegistry;
  const current = registry.releases[target.version];
  const previous = previousDoctorVersion(registry, target.version);
  const comparedWithVersion =
    options.acceptDependencyReview || !current ? (previous ?? reviewedVersion) : target.version;
  const reviewed = registry.releases[comparedWithVersion];
  const { blocking, review }: DoctorCandidateFindings = { blocking: [], review: [] };
  if (
    reviewed?.kind !== "captured" ||
    !reviewed.sourceDigests?.["core/tools/aidlc-doctor.ts"] ||
    (options.acceptDependencyReview && !previous)
  )
    blocking.push("a previously reviewed process contract is required");
  if (
    options.acceptDependencyReview &&
    reviewedVersion !== target.version &&
    reviewedVersion !== previous
  )
    blocking.push(`review baseline changed: expected the latest prior contract (${previous})`);
  if (current && current.upstreamSha !== target.upstreamSha)
    blocking.push("an existing release cannot be rebound to another SHA");
  if (current && (current.kind !== "captured" || current.formatId !== "human-v1"))
    blocking.push("an existing release has a different format or evidence kind");

  const records: { directory: string; candidate: DoctorRelease; platform: string }[] = [];
  for (const directory of directories) {
    try {
      const candidate = readDoctorCandidate(directory);
      const platform = candidate.captures?.[0]?.platform;
      if (!platform || !(DOCTOR_PLATFORMS as readonly string[]).includes(platform))
        throw new Error("unsupported capture platform");
      const findings = checkCandidate(directory, reviewed, platform, { candidate, target });
      blocking.push(...findings.blocking);
      review.push(...findings.review);
      records.push({ directory, candidate, platform });
    } catch (error) {
      blocking.push(`${directory}: ${String(error)}`);
    }
  }
  const first = records[0]?.candidate;
  if (!first) blocking.push("no candidates supplied");
  const replaced = new Set(records.map((r) => r.platform));
  if (replaced.size !== records.length) blocking.push("duplicate candidate platform");
  const missing = DOCTOR_PLATFORMS.filter((platform) => !replaced.has(platform));
  if ((options.allPlatforms || options.acceptDependencyReview) && missing.length)
    blocking.push(`missing candidate platform: ${missing.join(", ")}`);
  for (const { candidate, platform } of records.slice(1)) {
    if (changedDoctorDependencies(first?.sourceDigests, candidate.sourceDigests).length)
      blocking.push(`diagnostic fingerprints disagree across candidate platforms: ${platform}`);
  }

  const dependencyChanges = changedDoctorDependencies(
    reviewed?.sourceDigests,
    first?.sourceDigests,
  );
  if (!current) review.push(`Doctor ${target.version} has no reviewed dependency contract`);
  const uniqueReview = [...new Set(review)];
  if (blocking.length || !first) throw new DoctorCandidateError({ blocking, review: uniqueReview });

  const captures: DoctorCapture[] = (current?.captures ?? []).filter(
    (c) => !replaced.has(c.platform),
  );
  const files = new Map(
    captures.flatMap((capture) =>
      [capture.stdout, capture.stderr, capture.expected].map(
        (file) => [file.path, file.sha256] as const,
      ),
    ),
  );
  const copies = new Map<string, string>();
  for (const { directory, candidate } of records) {
    for (const capture of candidate.captures ?? []) {
      for (const field of ["stdout", "stderr", "expected"] as const) {
        const file = capture[field];
        const relative = `captured/${target.version}/${file.path}`;
        if (files.has(relative) && files.get(relative) !== file.sha256)
          blocking.push(`conflicting candidate file: ${relative}`);
        files.set(relative, file.sha256);
        copies.set(relative, path.join(directory, file.path));
        capture[field] = { ...file, path: relative };
      }
      captures.push(capture);
    }
  }
  if (blocking.length) throw new DoctorCandidateError({ blocking, review: uniqueReview });
  const release: DoctorRelease | undefined = options.acceptDependencyReview
    ? {
        formatId: first.formatId,
        kind: first.kind,
        upstreamSha: first.upstreamSha,
        sourceDigests: first.sourceDigests,
        dependencyReview: { comparedWithVersion, changedFileCount: dependencyChanges.length },
      }
    : current;
  if (!release || (!options.acceptDependencyReview && dependencyChanges.length))
    return {
      recorded: false,
      review: uniqueReview,
      comparedWithVersion: previous ?? reviewedVersion,
    };
  for (const [relative, source] of copies) {
    const dest = path.join(root, DOCTOR_FIXTURES, relative);
    mkdirSync(path.dirname(dest), { recursive: true });
    cpSync(source, dest);
  }
  captures.sort((a, b) =>
    `${a.platform}/${a.channel}/${a.harness}/${a.scenario}`.localeCompare(
      `${b.platform}/${b.channel}/${b.harness}/${b.scenario}`,
    ),
  );
  registry.releases[target.version] = { ...release, captures };
  writeFileSync(path.join(root, DOCTOR_REGISTRY), `${JSON.stringify(registry, null, 2)}\n`);
  if (options.acceptDependencyReview) {
    const untranslated = uniqueReview.filter((entry) => entry.startsWith("untranslated ")).length;
    console.log(
      `Accepted Doctor ${target.version} dependency review against ${comparedWithVersion}: ${dependencyChanges.length} changed files, ${untranslated} untranslated labels/remedies.`,
    );
  }
  return { recorded: true, review: uniqueReview, comparedWithVersion };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const allPlatforms = args.includes("--all-platforms");
  const acceptDependencyReview = args.includes("--accept-dependency-review");
  const [reviewed, ...directories] = args.filter(
    (arg) => arg !== "--all-platforms" && arg !== "--accept-dependency-review",
  );
  if (!reviewed || !directories.length)
    throw new Error(
      "usage: record-doctor-candidate [--all-platforms] [--accept-dependency-review] <reviewed version> <capture directories...>",
    );
  const result = recordDoctorCandidates(process.cwd(), directories, reviewed, {
    allPlatforms,
    acceptDependencyReview,
  });
  if (!result.recorded) {
    console.error(result.review.join("\n"));
    process.exitCode = 1;
  }
}
