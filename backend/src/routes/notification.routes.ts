import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';

const router = Router();

// Channel configuration status (public or authenticated)
router.get('/channels-status', (req, res, next) =>
  notificationController.getChannelsStatus(req, res, next)
);

// Authenticated notification routes
router.use(authenticate);

// Get user notifications (in-app bell)
router.get('/', (req, res, next) =>
  notificationController.getNotifications(req, res, next)
);

// Mark single notification as read
router.patch('/:id/read', (req, res, next) =>
  notificationController.markAsRead(req, res, next)
);

// Mark all notifications as read
router.post('/read-all', (req, res, next) =>
  notificationController.markAllAsRead(req, res, next)
);

// Notification preferences
router.get('/preferences', (req, res, next) =>
  notificationController.getPreferences(req, res, next)
);

router.patch('/preferences', (req, res, next) =>
  notificationController.updatePreferences(req, res, next)
);

// Trigger notification dispatch (Restricted to platform admins and authorized pharmacy staff)
router.post(
  '/dispatch',
  authorizeRoles('PLATFORM_ADMIN', 'PHARMACY_OWNER', 'BRANCH_MANAGER', 'PHARMACIST'),
  (req, res, next) => notificationController.dispatchNotification(req, res, next)
);

// Admin dashboard endpoints (Platform Admin only to prevent cross-tenant PII leakage)
router.get(
  '/admin/stats',
  authorizeRoles('PLATFORM_ADMIN'),
  (req, res, next) => notificationController.getAdminStats(req, res, next)
);

router.get(
  '/admin/logs',
  authorizeRoles('PLATFORM_ADMIN'),
  (req, res, next) => notificationController.getAdminLogs(req, res, next)
);

export const notificationRoutes = router;
