#!/usr/bin/env bun
import path from "node:path";
import { buildArtifactMap, readCommittedMap, serialize } from "./build-artifact-map.ts";
import { updateVersionDeclarations } from "./lib/workflows-pin.ts";

export function stampWorkflowsPin(root: string, check = false): string[] {
  return updateVersionDeclarations(root, {
    check,
    renderArtifactMap(sourceVersion) {
      const { map, unresolvedFileNames } = buildArtifactMap(
        root,
        sourceVersion,
        readCommittedMap(root),
      );
      if (unresolvedFileNames.length > 0) {
        throw new Error(
          `Cannot regenerate artifact-map.json: unresolved filenames for ${unresolvedFileNames.join(", ")}`,
        );
      }
      return serialize(map);
    },
  });
}

export function runCli(args: string[], root: string): { status: number; stdout: string } {
  const check = args[0] === "--check";
  if (args.length !== (check ? 1 : 0)) throw new Error("usage: stamp-workflows-pin [--check]");
  const changed = stampWorkflowsPin(root, check);
  if (changed.length === 0) return { status: 0, stdout: "workflows pin: up to date" };
  const heading = check ? "workflows pin: stale files" : "workflows pin: updated files";
  return { status: check ? 1 : 0, stdout: [heading, ...changed].join("\n") };
}

if (import.meta.main) {
  try {
    const { status, stdout } = runCli(
      process.argv.slice(2),
      path.resolve(import.meta.dirname, ".."),
    );
    console.log(stdout);
    process.exitCode = status;
  } catch (error) {
    console.error(String(error));
    process.exitCode = 1;
  }
}
