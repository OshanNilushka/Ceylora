import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { AccountStatus, ApprovalStatus, ModerationStatus, RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authorizeRoles } from '../../middleware/role.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/appError.js';

const router = Router();
const SALT_ROUNDS = 10;

// Strictly ADMIN-only for every route in this module
router.use(authenticate, authorizeRoles(RoleName.ADMIN));

const approvalSchema = z.object({
  body: z.object({
    listingType: z.enum(['HOTEL', 'TOUR', 'GUIDE']).optional(),
    status: z.enum(['APPROVED', 'REJECTED']),
  }),
});

const reviewModerationSchema = z.object({
  body: z.object({
    status: z.enum(['APPROVED', 'REJECTED']),
  }),
});

const userStatusSchema = z.object({
  body: z.object({
    accountStatus: z.enum(['ACTIVE', 'SUSPENDED', 'PENDING']),
  }),
});

const createAdminUserSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(150),
    email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
    phone: z.string().trim().max(30).optional().or(z.literal('')),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72)
      .regex(/[A-Za-z]/, 'Password must contain at least one letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    role: z.nativeEnum(RoleName),
    accountStatus: z.nativeEnum(AccountStatus).default(AccountStatus.ACTIVE),
  }),
});

const updateAdminUserSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2).max(150).optional(),
    phone: z.string().trim().max(30).nullable().optional(),
    role: z.nativeEnum(RoleName).optional(),
    accountStatus: z.nativeEnum(AccountStatus).optional(),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(72)
      .regex(/[A-Za-z]/, 'Password must contain at least one letter')
      .regex(/[0-9]/, 'Password must contain at least one number')
      .optional()
      .or(z.literal('')),
  }),
});

