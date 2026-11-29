import { z } from 'zod';

const nullableUrlOrPath = z
  .string()
  .trim()
  .max(500)
  .nullable()
  .optional();

export const cmsIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const cmsReorderSchema = z.object({
  ids: z.array(z.coerce.number().int().positive()).min(1, 'At least one id is required'),
});

export const pageSectionParamsSchema = z.object({
  pageSlug: z.string().trim().min(1).max(80),
  sectionKey: z.string().trim().min(1).max(80),
});

const ctaLinkSchema = z
  .object({
    label: z.string().trim().min(1).max(120),
    to: z.string().trim().min(1).max(300),
    icon: z.string().trim().max(100).optional(),
  })
  .nullable()
  .optional();

const navChildSchema = z.object({
  label: z.string().trim().min(1).max(100),
  to: z.string().trim().min(1).max(300),
});

const codeWindowTokenSchema = z.object({
  type: z.enum(['com', 'key', 'fn', 'var', 'str', 'num', 'plain']),
  text: z.string().max(300),
});

export const updateSiteSettingsSchema = z.object({
  companyName: z.string().trim().min(1).max(150).optional(),
  legalName: z.string().trim().min(1).max(200).optional(),
  tagline: z.string().trim().min(1).max(300).optional(),
  email: z.string().trim().email().max(255).optional(),
  phone: z.string().trim().min(1).max(60).optional(),
  phoneHref: z.string().trim().min(1).max(80).optional(),
  whatsapp: z.string().trim().min(1).max(255).optional(),
  address: z.string().trim().min(1).max(300).optional(),
  addressShort: z.string().trim().min(1).max(150).optional(),
  website: z.string().trim().min(1).max(255).optional(),
  logoHeaderUrl: z.string().trim().min(1).max(500).optional(),
  logoFooterUrl: z.string().trim().min(1).max(500).optional(),
  footerAboutText: z.string().trim().min(1).max(2000).optional(),
  mapEmbedUrl: z.string().trim().min(1).max(2000).optional(),
  copyrightText: z.string().trim().min(1).max(300).optional(),
  workingHours: z
    .object({
      intro: z.string().trim().max(1000),
      slots: z.array(
        z.object({
          label: z.string().trim().min(1).max(120),
          time: z.string().trim().min(1).max(80),
        })
      ),
    })
    .optional(),
  socials: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(80),
        icon: z.string().trim().min(1).max(100),
        href: z.string().trim().min(1).max(500),
      })
    )
    .optional(),
  navItems: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(100),
        to: z.string().trim().min(1).max(300),
        end: z.boolean().optional(),
        children: z.array(navChildSchema).optional(),
      })
    )
    .optional(),
  footerServices: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(150),
        to: z.string().trim().min(1).max(300),
      })
    )
    .optional(),
  codeWindow: z
    .object({
      filename: z.string().trim().min(1).max(150),
      lines: z.array(
        z.object({
          tokens: z.array(codeWindowTokenSchema),
          showCaret: z.boolean().optional(),
        })
      ),
    })
    .optional(),
});

export const updatePageSectionSchema = z.object({
  eyebrow: z.string().trim().max(150).nullable().optional(),
  title: z.string().trim().max(300).nullable().optional(),
  subtitle: z.string().trim().max(4000).nullable().optional(),
  ctaPrimary: ctaLinkSchema,
  ctaSecondary: ctaLinkSchema,
  seoTitle: z.string().trim().max(200).nullable().optional(),
  seoDescription: z.string().trim().max(2000).nullable().optional(),
  seoPath: z.string().trim().max(150).nullable().optional(),
  extraJson: z.record(z.string(), z.unknown()).nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isVisible: z.boolean().optional(),
});

export const serviceCreateSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'),
  icon: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(200),
  shortText: z.string().trim().min(1).max(2000),
  fullText: z.string().trim().min(1).max(4000),
  includesJson: z.array(z.string().trim().min(1).max(300)).default([]),
  chipsJson: z
    .array(
      z.object({
        icon: z.string().trim().min(1).max(100),
        name: z.string().trim().min(1).max(80),
      })
    )
    .default([]),
  showOnHome: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional().default(true),
});
export const serviceUpdateSchema = serviceCreateSchema.partial();

export const projectCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100),
  categorySlug: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Category slug may only contain lowercase letters, numbers, and hyphens'),
  text: z.string().trim().min(1).max(2000),
  imageUrl: z.string().trim().min(1).max(500),
  tagsJson: z.array(z.string().trim().min(1).max(60)).default([]),
  projectUrl: nullableUrlOrPath,
  showOnHome: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional().default(true),
});
export const projectUpdateSchema = projectCreateSchema.partial();

export const teamCreateSchema = z.object({
  name: z.string().trim().min(1).max(150),
  role: z.string().trim().min(1).max(150),
  description: z.string().trim().min(1).max(2000),
  imageUrl: z.string().trim().min(1).max(500),
  facebookUrl: nullableUrlOrPath,
  twitterUrl: nullableUrlOrPath,
  linkedinUrl: nullableUrlOrPath,
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional().default(true),
});
export const teamUpdateSchema = teamCreateSchema.partial();

export const pricingCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  price: z.string().trim().min(1).max(80),
  period: z.string().trim().min(1).max(80),
  tagline: z.string().trim().min(1).max(1000),
  featuresJson: z.array(z.string().trim().min(1).max(300)).default([]),
  popular: z.boolean().optional().default(false),
  ctaText: z.string().trim().min(1).max(100),
  ctaLink: z.string().trim().min(1).max(255).optional().default('/messageUs'),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional().default(true),
});
export const pricingUpdateSchema = pricingCreateSchema.partial();

export const testimonialCreateSchema = z.object({
  name: z.string().trim().min(1).max(150),
  role: z.string().trim().min(1).max(150),
  avatarUrl: z.string().trim().min(1).max(500),
  quote: z.string().trim().min(1).max(2000),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional().default(true),
});
export const testimonialUpdateSchema = testimonialCreateSchema.partial();

export const faqCreateSchema = z.object({
  question: z.string().trim().min(1).max(300),
  answer: z.string().trim().min(1).max(4000),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional().default(true),
});
export const faqUpdateSchema = faqCreateSchema.partial();

export const clientCreateSchema = z.object({
  name: z.string().trim().min(1).max(150),
  imageUrl: z.string().trim().min(1).max(500),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional().default(true),
});
export const clientUpdateSchema = clientCreateSchema.partial();

export const blogCreateSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'),
  title: z.string().trim().min(1).max(300),
  summary: z.string().trim().min(1).max(2000),
  contentHtml: z.string().trim().min(1),
  category: z.string().trim().min(1).max(120),
  categorySlug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Category slug may only contain lowercase letters, numbers, and hyphens'),
  tagsJson: z.array(z.string().trim().min(1).max(80)).default([]),
  displayDate: z.string().trim().min(1).max(60),
  dateTimeAttr: z.string().trim().min(1).max(30),
  readTime: z.string().trim().min(1).max(40),
  author: z.string().trim().min(1).max(150),
  authorRole: z.string().trim().min(1).max(150),
  imageUrl: z.string().trim().min(1).max(500),
  gradient: z.string().trim().min(1).max(255),
  icon: z.string().trim().min(1).max(40),
  isPublished: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).optional(),
});
export const blogUpdateSchema = blogCreateSchema.partial();

export type UpdateSiteSettingsDTO = z.infer<typeof updateSiteSettingsSchema>;
export type UpdatePageSectionDTO = z.infer<typeof updatePageSectionSchema>;
