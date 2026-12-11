import { Router } from 'express';
import { ApprovalStatus, BookingStatus, RoleName, ServiceType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authorizeRoles } from '../../middleware/role.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/appError.js';
import { generateBookingReference } from '../../utils/bookingRef.js';

const router = Router();

const hotelBookingSchema = z.object({
  body: z.object({
    roomId: z.number().int().positive(),
    checkIn: z.string().min(8),
    checkOut: z.string().min(8),
    guests: z.number().int().min(1).max(20),
  }),
});

const tourBookingSchema = z.object({
  body: z.object({
    tourId: z.number().int().positive(),
    tourDate: z.string().min(8),
    guestCount: z.number().int().min(1).max(30),
  }),
});

const guideBookingSchema = z.object({
  body: z.object({
    guideId: z.number().int().positive(),
    bookingDate: z.string().min(8),
    guestCount: z.number().int().min(1).max(20),
  }),
});

const providerStatusSchema = z.object({
  body: z.object({
    status: z.enum(['CONFIRMED', 'REJECTED', 'COMPLETED']),
    note: z.string().trim().max(300).optional(),
  }),
});

// ============================================================================
// Customer Booking Creation (FR-06, FR-07, FR-09)
// ============================================================================

router.post(
  '/hotel-bookings',
  authenticate,
  authorizeRoles(RoleName.CUSTOMER, RoleName.ADMIN),
  validateRequest(hotelBookingSchema),
  async (req, res, next) => {
    try {
      const { roomId, checkIn, checkOut, guests } = req.body;
      const checkInDate = new Date(checkIn);
      const checkOutDate = new Date(checkOut);

      if (Number.isNaN(checkInDate.getTime()) || Number.isNaN(checkOutDate.getTime())) {
        throw new AppError('Invalid check-in or check-out date', 400);
      }

      const nights = Math.round(
        (checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (nights < 1) {
        throw new AppError('Check-out date must be at least one night after check-in', 400);
      }

      const room = await prisma.room.findUnique({
        where: { roomId },
        include: { hotel: true },
      });

      if (!room || !room.activeStatus || room.hotel.approvalStatus !== ApprovalStatus.APPROVED) {
        throw new AppError('Selected room is not currently available for booking', 404);
      }

      if (guests > room.capacity) {
        throw new AppError(`This room supports up to ${room.capacity} guests`, 400);
      }

      // Check existing confirmed overlap before creating pending request
      const conflict = await prisma.hotelBooking.findFirst({
        where: {
          roomId,
          status: BookingStatus.CONFIRMED,
          checkIn: { lt: checkOutDate },
          checkOut: { gt: checkInDate },
        },
      });

      if (conflict) {
        throw new AppError(
          'This room already has a confirmed reservation overlapping your selected dates',
          409
        );
      }

      const totalAmount = Number(room.pricePerNight) * nights;
      const bookingReference = generateBookingReference('HTL');

      const created = await prisma.$transaction(async (tx) => {
        const booking = await tx.hotelBooking.create({
          data: {
            bookingReference,
            customerId: req.user!.userId,
            roomId,
            checkIn: checkInDate,
            checkOut: checkOutDate,
            guests,
            totalAmount,
            status: BookingStatus.PENDING,
          },
          include: {
            room: { include: { hotel: { include: { destination: true } } } },
          },
        });

        await tx.bookingStatusHistory.create({
          data: {
            bookingReference,
            serviceType: ServiceType.HOTEL,
            previousStatus: null,
            newStatus: BookingStatus.PENDING,
            changedByUserId: req.user!.userId,
            note: 'Customer submitted hotel booking request',
          },
        });

        return booking;
      });

      sendSuccess(res, created, 'Hotel booking request submitted (Pending hotel confirmation)', 201);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/tour-bookings',
  authenticate,
  authorizeRoles(RoleName.CUSTOMER, RoleName.ADMIN),
  validateRequest(tourBookingSchema),
  async (req, res, next) => {
    try {
      const { tourId, tourDate, guestCount } = req.body;
      const parsedDate = new Date(tourDate);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new AppError('Invalid tour date', 400);
      }

      const tour = await prisma.tourPackage.findUnique({
        where: { tourId },
        include: { guide: true },
      });

      if (
        !tour ||
        tour.status !== ApprovalStatus.APPROVED ||
        tour.guide.approvalStatus !== ApprovalStatus.APPROVED
      ) {
        throw new AppError('Selected tour package is not available for booking', 404);
      }

      if (guestCount > tour.capacity) {
        throw new AppError(`This tour supports a maximum of ${tour.capacity} guests`, 400);
      }

      // Check cumulative confirmed seats already booked for the same tour & date
      const confirmedAggregate = await prisma.tourBooking.aggregate({
        where: {
          tourId,
          tourDate: parsedDate,
          status: BookingStatus.CONFIRMED,
        },
        _sum: { guestCount: true },
      });

      const bookedSeats = confirmedAggregate._sum.guestCount ?? 0;
      const remainingSeats = tour.capacity - bookedSeats;
      if (guestCount > remainingSeats) {
        throw new AppError(
          remainingSeats <= 0
            ? `This tour is fully booked for ${tourDate}`
            : `Only ${remainingSeats} seat(s) remaining for this tour on ${tourDate} (capacity: ${tour.capacity})`,
          409
        );
      }

      const totalAmount = Number(tour.price) * guestCount;
      const bookingReference = generateBookingReference('TUR');

      const created = await prisma.$transaction(async (tx) => {
        const booking = await tx.tourBooking.create({
          data: {
            bookingReference,
            customerId: req.user!.userId,
            tourId,
            tourDate: parsedDate,
            guestCount,
            totalAmount,
            status: BookingStatus.PENDING,
          },
          include: { tour: true },
        });

        await tx.bookingStatusHistory.create({
          data: {
            bookingReference,
            serviceType: ServiceType.TOUR,
            previousStatus: null,
            newStatus: BookingStatus.PENDING,
            changedByUserId: req.user!.userId,
            note: 'Customer submitted tour booking request',
          },
        });

        return booking;
      });

      sendSuccess(res, created, 'Tour booking request submitted (Pending guide confirmation)', 201);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/guide-bookings',
  authenticate,
  authorizeRoles(RoleName.CUSTOMER, RoleName.ADMIN),
  validateRequest(guideBookingSchema),
  async (req, res, next) => {
    try {
      const { guideId, bookingDate, guestCount } = req.body;
      const parsedDate = new Date(bookingDate);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new AppError('Invalid booking date', 400);
      }

      const guide = await prisma.guide.findFirst({
        where: { guideId, approvalStatus: ApprovalStatus.APPROVED },
        include: { user: { select: { fullName: true } } },
      });

      if (!guide) {
        throw new AppError('Selected local guide is not available for booking', 404);
      }

      // Prevent booking a local guide who already has a confirmed booking on the same date
      const existingConfirmedGuideBooking = await prisma.guideBooking.findFirst({
        where: {
          guideId,
          bookingDate: parsedDate,
          status: BookingStatus.CONFIRMED,
        },
      });

      if (existingConfirmedGuideBooking) {
        throw new AppError(
          `This local guide is already booked and confirmed on ${bookingDate}`,
          409
        );
      }

      const bookingReference = generateBookingReference('GDE');

      const created = await prisma.$transaction(async (tx) => {
        const booking = await tx.guideBooking.create({
          data: {
            bookingReference,
            customerId: req.user!.userId,
            guideId,
            bookingDate: parsedDate,
            guestCount,
            quotedAmount: guide.dailyRate,
            status: BookingStatus.PENDING,
          },
        });

        await tx.bookingStatusHistory.create({
          data: {
            bookingReference,
            serviceType: ServiceType.GUIDE,
            previousStatus: null,
            newStatus: BookingStatus.PENDING,
            changedByUserId: req.user!.userId,
            note: 'Customer submitted local guide booking request',
          },
        });

        return booking;
      });

      sendSuccess(res, created, 'Guide booking request submitted (Pending guide confirmation)', 201);
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// Customer Own Booking History & Cancellation (FR-10, Strict Customer Access)
// ============================================================================

router.get(
  '/me/bookings',
  authenticate,
  authorizeRoles(RoleName.CUSTOMER, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const customerId = req.user!.userId;

      const [hotelBookings, tourBookings, guideBookings, myReviews] = await Promise.all([
        prisma.hotelBooking.findMany({
          where: { customerId },
          include: {
            room: {
              include: {
                hotel: { include: { destination: { include: { images: true } } } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.tourBooking.findMany({
          where: { customerId },
          include: {
            tour: { include: { destination: { include: { images: true } } } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.guideBooking.findMany({
          where: { customerId },
          include: {
            guide: { include: { user: { select: { fullName: true } } } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.review.findMany({
          where: { customerId },
          select: { bookingReference: true },
        }),
      ]);

      const reviewedRefs = new Set(myReviews.map((r) => r.bookingReference));

      const unified = [
        ...hotelBookings.map((b) => ({
          bookingReference: b.bookingReference,
          serviceType: ServiceType.HOTEL,
          serviceId: b.room.hotelId,
          title: `${b.room.hotel.name} · ${b.room.roomType}`,
          location: `${b.room.hotel.destination.name}, ${b.room.hotel.destination.district}`,
          startDate: b.checkIn,
          endDate: b.checkOut,
          guests: b.guests,
          totalAmount: Number(b.totalAmount),
          status: b.status,
          imageUrl:
            b.room.hotel.imageUrl ??
            b.room.hotel.destination.images[0]?.imageUrl ??
            '/images/boutique-hotel.jpg',
          reviewed: reviewedRefs.has(b.bookingReference),
          createdAt: b.createdAt,
        })),
        ...tourBookings.map((b) => ({
          bookingReference: b.bookingReference,
          serviceType: ServiceType.TOUR,
          serviceId: b.tourId,
          title: b.tour.title,
          location: `${b.tour.destination.name}, ${b.tour.destination.district}`,
          startDate: b.tourDate,
          endDate: null,
          guests: b.guestCount,
          totalAmount: Number(b.totalAmount),
          status: b.status,
          imageUrl: b.tour.imageUrl ?? b.tour.destination.images[0]?.imageUrl ?? '/images/sigiriya.jpg',
          reviewed: reviewedRefs.has(b.bookingReference),
          createdAt: b.createdAt,
        })),
        ...guideBookings.map((b) => ({
          bookingReference: b.bookingReference,
          serviceType: ServiceType.GUIDE,
          serviceId: b.guideId,
          title: `Local Guide: ${b.guide.user.fullName}`,
          location: b.guide.serviceArea,
          startDate: b.bookingDate,
          endDate: null,
          guests: b.guestCount,
          totalAmount: Number(b.quotedAmount ?? b.guide.dailyRate),
          status: b.status,
          imageUrl: b.guide.profileImage ?? '/images/local-guide-tour.jpg',
          reviewed: reviewedRefs.has(b.bookingReference),
          createdAt: b.createdAt,
        })),
      ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      sendSuccess(res, unified, 'Customer booking history retrieved');
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/me/bookings/:reference/cancel',
  authenticate,
  authorizeRoles(RoleName.CUSTOMER, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const bookingReference = String(req.params.reference);
      const userId = req.user!.userId;
      const isAdmin = req.user!.role === RoleName.ADMIN;

      const hotelBooking = await prisma.hotelBooking.findUnique({ where: { bookingReference } });
      if (hotelBooking) {
        if (!isAdmin && hotelBooking.customerId !== userId) {
          throw new AppError('Forbidden: You can cancel only your own bookings', 403);
        }
        if (
          hotelBooking.status !== BookingStatus.PENDING &&
          hotelBooking.status !== BookingStatus.CONFIRMED
        ) {
          throw new AppError(`Cannot cancel a booking with status ${hotelBooking.status}`, 400);
        }
        const updated = await prisma.$transaction(async (tx) => {
          const row = await tx.hotelBooking.update({
            where: { bookingReference },
            data: { status: BookingStatus.CANCELLED, statusUpdatedAt: new Date() },
          });
          await tx.bookingStatusHistory.create({
            data: {
              bookingReference,
              serviceType: ServiceType.HOTEL,
              previousStatus: hotelBooking.status,
              newStatus: BookingStatus.CANCELLED,
              changedByUserId: userId,
              note: 'Cancelled by customer',
            },
          });
          return row;
        });
        sendSuccess(res, updated, 'Hotel booking cancelled');
        return;
      }

      const tourBooking = await prisma.tourBooking.findUnique({ where: { bookingReference } });
      if (tourBooking) {
        if (!isAdmin && tourBooking.customerId !== userId) {
          throw new AppError('Forbidden: You can cancel only your own bookings', 403);
        }
        if (
          tourBooking.status !== BookingStatus.PENDING &&
          tourBooking.status !== BookingStatus.CONFIRMED
        ) {
          throw new AppError(`Cannot cancel a booking with status ${tourBooking.status}`, 400);
        }
        const updated = await prisma.$transaction(async (tx) => {
          const row = await tx.tourBooking.update({
            where: { bookingReference },
            data: { status: BookingStatus.CANCELLED, statusUpdatedAt: new Date() },
          });
          await tx.bookingStatusHistory.create({
            data: {
              bookingReference,
              serviceType: ServiceType.TOUR,
              previousStatus: tourBooking.status,
              newStatus: BookingStatus.CANCELLED,
              changedByUserId: userId,
              note: 'Cancelled by customer',
            },
          });
          return row;
        });
        sendSuccess(res, updated, 'Tour booking cancelled');
        return;
      }

      const guideBooking = await prisma.guideBooking.findUnique({ where: { bookingReference } });
      if (guideBooking) {
        if (!isAdmin && guideBooking.customerId !== userId) {
          throw new AppError('Forbidden: You can cancel only your own bookings', 403);
        }
        if (
          guideBooking.status !== BookingStatus.PENDING &&
          guideBooking.status !== BookingStatus.CONFIRMED
        ) {
          throw new AppError(`Cannot cancel a booking with status ${guideBooking.status}`, 400);
        }
        const updated = await prisma.$transaction(async (tx) => {
          const row = await tx.guideBooking.update({
            where: { bookingReference },
            data: { status: BookingStatus.CANCELLED, statusUpdatedAt: new Date() },
          });
          await tx.bookingStatusHistory.create({
            data: {
              bookingReference,
              serviceType: ServiceType.GUIDE,
              previousStatus: guideBooking.status,
              newStatus: BookingStatus.CANCELLED,
              changedByUserId: userId,
              note: 'Cancelled by customer',
            },
          });
          return row;
        });
        sendSuccess(res, updated, 'Guide booking cancelled');
        return;
      }

      throw new AppError('Booking not found', 404);
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// Provider Received Bookings & Status Transitions (Strict Owner Verification)
// ============================================================================

router.get(
  '/provider/bookings',
  authenticate,
  authorizeRoles(RoleName.HOTEL_OWNER, RoleName.GUIDE, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const role = req.user!.role;
      const userId = req.user!.userId;

      if (role === RoleName.HOTEL_OWNER) {
        const hotelBookings = await prisma.hotelBooking.findMany({
          where: { room: { hotel: { ownerUserId: userId } } },
          include: {
            customer: { select: { userId: true, fullName: true, email: true, phone: true } },
            room: {
              include: {
                hotel: { include: { destination: { include: { images: true } } } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        });

        const formatted = hotelBookings.map((b) => ({
          bookingReference: b.bookingReference,
          serviceType: ServiceType.HOTEL,
          title: `${b.room.hotel.name} · ${b.room.roomType}`,
          customerName: b.customer.fullName,
          customerEmail: b.customer.email,
          startDate: b.checkIn,
          endDate: b.checkOut,
          guests: b.guests,
          totalAmount: Number(b.totalAmount),
          status: b.status,
          imageUrl:
            b.room.hotel.imageUrl ??
            b.room.hotel.destination.images[0]?.imageUrl ??
            '/images/boutique-hotel.jpg',
          createdAt: b.createdAt,
        }));

        sendSuccess(res, formatted, 'Hotel owner received bookings retrieved');
        return;
      }

      if (role === RoleName.GUIDE) {
        const [tourBookings, guideBookings] = await Promise.all([
          prisma.tourBooking.findMany({
            where: { tour: { guide: { userId } } },
            include: {
              customer: { select: { userId: true, fullName: true, email: true } },
              tour: { include: { destination: { include: { images: true } } } },
            },
            orderBy: { createdAt: 'desc' },
          }),
          prisma.guideBooking.findMany({
            where: { guide: { userId } },
            include: {
              customer: { select: { userId: true, fullName: true, email: true } },
              guide: true,
            },
            orderBy: { createdAt: 'desc' },
          }),
        ]);

        const formatted = [
          ...tourBookings.map((b) => ({
            bookingReference: b.bookingReference,
            serviceType: ServiceType.TOUR,
            title: b.tour.title,
            customerName: b.customer.fullName,
            customerEmail: b.customer.email,
            startDate: b.tourDate,
            endDate: null,
            guests: b.guestCount,
            totalAmount: Number(b.totalAmount),
            status: b.status,
            imageUrl:
              b.tour.imageUrl ??
              b.tour.destination.images[0]?.imageUrl ??
              '/images/ella-nine-arches.jpg',
            createdAt: b.createdAt,
          })),
          ...guideBookings.map((b) => ({
            bookingReference: b.bookingReference,
            serviceType: ServiceType.GUIDE,
            title: `Private Guide Service (${b.guide.serviceArea})`,
            customerName: b.customer.fullName,
            customerEmail: b.customer.email,
            startDate: b.bookingDate,
            endDate: null,
            guests: b.guestCount,
            totalAmount: Number(b.quotedAmount ?? b.guide.dailyRate),
            status: b.status,
            imageUrl: b.guide.profileImage ?? '/images/local-guide-tour.jpg',
            createdAt: b.createdAt,
          })),
        ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        sendSuccess(res, formatted, 'Guide received bookings retrieved');
        return;
      }

      // Admin sees all bookings
      const [allHotel, allTour, allGuide] = await Promise.all([
        prisma.hotelBooking.findMany({
          include: {
            customer: { select: { fullName: true, email: true } },
            room: { include: { hotel: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.tourBooking.findMany({
          include: {
            customer: { select: { fullName: true, email: true } },
            tour: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.guideBooking.findMany({
          include: {
            customer: { select: { fullName: true, email: true } },
            guide: { include: { user: { select: { fullName: true } } } },
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      sendSuccess(res, { hotelBookings: allHotel, tourBookings: allTour, guideBookings: allGuide });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/provider/bookings/:id',
  authenticate,
  authorizeRoles(RoleName.HOTEL_OWNER, RoleName.GUIDE, RoleName.ADMIN),
  validateRequest(providerStatusSchema),
  async (req, res, next) => {
    try {
      const bookingReference = String(req.params.id);
      const { status: newStatus, note } = req.body as {
        status: 'CONFIRMED' | 'REJECTED' | 'COMPLETED';
        note?: string;
      };
      const userId = req.user!.userId;
      const role = req.user!.role;

      // 1. Check Hotel Booking
      const hotelBooking = await prisma.hotelBooking.findUnique({
        where: { bookingReference },
        include: { room: { include: { hotel: true } } },
      });

      if (hotelBooking) {
        if (role !== RoleName.ADMIN && hotelBooking.room.hotel.ownerUserId !== userId) {
          throw new AppError(
            'Forbidden: Only the owning hotel owner can confirm or reject this booking',
            403
          );
        }

        const updated = await prisma.$transaction(async (tx) => {
          // FR-07: Prevent overlapping CONFIRMED reservations for the same room & dates
          if (newStatus === BookingStatus.CONFIRMED) {
            const conflict = await tx.hotelBooking.findFirst({
              where: {
                roomId: hotelBooking.roomId,
                hotelBookingId: { not: hotelBooking.hotelBookingId },
                status: BookingStatus.CONFIRMED,
                checkIn: { lt: hotelBooking.checkOut },
                checkOut: { gt: hotelBooking.checkIn },
              },
            });

            if (conflict) {
              throw new AppError(
                `Cannot confirm: overlaps with confirmed booking ${conflict.bookingReference}`,
                409
              );
            }
          }

          const row = await tx.hotelBooking.update({
            where: { bookingReference },
            data: { status: newStatus, statusUpdatedAt: new Date() },
          });

          await tx.bookingStatusHistory.create({
            data: {
              bookingReference,
              serviceType: ServiceType.HOTEL,
              previousStatus: hotelBooking.status,
              newStatus,
              changedByUserId: userId,
              note: note ?? `Status updated to ${newStatus} by provider`,
            },
          });

          return row;
        });

        sendSuccess(res, updated, `Hotel booking ${newStatus.toLowerCase()} successfully`);
        return;
      }

      // 2. Check Tour Booking
      const tourBooking = await prisma.tourBooking.findUnique({
        where: { bookingReference },
        include: { tour: { include: { guide: true } } },
      });

      if (tourBooking) {
        if (role !== RoleName.ADMIN && tourBooking.tour.guide.userId !== userId) {
          throw new AppError(
            'Forbidden: Only the assigned tour guide can confirm or reject this booking',
            403
          );
        }

        const updated = await prisma.$transaction(async (tx) => {
          // Enforce cumulative tour capacity across all confirmed bookings for the same date
          if (newStatus === BookingStatus.CONFIRMED) {
            const confirmedAggregate = await tx.tourBooking.aggregate({
              where: {
                tourId: tourBooking.tourId,
                tourDate: tourBooking.tourDate,
                tourBookingId: { not: tourBooking.tourBookingId },
                status: BookingStatus.CONFIRMED,
              },
              _sum: { guestCount: true },
            });

            const alreadyConfirmed = confirmedAggregate._sum.guestCount ?? 0;
            if (alreadyConfirmed + tourBooking.guestCount > tourBooking.tour.capacity) {
              const remaining = Math.max(0, tourBooking.tour.capacity - alreadyConfirmed);
              throw new AppError(
                `Cannot confirm: exceeds tour capacity (${alreadyConfirmed}/${tourBooking.tour.capacity} seats already confirmed; only ${remaining} remaining)`,
                409
              );
            }
          }

          const row = await tx.tourBooking.update({
            where: { bookingReference },
            data: { status: newStatus, statusUpdatedAt: new Date() },
          });

          await tx.bookingStatusHistory.create({
            data: {
              bookingReference,
              serviceType: ServiceType.TOUR,
              previousStatus: tourBooking.status,
              newStatus,
              changedByUserId: userId,
              note: note ?? `Status updated to ${newStatus} by guide`,
            },
          });

          return row;
        });

        sendSuccess(res, updated, `Tour booking ${newStatus.toLowerCase()} successfully`);
        return;
      }

      // 3. Check Guide Booking
      const guideBooking = await prisma.guideBooking.findUnique({
        where: { bookingReference },
        include: { guide: true },
      });

      if (guideBooking) {
        if (role !== RoleName.ADMIN && guideBooking.guide.userId !== userId) {
          throw new AppError(
            'Forbidden: Only the booked tour guide can confirm or reject this booking',
            403
          );
        }

        const updated = await prisma.$transaction(async (tx) => {
          // Prevent confirming two bookings for the same local guide on the same date
          if (newStatus === BookingStatus.CONFIRMED) {
            const conflict = await tx.guideBooking.findFirst({
              where: {
                guideId: guideBooking.guideId,
                bookingDate: guideBooking.bookingDate,
                guideBookingId: { not: guideBooking.guideBookingId },
                status: BookingStatus.CONFIRMED,
              },
            });

            if (conflict) {
              throw new AppError(
                `Cannot confirm: guide already has a confirmed booking (${conflict.bookingReference}) on this date`,
                409
              );
            }
          }

          const row = await tx.guideBooking.update({
            where: { bookingReference },
            data: { status: newStatus, statusUpdatedAt: new Date() },
          });

          await tx.bookingStatusHistory.create({
            data: {
              bookingReference,
              serviceType: ServiceType.GUIDE,
              previousStatus: guideBooking.status,
              newStatus,
              changedByUserId: userId,
              note: note ?? `Status updated to ${newStatus} by guide`,
            },
          });

          return row;
        });

        sendSuccess(res, updated, `Guide booking ${newStatus.toLowerCase()} successfully`);
        return;
      }

      throw new AppError('Booking not found', 404);
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// FR-13: Booking Status Audit Timeline (Strict RBAC + Record Ownership)
// ============================================================================

router.get('/bookings/:reference/history', authenticate, async (req, res, next) => {
  try {
    const bookingReference = String(req.params.reference);
    const userId = req.user!.userId;
    const role = req.user!.role;

    let authorized = role === RoleName.ADMIN;
    let found = false;

    const hotelBooking = await prisma.hotelBooking.findUnique({
      where: { bookingReference },
      include: { room: { include: { hotel: true } } },
    });
    if (hotelBooking) {
      found = true;
      if (
        hotelBooking.customerId === userId ||
        hotelBooking.room.hotel.ownerUserId === userId
      ) {
        authorized = true;
      }
    }

    if (!found) {
      const tourBooking = await prisma.tourBooking.findUnique({
        where: { bookingReference },
        include: { tour: { include: { guide: true } } },
      });
      if (tourBooking) {
        found = true;
        if (tourBooking.customerId === userId || tourBooking.tour.guide.userId === userId) {
          authorized = true;
        }
      }
    }

    if (!found) {
      const guideBooking = await prisma.guideBooking.findUnique({
        where: { bookingReference },
        include: { guide: true },
      });
      if (guideBooking) {
        found = true;
        if (guideBooking.customerId === userId || guideBooking.guide.userId === userId) {
          authorized = true;
        }
      }
    }

    if (!found) {
      throw new AppError('Booking not found', 404);
    }

    if (!authorized) {
      throw new AppError('Forbidden: You do not have access to this booking history', 403);
    }

    const entries = await prisma.bookingStatusHistory.findMany({
      where: { bookingReference },
      include: {
        changedBy: {
          select: {
            fullName: true,
            role: { select: { roleName: true } },
          },
        },
      },
      orderBy: { changedAt: 'asc' },
    });

    const formatted = entries.map((e) => ({
      historyId: e.historyId,
      bookingReference: e.bookingReference,
      serviceType: e.serviceType,
      previousStatus: e.previousStatus,
      newStatus: e.newStatus,
      note: e.note,
      changedAt: e.changedAt,
      changedByName: e.changedBy?.fullName ?? 'System',
      changedByRole: e.changedBy?.role.roleName ?? null,
    }));

    sendSuccess(res, formatted, 'Booking status history retrieved');
  } catch (error) {
    next(error);
  }
});

export default router;
