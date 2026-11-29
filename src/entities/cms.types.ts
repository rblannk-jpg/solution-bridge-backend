/**
 * Strongly typed JSONB payload contracts shared between CMS TypeORM entities,
 * DTO validation schemas, and frontend hydration responses.
 */

export interface WorkingHoursSlot {
  label: string;
  time: string;
}

export interface WorkingHoursConfig {
  intro: string;
  slots: WorkingHoursSlot[];
}

export interface SocialLink {
  label: string;
  icon: string;
  href: string;
}

export interface NavItemChild {
  label: string;
  to: string;
}

export interface NavItemConfig {
  label: string;
  to: string;
  end?: boolean;
  children?: NavItemChild[];
}

export interface FooterServiceLink {
  label: string;
  to: string;
}

export interface CodeWindowToken {
  type: 'com' | 'key' | 'fn' | 'var' | 'str' | 'num' | 'plain';
  text: string;
}

export interface CodeWindowLine {
  tokens: CodeWindowToken[];
  showCaret?: boolean;
}

export interface CodeWindowConfig {
  filename: string;
  lines: CodeWindowLine[];
}

export interface CtaLinkConfig {
  label: string;
  to: string;
  icon?: string;
}

export interface ServiceChipConfig {
  icon: string;
  name: string;
}

export type PageSectionExtra = Record<string, unknown>;
