import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { tagService } from '../services/tag.service';
import { CreateTagDTO, UpdateTagDTO } from '../dto/tag.dto';

// GET /admin/api/tags
export const listTags = asyncHandler(async (_req: Request, res: Response) => {
  const tags = await tagService.listTags();
  res.status(200).json({ success: true, data: tags });
});

// POST /admin/api/tags
export const createTag = asyncHandler(async (req: Request, res: Response) => {
  const tag = await tagService.createTag(req.body as CreateTagDTO);
  res.status(201).json({ success: true, data: tag });
});

// PUT /admin/api/tags/:id
export const updateTag = asyncHandler(async (req: Request, res: Response) => {
  const tag = await tagService.updateTag(Number(req.params.id), req.body as UpdateTagDTO);
  res.status(200).json({ success: true, data: tag });
});

// DELETE /admin/api/tags/:id
export const deleteTag = asyncHandler(async (req: Request, res: Response) => {
  await tagService.deleteTag(Number(req.params.id));
  res.status(200).json({ success: true, data: { message: 'Tag deleted' } });
});

// POST /admin/api/messages/:msgId/tags/:tagId
export const addTagToMessage = asyncHandler(async (req: Request, res: Response) => {
  await tagService.addTagToMessage(Number(req.params.msgId), Number(req.params.tagId));
  res.status(200).json({ success: true, data: { message: 'Tag added to message' } });
});

// DELETE /admin/api/messages/:msgId/tags/:tagId
export const removeTagFromMessage = asyncHandler(async (req: Request, res: Response) => {
  await tagService.removeTagFromMessage(Number(req.params.msgId), Number(req.params.tagId));
  res.status(200).json({ success: true, data: { message: 'Tag removed from message' } });
});
