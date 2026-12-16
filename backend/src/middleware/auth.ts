import { Request, Response, NextFunction } from 'express';
import { verifyJwtToken } from '../utils/jwt.js';
import { ApiError } from '../utils/apiError.js';
import { prisma, isDbReachable } from '../config/prisma.js';
import { env } from '../config/env.js';
import { mockUsers } from '../services/mockUserStore.js';

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(ApiError.unauthorized('Authentication token is missing. Please sign in.'));
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return next(ApiError.unauthorized('Malformed authorization header.'));
  }

  try {
    const payload = verifyJwtToken(token);

    // Try fetching fresh user record with membership from database if reachable
    let user = null;
    let dbConnected = false;

    if (await isDbReachable()) {
      try {
        user = await prisma.user.findUnique({
          where: { id: payload.userId },
          include: {
            organizationMembers: {
              include: {
                organization: true,
                branch: true,
              },
            },
          },
        });
        dbConnected = true;
      } catch (_dbError) {
        dbConnected = false;
      }
    }

    if (dbConnected) {
      if (!user) {
        if (env.NODE_ENV === 'production') {
          return next(ApiError.unauthorized('Session invalid: user account does not exist.'));
        }

        const mockUser = mockUsers.find((u) => u.id === payload.userId);
        if (mockUser) {
          if (mockUser.status !== 'ACTIVE') {
            return next(ApiError.forbidden('Your account has been deactivated or suspended.'));
          }
          req.user = {
            id: mockUser.id,
            email: mockUser.email,
            name: mockUser.name,
            role: mockUser.role,
            status: mockUser.status,
            organizationId: mockUser.organizationId || payload.organizationId,
            organizationName: mockUser.organizationName,
            branchId: mockUser.branchId || payload.branchId,
            branchName: mockUser.branchName,
          };
          return next();
        }

        if (process.env.NODE_ENV !== 'test') {
          return next(ApiError.unauthorized('User account not found. Please sign in again.'));
        }

        // Test-only fallback for synthetic JWT payloads
        req.user = {
          id: payload.userId,
          email: payload.email,
          name: payload.email.split('@')[0],
          role: payload.role,
          status: 'ACTIVE',
          organizationId: payload.organizationId,
          branchId: payload.branchId,
        };
        return next();
      }

      if (user.status !== 'ACTIVE') {
        return next(ApiError.forbidden('Your account has been deactivated or suspended.'));
      }

      const primaryMembership = user.organizationMembers[0];

      req.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
        organizationId: primaryMembership?.organizationId || payload.organizationId,
        organizationName: primaryMembership?.organization?.name,
        branchId: primaryMembership?.branchId || payload.branchId,
        branchName: primaryMembership?.branch?.name,
      };
    } else {
      if (env.NODE_ENV === 'production') {
        return next(ApiError.serviceUnavailable('Authentication service unavailable: database unreachable.'));
      }
      // Dev/test fallback to verified cryptographically-signed JWT payload
      req.user = {
        id: payload.userId,
        email: payload.email,
        name: payload.email.split('@')[0],
        role: payload.role,
        status: 'ACTIVE',
        organizationId: payload.organizationId,
        branchId: payload.branchId,
      };
    }

    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuthenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return next();
  }

  try {
    const payload = verifyJwtToken(token);

    let user = null;
    let dbConnected = false;

    if (await isDbReachable()) {
      try {
        user = await prisma.user.findUnique({
          where: { id: payload.userId },
          include: {
            organizationMembers: {
              include: {
                organization: true,
                branch: true,
              },
            },
          },
        });
        dbConnected = true;
      } catch (_dbError) {
        dbConnected = false;
      }
    }

    if (dbConnected && user && user.status === 'ACTIVE') {
      const primaryMembership = user.organizationMembers[0];
      req.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
        organizationId: primaryMembership?.organizationId || payload.organizationId,
        organizationName: primaryMembership?.organization?.name,
        branchId: primaryMembership?.branchId || payload.branchId,
        branchName: primaryMembership?.branch?.name,
      };
    } else if (env.NODE_ENV !== 'production') {
      const mockUser = mockUsers.find((u) => u.id === payload.userId);
      if (mockUser && mockUser.status === 'ACTIVE') {
        req.user = {
          id: mockUser.id,
          email: mockUser.email,
          name: mockUser.name,
          role: mockUser.role,
          status: mockUser.status,
          organizationId: mockUser.organizationId || payload.organizationId,
          organizationName: mockUser.organizationName,
          branchId: mockUser.branchId || payload.branchId,
          branchName: mockUser.branchName,
        };
      } else if (!dbConnected || process.env.NODE_ENV === 'test' || payload.userId.includes('test')) {
        req.user = {
          id: payload.userId,
          email: payload.email,
          name: payload.email.split('@')[0],
          role: payload.role,
          status: 'ACTIVE',
          organizationId: payload.organizationId,
          branchId: payload.branchId,
        };
      }
    }

    next();
  } catch (_err) {
    // If token invalid, proceed as guest
    next();
  }
}
