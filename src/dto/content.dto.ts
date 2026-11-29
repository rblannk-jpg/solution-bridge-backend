import { z } from 'zod';

export const postsQuerySchema = z.object({
  category: z.string().trim().min(1).max(120).optional().default('all'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(6),
});

export type PostsQueryDTO = z.infer<typeof postsQuerySchema>;

export const postIdOrSlugParamSchema = z.object({
  idOrSlug: z.string().trim().min(1).max(200),
});

export type PostIdOrSlugParamDTO = z.infer<typeof postIdOrSlugParamSchema>;
