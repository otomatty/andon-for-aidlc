import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { versionGateRollbackGuide } from "@andon/shared-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { inspectVersionGate } from "../src/version/gate.ts";

const TARGET = "2.11.0";
let root: string;

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "version-gate-"));
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function write(rel: string, text: string): void {
  const file = path.join(root, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

/** A native-install harness tree stamped with `version`. */
function nativeTool(
  dir: ".claude" | ".cursor" | ".aidlc" | ".kiro",
  distribution: string,
  version: string,
) {
  write(
    path.join(dir, "tools", "data", "aidlc-stamp.json"),
    JSON.stringify({ schemaVersion: 1, frameworkVersion: version, distribution }),
  );
}

/** A copy-channel tree: the version file is the engine itself. */
function copyClaude(version: string) {
  write(path.join(".claude", "skills", "aidlc", "SKILL.md"), "# aidlc\n");
  write(
    path.join(".claude", "tools", "aidlc-version.ts"),
    `export const AIDLC_VERSION = "${version}";\n`,
  );
}

const engine = (version: string | null) => vi.fn(() => version);

describe("inspectVersionGate", () => {
  it("reports not-installed when no harness is present, even with a pin", () => {
    write(".aidlc-version", `${TARGET}\n`);
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) });
    expect(gate.status).toBe("not-installed");
    expect(gate.tools).toEqual([]);
  });

  it("asks for a Guide update for a newer lone pin, which Setup cannot downgrade", () => {
    write(".aidlc-version", "2.12.0\n");
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) });
    expect(gate.status).toBe("project-newer");
    expect(gate.message).toContain("2.12.0");
  });

  it("routes version files left by an interrupted install before offering Setup", () => {
    const versionFile = path.join(".claude", "tools", "aidlc-version.ts");
    write(versionFile, 'export const AIDLC_VERSION = "2.10.0";\n');
    const older = inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) });
    expect(older.status).toBe("unknown");
    expect(older.message).toContain(versionFile);
    expect(older.message).toContain("セットアップをやり直してください");

    write(versionFile, "export const AIDLC_VERSION = x;\n");
    expect(inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) }).status).toBe(
      "unknown",
    );

    write(versionFile, 'export const AIDLC_VERSION = "2.12.0";\n');
    expect(inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) }).status).toBe(
      "project-newer",
    );

    // A leftover that exists but cannot be read is not mistaken for none.
    rmSync(path.join(root, versionFile));
    mkdirSync(path.join(root, versionFile));
    expect(inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) }).status).toBe(
      "unknown",
    );
    rmSync(path.join(root, versionFile), { recursive: true });

    // A leftover already at the target is what Setup completes.
    write(versionFile, `export const AIDLC_VERSION = "${TARGET}";\n`);
    expect(inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) }).status).toBe(
      "not-installed",
    );
  });

  it("still offers Setup for an older lone pin", () => {
    write(".aidlc-version", "2.10.0\n");
    expect(inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) }).status).toBe(
      "not-installed",
    );
  });

  it("is ok when every native tree, the pin, and the engine match the target", () => {
    nativeTool(".claude", "claude", TARGET);
    nativeTool(".cursor", "cursor", TARGET);
    write(".aidlc-version", `${TARGET}\n`);
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) });
    expect(gate).toMatchObject({
      status: "ok",
      target: TARGET,
      pin: TARGET,
      engine: TARGET,
      native: true,
    });
    expect(gate.tools.map((tool) => [tool.id, tool.version])).toEqual([
      ["cursor", TARGET],
      ["claude", TARGET],
    ]);
  });

  it("asks for the project update when any recorded version is older", () => {
    nativeTool(".claude", "claude", TARGET);
    nativeTool(".cursor", "cursor", "2.10.0");
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) });
    expect(gate.status).toBe("project-older");
    expect(gate.message).toContain("2.10.0");
  });

  it("treats an older pin alone as an older project", () => {
    nativeTool(".claude", "claude", TARGET);
    write(".aidlc-version", "2.10.0\n");
    expect(inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) }).status).toBe(
      "project-older",
    );
  });

  it("asks for a Guide update when any version is newer, ahead of an older one", () => {
    nativeTool(".claude", "claude", "2.12.0");
    nativeTool(".cursor", "cursor", "2.10.0");
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) });
    expect(gate.status).toBe("project-newer");
    expect(gate.message).toContain("2.12.0");
  });

  it("reports unknown for a pin it cannot read", () => {
    nativeTool(".claude", "claude", TARGET);
    write(".aidlc-version", "latest\n");
    expect(inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) }).status).toBe(
      "unknown",
    );
  });

  it("reports unknown for a detected harness without a version", () => {
    write(path.join(".claude", "skills", "aidlc", "SKILL.md"), "# aidlc\n");
    expect(inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) }).status).toBe(
      "unknown",
    );
  });

  it("reports unknown for an unparseable version file", () => {
    write(path.join(".claude", "skills", "aidlc", "SKILL.md"), "# aidlc\n");
    write(path.join(".claude", "tools", "aidlc-version.ts"), "export const AIDLC_VERSION = x;\n");
    expect(inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) }).status).toBe(
      "unknown",
    );
  });

  it.each(["{", JSON.stringify({ schemaVersion: 1, frameworkVersion: "x", distribution: "claude" })])(
    "fails closed when a stamp is here but unreadable, even if the version file matches (%s)",
    (stamp) => {
      copyClaude(TARGET);
      write(path.join(".claude", "tools", "data", "aidlc-stamp.json"), stamp);
      const gate = inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) });
      expect(gate.status).toBe("unknown");
      expect(gate.message).toContain("aidlc-stamp.json");
    },
  );

  it("blocks a lone unreadable stamp from an interrupted install and says how to recover by hand", () => {
    write(path.join(".claude", "tools", "data", "aidlc-stamp.json"), "{");
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) });
    expect(gate.status).toBe("unknown");
    expect(gate.message).toContain(path.join(".claude", "tools", "data", "aidlc-stamp.json"));
    expect(gate.message).toContain("セットアップをやり直してください");
    expect(gate.message).not.toContain("Doctor");
  });

  it("sends an unreadable lone pin to Doctor rather than Setup", () => {
    write(".aidlc-version", "not a version\n");
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) });
    expect(gate.status).toBe("unknown");
    expect(gate.message).toContain(".aidlc-version");
    expect(gate.message).toContain(`${TARGET} のようなバージョンだけの 1 行に直す`);
  });

  it("names this machine's engine for a native project whatever the status", () => {
    nativeTool(".claude", "claude", "2.10.0");
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) });
    expect(gate.status).toBe("project-older");
    expect(gate.engine).toBe(TARGET);
  });

  it("reports unknown for harnesses that cannot share a workspace", () => {
    nativeTool(".aidlc", "copilot", TARGET);
    write(path.join(".github", "skills", "aidlc", "SKILL.md"), "# aidlc\n");
    write(path.join(".opencode", "command", "aidlc.md"), "# aidlc\n");
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) });
    expect(gate.status).toBe("unknown");
    expect(gate.message).toContain("opencode");
  });

  it("asks for this machine's engine when the native project matches but no engine resolves", () => {
    nativeTool(".claude", "claude", TARGET);
    write(".aidlc-version", `${TARGET}\n`);
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine(null) });
    expect(gate.status).toBe("engine-mismatch");
    expect(gate.engine).toBeNull();
  });

  it("asks for this machine's engine when it resolves another version", () => {
    nativeTool(".claude", "claude", TARGET);
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine("2.10.0") });
    expect(gate.status).toBe("engine-mismatch");
    expect(gate.engine).toBe("2.10.0");
  });

  it("does not consult the machine engine for a copy-channel project", () => {
    copyClaude(TARGET);
    const readEngine = engine(null);
    const gate = inspectVersionGate(root, TARGET, { readEngine });
    expect(gate).toMatchObject({ status: "ok", native: false, engine: null });
    expect(readEngine).not.toHaveBeenCalled();
  });

  it("compares a copy-channel project like any other recorded version", () => {
    copyClaude("2.10.0");
    expect(inspectVersionGate(root, TARGET, { readEngine: engine(null) }).status).toBe(
      "project-older",
    );
  });

  it("reports unknown when the target itself is not a version", () => {
    nativeTool(".claude", "claude", TARGET);
    expect(inspectVersionGate(root, "next", { readEngine: engine(TARGET) }).status).toBe(
      "unknown",
    );
  });

  it("asks to pin an unpinned native project when this machine's engine is newer", () => {
    nativeTool(".claude", "claude", TARGET);
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine("2.12.0") });
    expect(gate).toMatchObject({ status: "engine-newer", engine: "2.12.0", pin: null });
    expect(gate.message).toContain("固定していない");
    expect(gate.message).toContain(`${TARGET} に固定`);
  });

  it("names a newer preview engine as a preview", () => {
    nativeTool(".claude", "claude", TARGET);
    const preview = "2.11.1-preview.20261020.1";
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine(preview) });
    expect(gate.status).toBe("engine-newer");
    expect(gate.message).toContain(`プレビュー版の ${preview}`);
  });

  it("keeps an older or unresolved engine as a mismatch, pinned or not", () => {
    nativeTool(".claude", "claude", TARGET);
    expect(inspectVersionGate(root, TARGET, { readEngine: engine("2.10.0") }).status).toBe(
      "engine-mismatch",
    );
    // A pin this machine has not registered resolves no engine, whatever the default is.
    write(".aidlc-version", `${TARGET}\n`);
    expect(inspectVersionGate(root, TARGET, { readEngine: engine(null) }).status).toBe(
      "engine-mismatch",
    );
  });

  it("reads a preview pin as a newer project, not a broken file", () => {
    nativeTool(".claude", "claude", TARGET);
    write(".aidlc-version", "2.11.9-preview.20261020.1\n");
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine(null) });
    expect(gate.status).toBe("project-newer");
    expect(gate.projectVersion).toBe("2.11.9-preview.20261020.1");
    expect(gate.message).toContain("プレビュー版");
    expect(gate.message).toContain("安定版");
  });

  it("reads preview stamps and orders a preview below its own stable release", () => {
    nativeTool(".claude", "claude", "2.11.0-preview.20261001.1");
    const gate = inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) });
    expect(gate.status).toBe("project-older");
    expect(gate.tools[0]?.version).toBe("2.11.0-preview.20261001.1");
  });

  it("names the newest recorded version", () => {
    nativeTool(".claude", "claude", "2.12.0");
    nativeTool(".cursor", "cursor", TARGET);
    write(".aidlc-version", "2.12.0\n");
    expect(inspectVersionGate(root, TARGET, { readEngine: engine(null) }).projectVersion).toBe(
      "2.12.0",
    );
  });

  describe("the way back from a newer project", () => {
    const state = (intent: string, version: number) =>
      write(
        path.join("aidlc", "spaces", "default", "intents", intent, "aidlc-state.md"),
        `# AI-DLC State\n\n## Project Information\n- **Project**: demo\n- **State Version**: ${version}\n`,
      );

    it("offers the official pin-and-refresh commands, one refresh per tool", () => {
      // Upstream refuses a bare `aidlc config` once a project has several harnesses.
      nativeTool(".claude", "claude", "2.12.0");
      nativeTool(".cursor", "cursor", "2.12.0");
      write(".aidlc-version", "2.12.0\n");
      state("260101-a", 8);
      expect(inspectVersionGate(root, TARGET, { readEngine: engine(null) }).rollback).toEqual({
        kind: "commands",
        commands: [
          `aidlc config --pin ${TARGET} --yes`,
          "aidlc config --harness cursor --yes",
          "aidlc config --harness claude --yes",
        ],
      });
    });

    it("offers only the pin when no tool is configured yet", () => {
      write(".aidlc-version", "2.12.0\n");
      expect(inspectVersionGate(root, TARGET, { readEngine: engine(null) }).rollback).toEqual({
        kind: "commands",
        commands: [`aidlc config --pin ${TARGET} --yes`],
      });
    });

    it.each([
      ["2.11.3", "kiro", "Kiro CLI (V2)", "kiro"],
      ["2.11.5", "kiro", "Kiro CLI (V2)", "kiro-v2"],
      ["2.11.3", "kiro-ide", "Kiro", "kiro-ide"],
      ["2.11.5", "kiro-ide", "Kiro", "kiro-ide"],
    ])("offers rollback to %s for %s", (target, id, label, arg) => {
      nativeTool(".kiro", id, "2.12.0");
      const gate = inspectVersionGate(root, target, { readEngine: engine("2.12.0") });
      expect(gate.tools).toEqual([{ id, label, version: "2.12.0" }]);
      expect(gate.rollback).toEqual({
        kind: "commands",
        commands: [
          `aidlc config --pin ${target} --yes`,
          `aidlc config --harness ${arg} --yes`,
        ],
      });
      if (id === "kiro") {
        expect(versionGateRollbackGuide(gate)?.lines[0]).toContain(`aidlc use ${target}`);
      }
    });

    it("names newer files a stopped install left instead of offering the pin", () => {
      const versionFile = path.join(".claude", "tools", "aidlc-version.ts");
      write(versionFile, 'export const AIDLC_VERSION = "2.12.0";\n');
      write(".aidlc-version", "2.12.0\n");
      const gate = inspectVersionGate(root, TARGET, { readEngine: engine(null) });
      expect(gate.status).toBe("project-newer");
      expect(gate.rollback).toEqual({ kind: "leftovers", files: [versionFile] });
    });

    it("names every leftover that is not at the target, older or unreadable ones too", () => {
      const older = path.join(".cursor", "tools", "aidlc-version.ts");
      const broken = path.join(".kiro", "tools", "aidlc-version.ts");
      write(older, 'export const AIDLC_VERSION = "2.10.0";\n');
      write(broken, "export const AIDLC_VERSION = x;\n");
      write(".aidlc-version", "2.12.0\n");
      const gate = inspectVersionGate(root, TARGET, { readEngine: engine(null) });
      expect(gate.status).toBe("project-newer");
      expect(gate.rollback).toEqual({ kind: "leftovers", files: [older, broken] });
    });

    it("points a copy-channel project to the official procedure", () => {
      copyClaude("2.12.0");
      expect(inspectVersionGate(root, TARGET, { readEngine: engine(null) }).rollback).toEqual({
        kind: "copy",
      });
    });

    it("offers no way back once a record moved to a newer state format", () => {
      nativeTool(".claude", "claude", "2.12.0");
      state("260101-a", 8);
      state("260102-b", 9);
      expect(inspectVersionGate(root, TARGET, { readEngine: engine(null) }).rollback).toEqual({
        kind: "state-newer",
        stateVersion: 9,
      });
    });

    it("counts a large record readState still opens", () => {
      nativeTool(".claude", "claude", "2.12.0");
      write(
        path.join("aidlc", "spaces", "default", "intents", "260103-c", "aidlc-state.md"),
        `# AI-DLC State\n\n## Project Information\n- **State Version**: 9\n\n${"x".repeat(2 * 1024 * 1024)}\n`,
      );
      expect(inspectVersionGate(root, TARGET, { readEngine: engine(null) }).rollback).toEqual({
        kind: "state-newer",
        stateVersion: 9,
      });
    });

    it("is only set for a newer project", () => {
      nativeTool(".claude", "claude", "2.10.0");
      expect(inspectVersionGate(root, TARGET, { readEngine: engine(TARGET) }).rollback).toBeNull();
    });
  });

  it("reads the machine install by default", () => {
    nativeTool(".claude", "claude", TARGET);
    const previous = process.env.AIDLC_INSTALL_ROOT;
    process.env.AIDLC_INSTALL_ROOT = path.join(root, "no-install");
    try {
      expect(inspectVersionGate(root, TARGET).status).toBe("engine-mismatch");
    } finally {
      if (previous === undefined) delete process.env.AIDLC_INSTALL_ROOT;
      else process.env.AIDLC_INSTALL_ROOT = previous;
    }
  });
});
