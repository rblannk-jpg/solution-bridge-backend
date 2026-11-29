import { Router } from 'express';
import { validate } from '../middleware/validate';
import { postIdOrSlugParamSchema, postsQuerySchema } from '../dto/content.dto';
import { getBootstrap, getPost, listPosts } from '../controllers/content.controller';

const router = Router();

// GET /api/content/bootstrap
router.get('/bootstrap', getBootstrap);

// GET /api/content/posts?category=all&page=1&limit=6
router.get('/posts', validate(postsQuerySchema, 'query'), listPosts);

// GET /api/content/posts/:idOrSlug
router.get('/posts/:idOrSlug', validate(postIdOrSlugParamSchema, 'params'), getPost);

export default router;
