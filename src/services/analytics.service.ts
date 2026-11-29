import { AppDataSource } from '../data-source';
import { STAGES, BRANDS, STAGE_META, BRAND_META, type Brand, type Stage } from './crm';

/**
 * Analytics domain logic for the admin dashboard. Every metric is derived from a
 * single source table (`lead_rfqs`) with server-side PostgreSQL aggregation —
 * `date_trunc` time bucketing, `COUNT(*) FILTER (…)` brand splits, and window
 * functions (`SUM() OVER`, `LAG`, `FIRST_VALUE`) for cumulative velocity and
 * stage-over-stage conversion. Nothing is computed in JS that SQL can do; JS
 * only shapes typed rows for the view/chart layer.
 *
 * All queries are parameterized. The one value that cannot be bound — the
 * `date_trunc` field — is whitelisted against {@link GRANULARITIES} before use,
 * so no untrusted string ever reaches the SQL text (see .claude/rules/security.md).
 */

/** Time-bucket granularities accepted by the velocity endpoint. */
export const GRANULARITIES = ['day', 'week', 'month'] as const;
export type Granularity = (typeof GRANULARITIES)[number];

export function isGranularity(value: unknown): value is Granularity {
  return typeof value === 'string' && (GRANULARITIES as readonly string[]).includes(value);
}

/**
 * The linear conversion funnel is the ordered progression a lead makes toward a
 * win. `lost` is an *exit*, not a rung, so it is excluded from the ladder and
 * reported separately as churn. Rank drives the "reached at-or-beyond" counting.
 */
export const FUNNEL_STAGES = ['new', 'contacted', 'discovery', 'proposal', 'won'] as const;
export type FunnelStageKey = (typeof FUNNEL_STAGES)[number];

const usd0 = (n: number): string =>
  '$' + Math.round(n).toLocaleString('en-US', { maximumFractionDigits: 0 });

// ── Result shapes ──────────────────────────────────────────────────────────

export interface Kpis {
  totalLeads: number;
  wonLeads: number;
  lostLeads: number;
  openLeads: number;
  /** Won / (Won + Lost), as a 0–100 percentage; 0 when nothing is closed yet. */
  winRate: number;
  /** Sum of enterprise MRR + hiring MRR across every lead, in whole dollars. */
  pipelineValue: number;
}

export interface VelocityPoint {
  /** Bucket start as `YYYY-MM-DD` (stable, timezone-free label for the x-axis). */
  bucket: string;
  total: number;
  solutionbridge: number;
  clevcoders: number;
  /** Running total of `total` across all prior buckets (SUM() OVER window). */
  cumulative: number;
}

export interface BrandSplitRow {
  brand: string;
  label: string;
  accent: string;
  count: number;
  /** Recurring pipeline value attributed to the brand (enterprise + hiring MRR). */
  mrr: number;
  mrrLabel: string;
}

export interface SolutionDemandRow {
  source: string;
  label: string;
  accent: string;
  count: number;
  /** Rank by lead count (RANK() OVER); ties share a rank. */
  rank: number;
}

export interface FunnelStageRow {
  stage: FunnelStageKey;
  label: string;
  color: string;
  /** Leads currently at or beyond this stage (excludes lost). */
  total: number;
  solutionbridge: number;
  clevcoders: number;
  /** Percentage of the funnel top ('new') that reached this stage. */
  pctOfTop: number;
  /** Percentage of the immediately previous stage that advanced to this one. */
  pctOfPrev: number;
}

export interface AnalyticsDashboard {
  kpis: Kpis;
  velocity: VelocityPoint[];
  granularity: Granularity;
  rangeDays: number;
  brandSplit: BrandSplitRow[];
  solutionDemand: SolutionDemandRow[];
  funnel: FunnelStageRow[];
}

// Presentational lookups (kept out of SQL so labels/colors stay in one place).
const SOURCE_META: Record<string, { label: string; accent: string }> = {
  enterprise_wizard: { label: 'Enterprise Quote', accent: '#2a78d6' }, // blue
  hiring_calculator: { label: 'Hiring Squads', accent: '#1baf7a' }, // aqua
  build_estimator: { label: 'Build Estimator', accent: '#4a3aa7' }, // violet
  contact: { label: 'Contact / RFQ', accent: '#eda100' }, // yellow
};

/** Single-hue blue ordinal ramp for the funnel (validated light→dark, 5 steps). */
const FUNNEL_RAMP: Record<FunnelStageKey, string> = {
  new: '#86b6ef',
  contacted: '#3987e5',
  discovery: '#256abf',
  proposal: '#184f95',
  won: '#0d366b',
};

