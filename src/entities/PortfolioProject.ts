import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

/**
 * Portfolio item rendered in Home "Featured Work" and the Projects page.
 */
@Entity({ name: 'portfolio_projects' })
export class PortfolioProject {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 200 })
  title!: string;

  @Column({ type: 'varchar', length: 100 })
  category!: string;

  @Index('idx_portfolio_projects_category_slug')
  @Column({ name: 'category_slug', type: 'varchar', length: 100 })
  categorySlug!: string;

  @Column({ type: 'text' })
  text!: string;

  @Column({ name: 'image_url', type: 'varchar', length: 500 })
  imageUrl!: string;

  @Column({ name: 'tags_json', type: 'jsonb', default: () => "'[]'" })
  tagsJson!: string[];

  @Column({ name: 'project_url', type: 'varchar', length: 500, nullable: true })
  projectUrl!: string | null;

  @Column({ name: 'show_on_home', type: 'boolean', default: true })
  showOnHome!: boolean;

  @Index('idx_portfolio_projects_sort_order')
  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
