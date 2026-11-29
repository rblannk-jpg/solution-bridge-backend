import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { cmsService } from '../services/cms.service';
import type { PostIdOrSlugParamDTO, PostsQueryDTO } from '../dto/content.dto';

/**
 * GET /api/content/bootstrap — public site bootstrap payload for frontend hydration.
 */
export const getBootstrap = asyncHandler(async (_req: Request, res: Response) => {
  const data = await cmsService.getBootstrap();
  res.setHeader('Cache-Control', 'no-cache');
  res.json({ success: true, data });
});

/**
 * GET /api/content/posts — paginated, category-filterable published blog posts.
 */
export const listPosts = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as PostsQueryDTO;
  const data = await cmsService.listPosts(query);
  res.setHeader('Cache-Control', 'no-cache');
  res.json({ success: true, data });
});

/**
 * GET /api/content/posts/:idOrSlug — single published blog post + related articles.
 */
export const getPost = asyncHandler(async (req: Request, res: Response) => {
  const { idOrSlug } = req.params as unknown as PostIdOrSlugParamDTO;
  const data = await cmsService.getPostByIdOrSlug(idOrSlug);
  res.setHeader('Cache-Control', 'no-cache');
  res.json({ success: true, data });
});
