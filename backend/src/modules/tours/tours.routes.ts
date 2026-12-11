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

const createTourSchema = z.object({
  body: z.object({
    destinationId: z.number().int().positive(),
    title: z.string().trim().min(3).max(180),
    description: z.string().trim().min(10),
    duration: z.string().trim().min(2).max(80),
    price: z.number().positive(),
    capacity: z.number().int().min(1).max(50),
    meetingDetails: z.string().trim().max(300).optional(),
    imageUrl: z.string().trim().max(500).optional(),
  }),
});

const updateTourSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3).max(180).optional(),
    description: z.string().trim().min(10).optional(),
    duration: z.string().trim().min(2).max(80).optional(),
    price: z.number().positive().optional(),
    capacity: z.number().int().min(1).max(50).optional(),
    meetingDetails: z.string().trim().max(300).optional(),
    imageUrl: z.string().trim().max(500).nullable().optional(),
  }),
});

// Public: List & paginate ONLY APPROVED tour packages
router.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const { page, limit, skip } = parsePagination(req);

    const where = {
      status: ApprovalStatus.APPROVED,
      guide: { approvalStatus: ApprovalStatus.APPROVED },
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' as const } },
              { description: { contains: q, mode: 'insensitive' as const } },
              { destination: { name: { contains: q, mode: 'insensitive' as const } } },
              { destination: { district: { contains: q, mode: 'insensitive' as const } } },
            ],
          }
        : {}),
    };

    const [tours, total] = await Promise.all([
      prisma.tourPackage.findMany({
        where,
        include: {
          destination: { include: { images: true } },
          guide: { include: { user: { select: { userId: true, fullName: true } } } },
        },
        orderBy: { tourId: 'asc' },
        skip,
        take: limit,
      }),
      prisma.tourPackage.count({ where }),
    ]);

    sendSuccess(
      res,
      tours,
      'Approved tour packages retrieved',
      200,
      buildPaginationMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
});

// Guide: View ONLY own tour packages
router.get(
  '/mine',
  authenticate,
  authorizeRoles(RoleName.GUIDE, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const where =
        req.user!.role === RoleName.ADMIN ? {} : { guide: { userId: req.user!.userId } };

      const tours = await prisma.tourPackage.findMany({
        where,
        include: {
          destination: { include: { images: true } },
          guide: { include: { user: { select: { userId: true, fullName: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      });

      sendSuccess(res, tours, 'Guide tour packages retrieved');
    } catch (error) {
      next(error);
    }
  }
);

// Guide: Create tour package (requires guide profile; starts PENDING admin approval)
router.post(
  '/',
  authenticate,
  authorizeRoles(RoleName.GUIDE, RoleName.ADMIN),
  validateRequest(createTourSchema),
  async (req, res, next) => {
    try {
      const { destinationId, title, description, duration, price, capacity, meetingDetails, imageUrl } =
        req.body;

      let guide = await prisma.guide.findUnique({ where: { userId: req.user!.userId } });
      if (!guide) {
        // Auto-create a pending starter profile if newly registered guide publishes their first tour
        guide = await prisma.guide.create({
          data: {
            userId: req.user!.userId,
            bio: 'Certified Sri Lankan local tour guide.',
            languages: ['English', 'Sinhala'],
            experience: 'Licensed Local Guide',
            serviceArea: 'Sri Lanka',
            dailyRate: price,
            profileImage: '/images/local-guide-tour.jpg',
            approvalStatus: ApprovalStatus.PENDING,
          },
        });
      }

      const destination = await prisma.destination.findUnique({ where: { destinationId } });
      if (!destination) {
        throw new AppError('Selected destination does not exist', 404);
      }

      const tour = await prisma.tourPackage.create({
        data: {
          guideId: guide.guideId,
          destinationId,
          title,
          description,
          duration,
          price,
          capacity,
          meetingDetails: meetingDetails ?? null,
          imageUrl: imageUrl || null,
          status:
            req.user!.role === RoleName.ADMIN ? ApprovalStatus.APPROVED : ApprovalStatus.PENDING,
        },
        include: { destination: { include: { images: true } } },
      });

      sendSuccess(
        res,
        tour,
        tour.status === ApprovalStatus.PENDING
          ? 'Tour package created and submitted for administrator approval'
          : 'Tour package created',
        201
      );
    } catch (error) {
      next(error);
    }
  }
);

// Guide: Update ONLY own tour package
router.patch(
  '/:id',
  authenticate,
  authorizeRoles(RoleName.GUIDE, RoleName.ADMIN),
  validateRequest(updateTourSchema),
  async (req, res, next) => {
    try {
      const tourId = Number(req.params.id);
      if (!Number.isInteger(tourId)) {
        throw new AppError('Invalid tour ID', 400);
      }

      const tour = await prisma.tourPackage.findUnique({
        where: { tourId },
        include: { guide: true },
      });
      if (!tour) {
        throw new AppError('Tour package not found', 404);
      }

      if (req.user!.role !== RoleName.ADMIN && tour.guide.userId !== req.user!.userId) {
        throw new AppError('Forbidden: You can manage only your own tour packages', 403);
      }

      const updated = await prisma.tourPackage.update({
        where: { tourId },
        data: req.body,
        include: { destination: { include: { images: true } } },
      });

      sendSuccess(res, updated, 'Tour package updated');
    } catch (error) {
      next(error);
    }
  }
);

export default router;
