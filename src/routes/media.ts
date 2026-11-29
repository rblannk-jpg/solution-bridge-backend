import crypto from 'crypto';
import { Router } from 'express';
import multer from 'multer';
import {
  ALLOWED_IMAGE_MIME_TO_EXT,
  ensureUploadsDir,
  MAX_UPLOAD_BYTES,
  UPLOADS_DIR,
} from '../services/media.service';
import { ValidationError } from '../errors/AppError';
import { deleteMedia, listMedia, uploadMedia } from '../controllers/media.controller';

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureUploadsDir();
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_IMAGE_MIME_TO_EXT[file.mimetype] ?? '.bin';
    const random = crypto.randomBytes(8).toString('hex');
    cb(null, `${Date.now()}-${random}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TO_EXT[file.mimetype]) {
      return cb(
        new ValidationError('Unsupported image type', [
          { field: 'file', issue: 'Allowed formats: png, jpg, jpeg, webp, svg, gif' },
        ])
      );
    }
    cb(null, true);
  },
});

const router = Router();

// GET /admin/api/media
router.get('/', listMedia);

// POST /admin/api/media
router.post('/', upload.single('file'), uploadMedia);

// DELETE /admin/api/media/:id
router.delete('/:id', deleteMedia);

export default router;
