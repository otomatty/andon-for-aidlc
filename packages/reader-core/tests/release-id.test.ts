import { describe, expect, it } from "vitest";
import {
  compareReleaseIds,
  harnessArgFor,
  harnessIdFromArg,
  isPreviewRelease,
  isReleaseId,
  parseReleaseId,
} from "@andon/shared-types";

const order = (left: string, right: string): number => {
  const a = parseReleaseId(left);
  const b = parseReleaseId(right);
  if (a === null || b === null) throw new Error(`not a release id: ${left} / ${right}`);
  return Math.sign(compareReleaseIds(a, b));
};

describe("release ids", () => {
  it("reads stable and preview ids the way upstream writes them", () => {
    expect(parseReleaseId("2.11.1")).toEqual({ major: 2, minor: 11, patch: 1, preview: null });
    expect(parseReleaseId("2.11.2-preview.20261020.3")).toEqual({
      major: 2,
      minor: 11,
      patch: 2,
      preview: { date: "20261020", build: 3 },
    });
    expect(isPreviewRelease("2.11.2-preview.20261020.3")).toBe(true);
    expect(isPreviewRelease("2.11.1")).toBe(false);
  });

  it.each(["v2.11.1", "2.11", "02.11.1", "2.11.1-rc.1", "2.11.2-preview.2026102.1", "2.11.2-preview.20261020.0", "latest"])(
    "refuses %s",
    (value) => {
      expect(isReleaseId(value)).toBe(false);
    },
  );

  it("refuses an id longer than upstream allows", () => {
    expect(isReleaseId(`${"9".repeat(80)}.0.0`)).toBe(false);
  });

  it("orders a stable release after its previews, and previews by date then counter", () => {
    expect(order("2.12.0", "2.11.1")).toBe(1);
    expect(order("2.11.2-preview.20261020.1", "2.11.1")).toBe(1);
    expect(order("2.11.2", "2.11.2-preview.20261020.1")).toBe(1);
    expect(order("2.11.2-preview.20261020.1", "2.11.2")).toBe(-1);
    expect(order("2.11.2-preview.20261021.1", "2.11.2-preview.20261020.9")).toBe(1);
    expect(order("2.11.2-preview.20261020.2", "2.11.2-preview.20261020.10")).toBe(-1);
    expect(order("2.11.1", "2.11.1")).toBe(0);
  });
});

describe("Kiro harness names in native CLI arguments", () => {
  it.each([
    ["unknown", "kiro", "kiro", "kiro-v2"],
    ["2.11.3", "kiro", "kiro", "kiro-v2"],
    ["2.11.4-preview.20261105.1", "kiro", "kiro", "kiro-v2"],
    ["2.11.4-preview.20261106.1", "kiro-v2", "kiro-ide", "kiro"],
    ["2.11.4", "kiro-v2", "kiro-ide", "kiro"],
    ["2.11.5", "kiro-v2", "kiro-ide", "kiro"],
  ])("uses the names understood by %s", (version, v2Arg, kiroId, kiroV2Id) => {
    expect(["kiro", "kiro-ide", "claude"].map((id) => harnessArgFor(id, version))).toEqual(
      [v2Arg, "kiro-ide", "claude"],
    );
    expect(
      ["kiro", "kiro-v2", "kiro-ide", "claude"].map((arg) => harnessIdFromArg(arg, version)),
    ).toEqual([kiroId, kiroV2Id, "kiro-ide", "claude"]);
  });
});
