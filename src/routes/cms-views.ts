import { Router, Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { cmsAdminService } from '../services/cms-admin.service';
import { mediaService } from '../services/media.service';

const router = Router();

// GET /admin/cms/settings
router.get(
  '/settings',
  asyncHandler(async (_req: Request, res: Response) => {
    const settings = await cmsAdminService.getSettings();
    res.render('cms-settings', { activeNav: 'cms-settings', settings });
  })
);

// GET /admin/cms/pages
router.get(
  '/pages',
  asyncHandler(async (_req: Request, res: Response) => {
    const pages = await cmsAdminService.listPages();
    res.render('cms-pages', { activeNav: 'cms-pages', pages });
  })
);

// GET /admin/cms/services
router.get(
  '/services',
  asyncHandler(async (_req: Request, res: Response) => {
    const services = await cmsAdminService.listResource('services');
    res.render('cms-services', { activeNav: 'cms-services', services });
  })
);

// GET /admin/cms/pricing-faqs
router.get(
  '/pricing-faqs',
  asyncHandler(async (_req: Request, res: Response) => {
    const [plans, faqs] = await Promise.all([
      cmsAdminService.listResource('pricing'),
      cmsAdminService.listResource('faqs'),
    ]);
    res.render('cms-pricing-faqs', { activeNav: 'cms-pricing-faqs', plans, faqs });
  })
);

// GET /admin/cms/portfolio
router.get(
  '/portfolio',
  asyncHandler(async (_req: Request, res: Response) => {
    const [projects, clients] = await Promise.all([
      cmsAdminService.listResource('projects'),
      cmsAdminService.listResource('clients'),
    ]);
    res.render('cms-portfolio', { activeNav: 'cms-portfolio', projects, clients });
  })
);

// GET /admin/cms/people
router.get(
  '/people',
  asyncHandler(async (_req: Request, res: Response) => {
    const [team, testimonials] = await Promise.all([
      cmsAdminService.listResource('team'),
      cmsAdminService.listResource('testimonials'),
    ]);
    res.render('cms-people', { activeNav: 'cms-people', team, testimonials });
  })
);

// GET /admin/cms/blog
router.get(
  '/blog',
  asyncHandler(async (_req: Request, res: Response) => {
    const posts = await cmsAdminService.listResource('blog');
    res.render('cms-blog', { activeNav: 'cms-blog', posts });
  })
);

// GET /admin/cms/newsletter
router.get(
  '/newsletter',
  asyncHandler(async (_req: Request, res: Response) => {
    const subscribers = await cmsAdminService.listNewsletterSubscribers();
    res.render('cms-newsletter', { activeNav: 'cms-newsletter', subscribers });
  })
);

// GET /admin/cms/services
router.get(
  '/services',
  asyncHandler(async (_req: Request, res: Response) => {
    const services = await cmsAdminService.listResource('services');
    res.render('cms-services', { activeNav: 'cms-services', services });
  })
);

// GET /admin/cms/pricing-faqs
router.get(
  '/pricing-faqs',
  asyncHandler(async (_req: Request, res: Response) => {
    const [plans, faqs] = await Promise.all([
      cmsAdminService.listResource('pricing'),
      cmsAdminService.listResource('faqs'),
    ]);
    res.render('cms-pricing-faqs', { activeNav: 'cms-pricing-faqs', plans, faqs });
  })
);

// GET /admin/cms/portfolio
router.get(
  '/portfolio',
  asyncHandler(async (_req: Request, res: Response) => {
    const [projects, clients] = await Promise.all([
      cmsAdminService.listResource('projects'),
      cmsAdminService.listResource('clients'),
    ]);
    res.render('cms-portfolio', { activeNav: 'cms-portfolio', projects, clients });
  })
);

// GET /admin/cms/people
router.get(
  '/people',
  asyncHandler(async (_req: Request, res: Response) => {
    const [team, testimonials] = await Promise.all([
      cmsAdminService.listResource('team'),
      cmsAdminService.listResource('testimonials'),
    ]);
    res.render('cms-people', { activeNav: 'cms-people', team, testimonials });
  })
);

// GET /admin/cms/blog
router.get(
  '/blog',
  asyncHandler(async (_req: Request, res: Response) => {
    const posts = await cmsAdminService.listResource('blog');
    res.render('cms-blog', { activeNav: 'cms-blog', posts });
  })
);

// GET /admin/cms/newsletter
router.get(
  '/newsletter',
  asyncHandler(async (_req: Request, res: Response) => {
    const subscribers = await cmsAdminService.listNewsletterSubscribers();
    res.render('cms-newsletter', { activeNav: 'cms-newsletter', subscribers });
  })
);

// GET /admin/cms/media
router.get(
  '/media',
  asyncHandler(async (_req: Request, res: Response) => {
    const assets = await mediaService.listAssets();
    res.render('cms-media', { activeNav: 'cms-media', assets });
  })
);

// GET /admin/cms/media
router.get(
  '/media',
  asyncHandler(async (_req: Request, res: Response) => {
    const assets = await mediaService.listAssets();
    res.render('cms-media', { activeNav: 'cms-media', assets });
  })
);

export default router;
