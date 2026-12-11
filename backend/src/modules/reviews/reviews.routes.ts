import { Router } from 'express';
import { BookingStatus, ModerationStatus, RoleName, ServiceType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authorizeRoles } from '../../middleware/role.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/appError.js';

const router = Router();

const createReviewSchema = z.object({
  body: z.object({
    bookingReference: z.string().trim().min(5).max(40),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(5).max(1500),
  }),
});

// Public: List ONLY APPROVED reviews
router.get('/', async (_req, res, next) => {
  try {
    const reviews = await prisma.review.findMany({
      where: { moderationStatus: ModerationStatus.APPROVED },
      include: { customer: { select: { userId: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, reviews, 'Approved reviews retrieved');
  } catch (error) {
    next(error);
  }
});

// Customer: Submit review ONLY for own COMPLETED booking (FR-11, prevents duplicates)
router.post(
  '/',
  authenticate,
  authorizeRoles(RoleName.CUSTOMER),
  validateRequest(createReviewSchema),
  async (req, res, next) => {
    try {
      const { bookingReference, rating, comment } = req.body;
      const customerId = req.user!.userId;

      const existingReview = await prisma.review.findUnique({ where: { bookingReference } });
      if (existingReview) {
        throw new AppError('You have already submitted a review for this booking', 409);
      }

      let serviceType: ServiceType | null = null;
      let serviceId: number | null = null;

      const hotelBooking = await prisma.hotelBooking.findUnique({
        where: { bookingReference },
        include: { room: true },
      });
      if (hotelBooking) {
        if (hotelBooking.customerId !== customerId) {
          throw new AppError('Forbidden: You can review only your own bookings', 403);
        }
        if (hotelBooking.status !== BookingStatus.COMPLETED) {
          throw new AppError('Reviews can only be submitted after a booking is completed', 400);
        }
        serviceType = ServiceType.HOTEL;
        serviceId = hotelBooking.room.hotelId;
      }

      if (!serviceType) {
        const tourBooking = await prisma.tourBooking.findUnique({ where: { bookingReference } });
        if (tourBooking) {
          if (tourBooking.customerId !== customerId) {
            throw new AppError('Forbidden: You can review only your own bookings', 403);
          }
          if (tourBooking.status !== BookingStatus.COMPLETED) {
            throw new AppError('Reviews can only be submitted after a booking is completed', 400);
          }
          serviceType = ServiceType.TOUR;
          serviceId = tourBooking.tourId;
        }
      }

      if (!serviceType) {
        const guideBooking = await prisma.guideBooking.findUnique({ where: { bookingReference } });
        if (guideBooking) {
          if (guideBooking.customerId !== customerId) {
            throw new AppError('Forbidden: You can review only your own bookings', 403);
          }
          if (guideBooking.status !== BookingStatus.COMPLETED) {
            throw new AppError('Reviews can only be submitted after a booking is completed', 400);
          }
          serviceType = ServiceType.GUIDE;
          serviceId = guideBooking.guideId;
        }
      }

      if (!serviceType || !serviceId) {
        throw new AppError('Eligible completed booking not found', 404);
      }

      const created = await prisma.review.create({
        data: {
          customerId,
          serviceType,
          serviceId,
          bookingReference,
          rating,
          comment,
          moderationStatus: ModerationStatus.PENDING,
        },
      });

      sendSuccess(res, created, 'Review submitted for administrator moderation', 201);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
