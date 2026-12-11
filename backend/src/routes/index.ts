import { Router } from 'express';
import { sendSuccess } from '../utils/apiResponse.js';
import authRoutes from '../modules/auth/auth.routes.js';
import usersRoutes from '../modules/users/users.routes.js';
import destinationsRoutes from '../modules/destinations/destinations.routes.js';
import hotelsRoutes from '../modules/hotels/hotels.routes.js';
import roomsRoutes from '../modules/rooms/rooms.routes.js';
import toursRoutes from '../modules/tours/tours.routes.js';
import guidesRoutes from '../modules/guides/guides.routes.js';
import bookingsRoutes from '../modules/bookings/bookings.routes.js';
import reviewsRoutes from '../modules/reviews/reviews.routes.js';
import wishlistsRoutes from '../modules/wishlists/wishlists.routes.js';
import adminRoutes from '../modules/admin/admin.routes.js';
import uploadsRoutes from '../modules/uploads/uploads.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  sendSuccess(
    res,
    {
      service: 'Ceylora API',
      version: 'v1',
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
    'Ceylora API is running'
  );
});

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/destinations', destinationsRoutes);
router.use('/hotels', hotelsRoutes);
router.use('/rooms', roomsRoutes);
router.use('/tours', toursRoutes);
router.use('/guides', guidesRoutes);
router.use('/reviews', reviewsRoutes);
router.use('/wishlists', wishlistsRoutes);
router.use('/admin', adminRoutes);
router.use('/uploads', uploadsRoutes);

// Mount booking routes at /api/v1 level (/hotel-bookings, /tour-bookings, /guide-bookings, /me/bookings, /provider/bookings/:id)
router.use('/', bookingsRoutes);

export default router;
