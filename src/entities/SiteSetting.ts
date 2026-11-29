import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import type {
  CodeWindowConfig,
  FooterServiceLink,
  NavItemConfig,
  SocialLink,
  WorkingHoursConfig,
} from './cms.types';

/**
 * Singleton site-wide settings driving global branding, navigation, footer,
 * contact details, working hours, map embed, and hero code window.
 */
@Entity({ name: 'site_settings' })
export class SiteSetting {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'setting_key', type: 'varchar', length: 50, unique: true, default: 'default' })
  settingKey!: string;

  @Column({ name: 'company_name', type: 'varchar', length: 150 })
  companyName!: string;

  @Column({ name: 'legal_name', type: 'varchar', length: 200 })
  legalName!: string;

  @Column({ type: 'varchar', length: 300 })
  tagline!: string;

  @Column({ type: 'varchar', length: 255 })
  email!: string;

  @Column({ type: 'varchar', length: 60 })
  phone!: string;

  @Column({ name: 'phone_href', type: 'varchar', length: 80 })
  phoneHref!: string;

  @Column({ type: 'varchar', length: 255 })
  whatsapp!: string;

  @Column({ type: 'varchar', length: 300 })
  address!: string;

  @Column({ name: 'address_short', type: 'varchar', length: 150 })
  addressShort!: string;

  @Column({ type: 'varchar', length: 255 })
  website!: string;

  @Column({ name: 'logo_header_url', type: 'varchar', length: 500 })
  logoHeaderUrl!: string;

  @Column({ name: 'logo_footer_url', type: 'varchar', length: 500 })
  logoFooterUrl!: string;

  @Column({ name: 'footer_about_text', type: 'text' })
  footerAboutText!: string;

  @Column({ name: 'map_embed_url', type: 'text' })
  mapEmbedUrl!: string;

  @Column({ name: 'copyright_text', type: 'varchar', length: 300 })
  copyrightText!: string;

  @Column({ name: 'working_hours', type: 'jsonb', default: () => "'{}'" })
  workingHours!: WorkingHoursConfig;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  socials!: SocialLink[];

  @Column({ name: 'nav_items', type: 'jsonb', default: () => "'[]'" })
  navItems!: NavItemConfig[];

  @Column({ name: 'footer_services', type: 'jsonb', default: () => "'[]'" })
  footerServices!: FooterServiceLink[];

  @Column({ name: 'code_window', type: 'jsonb', default: () => "'{}'" })
  codeWindow!: CodeWindowConfig;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