class AnalyticsService {
  private query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    return AppDataSource.query(sql, params) as Promise<T[]>;
  }

  /**
   * Headline counters. `COUNT(*) FILTER (WHERE …)` computes every bucket in a
   * single table scan; numeric sums are cast to float so pg returns numbers, not
   * strings. Note the `winRate` denominator excludes still-open leads.
   */
  async getKpis(): Promise<Kpis> {
    const [row] = await this.query<{
      total: number;
      won: number;
      lost: number;
      pipeline_value: number;
    }>(
      `SELECT
         COUNT(*)::int                                            AS total,
         COUNT(*) FILTER (WHERE status = 'won')::int              AS won,
         COUNT(*) FILTER (WHERE status = 'lost')::int             AS lost,
         (COALESCE(SUM(estimated_monthly_cost), 0)
            + COALESCE(SUM(monthly_budget), 0))::float            AS pipeline_value
       FROM lead_rfqs`
    );

    const total = row?.total ?? 0;
    const won = row?.won ?? 0;
    const lost = row?.lost ?? 0;
    const closed = won + lost;
    return {
      totalLeads: total,
      wonLeads: won,
      lostLeads: lost,
      openLeads: total - won - lost,
      winRate: closed === 0 ? 0 : Math.round((won / closed) * 1000) / 10,
      pipelineValue: Math.round(row?.pipeline_value ?? 0),
    };
  }

  /**
   * Lead velocity as a time series bucketed by `date_trunc`, split per brand via
   * FILTER, with a cumulative running total from a `SUM() OVER (ORDER BY …)`
   * window. `granularity` is whitelisted (never interpolated raw) and `days`
   * bounds the range with `make_interval`.
   */
  async getVelocity(granularity: Granularity, days: number): Promise<VelocityPoint[]> {
    // Defensive whitelist — the field of date_trunc cannot be a bound parameter,
    // so it must be proven safe before it is embedded in the SQL text.
    const field: Granularity = isGranularity(granularity) ? granularity : 'day';
    const windowDays = Number.isInteger(days) && days > 0 && days <= 3650 ? days : 90;

    // nosec:sql-injection — `field` is whitelisted to day|week|month by isGranularity()
    // above; it is never free-form user input, so this date_trunc() interpolation is safe.
    // (The day-window value IS bound as $1.)
    const rows = await this.query<{
      bucket: string;
      total: number;
      solutionbridge: number;
      clevcoders: number;
      cumulative: number;
    }>(
      `SELECT
         to_char(date_trunc('${field}', created_at), 'YYYY-MM-DD')            AS bucket,
         COUNT(*)::int                                                        AS total,
         COUNT(*) FILTER (WHERE brand = 'solutionbridge')::int                AS solutionbridge,
         COUNT(*) FILTER (WHERE brand = 'clevcoders')::int                    AS clevcoders,
         SUM(COUNT(*)) OVER (ORDER BY date_trunc('${field}', created_at))::int AS cumulative
       FROM lead_rfqs
       WHERE created_at >= now() - make_interval(days => $1::int)
       GROUP BY date_trunc('${field}', created_at)
       ORDER BY date_trunc('${field}', created_at)`,
      [windowDays]
    );
    return rows.map((r) => ({
      bucket: r.bucket,
      total: r.total,
      solutionbridge: r.solutionbridge,
      clevcoders: r.clevcoders,
      cumulative: r.cumulative,
    }));
  }

  /** Lead count and recurring value grouped by originating brand. */
  async getBrandSplit(): Promise<BrandSplitRow[]> {
    const rows = await this.query<{ brand: string; count: number; mrr: number }>(
      `SELECT
         COALESCE(brand, 'unbranded')                             AS brand,
         COUNT(*)::int                                            AS count,
         (COALESCE(SUM(estimated_monthly_cost), 0)
            + COALESCE(SUM(monthly_budget), 0))::float            AS mrr
       FROM lead_rfqs
       GROUP BY COALESCE(brand, 'unbranded')
       ORDER BY count DESC`
    );
    return rows.map((r) => {
      const meta = BRAND_META[r.brand as Brand];
      return {
        brand: r.brand,
        label: meta?.label ?? 'Unbranded',
        accent: meta?.accent ?? '#898781',
        count: r.count,
        mrr: Math.round(r.mrr),
        mrrLabel: usd0(r.mrr),
      };
    });
  }

  /**
   * Solution demand: how many leads each capture flow produced, ranked with a
   * `RANK() OVER (ORDER BY COUNT(*) DESC)` window. Null `lead_source` (plain
   * contact/RFQ) is folded into a `contact` bucket.
   */
  async getSolutionDemand(): Promise<SolutionDemandRow[]> {
    const rows = await this.query<{ source: string; count: number; rank: number }>(
      `SELECT
         COALESCE(lead_source, 'contact')                         AS source,
         COUNT(*)::int                                            AS count,
         RANK() OVER (ORDER BY COUNT(*) DESC)::int                AS rank
       FROM lead_rfqs
       GROUP BY COALESCE(lead_source, 'contact')
       ORDER BY count DESC`
    );
    return rows.map((r) => {
      const meta = SOURCE_META[r.source] ?? { label: r.source, accent: '#898781' };
      return { source: r.source, label: meta.label, accent: meta.accent, count: r.count, rank: r.rank };
    });
  }

  /**
   * Multi-brand conversion funnel. Because `lead_rfqs.status` records only the
   * *current* stage, a lead sitting at stage S is treated as having reached every
   * earlier stage — so each rung counts leads at-or-beyond it. `lost` is mapped
   * to rank 0 (below the ladder) and never counted. Two window functions turn the
   * raw rung counts into conversion percentages: `FIRST_VALUE` for pct-of-top and
   * `LAG` for the step-over-step drop-off.
   */
  async getConversionFunnel(): Promise<FunnelStageRow[]> {
    const rows = await this.query<{
      stage: FunnelStageKey;
      total: number;
      solutionbridge: number;
      clevcoders: number;
      pct_of_top: number | null;
      pct_of_prev: number | null;
    }>(
      `WITH stage_defs(stage, rnk) AS (
         VALUES ('new', 1), ('contacted', 2), ('discovery', 3), ('proposal', 4), ('won', 5)
       ),
       lead_ranks AS (
         SELECT
           brand,
           CASE status
             WHEN 'new' THEN 1 WHEN 'contacted' THEN 2 WHEN 'discovery' THEN 3
             WHEN 'proposal' THEN 4 WHEN 'won' THEN 5
             ELSE 0   -- 'lost' and any stray status sit below the funnel
           END AS rnk
         FROM lead_rfqs
       ),
       rungs AS (
         SELECT
           s.stage,
           s.rnk,
           COUNT(lr.*) FILTER (WHERE lr.rnk >= s.rnk)::int                                AS total,
           COUNT(lr.*) FILTER (WHERE lr.rnk >= s.rnk AND lr.brand = 'solutionbridge')::int AS solutionbridge,
           COUNT(lr.*) FILTER (WHERE lr.rnk >= s.rnk AND lr.brand = 'clevcoders')::int      AS clevcoders
         FROM stage_defs s
         CROSS JOIN lead_ranks lr
         GROUP BY s.stage, s.rnk
       )
       SELECT
         stage,
         total,
         solutionbridge,
         clevcoders,
         ROUND(100.0 * total
               / NULLIF(FIRST_VALUE(total) OVER (ORDER BY rnk), 0), 1)::float AS pct_of_top,
         ROUND(100.0 * total
               / NULLIF(LAG(total) OVER (ORDER BY rnk), 0), 1)::float         AS pct_of_prev
       FROM rungs
       ORDER BY rnk`
    );
    return rows.map((r) => ({
      stage: r.stage,
      label: STAGE_META[r.stage as Stage]?.label ?? r.stage,
      color: FUNNEL_RAMP[r.stage],
      total: r.total,
      solutionbridge: r.solutionbridge,
      clevcoders: r.clevcoders,
      pctOfTop: r.pct_of_top ?? 0,
      pctOfPrev: r.pct_of_prev ?? 100,
    }));
  }

  /** One round-trip's worth of dashboard data (each metric is its own query). */
  async getDashboard(granularity: Granularity, rangeDays: number): Promise<AnalyticsDashboard> {
    const field: Granularity = isGranularity(granularity) ? granularity : 'day';
    const days = Number.isInteger(rangeDays) && rangeDays > 0 && rangeDays <= 3650 ? rangeDays : 90;
    const [kpis, velocity, brandSplit, solutionDemand, funnel] = await Promise.all([
      this.getKpis(),
      this.getVelocity(field, days),
      this.getBrandSplit(),
      this.getSolutionDemand(),
      this.getConversionFunnel(),
    ]);
    return { kpis, velocity, granularity: field, rangeDays: days, brandSplit, solutionDemand, funnel };
  }
}

export const analyticsService = new AnalyticsService();
// Referenced to keep the shared stage/brand vocabularies in one import site.
export { STAGES, BRANDS };
