import { Router } from 'express';
import { deliveryController } from '../controllers/delivery.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validate.js';
import {
  assignDeliverySchema,
  cancelDeliverySchema,
  createDeliverySchema,
  optimizeDeliverySchema,
  submitPodSchema,
  updateDeliveryStatusSchema,
} from '../validators/delivery.validator.js';

const router = Router();

const STAFF_DISPATCH_ROLES = [
  'PLATFORM_ADMIN',
  'PHARMACY_OWNER',
  'BRANCH_MANAGER',
  'PHARMACIST',
  'CASHIER',
] as const;

// All delivery routes require authentication
router.use(authenticate);

// Static sub-routes MUST precede parameterized /:id routes
router.get('/dashboard', authorizeRoles(...STAFF_DISPATCH_ROLES), (req, res, next) =>
  deliveryController.getDashboardSummary(req, res, next)
);

router.get('/ready-orders', authorizeRoles(...STAFF_DISPATCH_ROLES), (req, res, next) =>
  deliveryController.getReadyOrders(req, res, next)
);

router.get('/staff', authorizeRoles(...STAFF_DISPATCH_ROLES), (req, res, next) =>
  deliveryController.getEligibleStaff(req, res, next)
);

router.post(
  '/optimize',
  authorizeRoles(...STAFF_DISPATCH_ROLES),
  validateRequest(optimizeDeliverySchema),
  (req, res, next) => deliveryController.optimizeRoute(req, res, next)
);

// List deliveries (scoped strictly by caller's role & tenant)
router.get('/', (req, res, next) => deliveryController.getDeliveries(req, res, next));

// Get delivery details
router.get('/:id', (req, res, next) => deliveryController.getDeliveryById(req, res, next));

// Create delivery dispatch (Pharmacy dispatch staff or Admin)
router.post(
  '/',
  authorizeRoles(...STAFF_DISPATCH_ROLES),
  validateRequest(createDeliverySchema),
  (req, res, next) => deliveryController.createDelivery(req, res, next)
);

// Assign or reassign delivery personnel (Pharmacy dispatch staff or Admin)
router.patch(
  '/:id/assign',
  authorizeRoles(...STAFF_DISPATCH_ROLES),
  validateRequest(assignDeliverySchema),
  (req, res, next) => deliveryController.assignDelivery(req, res, next)
);

// Update status (Rider for own assigned deliveries, Staff, or Admin)
router.patch(
  '/:id/status',
  authorizeRoles(...STAFF_DISPATCH_ROLES, 'DELIVERY_STAFF'),
  validateRequest(updateDeliveryStatusSchema),
  (req, res, next) => deliveryController.updateDeliveryStatus(req, res, next)
);

// Cancel/return dispatch (Pharmacy dispatch staff or Admin)
router.post(
  '/:id/cancel',
  authorizeRoles(...STAFF_DISPATCH_ROLES),
  validateRequest(cancelDeliverySchema),
  (req, res, next) => deliveryController.cancelDelivery(req, res, next)
);

// Proof of Delivery capture & secure access
router.post(
  '/:id/pod',
  authorizeRoles(...STAFF_DISPATCH_ROLES, 'DELIVERY_STAFF'),
  validateRequest(submitPodSchema),
  (req, res, next) => deliveryController.submitProofOfDelivery(req, res, next)
);

router.get('/:id/pod', (req, res, next) =>
  deliveryController.getProofOfDelivery(req, res, next)
);

router.get('/:id/pod/file', (req, res, next) =>
  deliveryController.getProofOfDeliveryFile(req, res, next)
);

export const deliveryRoutes = router;
