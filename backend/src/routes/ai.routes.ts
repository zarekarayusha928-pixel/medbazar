import { Router } from 'express';
import { aiController } from '../controllers/ai.controller.js';
import { authenticate, optionalAuthenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';

const router = Router();

// Public / Authenticated Chat Entrypoint
// POST /api/v1/ai/chat
router.post('/chat', optionalAuthenticate, (req, res, next) =>
  aiController.chat(req, res, next)
);

// Public AI configuration (supported languages, suggestions, welcome)
// GET /api/v1/ai/config
router.get('/config', (req, res, next) =>
  aiController.getConfig(req, res, next)
);

// Superadmin configuration update
// PATCH /api/v1/ai/config
router.patch(
  '/config',
  authenticate,
  authorizeRoles('PLATFORM_ADMIN'),
  (req, res, next) => aiController.updateConfig(req, res, next)
);

// Superadmin telemetry & usage statistics
// GET /api/v1/ai/stats
router.get(
  '/stats',
  authenticate,
  authorizeRoles('PLATFORM_ADMIN'),
  (req, res, next) => aiController.getStats(req, res, next)
);

export const aiRoutes = router;
