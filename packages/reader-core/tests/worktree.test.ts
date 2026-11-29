import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { canonicalPath } from "@andon/core-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getEffectiveness } from "../src/effectiveness/read.ts";
import { mainCheckoutOfWorktree } from "../src/git-worktree.ts";
import { resolveIntents } from "../src/intents/resolve.ts";
import { readActiveSpace } from "../src/intents/spaces.ts";
import { readNativeInstall } from "../src/version/native-install.ts";
import { expectOk } from "./paths.ts";

let fixture: string;
let main: string;
let linked: string;
let gitDir: string;
const intentRoot = "aidlc/spaces/team-b/intents";

async function put(root: string, relative: string, text: string): Promise<string> {
  const file = path.join(root, relative);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
  return file;
}

async function linkCheckout(name: string): Promise<string> {
  const root = path.join(fixture, name);
  const own = path.join(main, ".git", "worktrees", name);
  await put(own, "commondir", `..${path.sep}..\r\n`);
  await put(root, ".git", `gitdir: ${path.relative(root, own)}\r\n`);
  return root;
}

beforeEach(async () => {
  fixture = await mkdtemp(path.join(tmpdir(), "reader-worktree-"));
  main = path.join(fixture, "main checkout");
  linked = await linkCheckout("linked");
  gitDir = path.join(main, ".git", "worktrees", "linked");
  vi.stubEnv("AIDLC_ACTIVE_INTENT", undefined);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(fixture, { recursive: true, force: true });
});

describe("linked worktree cursors", () => {
  beforeEach(async () => {
    await put(main, "aidlc/active-space", "team-b\n");
    await put(main, `${intentRoot}/active-intent`, "intent-b\n");
    for (const name of ["intent-a", "intent-b"]) {
      await put(linked, `${intentRoot}/${name}/aidlc-state.md`, "");
    }
  });

  it("inherits the main checkout's cursors for records present in the worktree", async () => {
    expect(expectOk(await resolveIntents(linked)).value).toMatchObject({
      space: "team-b",
      active: "intent-b",
    });
    const result = expectOk(await getEffectiveness(linked)).value;
    expect(result.space).toBe("team-b");
    expect(result.intents.map((intent) => intent.dirName)).toEqual(["intent-a", "intent-b"]);
  });

  it("keeps a readable empty intent cursor, but inherits after a read failure", async () => {
    const cursor = await put(linked, `${intentRoot}/active-intent`, "\n");
    expect(expectOk(await resolveIntents(linked)).value.active).toBeNull();
    await rm(cursor);
    await mkdir(cursor);
    expect(expectOk(await resolveIntents(linked)).value.active).toBe("intent-b");
  });

  it("does not inherit a cursor to a record or space absent from the worktree", async () => {
    await rm(path.join(linked, intentRoot, "intent-b", "aidlc-state.md"));
    expect(expectOk(await resolveIntents(linked)).value.active).toBeNull();
    await rm(path.join(linked, "aidlc/spaces/team-b"), { recursive: true });
    expect(expectOk(await readActiveSpace(linked)).value).toBe("default");
  });

  it("does not follow malformed Git metadata or a symlinked common directory", async () => {
    await put(gitDir, "commondir", "../..\nextra\n");
    expect(mainCheckoutOfWorktree(linked)).toBeNull();
    const alias = path.join(fixture, ".git");
    await symlink(path.join(main, ".git"), alias, "junction");
    await put(gitDir, "commondir", `${alias}\n`);
    expect(mainCheckoutOfWorktree(linked)).toBeNull();
  });
});

describe("linked worktree pin", () => {
  it("uses the worktree's pin if a sibling is registered, and refuses a separate clone", async () => {
    const sibling = await linkCheckout("sibling");
    const install = path.join(fixture, "install");
    vi.stubEnv("AIDLC_INSTALL_ROOT", install);
    const binary = process.platform === "win32" ? "aidlc.exe" : "aidlc";
    const active = await put(install, `versions/2.11.3/${binary}`, "");
    const pinned = await put(install, `versions/2.11.5/${binary}`, "");
    if (process.platform !== "win32") {
      await chmod(active, 0o755);
      await chmod(pinned, 0o755);
    }
    await put(install, "active-executable", active);
    await put(install, "pins.json", JSON.stringify({ [sibling]: "2.11.3" }));
    await put(linked, ".aidlc-version", "2.11.5\n");
    expect(readNativeInstall(linked)).toMatchObject({
      version: "2.11.5",
      executable: await canonicalPath(pinned),
    });

    const other = path.join(fixture, "other clone");
    await mkdir(path.join(other, ".git"), { recursive: true });
    await put(other, ".aidlc-version", "2.11.5\n");
    expect(readNativeInstall(other)).toBeNull();

    // Already registered pins still need their own valid target marker.
    await put(install, "pins.json", JSON.stringify({ [sibling]: "2.11.3", [linked]: "2.11.5" }));
    expect(readNativeInstall(linked)).toBeNull();
    await put(linked, "aidlc/.aidlc-sessions/pin-target", `${pinned}\n`);
    expect(readNativeInstall(linked)?.version).toBe("2.11.5");
  });
});
