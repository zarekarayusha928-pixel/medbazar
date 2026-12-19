import { Router, Request, Response } from 'express';
import { authRoutes } from './auth.routes.js';
import { userRoutes } from './user.routes.js';
import { organizationRoutes } from './organization.routes.js';
import { branchRoutes } from './branch.routes.js';
import { medicineRoutes } from './medicine.routes.js';
import { inventoryRoutes } from './inventory.routes.js';
import { supplierRoutes } from './supplier.routes.js';
import { purchaseRoutes } from './purchase.routes.js';
import { posRoutes } from './pos.routes.js';
import { orderRoutes } from './order.routes.js';
import { prescriptionRoutes } from './prescription.routes.js';
import { paymentRoutes } from './payment.routes.js';
import { deliveryRoutes } from './delivery.routes.js';
import { notificationRoutes } from './notification.routes.js';
import { reportRoutes } from './report.routes.js';
import { aiRoutes } from './ai.routes.js';
import { inventoryAiRoutes } from './inventoryAi.routes.js';
import { verificationRoutes } from './verification.routes.js';
import { loyaltyRoutes } from './loyalty.routes.js';
import { userController } from '../controllers/user.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validate.js';
import { createUserSchema } from '../validators/user.validator.js';
import { prisma, isDbReachable, isTestInMemoryMode } from '../config/prisma.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

// Health check endpoint
router.get('/health', async (_req: Request, res: Response) => {
  let dbStatus = 'DISCONNECTED';
  try {
    // Quick query to test DB reachability with a timeout
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('DB Timeout')), 6000)
      ),
    ]);
    dbStatus = 'CONNECTED';
  } catch (err) {
    dbStatus = 'DISCONNECTED';
  }

  sendSuccess(res, {
    status: 'ONLINE',
    version: '1.0.0',
    service: 'medbazar-api',
    uptime: Math.floor(process.uptime()),
    database: dbStatus,
    timestamp: new Date().toISOString(),
  });
});

// Enforce real database availability outside test runs (never silently fall back to mock data)
router.use(async (_req, _res, next) => {
  if (isTestInMemoryMode()) {
    return next();
  }
  const reachable = await isDbReachable();
  if (!reachable) {
    return next(
      ApiError.serviceUnavailable(
        'PostgreSQL database is currently unreachable. Real API Mode cannot process requests or serve mock fallback data.',
        'DATABASE_UNAVAILABLE'
      )
    );
  }
  return next();
});

// Mount modules
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.get(
  '/staff',
  authenticate,
  authorizeRoles('PLATFORM_ADMIN', 'PHARMACY_OWNER', 'BRANCH_MANAGER'),
  (req, res, next) => userController.getStaff(req, res, next)
);
router.post(
  '/staff',
  authenticate,
  authorizeRoles('PLATFORM_ADMIN', 'PHARMACY_OWNER'),
  validateRequest(createUserSchema),
  (req, res, next) => userController.createUser(req, res, next)
);
router.use('/organizations', organizationRoutes);
router.use('/pharmacies', organizationRoutes); // Frontend alias
router.use('/branches', branchRoutes);
router.use('/medicines', medicineRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/suppliers', supplierRoutes);
router.use('/purchases', purchaseRoutes);
router.use('/pos', posRoutes);
router.use('/orders', orderRoutes);
router.use('/prescriptions', prescriptionRoutes);
router.use('/payments', paymentRoutes);
router.use('/deliveries', deliveryRoutes);
router.use('/notifications', notificationRoutes);
router.use('/reports', reportRoutes);
router.use('/ai', aiRoutes);
router.use('/inventory-ai', inventoryAiRoutes);
router.use('/verification', verificationRoutes);
router.use('/loyalty', loyaltyRoutes);

export const apiRouter = router;