// Admin Overview Dashboard (Users, Destinations, Pending Listings, Bookings, Reviews)
router.get('/dashboard', async (_req, res, next) => {
  try {
    const [
      users,
      destinations,
      hotels,
      tours,
      guides,
      reviews,
      hotelBookings,
      tourBookings,
      guideBookings,
    ] = await Promise.all([
      prisma.user.findMany({
        select: {
          userId: true,
          fullName: true,
          email: true,
          phone: true,
          accountStatus: true,
          createdAt: true,
          role: { select: { roleName: true } },
          guideProfile: {
            select: {
              guideId: true,
              approvalStatus: true,
              _count: { select: { tourPackages: true } },
            },
          },
          _count: {
            select: {
              ownedHotels: true,
              hotelBookings: true,
              tourBookings: true,
              guideBookings: true,
              reviews: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.destination.findMany({
        include: { images: true },
        orderBy: { destinationId: 'asc' },
      }),
      prisma.hotel.findMany({
        include: {
          owner: { select: { fullName: true, email: true } },
          destination: { include: { images: true } },
          rooms: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.tourPackage.findMany({
        include: {
          guide: { include: { user: { select: { fullName: true } } } },
          destination: { include: { images: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.guide.findMany({
        include: { user: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.review.findMany({
        include: { customer: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.hotelBooking.findMany({
        include: {
          customer: { select: { fullName: true } },
          room: { include: { hotel: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      prisma.tourBooking.findMany({
        include: {
          customer: { select: { fullName: true } },
          tour: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      prisma.guideBooking.findMany({
        include: {
          customer: { select: { fullName: true } },
          guide: { include: { user: { select: { fullName: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
    ]);

    const listings = [
      ...hotels.map((h) => ({
        id: h.hotelId,
        listingType: 'HOTEL' as const,
        title: h.name,
        providerName: h.owner.fullName,
        district: h.destination.district,
        status: h.approvalStatus,
        imageUrl: h.imageUrl ?? h.destination.images[0]?.imageUrl ?? '/images/boutique-hotel.jpg',
        createdAt: h.createdAt,
      })),
      ...tours.map((t) => ({
        id: t.tourId,
        listingType: 'TOUR' as const,
        title: t.title,
        providerName: t.guide.user.fullName,
        district: t.destination.district,
        status: t.status,
        imageUrl: t.imageUrl ?? t.destination.images[0]?.imageUrl ?? '/images/sigiriya.jpg',
        createdAt: t.createdAt,
      })),
      ...guides.map((g) => ({
        id: g.guideId,
        listingType: 'GUIDE' as const,
        title: `${g.user.fullName} · ${g.serviceArea}`,
        providerName: g.user.fullName,
        district: g.serviceArea,
        status: g.approvalStatus,
        imageUrl: g.profileImage ?? '/images/local-guide-tour.jpg',
        createdAt: g.createdAt,
      })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const recentBookings = [
      ...hotelBookings.map((b) => ({
        bookingReference: b.bookingReference,
        serviceType: 'HOTEL',
        title: `${b.room.hotel.name} · ${b.room.roomType}`,
        customerName: b.customer.fullName,
        totalAmount: Number(b.totalAmount),
        status: b.status,
        createdAt: b.createdAt,
      })),
      ...tourBookings.map((b) => ({
        bookingReference: b.bookingReference,
        serviceType: 'TOUR',
        title: b.tour.title,
        customerName: b.customer.fullName,
        totalAmount: Number(b.totalAmount),
        status: b.status,
        createdAt: b.createdAt,
      })),
      ...guideBookings.map((b) => ({
        bookingReference: b.bookingReference,
        serviceType: 'GUIDE',
        title: `Guide: ${b.guide.user.fullName}`,
        customerName: b.customer.fullName,
        totalAmount: Number(b.quotedAmount ?? b.guide.dailyRate),
        status: b.status,
        createdAt: b.createdAt,
      })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    sendSuccess(
      res,
      {
        summary: {
          totalUsers: users.length,
          totalDestinations: destinations.length,
          pendingListings: listings.filter((l) => l.status === ApprovalStatus.PENDING).length,
          pendingReviews: reviews.filter((r) => r.moderationStatus === ModerationStatus.PENDING)
            .length,
          totalBookings: recentBookings.length,
        },
        users: users.map((u) => ({
          userId: u.userId,
          fullName: u.fullName,
          email: u.email,
          phone: u.phone,
          role: u.role.roleName,
          accountStatus: u.accountStatus,
          createdAt: u.createdAt,
          stats: {
            hotelsCount: u._count.ownedHotels,
            bookingsCount:
              u._count.hotelBookings + u._count.tourBookings + u._count.guideBookings,
            reviewsCount: u._count.reviews,
            toursCount: u.guideProfile?._count.tourPackages ?? 0,
            guideApprovalStatus: u.guideProfile?.approvalStatus ?? null,
          },
        })),
        destinations,
        listings,
        reviews,
        recentBookings,
      },
      'Administrator dashboard retrieved'
    );
  } catch (error) {
    next(error);
  }
});

// Admin: Approve or Reject Hotel / Tour / Guide listing before public visibility
router.patch(
  '/listings/:id/approval',
  validateRequest(approvalSchema),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        throw new AppError('Invalid listing ID', 400);
      }

      const { listingType = 'HOTEL', status } = req.body as {
        listingType?: 'HOTEL' | 'TOUR' | 'GUIDE';
        status: 'APPROVED' | 'REJECTED';
      };

      if (listingType === 'HOTEL') {
        const updated = await prisma.hotel.update({
          where: { hotelId: id },
          data: { approvalStatus: status },
        });
        sendSuccess(res, updated, `Hotel listing ${status.toLowerCase()}`);
        return;
      }

      if (listingType === 'TOUR') {
        const updated = await prisma.tourPackage.update({
          where: { tourId: id },
          data: { status },
        });
        sendSuccess(res, updated, `Tour package ${status.toLowerCase()}`);
        return;
      }

      const updated = await prisma.guide.update({
        where: { guideId: id },
        data: { approvalStatus: status },
      });
      sendSuccess(res, updated, `Guide profile ${status.toLowerCase()}`);
    } catch (error) {
      next(error);
    }
  }
);

// Admin: Moderate customer reviews
router.patch(
  '/reviews/:id/moderation',
  validateRequest(reviewModerationSchema),
  async (req, res, next) => {
    try {
      const reviewId = Number(req.params.id);
      if (!Number.isInteger(reviewId)) {
        throw new AppError('Invalid review ID', 400);
      }

      const updated = await prisma.review.update({
        where: { reviewId },
        data: { moderationStatus: req.body.status },
      });
      sendSuccess(res, updated, `Review ${req.body.status.toLowerCase()}`);
    } catch (error) {
      next(error);
    }
  }
);

// Admin: Activate or Suspend user accounts (prevents self-suspension)
router.patch(
  '/users/:id/status',
  validateRequest(userStatusSchema),
  async (req, res, next) => {
    try {
      const targetUserId = Number(req.params.id);
      if (!Number.isInteger(targetUserId)) {
        throw new AppError('Invalid user ID', 400);
      }

      if (targetUserId === req.user!.userId) {
        throw new AppError('Administrators cannot suspend their own account', 400);
      }

      const updated = await prisma.user.update({
        where: { userId: targetUserId },
        data: { accountStatus: req.body.accountStatus as AccountStatus },
        select: {
          userId: true,
          fullName: true,
          email: true,
          accountStatus: true,
        },
      });

      sendSuccess(res, updated, `User account updated to ${updated.accountStatus}`);
    } catch (error) {
      next(error);
    }
  }
);

// Admin: Create a new user account with any RBAC role (Customer, Hotel Owner, Guide, or Admin)
router.post('/users', validateRequest(createAdminUserSchema), async (req, res, next) => {
  try {
    const { fullName, email, phone, password, role, accountStatus } = req.body as {
      fullName: string;
      email: string;
      phone?: string;
      password: string;
      role: RoleName;
      accountStatus: AccountStatus;
    };

    const existing = await prisma.user.findUnique({ where: { email }, select: { userId: true } });
    if (existing) {
      throw new AppError('An account with this email address already exists', 409);
    }

    const roleRecord = await prisma.role.upsert({
      where: { roleName: role },
      update: {},
      create: { roleName: role },
    });

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const created = await prisma.user.create({
      data: {
        fullName: fullName.trim(),
        email,
        phone: phone?.trim() || null,
        passwordHash,
        roleId: roleRecord.roleId,
        accountStatus,
      },
      select: {
        userId: true,
        fullName: true,
        email: true,
        phone: true,
        accountStatus: true,
        createdAt: true,
        role: { select: { roleName: true } },
      },
    });

    sendSuccess(
      res,
      {
        userId: created.userId,
        fullName: created.fullName,
        email: created.email,
        phone: created.phone,
        role: created.role.roleName,
        accountStatus: created.accountStatus,
        createdAt: created.createdAt,
      },
      `${created.role.roleName.replace('_', ' ')} account created successfully`,
      201
    );
  } catch (error) {
    next(error);
  }
});

// Admin: Update user profile, role, status, or reset password
router.patch('/users/:id', validateRequest(updateAdminUserSchema), async (req, res, next) => {
  try {
    const targetUserId = Number(req.params.id);
    if (!Number.isInteger(targetUserId)) {
      throw new AppError('Invalid user ID', 400);
    }

    const existing = await prisma.user.findUnique({
      where: { userId: targetUserId },
      include: { role: true },
    });
    if (!existing) {
      throw new AppError('User account not found', 404);
    }

    const { fullName, phone, role, accountStatus, newPassword } = req.body as {
      fullName?: string;
      phone?: string | null;
      role?: RoleName;
      accountStatus?: AccountStatus;
      newPassword?: string;
    };

    if (targetUserId === req.user!.userId) {
      if (accountStatus && accountStatus !== AccountStatus.ACTIVE) {
        throw new AppError('Administrators cannot suspend their own account', 400);
      }
      if (role && role !== RoleName.ADMIN) {
        throw new AppError('Administrators cannot remove their own ADMIN role', 400);
      }
    }

    let roleId: number | undefined;
    if (role) {
      const roleRecord = await prisma.role.upsert({
        where: { roleName: role },
        update: {},
        create: { roleName: role },
      });
      roleId = roleRecord.roleId;
    }

    const passwordHash =
      newPassword && newPassword.trim().length > 0
        ? await bcrypt.hash(newPassword, SALT_ROUNDS)
        : undefined;

    const updated = await prisma.user.update({
      where: { userId: targetUserId },
      data: {
        ...(fullName !== undefined ? { fullName: fullName.trim() } : {}),
        ...(phone !== undefined ? { phone: phone?.trim() || null } : {}),
        ...(roleId !== undefined ? { roleId } : {}),
        ...(accountStatus !== undefined ? { accountStatus } : {}),
        ...(passwordHash !== undefined ? { passwordHash } : {}),
      },
      select: {
        userId: true,
        fullName: true,
        email: true,
        phone: true,
        accountStatus: true,
        createdAt: true,
        role: { select: { roleName: true } },
      },
    });

    sendSuccess(
      res,
      {
        userId: updated.userId,
        fullName: updated.fullName,
        email: updated.email,
        phone: updated.phone,
        role: updated.role.roleName,
        accountStatus: updated.accountStatus,
        createdAt: updated.createdAt,
      },
      `User "${updated.fullName}" updated successfully`
    );
  } catch (error) {
    next(error);
  }
});

// Admin: Safely delete user account (blocks self-delete and accounts with linked bookings/listings)
router.delete('/users/:id', async (req, res, next) => {
  try {
    const targetUserId = Number(req.params.id);
    if (!Number.isInteger(targetUserId)) {
      throw new AppError('Invalid user ID', 400);
    }

    if (targetUserId === req.user!.userId) {
      throw new AppError('Administrators cannot delete their own account', 400);
    }

    const existing = await prisma.user.findUnique({
      where: { userId: targetUserId },
      include: {
        guideProfile: {
          include: {
            _count: { select: { tourPackages: true, guideBookings: true } },
          },
        },
        _count: {
          select: {
            ownedHotels: true,
            hotelBookings: true,
            tourBookings: true,
            guideBookings: true,
            reviews: true,
          },
        },
      },
    });

    if (!existing) {
      throw new AppError('User account not found', 404);
    }

    const hasLinkedRecords =
      existing._count.ownedHotels > 0 ||
      existing._count.hotelBookings > 0 ||
      existing._count.tourBookings > 0 ||
      existing._count.guideBookings > 0 ||
      existing._count.reviews > 0 ||
      (existing.guideProfile?._count.tourPackages ?? 0) > 0 ||
      (existing.guideProfile?._count.guideBookings ?? 0) > 0;

    if (hasLinkedRecords) {
      throw new AppError(
        'Cannot delete a user with existing hotels, tours, bookings, or reviews. Suspend the account instead to preserve records.',
        409
      );
    }

    await prisma.user.delete({ where: { userId: targetUserId } });
    sendSuccess(res, { userId: targetUserId }, `User "${existing.fullName}" deleted successfully`);
  } catch (error) {
    next(error);
  }
});

export default router;
