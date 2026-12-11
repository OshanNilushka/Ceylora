import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authorizeRoles } from '../../middleware/role.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/appError.js';

const router = Router();

const createRoomSchema = z.object({
  body: z.object({
    hotelId: z.number().int().positive(),
    roomType: z.string().trim().min(2).max(100),
    capacity: z.number().int().min(1).max(20),
    pricePerNight: z.number().positive(),
    facilities: z.array(z.string().trim().min(1)).optional(),
    activeStatus: z.boolean().optional(),
  }),
});

const updateRoomSchema = z.object({
  body: z.object({
    roomType: z.string().trim().min(2).max(100).optional(),
    capacity: z.number().int().min(1).max(20).optional(),
    pricePerNight: z.number().positive().optional(),
    facilities: z.array(z.string().trim().min(1)).optional(),
    activeStatus: z.boolean().optional(),
  }),
});

// Hotel Owner: Add room ONLY to own hotel (FR-05 + record ownership)
router.post(
  '/',
  authenticate,
  authorizeRoles(RoleName.HOTEL_OWNER, RoleName.ADMIN),
  validateRequest(createRoomSchema),
  async (req, res, next) => {
    try {
      const { hotelId, roomType, capacity, pricePerNight, facilities, activeStatus } = req.body;

      const hotel = await prisma.hotel.findUnique({ where: { hotelId } });
      if (!hotel) {
        throw new AppError('Hotel not found', 404);
      }

      if (req.user!.role !== RoleName.ADMIN && hotel.ownerUserId !== req.user!.userId) {
        throw new AppError('Forbidden: You can add rooms only to your own hotels', 403);
      }

      const room = await prisma.room.create({
        data: {
          hotelId,
          roomType,
          capacity,
          pricePerNight,
          facilities: facilities ?? [],
          activeStatus: activeStatus ?? true,
        },
      });

      sendSuccess(res, room, 'Room listing created successfully', 201);
    } catch (error) {
      next(error);
    }
  }
);

// Hotel Owner: Update room price, facilities, or availability ONLY for own hotel
router.patch(
  '/:id',
  authenticate,
  authorizeRoles(RoleName.HOTEL_OWNER, RoleName.ADMIN),
  validateRequest(updateRoomSchema),
  async (req, res, next) => {
    try {
      const roomId = Number(req.params.id);
      if (!Number.isInteger(roomId)) {
        throw new AppError('Invalid room ID', 400);
      }

      const room = await prisma.room.findUnique({
        where: { roomId },
        include: { hotel: true },
      });
      if (!room) {
        throw new AppError('Room not found', 404);
      }

      if (req.user!.role !== RoleName.ADMIN && room.hotel.ownerUserId !== req.user!.userId) {
        throw new AppError('Forbidden: You can manage only rooms in your own hotels', 403);
      }

      const updated = await prisma.room.update({
        where: { roomId },
        data: req.body,
      });

      sendSuccess(res, updated, 'Room updated successfully');
    } catch (error) {
      next(error);
    }
  }
);

export default router;
