import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { RoleName } from '@prisma/client';
import multer from 'multer';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authorizeRoles } from '../../middleware/role.middleware.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/appError.js';

export const UPLOADS_DIR = path.resolve(__dirname, '../../../uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_TO_EXT[file.mimetype] ?? '.jpg';
    const randomSuffix = crypto.randomBytes(6).toString('hex');
    cb(null, `ceylora-${Date.now()}-${randomSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const allowedExt = ALLOWED_MIME_TO_EXT[file.mimetype];
    const incomingExt = path.extname(file.originalname || '').toLowerCase();
    const validExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp']);

    if (!allowedExt || (incomingExt && !validExtensions.has(incomingExt))) {
      cb(new AppError('Only JPG, PNG, and WebP image files are allowed.', 400));
      return;
    }

    cb(null, true);
  },
});

const router = Router();

// Protected: Hotel Owners, Local Guides, and Admins can upload listing/profile images
router.post(
  '/image',
  authenticate,
  authorizeRoles(RoleName.HOTEL_OWNER, RoleName.GUIDE, RoleName.ADMIN),
  upload.single('image'),
  (req, res, next) => {
    try {
      if (!req.file) {
        throw new AppError('Please select an image file to upload (field name: "image").', 400);
      }

      const imageUrl = `/uploads/${req.file.filename}`;

      sendSuccess(
        res,
        {
          imageUrl,
          filename: req.file.filename,
          mimeType: req.file.mimetype,
          size: req.file.size,
        },
        'Image uploaded successfully',
        201
      );
    } catch (error) {
      next(error);
    }
  }
);

export default router;
