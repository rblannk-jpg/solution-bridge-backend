import { Request, Response, RequestHandler } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { cmsAdminService, type CmsResourceKey } from '../services/cms-admin.service';
import type {
  PageSectionParams,
} from './cms-admin.types';
import type { UpdatePageSectionDTO, UpdateSiteSettingsDTO } from '../dto/cms.dto';

export const getSettings = asyncHandler(async (_req: Request, res: Response) => {
  const settings = await cmsAdminService.getSettings();
  res.json({ success: true, data: settings });
});

export const updateSettings = asyncHandler(async (req: Request, res: Response) => {
  const updated = await cmsAdminService.updateSettings(req.body as UpdateSiteSettingsDTO);
  res.json({ success: true, data: updated });
});

export const listPages = asyncHandler(async (_req: Request, res: Response) => {
  const pages = await cmsAdminService.listPages();
  res.json({ success: true, data: pages });
});

export const updatePageSection = asyncHandler(async (req: Request, res: Response) => {
  const { pageSlug, sectionKey } = req.params as unknown as PageSectionParams;
  const updated = await cmsAdminService.updatePageSection(
    pageSlug,
    sectionKey,
    req.body as UpdatePageSectionDTO
  );
  res.json({ success: true, data: updated });
});

export function makeResourceHandlers(resource: CmsResourceKey): {
  list: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  remove: RequestHandler;
  reorder: RequestHandler;
} {
  return {
    list: asyncHandler(async (_req: Request, res: Response) => {
      const items = await cmsAdminService.listResource(resource);
      res.json({ success: true, data: items });
    }),
    create: asyncHandler(async (req: Request, res: Response) => {
      const created = await cmsAdminService.createResource(
        resource,
        req.body as Record<string, unknown>
      );
      res.status(201).json({ success: true, data: created });
    }),
    update: asyncHandler(async (req: Request, res: Response) => {
      const id = Number(req.params.id);
      const updated = await cmsAdminService.updateResource(
        resource,
        id,
        req.body as Record<string, unknown>
      );
      res.json({ success: true, data: updated });
    }),
    remove: asyncHandler(async (req: Request, res: Response) => {
      const id = Number(req.params.id);
      const result = await cmsAdminService.deleteResource(resource, id);
      res.json({ success: true, data: result });
    }),
    reorder: asyncHandler(async (req: Request, res: Response) => {
      const { ids } = req.body as { ids: number[] };
      const items = await cmsAdminService.reorderResource(resource, ids);
      res.json({ success: true, data: items });
    }),
  };
}

export const listNewsletterSubscribers = asyncHandler(async (_req: Request, res: Response) => {
  const subscribers = await cmsAdminService.listNewsletterSubscribers();
  res.json({ success: true, data: subscribers });
});

export const deleteNewsletterSubscriber = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const result = await cmsAdminService.deleteNewsletterSubscriber(id);
  res.json({ success: true, data: result });
});

export const exportNewsletterCsv = asyncHandler(async (_req: Request, res: Response) => {
  const csv = await cmsAdminService.exportNewsletterCsv();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="newsletter-subscribers.csv"');
  res.send(csv);
});
