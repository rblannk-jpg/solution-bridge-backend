import { Router } from 'express';
import { ZodType } from 'zod';
import { validate } from '../middleware/validate';
import {
  blogCreateSchema,
  blogUpdateSchema,
  clientCreateSchema,
  clientUpdateSchema,
  cmsIdParamSchema,
  cmsReorderSchema,
  faqCreateSchema,
  faqUpdateSchema,
  pageSectionParamsSchema,
  pricingCreateSchema,
  pricingUpdateSchema,
  projectCreateSchema,
  projectUpdateSchema,
  serviceCreateSchema,
  serviceUpdateSchema,
  teamCreateSchema,
  teamUpdateSchema,
  testimonialCreateSchema,
  testimonialUpdateSchema,
  updatePageSectionSchema,
  updateSiteSettingsSchema,
} from '../dto/cms.dto';
import {
  deleteNewsletterSubscriber,
  exportNewsletterCsv,
  getSettings,
  listNewsletterSubscribers,
  listPages,
  makeResourceHandlers,
  updatePageSection,
  updateSettings,
} from '../controllers/cms-admin.controller';
import type { CmsResourceKey } from '../services/cms-admin.service';

const router = Router();

// ── Global site settings ──────────────────────────────────────────────────────
router.get('/settings', getSettings);
router.put('/settings', validate(updateSiteSettingsSchema), updateSettings);

// ── Pages & sections ──────────────────────────────────────────────────────────
router.get('/pages', listPages);
router.put(
  '/pages/:pageSlug/sections/:sectionKey',
  validate(pageSectionParamsSchema, 'params'),
  validate(updatePageSectionSchema),
  updatePageSection
);

// ── Ordered collection CRUD + reorder ─────────────────────────────────────────
const RESOURCE_SCHEMAS: {
  key: CmsResourceKey;
  create: ZodType<unknown>;
  update: ZodType<unknown>;
}[] = [
  { key: 'services', create: serviceCreateSchema, update: serviceUpdateSchema },
  { key: 'projects', create: projectCreateSchema, update: projectUpdateSchema },
  { key: 'team', create: teamCreateSchema, update: teamUpdateSchema },
  { key: 'pricing', create: pricingCreateSchema, update: pricingUpdateSchema },
  { key: 'testimonials', create: testimonialCreateSchema, update: testimonialUpdateSchema },
  { key: 'faqs', create: faqCreateSchema, update: faqUpdateSchema },
  { key: 'clients', create: clientCreateSchema, update: clientUpdateSchema },
  { key: 'blog', create: blogCreateSchema, update: blogUpdateSchema },
];

for (const { key, create, update } of RESOURCE_SCHEMAS) {
  const handlers = makeResourceHandlers(key);
  router.get(`/${key}`, handlers.list);
  router.post(`/${key}`, validate(create), handlers.create);
  router.patch(`/${key}/reorder`, validate(cmsReorderSchema), handlers.reorder);
  router.put(
    `/${key}/:id`,
    validate(cmsIdParamSchema, 'params'),
    validate(update),
    handlers.update
  );
  router.delete(`/${key}/:id`, validate(cmsIdParamSchema, 'params'), handlers.remove);
}

// ── Newsletter subscribers & CSV export ───────────────────────────────────────
router.get('/newsletter', listNewsletterSubscribers);
router.get('/newsletter.csv', exportNewsletterCsv);
router.delete(
  '/newsletter/:id',
  validate(cmsIdParamSchema, 'params'),
  deleteNewsletterSubscriber
);

export default router;
