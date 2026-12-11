import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/appError.js';

const router = Router();

router.use(authenticate);

const updateProfileSchema = z.object({
  body: z.object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(150, 'Full name is too long'),
    phone: z
      .string()
      .trim()
      .max(30, 'Phone number is too long')
      .optional()
      .or(z.literal('')),
  }),
});

const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(72, 'Password is too long')
      .regex(/[A-Za-z]/, 'New password must contain at least one letter')
      .regex(/[0-9]/, 'New password must contain at least one number'),
  }),
});

// Get authenticated user's profile + live PostgreSQL activity stats
router.get('/me', async (req, res, next) => {
  try {
    const userId = req.user!.userId;

    const [user, hotelBookingsCount, tourBookingsCount, guideBookingsCount, wishlistCount, reviewCount, ownedHotelsCount] =
      await Promise.all([
        prisma.user.findUnique({
          where: { userId },
          include: { role: true, guideProfile: { select: { guideId: true, approvalStatus: true } } },
        }),
        prisma.hotelBooking.count({ where: { customerId: userId } }),
        prisma.tourBooking.count({ where: { customerId: userId } }),
        prisma.guideBooking.count({ where: { customerId: userId } }),
        prisma.wishlist.count({ where: { customerId: userId } }),
        prisma.review.count({ where: { customerId: userId } }),
        prisma.hotel.count({ where: { ownerUserId: userId } }),
      ]);

    if (!user) {
      throw new AppError('User account not found', 404);
    }

    sendSuccess(
      res,
      {
        user: {
          userId: user.userId,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          role: user.role.roleName,
          accountStatus: user.accountStatus,
          createdAt: user.createdAt,
        },
        stats: {
          totalBookings: hotelBookingsCount + tourBookingsCount + guideBookingsCount,
          wishlistCount,
          reviewCount,
          ownedHotelsCount,
          hasGuideProfile: Boolean(user.guideProfile),
        },
      },
      'Profile retrieved successfully'
    );
  } catch (error) {
    next(error);
  }
});

// Update own profile (fullName & phone)
router.patch('/me', validateRequest(updateProfileSchema), async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const { fullName, phone } = req.body as { fullName: string; phone?: string };

    const updated = await prisma.user.update({
      where: { userId },
      data: {
        fullName: fullName.trim(),
        phone: phone?.trim() || null,
      },
      include: { role: true },
    });

    sendSuccess(
      res,
      {
        user: {
          userId: updated.userId,
          fullName: updated.fullName,
          email: updated.email,
          phone: updated.phone,
          role: updated.role.roleName,
          accountStatus: updated.accountStatus,
          createdAt: updated.createdAt,
        },
      },
      'Profile updated successfully'
    );
  } catch (error) {
    next(error);
  }
});

// Change own password (verifies current bcrypt hash before updating)
router.patch('/me/password', validateRequest(changePasswordSchema), async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };

    const user = await prisma.user.findUnique({ where: { userId } });
    if (!user) {
      throw new AppError('User account not found', 404);
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError('Current password is incorrect', 401);
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { userId },
      data: { passwordHash },
    });

    sendSuccess(res, { updated: true }, 'Password updated successfully');
  } catch (error) {
    next(error);
  }
});

export default router;
