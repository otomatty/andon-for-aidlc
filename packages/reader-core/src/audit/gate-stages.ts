export function gateStagesFromFields(
  fields: Readonly<Record<string, string>> | undefined,
  stage: string | null | undefined,
): string[] {
  const explicit = fields?.["Gate Stages"];
  return explicit
    ? explicit
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean)
    : stage
      ? [stage]
      : [];
}

/** aidlc-workflows v2.11.5 aidlc-record-core.ts `gateStagesReopened`. */
export function gateStagesReopened(
  fields: Readonly<Record<string, string>> | undefined,
  stage: string | null | undefined,
): string[] {
  const skipped = (fields?.["Skipped Stages"] ?? "").split(",").map((name) => name.trim());
  return gateStagesFromFields(fields, stage).filter((name) => !skipped.includes(name));
}
