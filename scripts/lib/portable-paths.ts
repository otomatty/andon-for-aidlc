/**
 * Characters Windows forbids in a path segment. A backslash is included because
 * Windows reads it as a separator, so a Linux filename containing one cannot be
 * checked out there at all.
 */
const WINDOWS_UNSAFE_RE = /[<>:"|?*\\]/;

/**
 * Windows device names, with or without an extension, in any case. COM/LPT are
 * reserved with the superscript digits too, which Windows folds to 1/2/3.
 */
const RESERVED_SEGMENT_RE = /^(con|conin\$|conout\$|prn|aux|nul|(com|lpt)[0-9¹²³])(\..*)?$/i;

/**
 * Paths upstream could publish that this repository could not carry. The mirror
 * runs on Linux, where every one of these writes happily, but the result is a
 * commit that Windows cannot check out and macOS resolves to the wrong file --
 * and the sync PR is exactly the change nobody runs the three-OS matrix on.
 * Returns a diagnostic list; empty means portable.
 */
export function unportablePaths(docPaths: readonly string[]): string[] {
  const problems: string[] = [];
  // Keyed by folded PREFIX, not by full path: a case-insensitive filesystem
  // collapses every level, so `guide/Topic` as a file and `guide/topic/page.md`
  // as a directory are the same name there, and so are `guide/Agents/` and
  // `guide/agents/`. Recording how each prefix is used catches a name that is a
  // file on one path and a directory on another even when spelled identically.
  const prefixes = new Map<string, { original: string; asFile: boolean; asDir: boolean }>();

  for (const docPath of docPaths) {
    const segments = docPath.split("/");
    for (const segment of segments) {
      const unsafe =
        WINDOWS_UNSAFE_RE.test(segment) ||
        RESERVED_SEGMENT_RE.test(segment) ||
        segment.endsWith(".") ||
        segment.endsWith(" ");
      if (unsafe) {
        problems.push(docPath);
        break;
      }
    }

    for (let depth = 0; depth < segments.length; depth += 1) {
      const prefix = segments.slice(0, depth + 1).join("/");
      const isFile = depth === segments.length - 1;
      // Normalize, then fold BOTH ways. NFC first because macOS compares
      // filenames without regard to Unicode form, so precomposed `café` and
      // decomposed `café` are one name there. Lower-then-upper because
      // toLowerCase alone is not case folding: Greek final sigma `ς` lowercases
      // to itself and stays distinct from `σ`, while both uppercase to `Σ` --
      // which is how the filesystems compare them. The pass is deliberately
      // aggressive; refusing an odd pair costs a human a look, letting one
      // through costs a tree the supported OSes cannot check out.
      const fold = prefix.normalize("NFC").toLowerCase().toUpperCase();
      const seen = prefixes.get(fold);
      if (seen === undefined) {
        prefixes.set(fold, { original: prefix, asFile: isFile, asDir: !isFile });
        continue;
      }
      if (seen.original !== prefix) {
        problems.push(`${seen.original} vs ${prefix}`);
      } else if ((isFile && seen.asDir) || (!isFile && seen.asFile)) {
        problems.push(`${prefix} is both a file and a directory`);
      }
      seen.asFile = seen.asFile || isFile;
      seen.asDir = seen.asDir || !isFile;
    }
  }
  return [...new Set(problems)].sort((a, b) => a.localeCompare(b));
}
