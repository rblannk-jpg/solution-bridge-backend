import { Router } from 'express';
import { validate } from '../middleware/validate';
import {
  createTagSchema,
  updateTagSchema,
  idParamSchema,
  messageTagParamsSchema,
} from '../dto/tag.dto';
import {
  listTags,
  createTag,
  updateTag,
  deleteTag,
  addTagToMessage,
  removeTagFromMessage,
} from '../controllers/tag.controller';

const router = Router();

// ── Tag CRUD ──────────────────────────────────────────────
router.get('/tags', listTags);
router.post('/tags', validate(createTagSchema), createTag);
router.put('/tags/:id', validate(idParamSchema, 'params'), validate(updateTagSchema), updateTag);
router.delete('/tags/:id', validate(idParamSchema, 'params'), deleteTag);

// ── Assign / Remove tags on a message ─────────────────────
router.post(
  '/messages/:msgId/tags/:tagId',
  validate(messageTagParamsSchema, 'params'),
  addTagToMessage
);
router.delete(
  '/messages/:msgId/tags/:tagId',
  validate(messageTagParamsSchema, 'params'),
  removeTagFromMessage
);

export default router;
