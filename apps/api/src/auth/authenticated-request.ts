import type { Request } from 'express';
import { UserRole } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  phone: string;
  name: string | null;
  roles: UserRole[];
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  authSessionId?: string;
}
