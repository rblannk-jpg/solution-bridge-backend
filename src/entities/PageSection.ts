import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import type { CtaLinkConfig, PageSectionExtra } from './cms.types';

/**
 * Per-page hero, SEO metadata, section headings, visibility toggles, and
 * structured JSONB payloads (stats, industries, tech groups, process, etc.).
 */
@Entity({ name: 'page_sections' })
@Index('uq_page_sections_page_section', ['pageSlug', 'sectionKey'], { unique: true })
export class PageSection {
  @PrimaryGeneratedColumn()
  id!: number;

  @Index('idx_page_sections_page_slug')
  @Column({ name: 'page_slug', type: 'varchar', length: 80 })
  pageSlug!: string;

  @Column({ name: 'section_key', type: 'varchar', length: 80 })
  sectionKey!: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  eyebrow!: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  title!: string | null;

  @Column({ type: 'text', nullable: true })
  subtitle!: string | null;

  @Column({ name: 'cta_primary', type: 'jsonb', nullable: true })
  ctaPrimary!: CtaLinkConfig | null;

  @Column({ name: 'cta_secondary', type: 'jsonb', nullable: true })
  ctaSecondary!: CtaLinkConfig | null;

  @Column({ name: 'seo_title', type: 'varchar', length: 200, nullable: true })
  seoTitle!: string | null;

  @Column({ name: 'seo_description', type: 'text', nullable: true })
  seoDescription!: string | null;

  @Column({ name: 'seo_path', type: 'varchar', length: 150, nullable: true })
  seoPath!: string | null;

  @Column({ name: 'extra_json', type: 'jsonb', nullable: true })
  extraJson!: PageSectionExtra | null;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @Column({ name: 'is_visible', type: 'boolean', default: true })
  isVisible!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
