import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { mediaService } from '../services/media.service';
import { ValidationError } from '../errors/AppError';

/**
 * GET /admin/api/media — list uploaded media assets.
 */
export const listMedia = asyncHandler(async (req: Request, res: Response) => {
  const folder = typeof req.query.folder === 'string' ? req.query.folder : undefined;
  const assets = await mediaService.listAssets(folder);
  res.json({ success: true, data: assets });
});

/**
 * POST /admin/api/media — upload a single image file (max 5MB).
 */
export const uploadMedia = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) {
    throw new ValidationError('No image file uploaded', [
      { field: 'file', issue: 'A file field named "file" is required' },
    ]);
  }
  const folder = typeof req.body?.folder === 'string' ? req.body.folder : undefined;
  const asset = await mediaService.recordUpload(req.file, folder);
  res.status(201).json({
    success: true,
    data: {
      id: asset.id,
      url: asset.url,
      filename: asset.filename,
      originalName: asset.originalName,
      mimeType: asset.mimeType,
      sizeBytes: asset.sizeBytes,
      folder: asset.folder,
      createdAt: asset.createdAt,
    },
  });
});

/**
 * DELETE /admin/api/media/:id — delete media DB record and file on disk.
 */
export const deleteMedia = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError('Invalid media asset id', [
      { field: 'id', issue: 'id must be a positive integer' },
    ]);
  }
  const result = await mediaService.deleteAsset(id);
  res.json({ success: true, data: result });
});
