import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { folderLabel, humanizeDirName } from "../src/folder-labels.ts";
import { resolvePage } from "../src/resolve.ts";
import { DOC_SECTIONS } from "../src/roots.ts";
import { listToc } from "../src/toc.ts";
import type { TocNode } from "../src/types.ts";
import { expectError, expectOk, workspaceRoot } from "./helpers.ts";

/** Every node's path in tree order — the flat view the UI matches deep links on. */
function paths(nodes: readonly TocNode[]): string[] {
  const out: string[] = [];
  for (const node of nodes) {
    if (node.path !== undefined) out.push(node.path);
    out.push(...paths(node.children));
  }
  return out;
}

function findNode(nodes: readonly TocNode[], id: string): TocNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    const hit = findNode(node.children, id);
    if (hit !== undefined) return hit;
  }
  return undefined;
}

describe("listToc", () => {
  it("returns a non-empty guide + reference tree for en", async () => {
    const toc = expectOk(await listToc(workspaceRoot, "en"));
    expect(toc.guide.length).toBeGreaterThan(0);
    expect(toc.reference.length).toBeGreaterThan(0);
    expect(toc.guide.some((n) => n.path === "guide/getting-started.md")).toBe(true);
    expect(toc.reference.some((n) => n.path === "reference/scopes.md")).toBe(true);
    expect(toc.guide[0]?.title.length).toBeGreaterThan(0);
  }, 20_000);

  // Every section keeps its key whatever is on disk, so the Shell nav can read
  // the tree without testing for an absent one.
  it("returns a populated tree for every bundled section", async () => {
    const toc = expectOk(await listToc(workspaceRoot, "en"));
    for (const section of DOC_SECTIONS) {
      expect(Array.isArray(toc[section])).toBe(true);
      if (section === "rfcs") expect(toc[section]).toEqual([]);
      else expect(toc[section].length).toBeGreaterThan(0);
    }
    expect(paths(toc["harness-engineering"])).toContain("harness-engineering/00-overview.md");
    expect(paths(toc.overview)).toContain("overview/roadmap.md");
  }, 20_000);

  // The mirror carries upstream's non-markdown files (the rfcs HTML renderings,
  // the reference data fixtures) so pages that cite them stay whole. They are
  // not pages and must never become nav rows.
  it("lists only markdown pages, never the mirrored data files", async () => {
    const toc = expectOk(await listToc(workspaceRoot, "en"));
    const all = DOC_SECTIONS.flatMap((section) => paths(toc[section]));
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((docPath) => docPath.endsWith(".md"))).toBe(true);
    expect(all).not.toContain("rfcs/IMPLEMENTATION-PLAN.html");
  }, 20_000);

  it("nests a directory under a category node named by its README", async () => {
    const toc = expectOk(await listToc(workspaceRoot, "en"));

    // Sub-directory pages are no longer top-level rows.
    expect(toc.guide.some((n) => n.path === "guide/harnesses/cursor.md")).toBe(false);

    const harnesses = toc.guide.find((n) => n.id === "guide/harnesses");
    expect(harnesses).toBeDefined();
    // README names the folder and is the page the category row opens…
    expect(harnesses?.path).toBe("guide/harnesses/README.md");
    expect(harnesses?.title).toBe("Running on other harnesses");
    // …rather than being repeated as a child row.
    expect(harnesses?.children.some((n) => n.path === "guide/harnesses/README.md")).toBe(false);
    expect(harnesses?.children.some((n) => n.path === "guide/harnesses/cursor.md")).toBe(true);
  }, 20_000);

  it.each([
    ["en", "Stages"],
    ["ja", "ステージ"],
  ] as const)(
    "uses the localized stages README as the category title and page in %s",
    async (locale, title) => {
      const toc = expectOk(await listToc(workspaceRoot, locale));
      const stages = toc.reference.find((n) => n.id === "reference/04-stages");
      const readmePath = "reference/04-stages/README.md";
      expect(stages).toMatchObject({ path: readmePath, title });
      const page = expectOk(await resolvePage({ workspaceRoot, locale, path: readmePath }));
      expect(page).toMatchObject({ localeServed: locale, title });
      expect(paths(stages?.children ?? [])).not.toContain(readmePath);
      expect(paths(stages?.children ?? [])).toContain("reference/04-stages/ideation.md");
    },
    20_000,
  );

  it.each([
    ["en", "Writing Inputs"],
    ["ja", "入力文書の書き方"],
  ] as const)(
    "labels a README-less directory and leaves it unclickable in %s",
    async (locale, title) => {
      const toc = expectOk(await listToc(workspaceRoot, locale));
      const inputs = toc.guide.find((n) => n.id === "guide/writing-inputs");
      expect(inputs?.title).toBe(title);
      expect(inputs?.path).toBeUndefined();
      expect(paths(inputs?.children ?? [])).toContain(
        "guide/writing-inputs/vision-document-guide.md",
      );
    },
    20_000,
  );

  it("orders files before sub-directories at every level", async () => {
    const toc = expectOk(await listToc(workspaceRoot, "en"));
    const firstDir = toc.guide.findIndex((n) => n.children.length > 0);
    expect(firstDir).toBeGreaterThan(0);
    expect(toc.guide.slice(0, firstDir).every((n) => n.children.length === 0)).toBe(true);
    expect(toc.guide.slice(firstDir).every((n) => n.children.length > 0)).toBe(true);
  }, 20_000);

  it("keeps en structure for ja when ja is sparse", async ({ onTestFinished }) => {
    const root = await mkdtemp(join(tmpdir(), "od-toc-sparse-ja-"));
    onTestFinished(() => rm(root, { recursive: true, force: true }));
    await Promise.all(
      ["guide/en/agents", "guide/ja/agents", "reference/en"].map((dir) =>
        mkdir(join(root, "docs", dir), { recursive: true }),
      ),
    );
    await Promise.all(
      [
        { path: "guide/en/getting-started.md", body: "# Getting started\n" },
        { path: "guide/ja/getting-started.md", body: "# はじめに\n" },
        { path: "guide/en/agents/README.md", body: "# Agent details\n" },
        { path: "guide/ja/agents/README.md", body: "# エージェント詳細\n" },
        { path: "reference/en/scopes.md", body: "# Scopes\n" },
      ].map(({ path, body }) => writeFile(join(root, "docs", path), body)),
    );
    const en = expectOk(await listToc(root, "en"));
    const toc = expectOk(await listToc(root, "ja"));
    // Locale-scoped response: same inventory shape as en (sparse ja), not a merged dual tree.
    expect(paths(toc.guide)).toEqual(paths(en.guide));
    expect(paths(toc.reference)).toEqual(paths(en.reference));
    expect(toc.guide.some((n) => n.path === "guide/getting-started.md")).toBe(true);
    expect(toc.reference.some((n) => n.path === "reference/scopes.md")).toBe(true);
    const jaGuide = toc.guide.find((n) => n.path === "guide/getting-started.md");
    expect(jaGuide?.title).toBe("はじめに");
    const ref = toc.reference.find((n) => n.path === "reference/scopes.md");
    // ja missing → en title fallback
    expect(ref?.title).toBe("Scopes");
    // Nested titles localise too.
    expect(findNode(toc.guide, "guide/agents")?.title).toBe("エージェント詳細");
  }, 20_000);

  it("rejects invalid locale", async () => {
    expectError(await listToc(workspaceRoot, "de"), "path_rejected");
  });
});

describe("folderLabel", () => {
  it("uses the label table, per locale, with en as the fallback locale", () => {
    expect(folderLabel("reference", "04-stages", "en")).toBe("Stages");
    expect(folderLabel("reference", "04-stages", "ja")).toBe("ステージ");
    expect(folderLabel("guide", "writing-inputs", "ja")).toBe("入力文書の書き方");
  });

  it("names an unlisted directory from its own name, so a new upstream folder still reads", () => {
    // No hand-maintained taxonomy: a folder the table has never seen still
    // gets a sensible category name rather than an empty heading.
    expect(folderLabel("reference", "20-new-topic", "ja")).toBe("New Topic");
    expect(folderLabel("guide", "harnesses/legacy_shells", "en")).toBe("Legacy Shells");
  });
});

describe("humanizeDirName", () => {
  it("drops an ordering prefix and title-cases the rest", () => {
    expect(humanizeDirName("04-stages")).toBe("Stages");
    expect(humanizeDirName("kiro_windows-output")).toBe("Kiro Windows Output");
  });

  it("falls back to the raw name when nothing is left to title-case", () => {
    expect(humanizeDirName("-")).toBe("-");
  });
});
