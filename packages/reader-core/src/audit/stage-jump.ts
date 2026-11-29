import type { AuditEvent } from "@andon/shared-types";
import { parseState } from "../parse/state.ts";
import { timeOf } from "./events.ts";

/** Construction stages the compiled stage graph runs `for_each: unit-of-work`. */
export const PER_UNIT_STAGES: ReadonlySet<string> = new Set([
  "functional-design",
  "nfr-requirements",
  "nfr-design",
  "infrastructure-design",
  "code-generation",
]);

/**
 * The stage-graph order a STAGE_JUMPED row is judged against. The engine reads
 * its compiled stage graph (aidlc-workflows v2.11.0 aidlc-lib.ts `stageIndex`);
 * the record's own Stage Progress section is written from that same graph and
 * lists every stage in graph order, so it is read here instead of choosing
 * between the stage graphs of several installed harnesses. A state file this
 * reader does not support, or one without Stage Progress rows, gives no order,
 * which upstream treats as a graph that cannot be read.
 */
export function stageOrderOf(stateText: string | null): readonly string[] | null {
  if (stateText === null) return null;
  const parsed = parseState(stateText);
  if (!("ok" in parsed)) return null;
  const order = parsed.value.stages.map((stage) => stage.slug);
  return order.length > 0 ? order : null;
}

/**
 * aidlc-workflows v2.11.5 aidlc-lib.ts `stageJumpReaches`: a jump normally
 * resets its Target and later stages. With a known graph, `Unit Work: kept`
 * preserves known per-Unit stages other than the Target itself.
 */
export function stageJumpReaches(
  target: string | undefined,
  slug: string,
  order: readonly string[] | null,
  unitWork: string | undefined,
): boolean {
  if (!target || target === slug || order === null) return true;
  const targetAt = order.indexOf(target);
  const at = order.indexOf(slug);
  if (unitWork === "kept" && at !== -1 && PER_UNIT_STAGES.has(slug)) return false;
  return targetAt === -1 || at === -1 || at >= targetAt;
}

/** From this instant onward, main entering the stage preserves its Unit attempts. */
export function firstKeptUnitJumpAt(
  events: readonly AuditEvent[],
  stage: string,
  order: readonly string[] | null,
): number {
  if (!PER_UNIT_STAGES.has(stage)) return Infinity;
  let first = Infinity;
  for (const event of events) {
    const unitWork = event.fields?.["Unit Work"];
    if (event.event !== "STAGE_JUMPED" || unitWork !== "kept") continue;
    const at = timeOf(event);
    if (at < first && !stageJumpReaches(event.fields?.Target, stage, order, unitWork)) first = at;
  }
  return first;
}
