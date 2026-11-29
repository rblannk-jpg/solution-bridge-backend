import fs from 'fs';
import path from 'path';
import { AppDataSource } from '../data-source';
import { MediaAsset } from '../entities/MediaAsset';
import { NotFoundError, ValidationError } from '../errors/AppError';

/**
 * Shared uploads directory under `backend/uploads/`. Resolves consistently
 * whether executed from `src/` (ts-node-dev) or `dist/` (compiled JS).
 */
export const UPLOADS_DIR = path.resolve(__dirname, '..', '..', 'uploads');

export const ALLOWED_IMAGE_MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'image/gif': '.gif',
};

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

export function ensureUploadsDir(): void {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function sanitizeFolder(raw?: string): string {
  const cleaned = (raw ?? 'general')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  return cleaned.slice(0, 80) || 'general';
}

export class MediaService {
  async listAssets(folder?: string): Promise<MediaAsset[]> {
    const repo = AppDataSource.getRepository(MediaAsset);
    if (folder && folder.trim()) {
      return repo.find({
        where: { folder: sanitizeFolder(folder) },
        order: { createdAt: 'DESC', id: 'DESC' },
      });
    }
    return repo.find({ order: { createdAt: 'DESC', id: 'DESC' } });
  }

  async recordUpload(
    file: Express.Multer.File,
    folder?: string
  ): Promise<MediaAsset> {
    if (!ALLOWED_IMAGE_MIME_TO_EXT[file.mimetype]) {
      throw new ValidationError('Unsupported image type', [
        { field: 'file', issue: 'Allowed formats: png, jpg, jpeg, webp, svg, gif' },
      ]);
    }

    const repo = AppDataSource.getRepository(MediaAsset);
    const safeName = path.basename(file.filename);
    const entity = repo.create({
      filename: safeName,
      originalName: path.basename(file.originalname).slice(0, 255) || safeName,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      url: `/uploads/${safeName}`,
      folder: sanitizeFolder(folder),
    });

    return repo.save(entity);
  }

  async deleteAsset(id: number): Promise<{ deletedId: number }> {
    const repo = AppDataSource.getRepository(MediaAsset);
    const asset = await repo.findOneBy({ id });
    if (!asset) {
      throw new NotFoundError('Media asset not found');
    }

    await repo.remove(asset);

    // Guard against path traversal even if DB rows were altered externally.
    const safeFilename = path.basename(asset.filename);
    const resolvedPath = path.resolve(UPLOADS_DIR, safeFilename);
    if (resolvedPath.startsWith(`${UPLOADS_DIR}${path.sep}`)) {
      try {
        await fs.promises.unlink(resolvedPath);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
          throw err;
        }
      }
    }

    return { deletedId: id };
  }
}

export const mediaService = new MediaService();
