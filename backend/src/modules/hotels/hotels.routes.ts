import { Router } from 'express';
import { ApprovalStatus, RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authorizeRoles } from '../../middleware/role.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/appError.js';

const router = Router();

const createHotelSchema = z.object({
  body: z.object({
    destinationId: z.number().int().positive(),
    name: z.string().trim().min(2).max(150),
    description: z.string().trim().min(10),
    address: z.string().trim().min(4).max(300),
  }),
});

const updateHotelSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(150).optional(),
    description: z.string().trim().min(10).optional(),
    address: z.string().trim().min(4).max(300).optional(),
  }),
});

// Public: Search ONLY APPROVED hotels (Listing approval rule!)
router.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const district = typeof req.query.district === 'string' ? req.query.district.trim() : '';

    const hotels = await prisma.hotel.findMany({
      where: {
        approvalStatus: ApprovalStatus.APPROVED,
        ...(district
          ? {
              destination: {
                OR: [
                  { district: { contains: district, mode: 'insensitive' } },
                  { name: { contains: district, mode: 'insensitive' } },
                ],
              },
            }
          : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { address: { contains: q, mode: 'insensitive' } },
                { description: { contains: q, mode: 'insensitive' } },
                { destination: { name: { contains: q, mode: 'insensitive' } } },
                { destination: { district: { contains: q, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        destination: { include: { images: true } },
        rooms: { where: { activeStatus: true }, orderBy: { pricePerNight: 'asc' } },
      },
      orderBy: { hotelId: 'asc' },
    });

    sendSuccess(res, hotels, 'Approved hotels retrieved');
  } catch (error) {
    next(error);
  }
});

// Hotel Owner: View ONLY own hotels & rooms (including PENDING approval)
router.get(
  '/mine',
  authenticate,
  authorizeRoles(RoleName.HOTEL_OWNER, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const where =
        req.user!.role === RoleName.ADMIN ? {} : { ownerUserId: req.user!.userId };

      const hotels = await prisma.hotel.findMany({
        where,
        include: {
          destination: { include: { images: true } },
          rooms: { orderBy: { roomId: 'desc' } },
        },
        orderBy: { createdAt: 'desc' },
      });

      sendSuccess(res, hotels, 'Owner hotels retrieved');
    } catch (error) {
      next(error);
    }
  }
);

// Public: View active rooms for an APPROVED hotel
router.get('/:id/rooms', async (req, res, next) => {
  try {
    const hotelId = Number(req.params.id);
    if (!Number.isInteger(hotelId)) {
      throw new AppError('Invalid hotel ID', 400);
    }

    const hotel = await prisma.hotel.findFirst({
      where: { hotelId, approvalStatus: ApprovalStatus.APPROVED },
      include: {
        destination: { include: { images: true } },
        rooms: { where: { activeStatus: true }, orderBy: { pricePerNight: 'asc' } },
      },
    });

    if (!hotel) {
      throw new AppError('Approved hotel not found', 404);
    }

    sendSuccess(res, hotel, 'Hotel rooms retrieved');
  } catch (error) {
    next(error);
  }
});

// Hotel Owner: Create hotel listing (starts as PENDING admin approval!)
router.post(
  '/',
  authenticate,
  authorizeRoles(RoleName.HOTEL_OWNER, RoleName.ADMIN),
  validateRequest(createHotelSchema),
  async (req, res, next) => {
    try {
      const { destinationId, name, description, address } = req.body;

      const destination = await prisma.destination.findUnique({ where: { destinationId } });
      if (!destination) {
        throw new AppError('Selected destination does not exist', 404);
      }

      const hotel = await prisma.hotel.create({
        data: {
          ownerUserId: req.user!.userId,
          destinationId,
          name,
          description,
          address,
          approvalStatus:
            req.user!.role === RoleName.ADMIN ? ApprovalStatus.APPROVED : ApprovalStatus.PENDING,
        },
        include: { destination: true, rooms: true },
      });

      sendSuccess(
        res,
        hotel,
        hotel.approvalStatus === ApprovalStatus.PENDING
          ? 'Hotel listing created and submitted for administrator approval'
          : 'Hotel listing created',
        201
      );
    } catch (error) {
      next(error);
    }
  }
);

// Hotel Owner: Update ONLY own hotel (strict ownership enforcement)
router.patch(
  '/:id',
  authenticate,
  authorizeRoles(RoleName.HOTEL_OWNER, RoleName.ADMIN),
  validateRequest(updateHotelSchema),
  async (req, res, next) => {
    try {
      const hotelId = Number(req.params.id);
      if (!Number.isInteger(hotelId)) {
        throw new AppError('Invalid hotel ID', 400);
      }

      const existing = await prisma.hotel.findUnique({ where: { hotelId } });
      if (!existing) {
        throw new AppError('Hotel not found', 404);
      }

      if (req.user!.role !== RoleName.ADMIN && existing.ownerUserId !== req.user!.userId) {
        throw new AppError('Forbidden: You can manage only your own hotel listings', 403);
      }

      const updated = await prisma.hotel.update({
        where: { hotelId },
        data: req.body,
        include: { destination: true, rooms: true },
      });

      sendSuccess(res, updated, 'Hotel updated successfully');
    } catch (error) {
      next(error);
    }
  }
);

export default router;
