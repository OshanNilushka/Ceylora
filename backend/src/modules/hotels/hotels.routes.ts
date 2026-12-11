import { Router } from 'express';
import { ApprovalStatus, PublishStatus, RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authorizeRoles } from '../../middleware/role.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/appError.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';

const router = Router();

const DISTRICT_COORDS: Record<string, { lat: number; lng: number }> = {
  Colombo: { lat: 6.9271, lng: 79.8612 },
  Gampaha: { lat: 7.0873, lng: 80.0144 },
  Kalutara: { lat: 6.5854, lng: 79.9607 },
  Kandy: { lat: 7.2906, lng: 80.6337 },
  Matale: { lat: 7.4675, lng: 80.6234 },
  'Nuwara Eliya': { lat: 6.9497, lng: 80.7891 },
  Galle: { lat: 6.0535, lng: 80.221 },
  Matara: { lat: 5.9549, lng: 80.555 },
  Hambantota: { lat: 6.1429, lng: 81.1212 },
  Jaffna: { lat: 9.6615, lng: 80.0255 },
  Kilinochchi: { lat: 9.3803, lng: 80.377 },
  Mannar: { lat: 8.981, lng: 79.9044 },
  Vavuniya: { lat: 8.7542, lng: 80.4982 },
  Mullaitivu: { lat: 9.2671, lng: 80.8142 },
  Batticaloa: { lat: 7.731, lng: 81.6747 },
  Ampara: { lat: 7.2912, lng: 81.6724 },
  Trincomalee: { lat: 8.5874, lng: 81.2152 },
  Kurunegala: { lat: 7.4863, lng: 80.3623 },
  Puttalam: { lat: 8.0362, lng: 79.8283 },
  Anuradhapura: { lat: 8.3114, lng: 80.4037 },
  Polonnaruwa: { lat: 7.9403, lng: 81.0188 },
  Badulla: { lat: 6.9934, lng: 81.055 },
  Monaragala: { lat: 6.8728, lng: 81.3507 },
  Ratnapura: { lat: 6.6828, lng: 80.3992 },
  Kegalle: { lat: 7.2513, lng: 80.3464 },
};

const createHotelSchema = z.object({
  body: z
    .object({
      destinationId: z.number().int().positive().optional(),
      customLocation: z
        .object({
          name: z.string().trim().min(2).max(150),
          district: z.string().trim().min(2).max(100),
          category: z.string().trim().min(2).max(80).default('Cultural & Historical'),
        })
        .optional(),
      name: z.string().trim().min(2, 'Hotel name must be at least 2 characters').max(150),
      description: z.string().trim().min(10, 'Description must be at least 10 characters'),
      address: z.string().trim().min(4, 'Address must be at least 4 characters').max(300),
      imageUrl: z.string().trim().max(500).optional(),
      initialRoom: z
        .object({
          roomType: z.string().trim().min(2).max(100),
          capacity: z.number().int().min(1).max(20),
          pricePerNight: z.number().positive(),
          facilities: z.array(z.string().trim().min(1)).default([]),
        })
        .optional(),
    })
    .refine((data) => Boolean(data.destinationId || data.customLocation), {
      message: 'Please select an existing destination or enter a new city/location',
      path: ['destinationId'],
    }),
});

const updateHotelSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(150).optional(),
    description: z.string().trim().min(10).optional(),
    address: z.string().trim().min(4).max(300).optional(),
    imageUrl: z.string().trim().max(500).nullable().optional(),
  }),
});

// Public: Search & paginate ONLY APPROVED hotels (Listing approval rule + Section 2.3)
router.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const district = typeof req.query.district === 'string' ? req.query.district.trim() : '';
    const { page, limit, skip } = parsePagination(req);

    const where = {
      approvalStatus: ApprovalStatus.APPROVED,
      ...(district
        ? {
            destination: {
              OR: [
                { district: { contains: district, mode: 'insensitive' as const } },
                { name: { contains: district, mode: 'insensitive' as const } },
              ],
            },
          }
        : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' as const } },
              { address: { contains: q, mode: 'insensitive' as const } },
              { description: { contains: q, mode: 'insensitive' as const } },
              { destination: { name: { contains: q, mode: 'insensitive' as const } } },
              { destination: { district: { contains: q, mode: 'insensitive' as const } } },
            ],
          }
        : {}),
    };

    const [hotels, total] = await Promise.all([
      prisma.hotel.findMany({
        where,
        include: {
          destination: { include: { images: true } },
          rooms: { where: { activeStatus: true }, orderBy: { pricePerNight: 'asc' } },
        },
        orderBy: { hotelId: 'asc' },
        skip,
        take: limit,
      }),
      prisma.hotel.count({ where }),
    ]);

    sendSuccess(
      res,
      hotels,
      'Approved hotels retrieved',
      200,
      buildPaginationMeta(total, page, limit)
    );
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

// Hotel Owner: Create hotel listing (supports existing destination OR new custom city/location; starts PENDING admin approval)
router.post(
  '/',
  authenticate,
  authorizeRoles(RoleName.HOTEL_OWNER, RoleName.ADMIN),
  validateRequest(createHotelSchema),
  async (req, res, next) => {
    try {
      const { destinationId, customLocation, name, description, address, imageUrl, initialRoom } =
        req.body;

      let resolvedDestinationId = destinationId as number | undefined;

      if (resolvedDestinationId) {
        const destination = await prisma.destination.findUnique({
          where: { destinationId: resolvedDestinationId },
        });
        if (!destination) {
          throw new AppError('Selected destination does not exist', 404);
        }
      } else if (customLocation) {
        const existingDest = await prisma.destination.findFirst({
          where: {
            name: { equals: customLocation.name, mode: 'insensitive' },
            district: { equals: customLocation.district, mode: 'insensitive' },
          },
        });

        if (existingDest) {
          resolvedDestinationId = existingDest.destinationId;
        } else {
          const coords = DISTRICT_COORDS[customLocation.district];
          const createdDest = await prisma.destination.create({
            data: {
              name: customLocation.name,
              district: customLocation.district,
              category: customLocation.category || 'Cultural & Historical',
              description: `Discover stays, experiences, and hospitality in ${customLocation.name}, ${customLocation.district} District, Sri Lanka.`,
              latitude: coords?.lat ?? null,
              longitude: coords?.lng ?? null,
              status: PublishStatus.PUBLISHED,
              images: {
                create: {
                  imageUrl: imageUrl || '/images/boutique-hotel.jpg',
                  altText: `${customLocation.name}, ${customLocation.district}`,
                },
              },
            },
          });
          resolvedDestinationId = createdDest.destinationId;
        }
      }

      if (!resolvedDestinationId) {
        throw new AppError('Destination is required', 400);
      }

      const hotel = await prisma.hotel.create({
        data: {
          ownerUserId: req.user!.userId,
          destinationId: resolvedDestinationId,
          name,
          description,
          address,
          imageUrl: imageUrl || null,
          approvalStatus:
            req.user!.role === RoleName.ADMIN ? ApprovalStatus.APPROVED : ApprovalStatus.PENDING,
          ...(initialRoom
            ? {
                rooms: {
                  create: {
                    roomType: initialRoom.roomType,
                    capacity: initialRoom.capacity,
                    pricePerNight: initialRoom.pricePerNight,
                    facilities: initialRoom.facilities ?? [],
                    activeStatus: true,
                  },
                },
              }
            : {}),
        },
        include: { destination: { include: { images: true } }, rooms: true },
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
