import { Repository } from 'typeorm';
import { AppDataSource } from '../data-source';
import { LeadRfq } from '../entities/LeadRfq';

/**
 * CRM pipeline domain logic for the admin board. Leads move across six
 * server-owned stages; the board groups them by stage and can be scoped to a
 * single brand. Stage transitions are validated against {@link STAGES} so the
 * DB CHECK constraint (chk_lead_rfqs_status) is never violated.
 */

/** The six ordered pipeline stages rendered as board columns. */
export const STAGES = [
  'new',
  'contacted',
  'discovery',
  'proposal',
  'won',
  'lost',
] as const;

export type Stage = (typeof STAGES)[number];

/** Presentational metadata for each stage column. */
export const STAGE_META: Record<Stage, { label: string; accent: string; icon: string }> = {
  new: { label: 'New', accent: '#6366f1', icon: 'fa-inbox' },
  contacted: { label: 'Contacted', accent: '#0ea5e9', icon: 'fa-phone' },
  discovery: { label: 'Discovery', accent: '#f59e0b', icon: 'fa-magnifying-glass' },
  proposal: { label: 'Proposal', accent: '#8b5cf6', icon: 'fa-file-signature' },
  won: { label: 'Won', accent: '#10b981', icon: 'fa-trophy' },
  lost: { label: 'Lost', accent: '#94a3b8', icon: 'fa-ban' },
};

/** Brands available in the board's multi-brand filter. */
export const BRANDS = ['solutionbridge', 'clevcoders'] as const;
export type Brand = (typeof BRANDS)[number];

export const BRAND_META: Record<Brand, { label: string; accent: string }> = {
  solutionbridge: { label: 'Solution Bridge', accent: '#0056b3' },
  clevcoders: { label: 'ClevCoders', accent: '#6366f1' },
};

export function isStage(value: unknown): value is Stage {
  return typeof value === 'string' && (STAGES as readonly string[]).includes(value);
}

export function isBrand(value: unknown): value is Brand {
  return typeof value === 'string' && (BRANDS as readonly string[]).includes(value);
}

export interface BoardColumn {
  stage: Stage;
  label: string;
  accent: string;
  icon: string;
  leads: LeadRfq[];
}

class CrmService {
  private get repo(): Repository<LeadRfq> {
    return AppDataSource.getRepository(LeadRfq);
  }

  /**
   * Load every lead (optionally scoped to a brand) grouped into the six ordered
   * pipeline columns. A single indexed query feeds all columns; grouping is done
   * in memory to keep column ordering stable and empty columns present.
   */
  async getBoard(brand: Brand | null): Promise<{ columns: BoardColumn[]; total: number }> {
    const qb = this.repo.createQueryBuilder('l').orderBy('l.createdAt', 'DESC');
    if (brand) qb.andWhere('l.brand = :brand', { brand });
    const leads = await qb.getMany();

    const columns: BoardColumn[] = STAGES.map((stage) => ({
      stage,
      label: STAGE_META[stage].label,
      accent: STAGE_META[stage].accent,
      icon: STAGE_META[stage].icon,
      leads: [],
    }));
    const byStage = new Map<string, BoardColumn>(columns.map((c) => [c.stage, c]));

    for (const lead of leads) {
      // Any lead whose status somehow fell outside the six stages is bucketed
      // into "new" so it can never disappear from the board.
      const col = byStage.get(lead.status) ?? byStage.get('new')!;
      col.leads.push(lead);
    }

    return { columns, total: leads.length };
  }

  /** Fetch a single lead for the detail drawer (null when absent). */
  async getLead(id: number): Promise<LeadRfq | null> {
    if (!Number.isInteger(id) || id <= 0) return null;
    return this.repo.findOne({ where: { id } });
  }

  /**
   * Move a lead to a new pipeline stage. Returns the updated lead, or null when
   * the lead does not exist. The caller is responsible for validating `stage`
   * against {@link isStage} before invoking.
   */
  async updateStage(id: number, stage: Stage): Promise<LeadRfq | null> {
    const lead = await this.getLead(id);
    if (!lead) return null;
    lead.status = stage;
    return this.repo.save(lead);
  }
}

export const crmService = new CrmService();
