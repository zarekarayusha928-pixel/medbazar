import { Router } from 'express';
import { inventoryAiController } from '../controllers/inventoryAi.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validate.js';
import {
  approveReorderSchema,
  dismissReorderSchema,
} from '../validators/inventoryAi.validator.js';

const router = Router();

// All AI inventory analytics endpoints require authentication
router.use(authenticate);

// 1. Inventory Insights (low stock, out of stock, near expiry, expired, fast/slow movers, sales trend)
router.get(
  '/insights',
  authorizeRoles('PLATFORM_ADMIN', 'PHARMACY_OWNER', 'BRANCH_MANAGER', 'PHARMACIST'),
  (req, res, next) => inventoryAiController.getInsights(req, res, next)
);

// 2. Demand Forecasting (historical vs AI estimated demand, lead times, pending POs, AI safety gate)
router.get(
  '/forecast',
  authorizeRoles('PLATFORM_ADMIN', 'PHARMACY_OWNER', 'BRANCH_MANAGER', 'PHARMACIST'),
  (req, res, next) => inventoryAiController.getForecast(req, res, next)
);

// 3. Smart Reorder Suggestions (never auto-places orders)
router.get(
  '/reorders',
  authorizeRoles('PLATFORM_ADMIN', 'PHARMACY_OWNER', 'BRANCH_MANAGER', 'PHARMACIST'),
  (req, res, next) => inventoryAiController.getReorderSuggestions(req, res, next)
);

// 3b. Authorized Staff Approval Workflow -> creates PENDING Purchase Order
router.post(
  '/reorders/:id/approve',
  authorizeRoles('PLATFORM_ADMIN', 'PHARMACY_OWNER', 'BRANCH_MANAGER', 'PHARMACIST'),
  validateRequest(approveReorderSchema),
  (req, res, next) => inventoryAiController.approveReorder(req, res, next)
);

// 3c. Dismiss Reorder Suggestion
router.post(
  '/reorders/:id/dismiss',
  authorizeRoles('PLATFORM_ADMIN', 'PHARMACY_OWNER', 'BRANCH_MANAGER', 'PHARMACIST'),
  validateRequest(dismissReorderSchema),
  (req, res, next) => inventoryAiController.dismissReorder(req, res, next)
);

// 4. Multi-Branch Intelligence (Pharmacy Owners & Platform Admins only, strict tenant isolation)
router.get(
  '/branch-comparison',
  authorizeRoles('PLATFORM_ADMIN', 'PHARMACY_OWNER'),
  (req, res, next) => inventoryAiController.getBranchComparison(req, res, next)
);

export const inventoryAiRoutes = router;
