import type { NextFunction, Request, Response } from 'express';
import type { RoleName } from '@prisma/client';
import { AppError } from '../utils/appError.js';

export function authorizeRoles(...allowedRoles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError('You do not have permission to perform this action', 403));
      return;
    }

    next();
  };
}
