import { Repository } from 'typeorm';
import { AppDataSource } from '../data-source';
import { LeadRfq } from '../entities/LeadRfq';
import { RfqSubmitDTO } from '../dto/rfq.dto';
import { computeQuote, type Quote } from './pricing';
import { computeBuildEstimate, type BuildEstimate } from './estimator';
import { computeHiringBudget, summarizeHiring, type HiringBudget } from './hiring';

/**
 * Domain logic for the public lead / RFQ capture pipeline. `status` is
 * server-owned and starts at 'new'; `solution_id` FK is enforced by PostgreSQL.
 *
 * Two structured capture flows recompute their numbers server-side (never
 * trusted from the client) and persist them alongside the raw inputs:
 *   - Enterprise wizard  (activeUsers + deploymentType) → monthly quote
 *   - Build estimator    (techStack)                    → sprints + cost range
 */
class RfqService {
  private get repo(): Repository<LeadRfq> {
    return AppDataSource.getRepository(LeadRfq);
  }

  /** Persist a validated RFQ lead (with any server-computed estimate). */
  async createLead(
    dto: RfqSubmitDTO
  ): Promise<LeadRfq & { quote?: Quote; estimate?: BuildEstimate; hiring?: HiringBudget }> {
    const isEnterprise = dto.activeUsers != null && dto.deploymentType != null;
    const isEstimator = dto.techStack != null;
    const isHiring = dto.squad != null;

    const quote: Quote | null = isEnterprise
      ? computeQuote({
          activeUsers: dto.activeUsers as number,
          deploymentType: dto.deploymentType as 'Cloud' | 'On-Premise',
          complianceStandards: dto.complianceStandards ?? [],
        })
      : null;

    const estimate: BuildEstimate | null = isEstimator
      ? computeBuildEstimate(dto.techStack as 'web' | 'flutter' | 'fullstack', dto.buildModules ?? [])
      : null;

    const hiring: HiringBudget | null = isHiring
      ? computeHiringBudget({
          squad: dto.squad as 'squad_a' | 'squad_b' | 'squad_c',
          commitmentMonths: dto.commitmentMonths,
          engineers: dto.engineers,
          ctoDays: dto.ctoDays,
          includeDesigner: dto.includeDesigner,
          includeQa: dto.includeQa,
          includeBackend: dto.includeBackend,
          includeAudit: dto.includeAudit,
          includeHiringSupport: dto.includeHiringSupport,
        })
      : null;

    const leadSource = isEnterprise
      ? 'enterprise_wizard'
      : isEstimator
        ? 'build_estimator'
        : isHiring
          ? 'hiring_calculator'
          : null;

    const budgetRange = quote
      ? quote.custom
        ? `${quote.tierName} (custom pricing)`
        : `${quote.tierName} · $${quote.monthlyCost}/mo`
      : estimate
        ? `${estimate.tier} · $${estimate.costLow}-$${estimate.costHigh}`
        : hiring
          ? `${hiring.squadLabel} · $${hiring.monthlyTotal}/mo`
          : dto.budgetRange || null;

    const lead = this.repo.create({
      companyName: dto.companyName || null,
      contactName: dto.contactName || null,
      email: dto.email,
      phoneNumber: dto.phoneNumber || null,
      solutionId: dto.solutionId ?? null,
      requirements: dto.requirements || (hiring ? summarizeHiring(hiring) : null),
      budgetRange,
      status: 'new',
      brand: dto.brand ?? null,
      leadSource,
      // Enterprise-quote fields
      activeUsers: dto.activeUsers ?? null,
      complianceStandard: dto.complianceStandards?.length ? dto.complianceStandards.join(',') : null,
      deploymentType: dto.deploymentType ?? null,
      estimatedTier: quote?.tierName ?? estimate?.tier ?? null,
      estimatedMonthlyCost: quote?.monthlyCost ?? null,
      // Build-estimator fields
      techStack: isEstimator ? (dto.techStack as string) : null,
      buildModules: isEstimator ? (dto.buildModules ?? []).join(',') || null : null,
      estimatedSprints: estimate?.totalSprints ?? null,
      estimatedWeeks: estimate?.weeks ?? null,
      estimatedCostLow: estimate?.costLow ?? null,
      estimatedCostHigh: estimate?.costHigh ?? null,
      // Hiring-squad fields
      squad: hiring?.squad ?? null,
      squadHeadcount: hiring?.headcount ?? null,
      commitmentMonths: hiring?.commitmentMonths ?? null,
      monthlyBudget: hiring?.monthlyTotal ?? null,
    });

    const saved = await this.repo.save(lead);
    if (quote) return Object.assign(saved, { quote });
    if (estimate) return Object.assign(saved, { estimate });
    if (hiring) return Object.assign(saved, { hiring });
    return saved;
  }
}

export const rfqService = new RfqService();
