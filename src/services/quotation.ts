import { LeadRfq } from '../entities/LeadRfq';
import { computeQuote, type ComplianceStandard, type DeploymentType } from './pricing';
import { computeBuildBreakdown, type StackId, type BuildModuleId } from './estimator';
import { computeHiringBudget, type SquadId } from './hiring';

/**
 * Turns a captured lead into a normalized, branded quotation document that the
 * quotation.ejs template renders and Puppeteer prints to PDF. Every figure is
 * re-derived from the authoritative pricing engines — the quote is internally
 * consistent (line items always sum to the subtotal) and clearly labelled as an
 * estimate.
 */

export type BrandId = 'solutionbridge' | 'clevcoders';

interface BrandProfile {
  name: string;
  accent: string;
  gradient: string;
  email: string;
  site: string;
  tagline: string;
  quotePrefix: string;
}

const BRAND_PROFILES: Record<BrandId, BrandProfile> = {
  solutionbridge: {
    name: 'Solution Bridge',
    accent: '#0056b3',
    gradient: '#2f8fe0',
    email: 'hello@solutionbridge.io',
    site: 'solutionbridge.io',
    tagline: 'Custom software, web & mobile apps, big data & AI.',
    quotePrefix: 'SB',
  },
  clevcoders: {
    name: 'ClevCoders',
    accent: '#6366f1',
    gradient: '#a855f7',
    email: 'hello@clevcoders.dev',
    site: 'clevcoders.dev',
    tagline: 'Clever code. Clever teams. Shipped.',
    quotePrefix: 'CC',
  },
};

export interface QuoteLine {
  description: string;
  detail?: string;
  qty: number;
  unitPrice: number;
  amount: number;
}

export interface Quotation {
  brandId: BrandId;
  brand: BrandProfile;
  quoteNumber: string;
  issueDate: string;
  validUntil: string;
  customer: { name: string; company: string; email: string; phone: string };
  period: 'per month' | 'one-time';
  currency: 'USD';
  isCustom: boolean;
  lines: QuoteLine[];
  subtotal: number;
  taxRate: number;
  taxLabel: string;
  taxAmount: number;
  total: number;
  notes: string[];
  terms: string[];
}

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

function taxRate(): number {
  const raw = Number(process.env.QUOTE_TAX_RATE);
  return Number.isFinite(raw) && raw >= 0 && raw < 1 ? raw : 0.05;
}

