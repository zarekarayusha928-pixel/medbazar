import { Request, Response, NextFunction } from 'express';
import { loyaltyService } from '../services/loyalty/loyalty.service.js';
import { orderService } from '../services/order.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export class LoyaltyController {
  async getMyWallet(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const userId = req.user.id || (req.user as any).userId;
      const summary = await loyaltyService.getWalletSummary(userId);
      sendSuccess(res, summary);
    } catch (err) {
      next(err);
    }
  }

  async getAvailableOffers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const [coupons, campaigns, rules] = await Promise.all([
        loyaltyService.listCoupons(false),
        loyaltyService.listCampaigns(false),
        loyaltyService.getRules(),
      ]);
      sendSuccess(res, { coupons, campaigns, rules });
    } catch (err) {
      next(err);
    }
  }

  async previewRewards(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const userId = req.user.id || (req.user as any).userId;
      const priorOrders = await orderService.getCustomerActiveOrderCount(userId);
      const evaluation = await loyaltyService.evaluateCheckoutRewards({
        userId,
        items: req.body.items,
        couponCode: req.body.couponCode,
        redeemPoints: req.body.redeemPoints,
        customerPriorOrderCount: priorOrders,
      });
      sendSuccess(res, evaluation);
    } catch (err) {
      next(err);
    }
  }

  async applyReferralCode(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const userId = req.user.id || (req.user as any).userId;
      const priorOrders = await orderService.getCustomerActiveOrderCount(userId);
      const record = await loyaltyService.applyReferralCode(
        req.body.referralCode,
        req.user,
        priorOrders > 0
      );
      sendSuccess(res, record, 'Referral code applied. Bonus unlocks on your first qualifying OTC order.', 201);
    } catch (err) {
      next(err);
    }
  }

  async getAdminOverview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const overview = await loyaltyService.getAdminOverview(req.user);
      sendSuccess(res, overview);
    } catch (err) {
      next(err);
    }
  }

  async updateRules(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const rules = await loyaltyService.updateRules(req.body, req.user);
      sendSuccess(res, rules, 'Loyalty rules updated successfully.');
    } catch (err) {
      next(err);
    }
  }

  async createCoupon(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const coupon = await loyaltyService.createCoupon(req.body, req.user);
      sendSuccess(res, coupon, 'Coupon created successfully.', 201);
    } catch (err) {
      next(err);
    }
  }

  async updateCoupon(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const coupon = await loyaltyService.updateCoupon(
        req.params.id as string,
        req.body,
        req.user
      );
      sendSuccess(res, coupon, 'Coupon updated successfully.');
    } catch (err) {
      next(err);
    }
  }

  async createCampaign(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const campaign = await loyaltyService.createCampaign(req.body, req.user);
      sendSuccess(res, campaign, 'Campaign created successfully.', 201);
    } catch (err) {
      next(err);
    }
  }

  async updateCampaign(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const campaign = await loyaltyService.updateCampaign(
        req.params.id as string,
        req.body,
        req.user
      );
      sendSuccess(res, campaign, 'Campaign updated successfully.');
    } catch (err) {
      next(err);
    }
  }

  async triggerExpirySweep(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      if (req.user.role !== 'PLATFORM_ADMIN') {
        throw ApiError.forbidden('Only Platform Administrators may trigger manual expiry sweeps.');
      }
      const userId = req.body?.userId || (req.user.id || (req.user as any).userId);
      const asOfDate = req.body?.asOfDate ? new Date(req.body.asOfDate) : new Date();
      if (Number.isNaN(asOfDate.getTime())) {
        throw ApiError.badRequest('Invalid asOfDate.');
      }
      const result = await loyaltyService.sweepExpiredPoints(userId, asOfDate);
      sendSuccess(res, result, 'Expiry sweep completed.');
    } catch (err) {
      next(err);
    }
  }
}

export const loyaltyController = new LoyaltyController();
