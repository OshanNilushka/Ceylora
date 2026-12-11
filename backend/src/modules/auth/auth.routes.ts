import { Router } from 'express';
import { authRateLimiter } from '../../middleware/rateLimit.middleware.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validateRequest } from '../../middleware/validate.middleware.js';
import { loginSchema, registerSchema } from './auth.validator.js';
import * as authController from './auth.controller.js';

const router = Router();

router.post('/register', authRateLimiter, validateRequest(registerSchema), authController.register);
router.post('/login', authRateLimiter, validateRequest(loginSchema), authController.login);
router.get('/me', authenticate, authController.getProfile);

export default router;
