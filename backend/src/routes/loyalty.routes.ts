import { Router } from 'express';
import { loyaltyController } from '../controllers/loyalty.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validate.js';
import {
  applyReferralSchema,
  createCampaignSchema,
  createCouponSchema,
  expireSweepSchema,
  previewRewardsSchema,
  updateCampaignSchema,
  updateCouponSchema,
  updateLoyaltyRulesSchema,
} from '../validators/loyalty.validator.js';

const router = Router();

// All loyalty routes require authenticated access
router.use(authenticate);

// Customer & self-wallet endpoints
router.get('/wallet', (req, res, next) => loyaltyController.getMyWallet(req, res, next));
router.get('/offers', (req, res, next) => loyaltyController.getAvailableOffers(req, res, next));

router.post(
  '/preview',
  authorizeRoles('CUSTOMER', 'PLATFORM_ADMIN'),
  validateRequest(previewRewardsSchema),
  (req, res, next) => loyaltyController.previewRewards(req, res, next)
);

router.post(
  '/referrals/claim',
  authorizeRoles('CUSTOMER'),
  validateRequest(applyReferralSchema),
  (req, res, next) => loyaltyController.applyReferralCode(req, res, next)
);

// Platform Admin governance endpoints
router.get(
  '/admin/overview',
  authorizeRoles('PLATFORM_ADMIN'),
  (req, res, next) => loyaltyController.getAdminOverview(req, res, next)
);

router.put(
  '/admin/rules',
  authorizeRoles('PLATFORM_ADMIN'),
  validateRequest(updateLoyaltyRulesSchema),
  (req, res, next) => loyaltyController.updateRules(req, res, next)
);

router.post(
  '/admin/coupons',
  authorizeRoles('PLATFORM_ADMIN'),
  validateRequest(createCouponSchema),
  (req, res, next) => loyaltyController.createCoupon(req, res, next)
);

router.patch(
  '/admin/coupons/:id',
  authorizeRoles('PLATFORM_ADMIN'),
  validateRequest(updateCouponSchema),
  (req, res, next) => loyaltyController.updateCoupon(req, res, next)
);

router.post(
  '/admin/campaigns',
  authorizeRoles('PLATFORM_ADMIN'),
  validateRequest(createCampaignSchema),
  (req, res, next) => loyaltyController.createCampaign(req, res, next)
);

router.patch(
  '/admin/campaigns/:id',
  authorizeRoles('PLATFORM_ADMIN'),
  validateRequest(updateCampaignSchema),
  (req, res, next) => loyaltyController.updateCampaign(req, res, next)
);

router.post(
  '/admin/expire-sweep',
  authorizeRoles('PLATFORM_ADMIN'),
  validateRequest(expireSweepSchema),
  (req, res, next) => loyaltyController.triggerExpirySweep(req, res, next)
);

export const loyaltyRoutes = router;
