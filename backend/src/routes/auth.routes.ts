import { Router, Request, Response, NextFunction } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { validateRequest } from '../middleware/validate.js';
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../validators/auth.validator.js';
import { authenticate } from '../middleware/auth.js';
import { ApiError } from '../utils/apiError.js';

const router = Router();

const authRateBuckets = new Map<string, { count: number; resetAt: number }>();

function authRateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (process.env.NODE_ENV === 'test') {
      return next();
    }
    const now = Date.now();
    if (authRateBuckets.size > 5000) {
      for (const [k, v] of authRateBuckets.entries()) {
        if (v.resetAt <= now) authRateBuckets.delete(k);
      }
    }
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const entry = authRateBuckets.get(key);
    if (!entry || entry.resetAt <= now) {
      authRateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (entry.count >= maxRequests) {
      return next(
        ApiError.tooManyRequests(
          'Too many authentication attempts. Please wait a few minutes and try again.'
        )
      );
    }
    entry.count += 1;
    next();
  };
}

const strictAuthLimit = authRateLimit(20, 15 * 60 * 1000);

router.post('/login', strictAuthLimit, validateRequest(loginSchema), (req, res, next) =>
  authController.login(req, res, next)
);

router.post('/register', strictAuthLimit, validateRequest(registerSchema), (req, res, next) =>
  authController.register(req, res, next)
);

router.get('/me', authenticate, (req, res, next) =>
  authController.me(req, res, next)
);

router.post('/logout', authenticate, (req, res, next) =>
  authController.logout(req, res, next)
);

router.post('/forgot-password', strictAuthLimit, validateRequest(forgotPasswordSchema), (req, res, next) =>
  authController.forgotPassword(req, res, next)
);

router.post('/reset-password', strictAuthLimit, validateRequest(resetPasswordSchema), (req, res, next) =>
  authController.resetPassword(req, res, next)
);

// Google OAuth — POST /api/v1/auth/google
// Accepts a Google ID token from the frontend, verifies it server-side,
// and returns a Med Bazar JWT.
router.post('/google', strictAuthLimit, (req, res, next) =>
  authController.googleAuth(req, res, next)
);

export const authRoutes = router;
