/** Only measurement fields survive parsing. Prompts, feedback and document bodies do not. */
export const EFFECTIVENESS_FIELDS = new Set([
  "Event",
  "Timestamp",
  "Stage",
  "Stage slug",
  "Workflow",
  "Unit",
  "Attempt Generation",
  "Recovered",
  "Revalidated",
  "Reviewer",
  "Iteration",
  "Verdict",
  "Artifact Fingerprint",
  "Request Fingerprint",
  "Source Fingerprint",
  "Request Source Fingerprint",
  "Unit Source Fingerprint",
  "Request Id",
  "Fire id",
  "Sensor ID",
  "Note",
  "Findings count",
  "Tokens In",
  "Tokens Out",
  "Cache Read",
  "Cache Write",
  "Cost USD",
  "By Model",
  "Tokens By Model",
  "Gate Scope",
  "Gate Stages",
  "Skipped Stages",
  "Target",
  "Unit Work",
  "Bolt slug",
  "Bolt names",
  "Failed Bolt",
  "Retry",
  "Upgrade",
  "Entries Merged",
  "Source Audit Hash",
  "Fork Boundary",
  "Fork Timestamp",
]);

export interface MeasurementEvent {
  event: string;
  timestamp: string;
  time: number;
  shard: string;
  position: number;
  fields: Record<string, string>;
}

/** A host receipt takes back earlier turns with the same id in this shard. */
function withdrawnTurnPositions(blocks: readonly string[]): Set<number> {
  const withdrawn = new Set<number>();
  if (!blocks.some((block) => block.includes("HOST_TURN") && block.includes("**Message Id**")))
    return withdrawn;
  const takenBack = new Set<string>();
  for (let position = blocks.length - 1; position >= 0; position--) {
    const block = blocks[position] ?? "";
    const event = /^(?:- )?\*\*Event\*\*:([^\r\n]*)/m.exec(block)?.[1]?.trim();
    if (event !== "HOST_TURN" && event !== "HUMAN_TURN") continue;
    const id = /^(?:- )?\*\*Message Id\*\*:([^\r\n]*)/m.exec(block)?.[1]?.trim();
    if (id === undefined) continue;
    if (event === "HOST_TURN") takenBack.add(id);
    else if (takenBack.has(id)) withdrawn.add(position);
  }
  return withdrawn;
}

export function parseMeasurementBlocks(
  text: string,
  shard: string,
  allowedFields: ReadonlySet<string> = EFFECTIVENESS_FIELDS,
): {
  events: MeasurementEvent[];
  warnings: string[];
} {
  const events: MeasurementEvent[] = [];
  const warnings: string[] = [];
  const blocks = text.split(/^---\s*$/m).filter((part) => part.trim());
  const withdrawn = withdrawnTurnPositions(blocks);
  for (const [position, block] of blocks.entries()) {
    if (withdrawn.has(position)) continue;
    const fields: Record<string, string> = Object.create(null);
    let invalid = false;
    for (const match of block.matchAll(/^\*\*([^*\r\n]+)\*\*:[ \t]*([^\r\n]*)$/gm)) {
      const name = match[1] ?? "";
      if (name === "Message Id" || !allowedFields.has(name)) continue;
      const value = (match[2] ?? "").trim();
      if (Object.hasOwn(fields, name)) {
        if (fields[name] === value) continue;
        warnings.push(`conflicting audit field: ${shard} (${name})`);
        invalid = true;
        continue;
      }
      if (value.length > (name.includes("Model") ? 8192 : 512)) {
        invalid = true;
        continue;
      }
      fields[name] = value;
    }
    if (!fields.Event && !fields.Timestamp) continue;
    const time = Date.parse(fields.Timestamp ?? "");
    if (invalid || !fields.Event || !fields.Timestamp || !Number.isFinite(time)) {
      warnings.push(`malformed audit blocks ignored: ${shard}`);
      continue;
    }
    events.push({
      event: fields.Event,
      timestamp: fields.Timestamp,
      time,
      shard,
      position,
      fields,
    });
  }
  return { events, warnings: [...new Set(warnings)] };
}

/** Timing deliberately does not expose review, usage, prompt or feedback data. */
export const TIMING_FIELDS = new Set([
  "Event",
  "Timestamp",
  "Stage",
  "Stage slug",
  "Workflow",
  "Unit",
  "Attempt Generation",
  "Run floor",
  "Gate Scope",
  "Gate Stages",
  "Skipped Stages",
  "Checkpoint",
  "Recovered",
  "Revalidated",
  "Session",
  "Target",
  "Unit Work",
  "Bolt slug",
  "Bolt names",
  // SWARM_UNIT_CONVERGED names its Unit here, not in `Unit`.
  "Unit name",
  // CONSTRUCTION_POLICY_SET (v2.11.0): the policy a Run floor was stamped under.
  "Field",
  "Value",
  "Previous Value",
  "Construction Iteration",
  "Construction Checkpoints",
]);