function fmtDate(d: Date): string {
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function csvToArray<T extends string>(csv: string | null): T[] {
  return csv ? (csv.split(',').filter(Boolean) as T[]) : [];
}

/** Build the priced line items for a lead, branching by capture flow. */
function buildLines(lead: LeadRfq): {
  lines: QuoteLine[];
  period: Quotation['period'];
  isCustom: boolean;
  notes: string[];
} {
  const notes: string[] = [];

  // ── Enterprise quote ────────────────────────────────────────────────────
  if (lead.activeUsers != null && lead.deploymentType != null) {
    const q = computeQuote({
      activeUsers: lead.activeUsers,
      deploymentType: lead.deploymentType as DeploymentType,
      complianceStandards: csvToArray<ComplianceStandard>(lead.complianceStandard),
    });
    if (q.custom || !q.breakdown) {
      notes.push('Enterprise+ tier — custom pricing is provided after a scoping call.');
      return { lines: [], period: 'per month', isCustom: true, notes };
    }
    const b = q.breakdown;
    const lines: QuoteLine[] = [
      {
        description: `${q.tierName} plan — base platform fee`,
        qty: 1,
        unitPrice: b.baseFee,
        amount: round2(b.baseFee),
      },
      {
        description: 'Active-user licensing',
        detail: `${lead.activeUsers.toLocaleString('en-US')} users × $${b.perUserRate}/user`,
        qty: lead.activeUsers,
        unitPrice: b.perUserRate,
        amount: round2(b.usersComponent),
      },
    ];
    const deploymentAdj = round2(b.subtotal * (b.deploymentMultiplier - 1) + b.deploymentSurcharge);
    if (deploymentAdj !== 0) {
      lines.push({
        description: `Deployment — ${lead.deploymentType}`,
        detail:
          lead.deploymentType === 'On-Premise'
            ? 'On-premise licensing & support premium'
            : 'Managed cloud hosting',
        qty: 1,
        unitPrice: deploymentAdj,
        amount: deploymentAdj,
      });
    }
    if (b.complianceUplift > 0) {
      const afterDeployment = b.subtotal * b.deploymentMultiplier + b.deploymentSurcharge;
      const complianceAmount = round2(afterDeployment * b.complianceUplift);
      const stds = csvToArray<ComplianceStandard>(lead.complianceStandard)
        .map((c) => (c === 'ISO_27001' ? 'ISO 27001' : c))
        .join(', ');
      lines.push({
        description: 'Compliance & certification uplift',
        detail: stds,
        qty: 1,
        unitPrice: complianceAmount,
        amount: complianceAmount,
      });
    }
    notes.push('Recurring subscription — figures shown are per month; annual = monthly × 12.');
    return { lines, period: 'per month', isCustom: false, notes };
  }

  // ── Build estimator ─────────────────────────────────────────────────────
  if (lead.techStack != null) {
    const b = computeBuildBreakdown(
      lead.techStack as StackId,
      csvToArray<BuildModuleId>(lead.buildModules)
    );
    const lines: QuoteLine[] = [
      {
        description: `${b.stackLabel} — engineering & delivery`,
        detail: `${b.totalSprints} sprints (${b.weeks} weeks) × $${b.ratePerSprint.toLocaleString('en-US')}/sprint`,
        qty: b.totalSprints,
        unitPrice: b.ratePerSprint,
        amount: round2(b.baseCost),
      },
    ];
    if (b.modules.length) {
      notes.push(`Included modules: ${b.modules.map((m) => m.label).join(', ')}.`);
    }
    notes.push(
      `Fixed-scope estimate; expected range $${b.costLow.toLocaleString('en-US')}–$${b.costHigh.toLocaleString('en-US')} depending on final requirements.`
    );
    return { lines, period: 'one-time', isCustom: false, notes };
  }

  // ── Hiring squad ────────────────────────────────────────────────────────
  if (lead.squad != null) {
    const h = computeHiringBudget({
      squad: lead.squad as SquadId,
      commitmentMonths: lead.commitmentMonths ?? undefined,
    });
    const lines: QuoteLine[] = h.lineItems.map((it) => ({
      description: it.role,
      detail: it.person ? 'Dedicated team member' : 'Service',
      qty: it.qty,
      unitPrice: it.rate,
      amount: round2(it.qty * it.rate),
    }));
    if (h.discountPct > 0) {
      const discount = round2(h.monthlyTotal - h.monthlySubtotal); // negative
      lines.push({
        description: `Commitment discount — ${h.commitmentMonths}-month term`,
        detail: `${Math.round(h.discountPct * 100)}% off`,
        qty: 1,
        unitPrice: discount,
        amount: discount,
      });
    }
    notes.push('Team composition is indicative; the final roster is confirmed during onboarding.');
    return { lines, period: 'per month', isCustom: false, notes };
  }

  // ── Unstructured contact / RFQ ──────────────────────────────────────────
  notes.push('Preliminary quotation — line items are finalized after a discovery call.');
  if (lead.budgetRange) notes.push(`Client-indicated budget: ${lead.budgetRange}.`);
  return {
    lines: [
      {
        description: 'Discovery & scoping engagement',
        detail: 'Requirements workshop and solution proposal',
        qty: 1,
        unitPrice: 0,
        amount: 0,
      },
    ],
    period: 'one-time',
    isCustom: true,
    notes,
  };
}

function buildTerms(brand: BrandProfile, period: Quotation['period'], lead: LeadRfq): string[] {
  const terms = [
    `This quotation is valid for 30 days from the issue date and is subject to a mutually signed statement of work.`,
    `All amounts are in USD and exclusive of third-party costs (hosting, payment gateways, messaging providers) unless explicitly itemized.`,
  ];
  if (period === 'per month') {
    const term = lead.commitmentMonths ? `${lead.commitmentMonths}-month minimum term` : 'monthly rolling term';
    terms.push(`Recurring fees are billed monthly in advance on a ${term}.`);
  } else {
    terms.push('Payment schedule: 50% on kickoff, 50% on delivery. Timeline assumes timely feedback and asset delivery.');
  }
  terms.push(`Questions? Contact us at ${brand.email}.`);
  return terms;
}

export function buildQuotation(lead: LeadRfq): Quotation {
  const brandId: BrandId = lead.brand === 'clevcoders' ? 'clevcoders' : 'solutionbridge';
  const brand = BRAND_PROFILES[brandId];

  const { lines, period, isCustom, notes } = buildLines(lead);
  const subtotal = round2(lines.reduce((s, l) => s + l.amount, 0));
  const rate = taxRate();
  const taxAmount = round2(Math.max(0, subtotal) * rate);
  const total = round2(subtotal + taxAmount);

  const now = new Date();
  const valid = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  return {
    brandId,
    brand,
    quoteNumber: `${brand.quotePrefix}-Q-${String(lead.id).padStart(5, '0')}`,
    issueDate: fmtDate(now),
    validUntil: fmtDate(valid),
    customer: {
      name: lead.contactName || '—',
      company: lead.companyName || '',
      email: lead.email,
      phone: lead.phoneNumber || '',
    },
    period,
    currency: 'USD',
    isCustom,
    lines,
    subtotal,
    taxRate: rate,
    taxLabel: `Tax (${round2(rate * 100)}%)`,
    taxAmount,
    total,
    notes,
    terms: buildTerms(brand, period, lead),
  };
}
