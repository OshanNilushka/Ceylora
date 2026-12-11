import type { RoleName } from '@prisma/client';

export interface AuthUserPayload {
  userId: number;
  email: string;
  role: RoleName;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserPayload;
    }
  }
}
