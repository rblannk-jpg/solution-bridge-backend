import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import type { ServiceChipConfig } from './cms.types';

/**
 * Service offering shown on the Home services grid and Services detail page.
 */
@Entity({ name: 'service_items' })
export class ServiceItem {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 120, unique: true })
  slug!: string;

  @Column({ type: 'varchar', length: 100 })
  icon!: string;

  @Column({ type: 'varchar', length: 200 })
  title!: string;

  @Column({ name: 'short_text', type: 'text' })
  shortText!: string;

  @Column({ name: 'full_text', type: 'text' })
  fullText!: string;

  @Column({ name: 'includes_json', type: 'jsonb', default: () => "'[]'" })
  includesJson!: string[];

  @Column({ name: 'chips_json', type: 'jsonb', default: () => "'[]'" })
  chipsJson!: ServiceChipConfig[];

  @Column({ name: 'show_on_home', type: 'boolean', default: true })
  showOnHome!: boolean;

  @Index('idx_service_items_sort_order')
  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
