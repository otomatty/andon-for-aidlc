import { closeSync, constants, fstatSync, lstatSync, openSync, readSync } from "node:fs";
import path from "node:path";
import { canonicalPathSync } from "@andon/core-utils";

const GIT_POINTER_MAX_BYTES = 8192;

/** Git pointers are regular files with exactly one line, in native path syntax. */
function readGitPointer(file: string): string | null {
  const entry = lstatSync(file);
  if (!entry.isFile() || entry.size > GIT_POINTER_MAX_BYTES) return null;
  const fd = openSync(
    file,
    constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0),
  );
  try {
    const before = fstatSync(fd);
    if (
      !before.isFile() ||
      before.dev !== entry.dev ||
      before.ino !== entry.ino ||
      before.size > GIT_POINTER_MAX_BYTES
    )
      return null;
    const buffer = Buffer.alloc(before.size);
    let offset = 0;
    while (offset < buffer.length) {
      const count = readSync(fd, buffer, offset, buffer.length - offset, offset);
      if (count === 0) return null;
      offset += count;
    }
    const after = fstatSync(fd);
    if (
      before.size !== after.size ||
      before.mtimeMs !== after.mtimeMs ||
      before.ctimeMs !== after.ctimeMs
    )
      return null;
    const line = buffer.toString("utf8").replace(/\r?\n$/, "");
    return /^[^\r\n\0]+$/.test(line) ? line : null;
  } finally {
    closeSync(fd);
  }
}

function gitDirectory(base: string, pointer: string): string | null {
  const target = path.isAbsolute(pointer) ? pointer : path.resolve(base, pointer);
  return lstatSync(target).isDirectory() ? canonicalPathSync(target) : null;
}

/** Resolve Git's per-checkout and shared directories without running Git. */
export function gitDirectories(root: string): { own: string; common: string } | null {
  try {
    const marker = path.join(root, ".git");
    let own: string | null;
    if (lstatSync(marker).isDirectory()) {
      own = canonicalPathSync(marker);
    } else {
      const pointer = readGitPointer(marker);
      if (!pointer?.startsWith("gitdir: ") || pointer.length === "gitdir: ".length) return null;
      own = gitDirectory(root, pointer.slice("gitdir: ".length));
    }
    if (own === null) return null;
    const markerPath = path.join(own, "commondir");
    try {
      if (!lstatSync(markerPath).isFile()) return null;
    } catch (error) {
      return (error as NodeJS.ErrnoException).code === "ENOENT" ? { own, common: own } : null;
    }
    const pointer = readGitPointer(markerPath);
    if (pointer === null) return null;
    const common = gitDirectory(own, pointer);
    return common === null ? null : { own, common };
  } catch {
    return null;
  }
}

export function mainCheckoutOfWorktree(root: string): string | null {
  const dirs = gitDirectories(root);
  return dirs && dirs.common !== dirs.own && path.basename(dirs.common) === ".git"
    ? path.dirname(dirs.common)
    : null;
}
