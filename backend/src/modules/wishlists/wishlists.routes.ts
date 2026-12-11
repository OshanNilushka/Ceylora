import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authorizeRoles } from '../../middleware/role.middleware.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/appError.js';

const router = Router();

router.use(authenticate, authorizeRoles(RoleName.CUSTOMER));

router.get('/', async (req, res, next) => {
  try {
    const items = await prisma.wishlist.findMany({
      where: { customerId: req.user!.userId },
      include: { destination: { include: { images: true } } },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, items, 'Customer wishlist retrieved');
  } catch (error) {
    next(error);
  }
});

router.post('/:destinationId', async (req, res, next) => {
  try {
    const destinationId = Number(req.params.destinationId);
    if (!Number.isInteger(destinationId)) {
      throw new AppError('Invalid destination ID', 400);
    }

    const item = await prisma.wishlist.upsert({
      where: {
        customerId_destinationId: {
          customerId: req.user!.userId,
          destinationId,
        },
      },
      update: {},
      create: {
        customerId: req.user!.userId,
        destinationId,
      },
      include: { destination: { include: { images: true } } },
    });

    sendSuccess(res, item, 'Destination saved to wishlist', 201);
  } catch (error) {
    next(error);
  }
});

router.delete('/:destinationId', async (req, res, next) => {
  try {
    const destinationId = Number(req.params.destinationId);
    if (!Number.isInteger(destinationId)) {
      throw new AppError('Invalid destination ID', 400);
    }

    await prisma.wishlist.deleteMany({
      where: {
        customerId: req.user!.userId,
        destinationId,
      },
    });

    sendSuccess(res, { destinationId }, 'Destination removed from wishlist');
  } catch (error) {
    next(error);
  }
});

export default router;
