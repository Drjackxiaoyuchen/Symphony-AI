import rawHistory from "../data/clinvar-condition-history.json";

export type ConditionAction = [string, string | null, string];
export type ConditionStep = {
  from: string;
  to: string | null;
  dates: string[];
};
export type ConditionHistory = {
  submitted: string;
  status:
    | "unrecorded"
    | "replaced"
    | "retired"
    | "ambiguous"
    | "cycle"
    | "after-release"
    | "hop-limit";
  target: string | null;
  steps: ConditionStep[];
  asOf: string;
  ignoredFutureActions: number;
};
export const CONDITION_HISTORY: {
  source: typeof rawHistory.source;
  actions: ConditionAction[];
} = rawHistory as {
  source: typeof rawHistory.source;
  actions: ConditionAction[];
};

// A conservative graph of recorded identifier actions, never name similarity.
// Multiple distinct destinations are held even when one action is newer.
export function createConditionResolver(
  actions: ConditionAction[] = CONDITION_HISTORY.actions,
  asOf = CONDITION_HISTORY.source.asOf,
) {
  const byId = new Map<string, ConditionAction[]>();
  for (const a of actions) byId.set(a[0], [...(byId.get(a[0]) || []), a]);
  return (submitted: string): ConditionHistory => {
    const input = submitted.replace(/^MedGen:/, "");
    const steps: ConditionStep[] = [],
      seen = new Set<string>();
    let id = input,
      ignoredFutureActions = 0;
    const finish = (
      status: ConditionHistory["status"],
      target: string | null = null,
    ): ConditionHistory => ({
      submitted,
      status,
      target: target ? `MedGen:${target}` : null,
      steps,
      asOf,
      ignoredFutureActions,
    });
    for (let n = 0; n < 32; n++) {
      if (seen.has(id)) return finish("cycle");
      seen.add(id);
      const all = byId.get(id) || [];
      const effective = all.filter((a) => a[2] <= asOf);
      ignoredFutureActions += all.length - effective.length;
      if (!effective.length)
        return steps.length
          ? finish("replaced", id)
          : finish(all.length ? "after-release" : "unrecorded");
      const targets = [...new Set(effective.map((a) => a[1]))];
      const options = targets.map((to) => ({
        from: `MedGen:${id}`,
        to: to ? `MedGen:${to}` : null,
        dates: [
          ...new Set(effective.filter((a) => a[1] === to).map((a) => a[2])),
        ].sort(),
      }));
      steps.push(...options);
      if (targets.length !== 1) return finish("ambiguous");
      if (targets[0] === null) return finish("retired");
      id = targets[0];
    }
    return finish("hop-limit");
  };
}
export const resolveConditionHistory = createConditionResolver();
