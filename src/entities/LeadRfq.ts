import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { bigintTransformer, numericTransformer } from './transformers';

/**
 * A lead / request-for-quote captured from the public site. Maps to the
 * `lead_rfqs` table provisioned by InitialPostgresSchema. Column names are
 * mapped explicitly to snake_case per .claude/rules/code-style.md.
 */
@Entity({ name: 'lead_rfqs' })
export class LeadRfq {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'company_name', type: 'varchar', length: 200, nullable: true })
  companyName!: string | null;

  @Column({ name: 'contact_name', type: 'varchar', length: 150, nullable: true })
  contactName!: string | null;

  @Index('idx_lead_rfqs_email')
  @Column({ type: 'varchar', length: 255 })
  email!: string;

  @Column({ name: 'phone_number', type: 'varchar', length: 50, nullable: true })
  phoneNumber!: string | null;

  @Column({ name: 'solution_id', type: 'bigint', nullable: true, transformer: bigintTransformer })
  solutionId!: number | null;

  @Column({ type: 'text', nullable: true })
  requirements!: string | null;

  @Column({ name: 'budget_range', type: 'varchar', length: 100, nullable: true })
  budgetRange!: string | null;

  @Index('idx_lead_rfqs_status')
  @Column({ type: 'varchar', length: 50, default: 'new' })
  status!: string;

  /**
   * Originating brand for the lead ('solutionbridge' | 'clevcoders'), captured
   * from the web app's active-brand cookie at submit time. Drives the CRM
   * board's multi-brand filter. Nullable for legacy/unbranded submissions.
   */
  @Index('idx_lead_rfqs_brand')
  @Column({ type: 'varchar', length: 30, nullable: true })
  brand!: string | null;

  // ── Enterprise-quote wizard fields ──────────────────────────────────────
  @Column({ name: 'active_users', type: 'int', nullable: true })
  activeUsers!: number | null;

  /** CSV of compliance standards, e.g. 'ISO_27001,FERPA'. */
  @Column({ name: 'compliance_standard', type: 'varchar', length: 100, nullable: true })
  complianceStandard!: string | null;

  @Index('idx_lead_rfqs_deployment_type')
  @Column({ name: 'deployment_type', type: 'varchar', length: 20, nullable: true })
  deploymentType!: string | null;

  @Column({ name: 'estimated_tier', type: 'varchar', length: 50, nullable: true })
  estimatedTier!: string | null;

  @Column({
    name: 'estimated_monthly_cost',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  estimatedMonthlyCost!: number | null;

  // ── Capture flow + build-estimator fields ───────────────────────────────
  @Index('idx_lead_rfqs_lead_source')
  @Column({ name: 'lead_source', type: 'varchar', length: 30, nullable: true })
  leadSource!: string | null;

  @Column({ name: 'tech_stack', type: 'varchar', length: 20, nullable: true })
  techStack!: string | null;

  /** CSV of module ids, e.g. 'auth,payments,ai_bot'. */
  @Column({ name: 'build_modules', type: 'varchar', length: 200, nullable: true })
  buildModules!: string | null;

  @Column({ name: 'estimated_sprints', type: 'int', nullable: true })
  estimatedSprints!: number | null;

  @Column({ name: 'estimated_weeks', type: 'int', nullable: true })
  estimatedWeeks!: number | null;

  @Column({
    name: 'estimated_cost_low',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  estimatedCostLow!: number | null;

  @Column({
    name: 'estimated_cost_high',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  estimatedCostHigh!: number | null;

  // ── Hiring-squad fields ─────────────────────────────────────────────────
  @Index('idx_lead_rfqs_squad')
  @Column({ name: 'squad', type: 'varchar', length: 30, nullable: true })
  squad!: string | null;

  @Column({ name: 'squad_headcount', type: 'int', nullable: true })
  squadHeadcount!: number | null;

  @Column({ name: 'commitment_months', type: 'int', nullable: true })
  commitmentMonths!: number | null;

  @Column({
    name: 'monthly_budget',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  monthlyBudget!: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
