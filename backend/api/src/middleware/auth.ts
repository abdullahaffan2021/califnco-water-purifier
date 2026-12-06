import type { NextFunction, Request, Response } from 'express';
import { getAuthAdmin, getDb } from '../config/firebase';
import type { DealerStatus, UserRole } from '@califnco/shared';

export interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    email?: string;
    role: UserRole;
    dealerStatus: DealerStatus;
    name: string;
    phone: string;
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization header' });
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    const decoded = await getAuthAdmin().verifyIdToken(token);
    const userDoc = await getDb().collection('users').doc(decoded.uid).get();
    const userData = userDoc.data();

    const claimRole = decoded.role as UserRole | undefined;
    const role: UserRole = claimRole === 'admin' ? 'admin' : (userData?.role ?? 'customer');
    const dealerStatus: DealerStatus = userData?.dealerStatus ?? 'none';

    req.user = {
      uid: decoded.uid,
      email: decoded.email ?? userData?.email,
      role,
      dealerStatus,
      name: userData?.name ?? '',
      phone: userData?.phone ?? '',
    };
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ error: 'Admin privileges required' });
    return;
  }
  next();
}
