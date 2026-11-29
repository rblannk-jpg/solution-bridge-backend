/**
 * Transparent hiring-squad budget engine (authoritative).
 *
 * Mirrors web/app/hiring/hiring.data.ts. The server recomputes the monthly
 * budget on submit so a tampered client figure is never persisted. Keep in sync.
 *
 * Squads:
 *   squad_a — MVP Launch      (delivery pod)
 *   squad_b — Mobile Lead     (Flutter-led mobile pod)
 *   squad_c — Fractional CTO  (advisory)
 */

export type SquadId = 'squad_a' | 'squad_b' | 'squad_c';

export const SQUAD_LABELS: Record<SquadId, string> = {
  squad_a: 'Squad A — MVP Launch',
  squad_b: 'Squad B — Mobile Lead',
  squad_c: 'Squad C — Fractional CTO',
};

/** Monthly blended rates (USD). CTO is billed by day. */
const RATE = {
  lead: 14_000,
  fullStack: 9_000,
  designer: 3_750, // part-time
  qa: 3_250, // part-time
  mobileLead: 12_500,
  mobileEng: 9_500,
  backend: 9_000,
  ctoDay: 1_500,
  audit: 3_000,
  hiringSupport: 2_500,
};

/** Commitment term (months) → discount. */
const TERM_DISCOUNT: Record<number, number> = { 3: 0, 6: 0.05, 12: 0.1 };

export interface LineItem {
  role: string;
  qty: number;
  rate: number;
  person: boolean;
}

export interface HiringConfig {
  squad: SquadId;
  commitmentMonths?: number;
  engineers?: number;
  ctoDays?: number;
  includeDesigner?: boolean;
  includeQa?: boolean;
  includeBackend?: boolean;
  includeAudit?: boolean;
  includeHiringSupport?: boolean;
}

export interface HiringBudget {
  squad: SquadId;
  squadLabel: string;
  commitmentMonths: number;
  lineItems: LineItem[];
  headcount: number;
  monthlySubtotal: number;
  discountPct: number;
  monthlyTotal: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const round = (n: number) => Math.round(n);

export function computeHiringBudget(cfg: HiringConfig): HiringBudget {
  const items: LineItem[] = [];

  if (cfg.squad === 'squad_a') {
    items.push({ role: 'Tech / Product Lead', qty: 1, rate: RATE.lead, person: true });
    const eng = clamp(Math.floor(cfg.engineers ?? 2), 1, 4);
    items.push({ role: 'Full-Stack Engineer', qty: eng, rate: RATE.fullStack, person: true });
    if (cfg.includeDesigner ?? true)
      items.push({ role: 'Product Designer (part-time)', qty: 1, rate: RATE.designer, person: true });
    if (cfg.includeQa)
      items.push({ role: 'QA Engineer (part-time)', qty: 1, rate: RATE.qa, person: true });
  } else if (cfg.squad === 'squad_b') {
    items.push({ role: 'Mobile Lead (Flutter)', qty: 1, rate: RATE.mobileLead, person: true });
    const eng = clamp(Math.floor(cfg.engineers ?? 1), 1, 3);
    items.push({ role: 'Mobile Engineer', qty: eng, rate: RATE.mobileEng, person: true });
    if (cfg.includeBackend ?? true)
      items.push({ role: 'Backend Engineer', qty: 1, rate: RATE.backend, person: true });
    if (cfg.includeDesigner ?? true)
      items.push({ role: 'Product Designer (part-time)', qty: 1, rate: RATE.designer, person: true });
  } else {
    const days = [2, 4, 8].includes(cfg.ctoDays ?? 4) ? (cfg.ctoDays ?? 4) : 4;
    items.push({ role: `Fractional CTO (${days} days/mo)`, qty: 1, rate: days * RATE.ctoDay, person: true });
    if (cfg.includeAudit)
      items.push({ role: 'Architecture & Team Audit', qty: 1, rate: RATE.audit, person: false });
    if (cfg.includeHiringSupport)
      items.push({ role: 'Hiring & Interview Support', qty: 1, rate: RATE.hiringSupport, person: false });
  }

  const monthlySubtotal = items.reduce((s, i) => s + i.qty * i.rate, 0);
  const term = TERM_DISCOUNT[cfg.commitmentMonths ?? 3] != null ? (cfg.commitmentMonths ?? 3) : 3;
  const discountPct = TERM_DISCOUNT[term];
  const monthlyTotal = round(monthlySubtotal * (1 - discountPct));
  const headcount = items.filter((i) => i.person).reduce((s, i) => s + i.qty, 0);

  return {
    squad: cfg.squad,
    squadLabel: SQUAD_LABELS[cfg.squad],
    commitmentMonths: term,
    lineItems: items,
    headcount,
    monthlySubtotal,
    discountPct,
    monthlyTotal,
  };
}

/** One-line summary for the lead's requirements field. */
export function summarizeHiring(b: HiringBudget): string {
  const roles = b.lineItems.map((i) => `${i.role} ×${i.qty}`).join(', ');
  return `${b.squadLabel} — ${b.commitmentMonths}mo, ${b.headcount} people, $${b.monthlyTotal}/mo. Team: ${roles}.`;
}
