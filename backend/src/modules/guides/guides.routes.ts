import { Router } from 'express';
import { ApprovalStatus, RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authorizeRoles } from '../../middleware/role.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/appError.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';

const router = Router();

const upsertGuideProfileSchema = z.object({
  body: z.object({
    bio: z.string().trim().min(10),
    languages: z.array(z.string().trim().min(1)).min(1),
    experience: z.string().trim().min(2).max(255),
    serviceArea: z.string().trim().min(2).max(200),
    dailyRate: z.number().positive(),
    profileImage: z.string().trim().max(500).optional(),
  }),
});

// Public: List & paginate ONLY APPROVED local tour guides
router.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const { page, limit, skip } = parsePagination(req);

    const where = {
      approvalStatus: ApprovalStatus.APPROVED,
      ...(q
        ? {
            OR: [
              { serviceArea: { contains: q, mode: 'insensitive' as const } },
              { bio: { contains: q, mode: 'insensitive' as const } },
              { user: { fullName: { contains: q, mode: 'insensitive' as const } } },
            ],
          }
        : {}),
    };

    const [guides, total] = await Promise.all([
      prisma.guide.findMany({
        where,
        include: {
          user: { select: { userId: true, fullName: true } },
          tourPackages: { where: { status: ApprovalStatus.APPROVED } },
        },
        orderBy: { guideId: 'asc' },
        skip,
        take: limit,
      }),
      prisma.guide.count({ where }),
    ]);

    sendSuccess(
      res,
      guides,
      'Approved local tour guides retrieved',
      200,
      buildPaginationMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
});

// Guide: View own guide profile (even while PENDING approval)
router.get(
  '/me',
  authenticate,
  authorizeRoles(RoleName.GUIDE, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const profile = await prisma.guide.findUnique({
        where: { userId: req.user!.userId },
        include: {
          user: { select: { userId: true, fullName: true, email: true, phone: true } },
          tourPackages: { include: { destination: true }, orderBy: { createdAt: 'desc' } },
        },
      });

      sendSuccess(res, profile, 'Guide profile retrieved');
    } catch (error) {
      next(error);
    }
  }
);

// Guide: Create or update own guide profile (requires admin approval on creation)
router.put(
  '/me',
  authenticate,
  authorizeRoles(RoleName.GUIDE),
  validateRequest(upsertGuideProfileSchema),
  async (req, res, next) => {
    try {
      const { bio, languages, experience, serviceArea, dailyRate, profileImage } = req.body;

      const existing = await prisma.guide.findUnique({ where: { userId: req.user!.userId } });

      const profile = existing
        ? await prisma.guide.update({
            where: { userId: req.user!.userId },
            data: { bio, languages, experience, serviceArea, dailyRate, profileImage },
            include: { user: { select: { userId: true, fullName: true } } },
          })
        : await prisma.guide.create({
            data: {
              userId: req.user!.userId,
              bio,
              languages,
              experience,
              serviceArea,
              dailyRate,
              profileImage: profileImage ?? '/images/local-guide-tour.jpg',
              approvalStatus: ApprovalStatus.PENDING,
            },
            include: { user: { select: { userId: true, fullName: true } } },
          });

      sendSuccess(
        res,
        profile,
        existing
          ? 'Guide profile updated'
          : 'Guide profile created and submitted for administrator approval',
        existing ? 200 : 201
      );
    } catch (error) {
      next(error);
    }
  }
);

// Public: Get single approved guide
router.get('/:id', async (req, res, next) => {
  try {
    const guideId = Number(req.params.id);
    if (!Number.isInteger(guideId)) {
      throw new AppError('Invalid guide ID', 400);
    }

    const guide = await prisma.guide.findFirst({
      where: { guideId, approvalStatus: ApprovalStatus.APPROVED },
      include: {
        user: { select: { userId: true, fullName: true } },
        tourPackages: { where: { status: ApprovalStatus.APPROVED }, include: { destination: true } },
      },
    });

    if (!guide) {
      throw new AppError('Approved guide profile not found', 404);
    }

    sendSuccess(res, guide, 'Guide profile retrieved');
  } catch (error) {
    next(error);
  }
});

export default router;
