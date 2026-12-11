import { Router } from 'express';
import { PublishStatus, RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authorizeRoles } from '../../middleware/role.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/appError.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';

const router = Router();

const createDestinationSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(150),
    description: z.string().trim().min(10),
    district: z.string().trim().min(2).max(100),
    category: z.string().trim().min(2).max(80),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    status: z.nativeEnum(PublishStatus).optional(),
    imageUrl: z.string().trim().max(500).optional(),
    altText: z.string().trim().max(255).optional(),
  }),
});

const updateDestinationSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(150).optional(),
    description: z.string().trim().min(10).optional(),
    district: z.string().trim().min(2).max(100).optional(),
    category: z.string().trim().min(2).max(80).optional(),
    latitude: z.number().nullable().optional(),
    longitude: z.number().nullable().optional(),
    status: z.nativeEnum(PublishStatus).optional(),
  }),
});

// Public: Browse, search & paginate PUBLISHED destinations (FR-01, FR-02, Section 2.3)
router.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const district = typeof req.query.district === 'string' ? req.query.district.trim() : '';
    const { page, limit, skip } = parsePagination(req);

    const where = {
      status: PublishStatus.PUBLISHED,
      ...(category && category !== 'All' ? { category } : {}),
      ...(district ? { district: { contains: district, mode: 'insensitive' as const } } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' as const } },
              { district: { contains: q, mode: 'insensitive' as const } },
              { description: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [destinations, total] = await Promise.all([
      prisma.destination.findMany({
        where,
        include: { images: true },
        orderBy: { destinationId: 'asc' },
        skip,
        take: limit,
      }),
      prisma.destination.count({ where }),
    ]);

    sendSuccess(
      res,
      destinations,
      'Published destinations retrieved',
      200,
      buildPaginationMeta(total, page, limit)
    );
  } catch (error) {
    next(error);
  }
});

// Public: View single published destination with approved hotels & tours (FR-01)
router.get('/:id', async (req, res, next) => {
  try {
    const destinationId = Number(req.params.id);
    if (!Number.isInteger(destinationId)) {
      throw new AppError('Invalid destination ID', 400);
    }

    const destination = await prisma.destination.findFirst({
      where: { destinationId, status: PublishStatus.PUBLISHED },
      include: {
        images: true,
        hotels: {
          where: { approvalStatus: 'APPROVED' },
          include: { rooms: { where: { activeStatus: true }, orderBy: { pricePerNight: 'asc' } } },
        },
        tourPackages: {
          where: { status: 'APPROVED', guide: { approvalStatus: 'APPROVED' } },
          include: { guide: { include: { user: { select: { fullName: true } } } } },
        },
      },
    });

    if (!destination) {
      throw new AppError('Destination not found', 404);
    }

    sendSuccess(res, destination, 'Destination details retrieved');
  } catch (error) {
    next(error);
  }
});

// Admin only: Create destination (FR-12)
router.post(
  '/',
  authenticate,
  authorizeRoles(RoleName.ADMIN),
  validateRequest(createDestinationSchema),
  async (req, res, next) => {
    try {
      const { name, description, district, category, latitude, longitude, status, imageUrl, altText } =
        req.body;

      const created = await prisma.destination.create({
        data: {
          name,
          description,
          district,
          category,
          latitude,
          longitude,
          status: status ?? PublishStatus.PUBLISHED,
          ...(imageUrl
            ? {
                images: {
                  create: {
                    imageUrl,
                    altText: altText ?? name,
                  },
                },
              }
            : {}),
        },
        include: { images: true },
      });

      sendSuccess(res, created, 'Destination created successfully', 201);
    } catch (error) {
      next(error);
    }
  }
);

// Admin only: Update destination details or publish status (FR-12)
router.patch(
  '/:id',
  authenticate,
  authorizeRoles(RoleName.ADMIN),
  validateRequest(updateDestinationSchema),
  async (req, res, next) => {
    try {
      const destinationId = Number(req.params.id);
      if (!Number.isInteger(destinationId)) {
        throw new AppError('Invalid destination ID', 400);
      }

      const existing = await prisma.destination.findUnique({ where: { destinationId } });
      if (!existing) {
        throw new AppError('Destination not found', 404);
      }

      const updated = await prisma.destination.update({
        where: { destinationId },
        data: req.body,
        include: { images: true },
      });

      sendSuccess(res, updated, 'Destination updated successfully');
    } catch (error) {
      next(error);
    }
  }
);

// Admin only: Delete destination (prevents deleting destinations linked to active hotels/tours)
router.delete(
  '/:id',
  authenticate,
  authorizeRoles(RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const destinationId = Number(req.params.id);
      if (!Number.isInteger(destinationId)) {
        throw new AppError('Invalid destination ID', 400);
      }

      const existing = await prisma.destination.findUnique({
        where: { destinationId },
        include: { _count: { select: { hotels: true, tourPackages: true } } },
      });

      if (!existing) {
        throw new AppError('Destination not found', 404);
      }

      if (existing._count.hotels > 0 || existing._count.tourPackages > 0) {
        throw new AppError(
          'Cannot delete destination with linked hotels or tours. Archive it instead.',
          409
        );
      }

      await prisma.destination.delete({ where: { destinationId } });
      sendSuccess(res, { destinationId }, 'Destination deleted successfully');
    } catch (error) {
      next(error);
    }
  }
);

export default router;
