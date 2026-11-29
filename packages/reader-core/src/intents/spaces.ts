import { readdir, stat } from "node:fs/promises";
import { guardPath, readBounded } from "@andon/core-utils";
import type { ReadResult } from "@andon/shared-types";
import { mainCheckoutOfWorktree } from "../git-worktree.ts";

export const isSpaceName = (value: string): boolean =>
  /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value) && !value.includes("..");

/** Names left unchanged by the official utility's slugify(name, 48). */
export const isSwitchableSpaceName = (value: string): boolean =>
  value.length <= 48 && value !== "help" && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value);

async function inheritedSpace(root: string): Promise<string | null> {
  const main = mainCheckoutOfWorktree(root);
  if (main === null) return null;
  const cursor = await guardPath(main, "aidlc/active-space");
  if (!("ok" in cursor)) return null;
  const read = await readBounded(cursor.value, 4096);
  if (!read.ok) return null;
  const name = read.value.trim();
  if (!/^[a-z][a-z0-9-]*$/.test(name)) return "default";
  const space = await guardPath(root, `aidlc/spaces/${name}`);
  if (!("ok" in space)) return "default";
  try {
    return (await stat(space.value)).isDirectory() ? name : "default";
  } catch {
    return "default";
  }
}

export async function readActiveSpace(root: string): Promise<ReadResult<string>> {
  const guarded = await guardPath(root, "aidlc/active-space");
  if (!("ok" in guarded)) return guarded;
  const read = await readBounded(guarded.value, 4096);
  if (!read.ok) {
    const inherited = await inheritedSpace(root);
    if (inherited !== null) return { ok: true, value: inherited };
    if (read.reason === "not-found") return { ok: true, value: "default" };
    return { error: true, reason: read.reason };
  }
  const space = read.value.split(/\r?\n/)[0]?.trim() || "default";
  return isSpaceName(space)
    ? { ok: true, value: space }
    : { error: true, reason: "outside-record" };
}

export async function listSpaces(
  root: string,
): Promise<ReadResult<{ active: string; spaces: string[] }>> {
  const active = await readActiveSpace(root);
  if (!("ok" in active)) return active;
  const guarded = await guardPath(root, "aidlc/spaces");
  const names = new Set(["default"]);
  if ("ok" in guarded) {
    try {
      for (const entry of await readdir(guarded.value, { withFileTypes: true }))
        if (entry.isDirectory() && !entry.isSymbolicLink() && isSwitchableSpaceName(entry.name))
          names.add(entry.name);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT")
        return { ok: true, value: { active: active.value, spaces: ["default"] } };
      return { error: true, reason: "spaces-unreadable" };
    }
  } else return guarded;
  return { ok: true, value: { active: active.value, spaces: [...names].sort() } };
}
