/**
 * Enterprise quote pricing engine (authoritative).
 *
 * The frontend wizard mirrors these rules for live preview (web/app/quote/pricing.ts),
 * but this module is the source of truth: the server always recomputes the tier
 * and cost on submit so a tampered client price can never be persisted.
 *
 * Monthly cost model:
 *   subtotal   = tier.baseFee + tier.perUser * activeUsers
 *   deployment = subtotal * deployment.multiplier + deployment.surcharge
 *   total      = deployment * (1 + Σ compliance uplift)
 */

export type DeploymentType = 'Cloud' | 'On-Premise';
export type ComplianceStandard = 'ISO_27001' | 'FERPA';

export interface PricingTier {
  key: string;
  name: string;
  /** Inclusive upper bound of active users; null = unbounded (custom). */
  maxUsers: number | null;
  baseFee: number;
  perUser: number;
  /** Custom tiers are "contact sales" — no automatic price. */
  custom?: boolean;
}

export const TIERS: PricingTier[] = [
  { key: 'starter', name: 'Starter', maxUsers: 500, baseFee: 99, perUser: 2.0 },
  { key: 'growth', name: 'Growth', maxUsers: 2_000, baseFee: 299, perUser: 1.5 },
  { key: 'business', name: 'Business', maxUsers: 10_000, baseFee: 799, perUser: 1.1 },
  { key: 'enterprise', name: 'Enterprise', maxUsers: 50_000, baseFee: 1_999, perUser: 0.8 },
  { key: 'enterprise_plus', name: 'Enterprise+', maxUsers: null, baseFee: 0, perUser: 0, custom: true },
];

export const DEPLOYMENT_OPTIONS: Record<
  DeploymentType,
  { multiplier: number; surcharge: number }
> = {
  Cloud: { multiplier: 1.0, surcharge: 0 },
  // On-prem carries a licensing/support premium.
  'On-Premise': { multiplier: 1.25, surcharge: 750 },
};

export const COMPLIANCE_UPLIFT: Record<ComplianceStandard, number> = {
  ISO_27001: 0.1,
  FERPA: 0.15,
};

export interface QuoteInput {
  activeUsers: number;
  deploymentType: DeploymentType;
  complianceStandards: ComplianceStandard[];
}

export interface Quote {
  tierKey: string;
  tierName: string;
  custom: boolean;
  currency: 'USD';
  monthlyCost: number | null;
  annualCost: number | null;
  breakdown: {
    baseFee: number;
    perUserRate: number;
    usersComponent: number;
    subtotal: number;
    deploymentMultiplier: number;
    deploymentSurcharge: number;
    complianceUplift: number;
  } | null;
}

export function resolveTier(activeUsers: number): PricingTier {
  return TIERS.find((t) => t.maxUsers !== null && activeUsers <= t.maxUsers) ?? TIERS[TIERS.length - 1];
}

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export function computeQuote(input: QuoteInput): Quote {
  const users = Math.max(0, Math.floor(input.activeUsers || 0));
  const tier = resolveTier(users);

  if (tier.custom) {
    return {
      tierKey: tier.key,
      tierName: tier.name,
      custom: true,
      currency: 'USD',
      monthlyCost: null,
      annualCost: null,
      breakdown: null,
    };
  }

  const deployment = DEPLOYMENT_OPTIONS[input.deploymentType] ?? DEPLOYMENT_OPTIONS.Cloud;
  const uplift = (input.complianceStandards ?? []).reduce(
    (sum, c) => sum + (COMPLIANCE_UPLIFT[c] ?? 0),
    0
  );

  const usersComponent = tier.perUser * users;
  const subtotal = tier.baseFee + usersComponent;
  const afterDeployment = subtotal * deployment.multiplier + deployment.surcharge;
  const monthly = round2(afterDeployment * (1 + uplift));

  return {
    tierKey: tier.key,
    tierName: tier.name,
    custom: false,
    currency: 'USD',
    monthlyCost: monthly,
    annualCost: round2(monthly * 12),
    breakdown: {
      baseFee: tier.baseFee,
      perUserRate: tier.perUser,
      usersComponent: round2(usersComponent),
      subtotal: round2(subtotal),
      deploymentMultiplier: deployment.multiplier,
      deploymentSurcharge: deployment.surcharge,
      complianceUplift: uplift,
    },
  };
}
