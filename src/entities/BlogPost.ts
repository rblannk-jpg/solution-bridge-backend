import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

/**
 * Blog / News article rendered on Home "Latest insights", `/news`, and `/news/:id`.
 */
@Entity({ name: 'blog_posts' })
export class BlogPost {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 200, unique: true })
  slug!: string;

  @Column({ type: 'varchar', length: 300 })
  title!: string;

  @Column({ type: 'text' })
  summary!: string;

  @Column({ name: 'content_html', type: 'text' })
  contentHtml!: string;

  @Column({ type: 'varchar', length: 120 })
  category!: string;

  @Index('idx_blog_posts_category_slug')
  @Column({ name: 'category_slug', type: 'varchar', length: 120 })
  categorySlug!: string;

  @Column({ name: 'tags_json', type: 'jsonb', default: () => "'[]'" })
  tagsJson!: string[];

  @Column({ name: 'display_date', type: 'varchar', length: 60 })
  displayDate!: string;

  @Column({ name: 'date_time_attr', type: 'varchar', length: 30 })
  dateTimeAttr!: string;

  @Column({ name: 'read_time', type: 'varchar', length: 40 })
  readTime!: string;

  @Column({ type: 'varchar', length: 150 })
  author!: string;

  @Column({ name: 'author_role', type: 'varchar', length: 150 })
  authorRole!: string;

  @Column({ name: 'image_url', type: 'varchar', length: 500 })
  imageUrl!: string;

  @Column({ type: 'varchar', length: 255 })
  gradient!: string;

  @Column({ type: 'varchar', length: 40 })
  icon!: string;

  @Index('idx_blog_posts_is_published')
  @Column({ name: 'is_published', type: 'boolean', default: true })
  isPublished!: boolean;

  @Index('idx_blog_posts_sort_order')
  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
