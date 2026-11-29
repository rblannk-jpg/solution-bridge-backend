import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

/**
 * Pricing package displayed in the Home pricing section.
 */
@Entity({ name: 'pricing_plans' })
export class PricingPlan {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'varchar', length: 80 })
  price!: string;

  @Column({ type: 'varchar', length: 80 })
  period!: string;

  @Column({ type: 'text' })
  tagline!: string;

  @Column({ name: 'features_json', type: 'jsonb', default: () => "'[]'" })
  featuresJson!: string[];

  @Column({ type: 'boolean', default: false })
  popular!: boolean;

  @Column({ name: 'cta_text', type: 'varchar', length: 100 })
  ctaText!: string;

  @Column({ name: 'cta_link', type: 'varchar', length: 255, default: '/messageUs' })
  ctaLink!: string;

  @Index('idx_pricing_plans_sort_order')
  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
