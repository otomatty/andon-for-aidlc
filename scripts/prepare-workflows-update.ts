#!/usr/bin/env bun
/** One candidate for docs, shells, installer metadata and verified Doctor evidence. */
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { verifyUpstream } from "./capture-doctor-fixtures.ts";
import { parseUpstreamStateVersion, readFrom, workflowsTarget } from "./lib/workflows-pin.ts";
import { recordDoctorCandidates } from "./record-doctor-candidate.ts";
import { stampWorkflowsPin } from "./stamp-workflows-pin.ts";
import { runCliWithIndex as syncDocs } from "./sync-official-docs.ts";
import { runCli as syncShells } from "./sync-workflows-shell.ts";

export { updateVersionDeclarations } from "./lib/workflows-pin.ts";

export async function prepareUpdate(root: string, upstream: string, capturesRoot: string) {
  const previous = workflowsTarget(readFrom(root));
  const next = verifyUpstream(upstream);
  const args = ["--workspace", root, "--upstream", upstream, "--upstream-sha", next.upstreamSha];
  const shell = syncShells(args);
  if (shell.status) throw new Error(shell.stderr.trimEnd());
  for (const line of shell.stdout.split("\n")) {
    if (line.startsWith("shell_patch=")) console.log(line);
  }
  const docs = await syncDocs(args);
  if (docs.status) throw new Error(docs.stderr);
  const state = parseUpstreamStateVersion(
    readFileSync(path.join(upstream, "core/tools/aidlc-lib.ts"), "utf8"),
  );
  if (state !== previous.stateVersion)
    throw new Error(`State Version changed to ${state}; reader compatibility needs review`);
  stampWorkflowsPin(root);
  const directories = readdirSync(capturesRoot, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => path.join(capturesRoot, e.name));
  recordDoctorCandidates(root, directories, previous.version);
  const formatted = spawnSync(
    process.execPath,
    ["x", "--no-install", "oxfmt", "packages/vscode-extension/data/doctor-compatibility.json"],
    { cwd: root, encoding: "utf8" },
  );
  if (formatted.status !== 0) throw new Error(formatted.stderr);
  console.log(
    `Prepared ${next.version} (${next.upstreamSha}). Run bun run check before publication.`,
  );
}

if (import.meta.main) {
  const [upstream, capturesRoot] = process.argv.slice(2);
  if (!upstream || !capturesRoot)
    throw new Error(
      "usage: prepare-workflows-update <official checkout> <OS capture artifact directories>",
    );
  try {
    await prepareUpdate(process.cwd(), path.resolve(upstream), path.resolve(capturesRoot));
  } catch (error) {
    console.error(String(error));
    process.exitCode = 1;
  }
}
