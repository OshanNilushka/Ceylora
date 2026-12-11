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

// Public: List ONLY APPROVED reviews with optional ?serviceType=HOTEL|TOUR|GUIDE&serviceId=1
router.get('/', async (req, res, next) => {
  try {
    const rawType = typeof req.query.serviceType === 'string' ? req.query.serviceType.toUpperCase() : '';
    const rawServiceId = typeof req.query.serviceId === 'string' ? Number(req.query.serviceId) : NaN;

    const validServiceType =
      rawType === ServiceType.HOTEL || rawType === ServiceType.TOUR || rawType === ServiceType.GUIDE
        ? (rawType as ServiceType)
        : undefined;

    const reviews = await prisma.review.findMany({
      where: {
        moderationStatus: ModerationStatus.APPROVED,
        ...(validServiceType ? { serviceType: validServiceType } : {}),
        ...(Number.isInteger(rawServiceId) && rawServiceId > 0 ? { serviceId: rawServiceId } : {}),
      },
      include: { customer: { select: { userId: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });

    // Resolve service names in batch so frontend cards show the real hotel/tour/guide title
    const hotelIds = reviews.filter((r) => r.serviceType === ServiceType.HOTEL).map((r) => r.serviceId);
    const tourIds = reviews.filter((r) => r.serviceType === ServiceType.TOUR).map((r) => r.serviceId);
    const guideIds = reviews.filter((r) => r.serviceType === ServiceType.GUIDE).map((r) => r.serviceId);

    const [hotels, tours, guides] = await Promise.all([
      hotelIds.length
        ? prisma.hotel.findMany({
            where: { hotelId: { in: hotelIds } },
            select: { hotelId: true, name: true },
          })
        : Promise.resolve([]),
      tourIds.length
        ? prisma.tourPackage.findMany({
            where: { tourId: { in: tourIds } },
            select: { tourId: true, title: true },
          })
        : Promise.resolve([]),
      guideIds.length
        ? prisma.guide.findMany({
            where: { guideId: { in: guideIds } },
            include: { user: { select: { fullName: true } } },
          })
        : Promise.resolve([]),
    ]);

    const hotelMap = new Map(hotels.map((h) => [h.hotelId, h.name]));
    const tourMap = new Map(tours.map((t) => [t.tourId, t.title]));
    const guideMap = new Map(guides.map((g) => [g.guideId, `${g.user.fullName} · Local Guide`]));

    const enriched = reviews.map((r) => {
      let serviceName = 'Ceylora Experience';
      if (r.serviceType === ServiceType.HOTEL) {
        serviceName = hotelMap.get(r.serviceId) ?? 'Approved Hotel Stay';
      } else if (r.serviceType === ServiceType.TOUR) {
        serviceName = tourMap.get(r.serviceId) ?? 'Guided Tour Package';
      } else if (r.serviceType === ServiceType.GUIDE) {
        serviceName = guideMap.get(r.serviceId) ?? 'Verified Local Guide';
      }

      return {
        reviewId: r.reviewId,
        serviceType: r.serviceType,
        serviceId: r.serviceId,
        serviceName,
        bookingReference: r.bookingReference,
        rating: r.rating,
        comment: r.comment,
        authorName: r.customer.fullName,
        createdAt: r.createdAt,
      };
    });

    sendSuccess(res, enriched, 'Approved reviews retrieved');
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
