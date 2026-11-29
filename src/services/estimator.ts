/**
 * Build-estimator engine (authoritative).
 *
 * Mirrors the client model in web/app/estimator/estimator.data.ts. The server
 * recomputes sprints/cost/tier on submit so a tampered client estimate can never
 * be persisted. Keep the two in sync.
 */

export type StackId = 'web' | 'flutter' | 'fullstack';
export type BuildModuleId = 'auth' | 'payments' | 'websockets' | 'ai_bot';

interface StackDef {
  baseSprints: number;
  moduleFactor: number;
  ratePerSprint: number;
}

const STACKS: Record<StackId, StackDef> = {
  web: { baseSprints: 2, moduleFactor: 1.0, ratePerSprint: 12_000 },
  flutter: { baseSprints: 2.5, moduleFactor: 1.1, ratePerSprint: 13_000 },
  fullstack: { baseSprints: 3, moduleFactor: 1.35, ratePerSprint: 16_000 },
};

const MODULE_SPRINTS: Record<BuildModuleId, number> = {
  auth: 1.0,
  payments: 1.5,
  websockets: 1.5,
  ai_bot: 2.0,
};

export interface BuildEstimate {
  totalSprints: number;
  weeks: number;
  costLow: number;
  costHigh: number;
  tier: 'Launchpad' | 'Growth' | 'Scale';
}

const round1 = (n: number): number => Math.round(n * 10) / 10;
const roundTo = (n: number, step: number): number => Math.round(n / step) * step;

function tierFor(cost: number): BuildEstimate['tier'] {
  if (cost < 60_000) return 'Launchpad';
  if (cost < 150_000) return 'Growth';
  return 'Scale';
}

export const STACK_LABELS: Record<StackId, string> = {
  web: 'Web Application',
  flutter: 'Flutter Mobile App',
  fullstack: 'Full-Stack Platform',
};

export const BUILD_MODULE_LABELS: Record<BuildModuleId, string> = {
  auth: 'Authentication & Accounts',
  payments: 'Payments & Billing',
  websockets: 'Realtime / WebSockets',
  ai_bot: 'AI Assistant',
};

export interface BuildBreakdown extends BuildEstimate {
  stackLabel: string;
  ratePerSprint: number;
  devSprints: number;
  qaSprints: number;
  baseCost: number;
  modules: { id: BuildModuleId; label: string; sprints: number }[];
}

/**
 * Richer breakdown used to itemize a build engagement on a quotation PDF.
 * Re-derives the same sprint/cost figures as computeBuildEstimate.
 */
export function computeBuildBreakdown(stackId: StackId, moduleIds: BuildModuleId[]): BuildBreakdown {
  const stack = STACKS[stackId] ?? STACKS.web;
  const modules = moduleIds.map((id) => ({
    id,
    label: BUILD_MODULE_LABELS[id] ?? id,
    sprints: round1((MODULE_SPRINTS[id] ?? 0) * stack.moduleFactor),
  }));
  const moduleSprints = modules.reduce((sum, m) => sum + m.sprints, 0);
  const devSprints = round1(stack.baseSprints + moduleSprints);
  const qaSprints = Math.max(1, round1(devSprints * 0.2));
  const estimate = computeBuildEstimate(stackId, moduleIds);
  return {
    ...estimate,
    stackLabel: STACK_LABELS[stackId] ?? stackId,
    ratePerSprint: stack.ratePerSprint,
    devSprints,
    qaSprints,
    baseCost: estimate.totalSprints * stack.ratePerSprint,
    modules,
  };
}

export function computeBuildEstimate(stackId: StackId, moduleIds: BuildModuleId[]): BuildEstimate {
  const stack = STACKS[stackId] ?? STACKS.web;
  const moduleSprints = moduleIds.reduce(
    (sum, id) => sum + round1((MODULE_SPRINTS[id] ?? 0) * stack.moduleFactor),
    0
  );
  const devSprints = round1(stack.baseSprints + moduleSprints);
  const qaSprints = Math.max(1, round1(devSprints * 0.2));
  const totalSprints = Math.ceil(devSprints + qaSprints);
  const weeks = totalSprints * 2;

  const baseCost = totalSprints * stack.ratePerSprint;
  return {
    totalSprints,
    weeks,
    costLow: roundTo(baseCost * 0.9, 1_000),
    costHigh: roundTo(baseCost * 1.15, 1_000),
    tier: tierFor(baseCost),
  };
}
