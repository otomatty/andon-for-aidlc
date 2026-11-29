#!/usr/bin/env bun
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readShellOverrides, shellHash, shellPatchFile } from "./shell-patches.ts";
import { HARNESSES, planShellSync, walkShellFiles } from "./sync-workflows-shell.ts";

export function checkBundledShells(root: string, upstream: string): string[] {
  const { patches, hashes } = readShellOverrides(root);
  const errors: string[] = [];
  const targets = new Set(Object.values(patches).flatMap(Object.keys));
  for (const file of Object.keys(patches)) {
    try {
      shellPatchFile(root, file);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  for (const target of targets) {
    if (!Object.hasOwn(hashes, target)) errors.push(`shell patch target has no hashes: ${target}`);
  }
  for (const file of Object.keys(hashes)) {
    if (!targets.has(file)) errors.push(`shell override hashes have no patch target: ${file}`);
  }
  const seen = new Set<string>();
  for (const harness of HARNESSES) {
    const from = path.join(upstream, harness.upstreamRel);
    const plan = planShellSync(
      walkShellFiles(from),
      walkShellFiles(path.join(root, harness.localRel)),
      harness.localOnly,
      harness.ignored,
    );
    for (const file of [...plan.writes, ...plan.deletes]) {
      const relative = `${harness.localRel}/${file}`;
      const override = targets.has(relative) ? hashes[relative] : undefined;
      if (override && !plan.deletes.includes(file)) {
        seen.add(relative);
        try {
          if (
            shellHash(readFileSync(path.join(from, file), "utf8")) === override.upstreamSha256 &&
            shellHash(readFileSync(path.join(root, relative), "utf8")) === override.workspaceSha256
          )
            continue;
        } catch {
          /* Missing files still fail. */
        }
      }
      errors.push(`bundled shell differs from official release: ${relative}`);
    }
  }
  for (const file of targets)
    if (!seen.has(file)) errors.push(`shell override is missing or no longer required: ${file}`);
  return errors;
}
if (import.meta.main) {
  const upstream = process.argv[2];
  if (!upstream) throw new Error("usage: check-bundled-shells <official generated checkout>");
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const errors = checkBundledShells(root, upstream);
  console.log(
    errors.length
      ? errors.join("\n")
      : "bundled shells match the official source, including the registered local patches",
  );
  process.exitCode = errors.length ? 1 : 0;
}
