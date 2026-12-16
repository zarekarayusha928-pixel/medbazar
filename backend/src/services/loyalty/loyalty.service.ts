import crypto from 'node:crypto';
import { prisma, isDbReachable } from '../../config/prisma.js';
import { ApiError } from '../../utils/apiError.js';
import { AuthenticatedUser } from '../../types/index.js';
import {
  assertCompliantPromotionPayload,
  assertCompliantRulesUpdate,
  LOYALTY_COMPLIANCE_NOTICE,
  partitionOrderEligibility,
} from './complianceGuard.js';
import {
  CampaignType,
  CheckoutRewardEvaluation,
  CheckoutRewardItem,
  CouponDiscountType,
  LoyaltyCouponRecord,
  LoyaltyLedgerEntry,
  LoyaltyRulesConfig,
  LoyaltyTransactionType,
  LoyaltyWalletSummary,
  PromotionalCampaignRecord,
  ReferralRecordDto,
} from './types.js';

interface InternalWalletState {
  id: string;
  userId: string;
  referralCode: string;
  referredByUserId?: string | null;
  availablePoints: number;
  totalEarned: number;
  totalRedeemed: number;
  totalExpired: number;
  totalReversed: number;
  totalRestored: number;
  createdAt: string;
  updatedAt: string;
}

interface InternalCouponRedemption {
  id: string;
  couponId: string;
  userId: string;
  orderId: string;
  discountAmount: number;
  status: 'APPLIED' | 'CANCELLED';
  createdAt: string;
}

const now = Date.now();

let currentRules: LoyaltyRulesConfig = {
  isEnabled: true,
  earnRatePer100Inr: 5,
  pointValueInr: 1,
  minEligibleOrderAmount: 100,
  maxPointsPerOrder: 250,
  pointsExpiryDays: 180,
  maxRedemptionPercentOfOrder: 25,
  maxRedeemablePointsPerOrder: 500,
  minRedemptionPoints: 25,
  referralBonusPoints: 50,
  referralMinOrderAmount: 300,
  excludePrescriptionMedicines: true,
  updatedAt: new Date(now).toISOString(),
};

const walletsByUserId = new Map<string, InternalWalletState>();
const ledgerTransactions: LoyaltyLedgerEntry[] = [];
const promotionalCampaigns: PromotionalCampaignRecord[] = [
  {
    id: 'camp_first_order',
    name: 'First Wellness Order Welcome',
    description: '10% welcome discount and bonus wellness points on your first eligible non-prescription OTC order.',
    campaignType: 'FIRST_ORDER_WELCOME',
    bonusMultiplier: 1.5,
    minOrderAmount: 200,
    firstOrderOnly: true,
    appliesTo: 'OTC_ONLY',
    startsAt: new Date(now - 7 * 86_400_000).toISOString(),
    endsAt: new Date(now + 180 * 86_400_000).toISOString(),
    active: true,
    createdAt: new Date(now - 7 * 86_400_000).toISOString(),
    updatedAt: new Date(now - 7 * 86_400_000).toISOString(),
  },
  {
    id: 'camp_seasonal',
    name: 'Daily Wellness & Immunity Care',
    description: 'Seasonal 1.25x points boost on eligible vitamins and OTC immunity products.',
    campaignType: 'SEASONAL_WELLNESS',
    bonusMultiplier: 1.25,
    minOrderAmount: 300,
    firstOrderOnly: false,
    appliesTo: 'OTC_ONLY',
    startsAt: new Date(now - 3 * 86_400_000).toISOString(),
    endsAt: new Date(now + 90 * 86_400_000).toISOString(),
    active: true,
    createdAt: new Date(now - 3 * 86_400_000).toISOString(),
    updatedAt: new Date(now - 3 * 86_400_000).toISOString(),
  },
];

const loyaltyCoupons: LoyaltyCouponRecord[] = [
  {
    id: 'cpn_welcome10',
    code: 'WELCOME10',
    title: '10% Off First Wellness Order',
    description: 'Applies to non-prescription OTC health and wellness items only (max discount INR 100).',
    campaignId: 'camp_first_order',
    discountType: 'PERCENTAGE',
    discountValue: 10,
    maxDiscountAmount: 100,
    minOrderAmount: 200,
    firstOrderOnly: true,
    appliesTo: 'OTC_ONLY',
    validFrom: new Date(now - 7 * 86_400_000).toISOString(),
    expiresAt: new Date(now + 180 * 86_400_000).toISOString(),
    maxTotalRedemptions: 1000,
    currentRedemptions: 0,
    perCustomerLimit: 1,
    active: true,
    createdAt: new Date(now - 7 * 86_400_000).toISOString(),
    updatedAt: new Date(now - 7 * 86_400_000).toISOString(),
  },
  {
    id: 'cpn_wellness50',
    code: 'WELLNESS50',
    title: 'INR 50 Off Daily Wellness',
    description: 'Flat INR 50 off eligible OTC wellness purchases of INR 400 or more.',
    campaignId: 'camp_seasonal',
    discountType: 'FLAT',
    discountValue: 50,
    maxDiscountAmount: 50,
    minOrderAmount: 400,
    firstOrderOnly: false,
    appliesTo: 'OTC_ONLY',
    validFrom: new Date(now - 3 * 86_400_000).toISOString(),
    expiresAt: new Date(now + 90 * 86_400_000).toISOString(),
    maxTotalRedemptions: 500,
    currentRedemptions: 0,
    perCustomerLimit: 3,
    active: true,
    createdAt: new Date(now - 3 * 86_400_000).toISOString(),
    updatedAt: new Date(now - 3 * 86_400_000).toISOString(),
  },
];

const couponRedemptions: InternalCouponRedemption[] = [];
const referralRecords: ReferralRecordDto[] = [];

function makeReferralCode(userId: string): string {
  const clean = userId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(-6) || 'MEMBER';
  const suffix = crypto.createHash('sha256').update(userId).digest('hex').slice(0, 4).toUpperCase();
  return `MB-${clean}-${suffix}`;
}

function seedDefaultCustomerWallet(): void {
  if (walletsByUserId.has('usr_cust_1')) return;
  const walletId = 'wal_seed_cust_1';
  const created = new Date(now - 45 * 86_400_000).toISOString();
  walletsByUserId.set('usr_cust_1', {
    id: walletId,
    userId: 'usr_cust_1',
    referralCode: makeReferralCode('usr_cust_1'),
    referredByUserId: null,
    availablePoints: 120,
    totalEarned: 150,
    totalRedeemed: 20,
    totalExpired: 10,
    totalReversed: 0,
    totalRestored: 0,
    createdAt: created,
    updatedAt: new Date(now - 2 * 86_400_000).toISOString(),
  });

  ledgerTransactions.push(
    {
      id: 'ltx_seed_1',
      walletId,
      userId: 'usr_cust_1',
      type: 'EARN',
      points: 30,
      remainingPoints: 0,
      referenceType: 'ORDER',
      referenceId: 'ord_seed_legacy_0',
      idempotencyKey: 'earn:ord_seed_legacy_0',
      description: 'Earned on OTC wellness items',
      expiresAt: new Date(now - 5 * 86_400_000).toISOString(),
      expired: true,
      createdAt: new Date(now - 45 * 86_400_000).toISOString(),
    },
    {
      id: 'ltx_seed_2',
      walletId,
      userId: 'usr_cust_1',
      type: 'REDEEM',
      points: -20,
      remainingPoints: 0,
      referenceType: 'ORDER',
      referenceId: 'ord_seed_legacy_1',
      idempotencyKey: 'redeem:ord_seed_legacy_1',
      description: 'Redeemed 20 pts (INR 20 discount)',
      expiresAt: null,
      expired: false,
      createdAt: new Date(now - 25 * 86_400_000).toISOString(),
    },
    {
      id: 'ltx_seed_3',
      walletId,
      userId: 'usr_cust_1',
      type: 'EXPIRE',
      points: -10,
      remainingPoints: 0,
      referenceType: 'LOT_EXPIRY',
      referenceId: 'ltx_seed_1',
      idempotencyKey: 'expire:ltx_seed_1',
      description: 'Points lot expired after validity window',
      expiresAt: null,
      expired: false,
      createdAt: new Date(now - 5 * 86_400_000).toISOString(),
    },
    {
      id: 'ltx_seed_4',
      walletId,
      userId: 'usr_cust_1',
      type: 'EARN',
      points: 120,
      remainingPoints: 120,
      referenceType: 'ORDER',
      referenceId: 'ord_101',
      idempotencyKey: 'earn:ord_101',
      description: 'Earned on eligible OTC wellness purchase (#MB-ORD-2026-8801)',
      expiresAt: new Date(now + 150 * 86_400_000).toISOString(),
      expired: false,
      createdAt: new Date(now - 2 * 86_400_000).toISOString(),
    }
  );
}

seedDefaultCustomerWallet();

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export class LoyaltyService {
  /**
   * Ensures wallet exists for a customer user.
   */
  private getOrCreateMockWallet(userId: string): InternalWalletState {
    let wallet = walletsByUserId.get(userId);
    if (!wallet) {
      const nowIso = new Date().toISOString();
      wallet = {
        id: `wal_${crypto.randomUUID()}`,
        userId,
        referralCode: makeReferralCode(userId),
        referredByUserId: null,
        availablePoints: 0,
        totalEarned: 0,
        totalRedeemed: 0,
        totalExpired: 0,
        totalReversed: 0,
        totalRestored: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      walletsByUserId.set(userId, wallet);
    }
    return wallet;
  }

  private async getOrCreateDbWallet(userId: string) {
    let wallet = await prisma.loyaltyWallet.findUnique({ where: { userId } });
    if (!wallet) {
      wallet = await prisma.loyaltyWallet.create({
        data: {
          userId,
          referralCode: makeReferralCode(userId),
        },
      });
    }
    return wallet;
  }

  /**
   * Expires any credit lots whose expiresAt <= asOfDate, creating EXPIRE audit entries idempotently.
   */
  async sweepExpiredPoints(
    userId: string,
    asOfDate: Date = new Date()
  ): Promise<{ expiredCount: number; expiredPoints: number }> {
    const asOfMs = asOfDate.getTime();
    let expiredCount = 0;
    let expiredPoints = 0;

    if (await isDbReachable()) {
      try {
        const wallet = await prisma.loyaltyWallet.findUnique({ where: { userId } });
        if (wallet) {
          const lots = await prisma.loyaltyTransaction.findMany({
            where: {
              userId,
              type: { in: ['EARN', 'REFERRAL_BONUS', 'REFUND_RESTORE'] },
              expired: false,
              remainingPoints: { gt: 0 },
              expiresAt: { lte: asOfDate },
            },
            orderBy: { expiresAt: 'asc' },
          });

          for (const lot of lots) {
            const expireKey = `expire:${lot.id}`;
            const already = await prisma.loyaltyTransaction.findUnique({
              where: { idempotencyKey: expireKey },
            });
            if (already) continue;

            const pts = lot.remainingPoints;
            await prisma.$transaction(async (tx) => {
              await tx.loyaltyTransaction.update({
                where: { id: lot.id },
                data: { remainingPoints: 0, expired: true },
              });
              await tx.loyaltyTransaction.create({
                data: {
                  walletId: wallet.id,
                  userId,
                  type: 'EXPIRE',
                  points: -pts,
                  remainingPoints: 0,
                  referenceType: 'LOT_EXPIRY',
                  referenceId: lot.id,
                  idempotencyKey: expireKey,
                  description: `Expired ${pts} points from lot ${lot.id}`,
                },
              });
              await tx.loyaltyWallet.update({
                where: { id: wallet.id },
                data: {
                  availablePoints: Math.max(0, wallet.availablePoints - pts),
                  totalExpired: { increment: pts },
                },
              });
            });

            expiredCount += 1;
            expiredPoints += pts;
          }
          return { expiredCount, expiredPoints };
        }
      } catch {
        // Fallback below
      }
    }

    const wallet = this.getOrCreateMockWallet(userId);
    const activeLots = ledgerTransactions.filter(
      (tx) =>
        tx.userId === userId &&
        (tx.type === 'EARN' || tx.type === 'REFERRAL_BONUS' || tx.type === 'REFUND_RESTORE') &&
        !tx.expired &&
        tx.remainingPoints > 0 &&
        tx.expiresAt &&
        new Date(tx.expiresAt).getTime() <= asOfMs
    );

    for (const lot of activeLots) {
      const expireKey = `expire:${lot.id}`;
      if (ledgerTransactions.some((t) => t.idempotencyKey === expireKey)) continue;

      const pts = lot.remainingPoints;
      lot.remainingPoints = 0;
      lot.expired = true;

      ledgerTransactions.unshift({
        id: `ltx_${crypto.randomUUID()}`,
        walletId: wallet.id,
        userId,
        type: 'EXPIRE',
        points: -pts,
        remainingPoints: 0,
        referenceType: 'LOT_EXPIRY',
        referenceId: lot.id,
        idempotencyKey: expireKey,
        description: `Expired ${pts} reward points after expiry window`,
        expiresAt: null,
        expired: false,
        createdAt: new Date(asOfMs).toISOString(),
      });

      wallet.availablePoints = Math.max(0, wallet.availablePoints - pts);
      wallet.totalExpired += pts;
      wallet.updatedAt = new Date().toISOString();
      expiredCount += 1;
      expiredPoints += pts;
    }

    return { expiredCount, expiredPoints };
  }

  /**
   * Returns current global reward rules.
   */
  async getRules(): Promise<LoyaltyRulesConfig> {
    if (await isDbReachable()) {
      try {
        let cfg = await prisma.loyaltyConfig.findUnique({ where: { id: 'default' } });
        if (!cfg) {
          cfg = await prisma.loyaltyConfig.create({ data: { id: 'default' } });
        }
        return {
          isEnabled: cfg.isEnabled,
          earnRatePer100Inr: cfg.earnRatePer100Inr,
          pointValueInr: Number(cfg.pointValueInr),
          minEligibleOrderAmount: Number(cfg.minEligibleOrderAmount),
          maxPointsPerOrder: cfg.maxPointsPerOrder,
          pointsExpiryDays: cfg.pointsExpiryDays,
          maxRedemptionPercentOfOrder: cfg.maxRedemptionPercentOfOrder,
          maxRedeemablePointsPerOrder: cfg.maxRedeemablePointsPerOrder,
          minRedemptionPoints: cfg.minRedemptionPoints,
          referralBonusPoints: cfg.referralBonusPoints,
          referralMinOrderAmount: Number(cfg.referralMinOrderAmount),
          excludePrescriptionMedicines: cfg.excludePrescriptionMedicines,
          updatedAt: cfg.updatedAt.toISOString(),
        };
      } catch {
        // Fallback below
      }
    }

    return { ...currentRules };
  }

  /**
   * Updates reward rules (PLATFORM_ADMIN only).
   */
  async updateRules(
    updates: Partial<LoyaltyRulesConfig>,
    adminUser: AuthenticatedUser
  ): Promise<LoyaltyRulesConfig> {
    if (adminUser.role !== 'PLATFORM_ADMIN') {
      throw ApiError.forbidden('Only Platform Administrators may configure loyalty reward rules.');
    }

    assertCompliantRulesUpdate(updates);
    const adminId = adminUser.id || (adminUser as any).userId;

    if (await isDbReachable()) {
      try {
        const updated = await prisma.loyaltyConfig.upsert({
          where: { id: 'default' },
          create: {
            id: 'default',
            ...updates,
            excludePrescriptionMedicines: true,
            updatedById: adminId,
          },
          update: {
            ...updates,
            excludePrescriptionMedicines: true,
            updatedById: adminId,
          },
        });
        return {
          isEnabled: updated.isEnabled,
          earnRatePer100Inr: updated.earnRatePer100Inr,
          pointValueInr: Number(updated.pointValueInr),
          minEligibleOrderAmount: Number(updated.minEligibleOrderAmount),
          maxPointsPerOrder: updated.maxPointsPerOrder,
          pointsExpiryDays: updated.pointsExpiryDays,
          maxRedemptionPercentOfOrder: updated.maxRedemptionPercentOfOrder,
          maxRedeemablePointsPerOrder: updated.maxRedeemablePointsPerOrder,
          minRedemptionPoints: updated.minRedemptionPoints,
          referralBonusPoints: updated.referralBonusPoints,
          referralMinOrderAmount: Number(updated.referralMinOrderAmount),
          excludePrescriptionMedicines: updated.excludePrescriptionMedicines,
          updatedAt: updated.updatedAt.toISOString(),
        };
      } catch {
        // Fallback below
      }
    }

    currentRules = {
      ...currentRules,
      ...updates,
      excludePrescriptionMedicines: true,
      updatedAt: new Date().toISOString(),
    };
    return { ...currentRules };
  }

  /**
   * Returns complete Customer Wallet balance, expiry info, rules summary, and transaction ledger.
   */
  async getWalletSummary(
    userId: string,
    asOfDate: Date = new Date()
  ): Promise<LoyaltyWalletSummary> {
    await this.sweepExpiredPoints(userId, asOfDate);
    const rules = await this.getRules();
    const soonThresholdMs = asOfDate.getTime() + 14 * 86_400_000;

    if (await isDbReachable()) {
      try {
        const wallet = await this.getOrCreateDbWallet(userId);
        const txs = await prisma.loyaltyTransaction.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: 100,
        });

        const expiringSoonPoints = txs
          .filter(
            (t) =>
              !t.expired &&
              t.remainingPoints > 0 &&
              t.expiresAt &&
              t.expiresAt.getTime() <= soonThresholdMs
          )
          .reduce((sum, t) => sum + t.remainingPoints, 0);

        return {
          walletId: wallet.id,
          userId: wallet.userId,
          referralCode: wallet.referralCode,
          referredByUserId: wallet.referredByUserId,
          availablePoints: wallet.availablePoints,
          availableValueInr: round2(wallet.availablePoints * rules.pointValueInr),
          pointsEarned: wallet.totalEarned,
          pointsRedeemed: wallet.totalRedeemed,
          expiredPoints: wallet.totalExpired,
          reversedPoints: wallet.totalReversed,
          restoredPoints: wallet.totalRestored,
          expiringSoonPoints,
          complianceNotice: LOYALTY_COMPLIANCE_NOTICE,
          rules,
          transactions: txs.map((t) => ({
            id: t.id,
            walletId: t.walletId,
            userId: t.userId,
            type: t.type as LoyaltyTransactionType,
            points: t.points,
            remainingPoints: t.remainingPoints,
            referenceType: t.referenceType,
            referenceId: t.referenceId,
            idempotencyKey: t.idempotencyKey,
            description: t.description,
            expiresAt: t.expiresAt ? t.expiresAt.toISOString() : null,
            expired: t.expired,
            createdAt: t.createdAt.toISOString(),
          })),
        };
      } catch {
        // Fallback below
      }
    }

    const wallet = this.getOrCreateMockWallet(userId);
    const txs = ledgerTransactions
      .filter((t) => t.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const expiringSoonPoints = txs
      .filter(
        (t) =>
          !t.expired &&
          t.remainingPoints > 0 &&
          t.expiresAt &&
          new Date(t.expiresAt).getTime() <= soonThresholdMs
      )
      .reduce((sum, t) => sum + t.remainingPoints, 0);

    return {
      walletId: wallet.id,
      userId: wallet.userId,
      referralCode: wallet.referralCode,
      referredByUserId: wallet.referredByUserId,
      availablePoints: wallet.availablePoints,
      availableValueInr: round2(wallet.availablePoints * rules.pointValueInr),
      pointsEarned: wallet.totalEarned,
      pointsRedeemed: wallet.totalRedeemed,
      expiredPoints: wallet.totalExpired,
      reversedPoints: wallet.totalReversed,
      restoredPoints: wallet.totalRestored,
      expiringSoonPoints,
      complianceNotice: LOYALTY_COMPLIANCE_NOTICE,
      rules,
      transactions: txs,
    };
  }

  /**
   * Lists coupons (all for admin; active unexpired for customers).
   */
  async listCoupons(includeInactive = false): Promise<LoyaltyCouponRecord[]> {
    const nowDate = new Date();
    if (await isDbReachable()) {
      try {
        const where: any = includeInactive
          ? {}
          : {
              active: true,
              expiresAt: { gt: nowDate },
            };
        const rows = await prisma.loyaltyCoupon.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        });
        return rows.map((c) => ({
          id: c.id,
          code: c.code,
          title: c.title,
          description: c.description,
          campaignId: c.campaignId,
          discountType: c.discountType as CouponDiscountType,
          discountValue: Number(c.discountValue),
          maxDiscountAmount: c.maxDiscountAmount ? Number(c.maxDiscountAmount) : null,
          minOrderAmount: Number(c.minOrderAmount),
          firstOrderOnly: c.firstOrderOnly,
          appliesTo: 'OTC_ONLY',
          validFrom: c.validFrom.toISOString(),
          expiresAt: c.expiresAt.toISOString(),
          maxTotalRedemptions: c.maxTotalRedemptions,
          currentRedemptions: c.currentRedemptions,
          perCustomerLimit: c.perCustomerLimit,
          active: c.active,
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
        }));
      } catch {
        // Fallback below
      }
    }

    const nowMs = nowDate.getTime();
    return loyaltyCoupons.filter(
      (c) => includeInactive || (c.active && new Date(c.expiresAt).getTime() > nowMs)
    );
  }

  /**
   * Creates a compliant OTC coupon (PLATFORM_ADMIN only).
   */
  async createCoupon(
    input: {
      code: string;
      title: string;
      description: string;
      campaignId?: string;
      discountType: CouponDiscountType;
      discountValue: number;
      maxDiscountAmount?: number | null;
      minOrderAmount?: number;
      firstOrderOnly?: boolean;
      appliesTo?: string;
      validFrom?: string;
      expiresAt: string;
      maxTotalRedemptions?: number | null;
      perCustomerLimit?: number;
      active?: boolean;
    },
    adminUser: AuthenticatedUser
  ): Promise<LoyaltyCouponRecord> {
    if (adminUser.role !== 'PLATFORM_ADMIN') {
      throw ApiError.forbidden('Only Platform Administrators may create promotional coupons.');
    }

    assertCompliantPromotionPayload({
      titleOrName: input.title,
      description: input.description,
      appliesTo: input.appliesTo,
      discountType: input.discountType,
      discountValue: input.discountValue,
    });

    const normalizedCode = input.code.trim().toUpperCase();
    const validFromDate = input.validFrom ? new Date(input.validFrom) : new Date();
    const expiresDate = new Date(input.expiresAt);
    if (Number.isNaN(validFromDate.getTime()) || Number.isNaN(expiresDate.getTime())) {
      throw ApiError.badRequest('Valid validFrom and expiresAt dates are required.');
    }
    if (expiresDate.getTime() <= validFromDate.getTime()) {
      throw ApiError.badRequest('Coupon expiry date must be later than start date.');
    }

    const adminId = adminUser.id || (adminUser as any).userId;

    if (await isDbReachable()) {
      try {
        const existing = await prisma.loyaltyCoupon.findUnique({ where: { code: normalizedCode } });
        if (existing) {
          throw ApiError.conflict(`Coupon code '${normalizedCode}' already exists.`);
        }
        const created = await prisma.loyaltyCoupon.create({
          data: {
            code: normalizedCode,
            title: input.title.trim(),
            description: input.description.trim(),
            campaignId: input.campaignId || null,
            discountType: input.discountType,
            discountValue: input.discountValue,
            maxDiscountAmount: input.maxDiscountAmount ?? null,
            minOrderAmount: input.minOrderAmount ?? 0,
            firstOrderOnly: Boolean(input.firstOrderOnly),
            appliesTo: 'OTC_ONLY',
            validFrom: validFromDate,
            expiresAt: expiresDate,
            maxTotalRedemptions: input.maxTotalRedemptions ?? null,
            perCustomerLimit: input.perCustomerLimit ?? 1,
            active: input.active ?? true,
            createdById: adminId,
          },
        });
        return {
          id: created.id,
          code: created.code,
          title: created.title,
          description: created.description,
          campaignId: created.campaignId,
          discountType: created.discountType as CouponDiscountType,
          discountValue: Number(created.discountValue),
          maxDiscountAmount: created.maxDiscountAmount ? Number(created.maxDiscountAmount) : null,
          minOrderAmount: Number(created.minOrderAmount),
          firstOrderOnly: created.firstOrderOnly,
          appliesTo: 'OTC_ONLY',
          validFrom: created.validFrom.toISOString(),
          expiresAt: created.expiresAt.toISOString(),
          maxTotalRedemptions: created.maxTotalRedemptions,
          currentRedemptions: created.currentRedemptions,
          perCustomerLimit: created.perCustomerLimit,
          active: created.active,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        };
      } catch (err) {
        if (err instanceof ApiError) throw err;
      }
    }

    if (loyaltyCoupons.some((c) => c.code === normalizedCode)) {
      throw ApiError.conflict(`Coupon code '${normalizedCode}' already exists.`);
    }

    const nowIso = new Date().toISOString();
    const record: LoyaltyCouponRecord = {
      id: `cpn_${crypto.randomUUID()}`,
      code: normalizedCode,
      title: input.title.trim(),
      description: input.description.trim(),
      campaignId: input.campaignId || null,
      discountType: input.discountType,
      discountValue: input.discountValue,
      maxDiscountAmount: input.maxDiscountAmount ?? null,
      minOrderAmount: input.minOrderAmount ?? 0,
      firstOrderOnly: Boolean(input.firstOrderOnly),
      appliesTo: 'OTC_ONLY',
      validFrom: validFromDate.toISOString(),
      expiresAt: expiresDate.toISOString(),
      maxTotalRedemptions: input.maxTotalRedemptions ?? null,
      currentRedemptions: 0,
      perCustomerLimit: input.perCustomerLimit ?? 1,
      active: input.active ?? true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    loyaltyCoupons.unshift(record);
    return record;
  }

  /**
   * Updates/toggles a coupon (PLATFORM_ADMIN only).
   */
  async updateCoupon(
    id: string,
    updates: Partial<{
      active: boolean;
      expiresAt: string;
      maxTotalRedemptions: number | null;
      perCustomerLimit: number;
    }>,
    adminUser: AuthenticatedUser
  ): Promise<LoyaltyCouponRecord> {
    if (adminUser.role !== 'PLATFORM_ADMIN') {
      throw ApiError.forbidden('Only Platform Administrators may modify coupons.');
    }

    if (await isDbReachable()) {
      try {
        const existing = await prisma.loyaltyCoupon.findUnique({ where: { id } });
        if (!existing) throw ApiError.notFound(`Coupon '${id}' not found.`);
        const updated = await prisma.loyaltyCoupon.update({
          where: { id },
          data: {
            ...(updates.active !== undefined ? { active: updates.active } : {}),
            ...(updates.expiresAt ? { expiresAt: new Date(updates.expiresAt) } : {}),
            ...(updates.maxTotalRedemptions !== undefined
              ? { maxTotalRedemptions: updates.maxTotalRedemptions }
              : {}),
            ...(updates.perCustomerLimit !== undefined
              ? { perCustomerLimit: updates.perCustomerLimit }
              : {}),
          },
        });
        return {
          id: updated.id,
          code: updated.code,
          title: updated.title,
          description: updated.description,
          campaignId: updated.campaignId,
          discountType: updated.discountType as CouponDiscountType,
          discountValue: Number(updated.discountValue),
          maxDiscountAmount: updated.maxDiscountAmount ? Number(updated.maxDiscountAmount) : null,
          minOrderAmount: Number(updated.minOrderAmount),
          firstOrderOnly: updated.firstOrderOnly,
          appliesTo: 'OTC_ONLY',
          validFrom: updated.validFrom.toISOString(),
          expiresAt: updated.expiresAt.toISOString(),
          maxTotalRedemptions: updated.maxTotalRedemptions,
          currentRedemptions: updated.currentRedemptions,
          perCustomerLimit: updated.perCustomerLimit,
          active: updated.active,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        };
      } catch (err) {
        if (err instanceof ApiError) throw err;
      }
    }

    const coupon = loyaltyCoupons.find((c) => c.id === id);
    if (!coupon) throw ApiError.notFound(`Coupon '${id}' not found.`);
    if (updates.active !== undefined) coupon.active = updates.active;
    if (updates.expiresAt) coupon.expiresAt = new Date(updates.expiresAt).toISOString();
    if (updates.maxTotalRedemptions !== undefined) {
      coupon.maxTotalRedemptions = updates.maxTotalRedemptions;
    }
    if (updates.perCustomerLimit !== undefined) {
      coupon.perCustomerLimit = updates.perCustomerLimit;
    }
    coupon.updatedAt = new Date().toISOString();
    return { ...coupon };
  }

  /**
   * Lists promotional campaigns.
   */
  async listCampaigns(includeInactive = false): Promise<PromotionalCampaignRecord[]> {
    const nowDate = new Date();
    if (await isDbReachable()) {
      try {
        const where: any = includeInactive
          ? {}
          : { active: true, endsAt: { gt: nowDate } };
        const rows = await prisma.promotionalCampaign.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        });
        return rows.map((c) => ({
          id: c.id,
          name: c.name,
          description: c.description,
          campaignType: c.campaignType as CampaignType,
          bonusMultiplier: Number(c.bonusMultiplier),
          minOrderAmount: Number(c.minOrderAmount),
          firstOrderOnly: c.firstOrderOnly,
          appliesTo: 'OTC_ONLY',
          startsAt: c.startsAt.toISOString(),
          endsAt: c.endsAt.toISOString(),
          active: c.active,
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
        }));
      } catch {
        // Fallback below
      }
    }

    const nowMs = nowDate.getTime();
    return promotionalCampaigns.filter(
      (c) => includeInactive || (c.active && new Date(c.endsAt).getTime() > nowMs)
    );
  }

  /**
   * Creates a compliant promotional campaign (PLATFORM_ADMIN only).
   */
  async createCampaign(
    input: {
      name: string;
      description: string;
      campaignType: CampaignType;
      bonusMultiplier?: number;
      minOrderAmount?: number;
      firstOrderOnly?: boolean;
      appliesTo?: string;
      startsAt?: string;
      endsAt: string;
      active?: boolean;
    },
    adminUser: AuthenticatedUser
  ): Promise<PromotionalCampaignRecord> {
    if (adminUser.role !== 'PLATFORM_ADMIN') {
      throw ApiError.forbidden('Only Platform Administrators may create promotional campaigns.');
    }

    assertCompliantPromotionPayload({
      titleOrName: input.name,
      description: input.description,
      appliesTo: input.appliesTo,
      bonusMultiplier: input.bonusMultiplier,
    });

    const startsDate = input.startsAt ? new Date(input.startsAt) : new Date();
    const endsDate = new Date(input.endsAt);
    if (Number.isNaN(startsDate.getTime()) || Number.isNaN(endsDate.getTime())) {
      throw ApiError.badRequest('Valid startsAt and endsAt dates are required.');
    }
    if (endsDate.getTime() <= startsDate.getTime()) {
      throw ApiError.badRequest('Campaign end date must be after start date.');
    }

    const adminId = adminUser.id || (adminUser as any).userId;

    if (await isDbReachable()) {
      try {
        const created = await prisma.promotionalCampaign.create({
          data: {
            name: input.name.trim(),
            description: input.description.trim(),
            campaignType: input.campaignType,
            bonusMultiplier: input.bonusMultiplier ?? 1,
            minOrderAmount: input.minOrderAmount ?? 0,
            firstOrderOnly: Boolean(input.firstOrderOnly),
            appliesTo: 'OTC_ONLY',
            startsAt: startsDate,
            endsAt: endsDate,
            active: input.active ?? true,
            createdById: adminId,
          },
        });
        return {
          id: created.id,
          name: created.name,
          description: created.description,
          campaignType: created.campaignType as CampaignType,
          bonusMultiplier: Number(created.bonusMultiplier),
          minOrderAmount: Number(created.minOrderAmount),
          firstOrderOnly: created.firstOrderOnly,
          appliesTo: 'OTC_ONLY',
          startsAt: created.startsAt.toISOString(),
          endsAt: created.endsAt.toISOString(),
          active: created.active,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        };
      } catch {
        // Fallback below
      }
    }

    const nowIso = new Date().toISOString();
    const record: PromotionalCampaignRecord = {
      id: `camp_${crypto.randomUUID()}`,
      name: input.name.trim(),
      description: input.description.trim(),
      campaignType: input.campaignType,
      bonusMultiplier: input.bonusMultiplier ?? 1,
      minOrderAmount: input.minOrderAmount ?? 0,
      firstOrderOnly: Boolean(input.firstOrderOnly),
      appliesTo: 'OTC_ONLY',
      startsAt: startsDate.toISOString(),
      endsAt: endsDate.toISOString(),
      active: input.active ?? true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    promotionalCampaigns.unshift(record);
    return record;
  }

  /**
   * Toggles/updates promotional campaign (PLATFORM_ADMIN only).
   */
  async updateCampaign(
    id: string,
    updates: Partial<{ active: boolean; endsAt: string; bonusMultiplier: number }>,
    adminUser: AuthenticatedUser
  ): Promise<PromotionalCampaignRecord> {
    if (adminUser.role !== 'PLATFORM_ADMIN') {
      throw ApiError.forbidden('Only Platform Administrators may modify promotional campaigns.');
    }

    if (
      updates.bonusMultiplier !== undefined &&
      (updates.bonusMultiplier < 1 || updates.bonusMultiplier > 3)
    ) {
      throw ApiError.badRequest('Bonus multiplier must remain between 1x and 3x.');
    }

    if (await isDbReachable()) {
      try {
        const existing = await prisma.promotionalCampaign.findUnique({ where: { id } });
        if (!existing) throw ApiError.notFound(`Campaign '${id}' not found.`);
        const updated = await prisma.promotionalCampaign.update({
          where: { id },
          data: {
            ...(updates.active !== undefined ? { active: updates.active } : {}),
            ...(updates.endsAt ? { endsAt: new Date(updates.endsAt) } : {}),
            ...(updates.bonusMultiplier !== undefined
              ? { bonusMultiplier: updates.bonusMultiplier }
              : {}),
          },
        });
        return {
          id: updated.id,
          name: updated.name,
          description: updated.description,
          campaignType: updated.campaignType as CampaignType,
          bonusMultiplier: Number(updated.bonusMultiplier),
          minOrderAmount: Number(updated.minOrderAmount),
          firstOrderOnly: updated.firstOrderOnly,
          appliesTo: 'OTC_ONLY',
          startsAt: updated.startsAt.toISOString(),
          endsAt: updated.endsAt.toISOString(),
          active: updated.active,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        };
      } catch (err) {
        if (err instanceof ApiError) throw err;
      }
    }

    const camp = promotionalCampaigns.find((c) => c.id === id);
    if (!camp) throw ApiError.notFound(`Campaign '${id}' not found.`);
    if (updates.active !== undefined) camp.active = updates.active;
    if (updates.endsAt) camp.endsAt = new Date(updates.endsAt).toISOString();
    if (updates.bonusMultiplier !== undefined) camp.bonusMultiplier = updates.bonusMultiplier;
    camp.updatedAt = new Date().toISOString();
    return { ...camp };
  }

  /**
   * Claims a referral code for a new referee customer before/at their first qualifying order.
   */
  async applyReferralCode(
    referralCode: string,
    refereeUser: AuthenticatedUser,
    hasPriorOrders = false
  ): Promise<ReferralRecordDto> {
    if (refereeUser.role !== 'CUSTOMER') {
      throw ApiError.forbidden('Only customer accounts can claim referral rewards.');
    }

    const refereeUserId = refereeUser.id || (refereeUser as any).userId;
    const normalizedCode = referralCode.trim().toUpperCase();
    const rules = await this.getRules();

    if (await isDbReachable()) {
      try {
        const existingRef = await prisma.referralRecord.findUnique({
          where: { refereeUserId },
        });
        if (existingRef) {
          throw ApiError.conflict('Referral code has already been claimed on this account.');
        }

        const referrerWallet = await prisma.loyaltyWallet.findUnique({
          where: { referralCode: normalizedCode },
        });
        if (!referrerWallet) {
          throw ApiError.notFound(`Referral code '${normalizedCode}' not found.`);
        }
        if (referrerWallet.userId === refereeUserId) {
          throw ApiError.badRequest('Self-referral is not permitted.');
        }

        const priorOrdersCount = await prisma.order.count({
          where: {
            customerId: refereeUserId,
            status: { notIn: ['CANCELLED', 'REJECTED'] },
          },
        });
        if (priorOrdersCount > 0 || hasPriorOrders) {
          throw ApiError.badRequest('Referral rewards are available only before your first completed order.');
        }

        const refereeWallet = await this.getOrCreateDbWallet(refereeUserId);
        await prisma.loyaltyWallet.update({
          where: { id: refereeWallet.id },
          data: { referredByUserId: referrerWallet.userId },
        });

        const record = await prisma.referralRecord.create({
          data: {
            referrerUserId: referrerWallet.userId,
            refereeUserId,
            referralCode: normalizedCode,
            status: 'PENDING',
            bonusPoints: rules.referralBonusPoints,
          },
        });
        return {
          id: record.id,
          referrerUserId: record.referrerUserId,
          refereeUserId: record.refereeUserId,
          referralCode: record.referralCode,
          status: record.status as ReferralRecordDto['status'],
          bonusPoints: record.bonusPoints,
          orderId: record.orderId,
          completedAt: record.completedAt ? record.completedAt.toISOString() : null,
          createdAt: record.createdAt.toISOString(),
        };
      } catch (err) {
        if (err instanceof ApiError) throw err;
      }
    }

    if (referralRecords.some((r) => r.refereeUserId === refereeUserId)) {
      throw ApiError.conflict('Referral code has already been claimed on this account.');
    }

    const referrerWallet = Array.from(walletsByUserId.values()).find(
      (w) => w.referralCode === normalizedCode
    );
    if (!referrerWallet) {
      throw ApiError.notFound(`Referral code '${normalizedCode}' not found.`);
    }
    if (referrerWallet.userId === refereeUserId) {
      throw ApiError.badRequest('Self-referral is not permitted.');
    }
    if (hasPriorOrders) {
      throw ApiError.badRequest('Referral rewards are available only for first-time customers.');
    }

    const refereeWallet = this.getOrCreateMockWallet(refereeUserId);
    refereeWallet.referredByUserId = referrerWallet.userId;

    const record: ReferralRecordDto = {
      id: `ref_${crypto.randomUUID()}`,
      referrerUserId: referrerWallet.userId,
      refereeUserId,
      referralCode: normalizedCode,
      status: 'PENDING',
      bonusPoints: rules.referralBonusPoints,
      orderId: null,
      completedAt: null,
      createdAt: new Date().toISOString(),
    };
    referralRecords.unshift(record);
    return record;
  }

  /**
   * Computes eligible discounts & point redemptions server-side with full safety & compliance checks.
   */
  async evaluateCheckoutRewards(params: {
    userId: string;
    items: CheckoutRewardItem[];
    couponCode?: string;
    redeemPoints?: number;
    customerPriorOrderCount: number;
    asOfDate?: Date;
  }): Promise<CheckoutRewardEvaluation> {
    const checkDate = params.asOfDate || new Date();
    const checkMs = checkDate.getTime();
    await this.sweepExpiredPoints(params.userId, checkDate);

    const rules = await this.getRules();
    const wallet = await this.getWalletSummary(params.userId, checkDate);
    const { eligibleOtcSubtotal, excludedRxSubtotal } = partitionOrderEligibility(params.items);
    const complianceNotes: string[] = [];

    if (excludedRxSubtotal > 0) {
      complianceNotes.push(
        `INR ${excludedRxSubtotal.toFixed(2)} in prescription-required items is excluded from promotional discounts and reward point accrual.`
      );
    }

    let couponDiscountInr = 0;
    let couponApplied: CheckoutRewardEvaluation['couponApplied'] = null;

    if (params.couponCode && params.couponCode.trim()) {
      const code = params.couponCode.trim().toUpperCase();
      if (eligibleOtcSubtotal <= 0) {
        throw ApiError.badRequest(
          `Compliance policy: Coupon '${code}' cannot be applied to orders containing only prescription medicines.`
        );
      }

      const allCoupons = await this.listCoupons(true);
      const coupon = allCoupons.find((c) => c.code === code);
      if (!coupon) {
        throw ApiError.notFound(`Coupon '${code}' is invalid or does not exist.`);
      }
      if (!coupon.active) {
        throw ApiError.badRequest(`Coupon '${code}' is currently inactive.`);
      }
      if (new Date(coupon.validFrom).getTime() > checkMs) {
        throw ApiError.badRequest(`Coupon '${code}' is not yet active.`);
      }
      if (new Date(coupon.expiresAt).getTime() <= checkMs) {
        throw ApiError.badRequest(`Coupon '${code}' has expired.`);
      }
      if (
        coupon.maxTotalRedemptions !== null &&
        coupon.maxTotalRedemptions !== undefined &&
        coupon.currentRedemptions >= coupon.maxTotalRedemptions
      ) {
        throw ApiError.badRequest(`Coupon '${code}' has reached its maximum usage limit.`);
      }

      const customerUsageCount = await this.getCustomerCouponUsageCount(
        coupon.id,
        params.userId
      );
      if (customerUsageCount >= coupon.perCustomerLimit) {
        throw ApiError.badRequest(
          `Coupon '${code}' usage limit (${coupon.perCustomerLimit} per customer) already reached.`
        );
      }

      if (coupon.firstOrderOnly && params.customerPriorOrderCount > 0) {
        throw ApiError.badRequest(
          `Coupon '${code}' is valid only on your first Med Bazar order.`
        );
      }

      if (eligibleOtcSubtotal < coupon.minOrderAmount) {
        throw ApiError.badRequest(
          `Coupon '${code}' requires at least INR ${coupon.minOrderAmount.toFixed(2)} of eligible OTC/wellness items.`
        );
      }

      if (coupon.discountType === 'PERCENTAGE') {
        let raw = (eligibleOtcSubtotal * coupon.discountValue) / 100;
        if (coupon.maxDiscountAmount) {
          raw = Math.min(raw, coupon.maxDiscountAmount);
        }
        couponDiscountInr = round2(Math.min(raw, eligibleOtcSubtotal));
      } else {
        couponDiscountInr = round2(Math.min(coupon.discountValue, eligibleOtcSubtotal));
      }

      couponApplied = {
        id: coupon.id,
        code: coupon.code,
        discountAmount: couponDiscountInr,
      };
    }

    const eligibleAfterCoupon = round2(Math.max(0, eligibleOtcSubtotal - couponDiscountInr));
    const requestedPoints = Math.max(0, Math.floor(params.redeemPoints || 0));
    let pointsRedeemed = 0;
    let pointsDiscountInr = 0;

    if (requestedPoints > 0) {
      if (!rules.isEnabled) {
        throw ApiError.badRequest('Loyalty point redemption is currently paused by platform administration.');
      }
      if (eligibleAfterCoupon <= 0) {
        throw ApiError.badRequest(
          'Compliance policy: Reward points can only be redeemed toward eligible non-prescription OTC/wellness items.'
        );
      }
      if (requestedPoints < rules.minRedemptionPoints) {
        throw ApiError.badRequest(
          `Minimum ${rules.minRedemptionPoints} points required for redemption.`
        );
      }
      if (requestedPoints > wallet.availablePoints) {
        throw ApiError.badRequest(
          `Insufficient loyalty points. Available: ${wallet.availablePoints}, Requested: ${requestedPoints}.`
        );
      }
      if (requestedPoints > rules.maxRedeemablePointsPerOrder) {
        throw ApiError.badRequest(
          `Cannot redeem more than ${rules.maxRedeemablePointsPerOrder} points per order.`
        );
      }

      const maxDiscountAllowed = round2(
        (eligibleAfterCoupon * rules.maxRedemptionPercentOfOrder) / 100
      );
      const requestedValueInr = round2(requestedPoints * rules.pointValueInr);
      if (requestedValueInr > maxDiscountAllowed) {
        const maxPts = Math.floor(maxDiscountAllowed / rules.pointValueInr);
        throw ApiError.badRequest(
          `Redemption limit exceeded: Maximum ${rules.maxRedemptionPercentOfOrder}% (INR ${maxDiscountAllowed.toFixed(2)} / ${maxPts} pts) of eligible OTC subtotal can be redeemed.`
        );
      }

      pointsRedeemed = requestedPoints;
      pointsDiscountInr = requestedValueInr;
    }

    const netEligibleForEarn = round2(Math.max(0, eligibleAfterCoupon - pointsDiscountInr));
    let estimatedPointsToEarn = 0;

    if (rules.isEnabled && netEligibleForEarn >= rules.minEligibleOrderAmount) {
      const campaigns = await this.listCampaigns(false);
      let bestMultiplier = 1;
      for (const camp of campaigns) {
        if (camp.firstOrderOnly && params.customerPriorOrderCount > 0) continue;
        if (netEligibleForEarn >= camp.minOrderAmount && camp.bonusMultiplier > bestMultiplier) {
          bestMultiplier = camp.bonusMultiplier;
        }
      }
      const rawPoints = Math.floor(
        (netEligibleForEarn / 100) * rules.earnRatePer100Inr * bestMultiplier
      );
      estimatedPointsToEarn = Math.min(rules.maxPointsPerOrder, Math.max(0, rawPoints));
    }

    return {
      eligibleOtcSubtotal,
      excludedRxSubtotal,
      couponApplied,
      couponDiscountInr,
      pointsRedeemed,
      pointsDiscountInr,
      totalDiscountInr: round2(couponDiscountInr + pointsDiscountInr),
      estimatedPointsToEarn,
      complianceNotes,
    };
  }

  private async getCustomerCouponUsageCount(couponId: string, userId: string): Promise<number> {
    if (await isDbReachable()) {
      try {
        return await prisma.couponRedemption.count({
          where: { couponId, userId, status: 'APPLIED' },
        });
      } catch {
        // Fallback below
      }
    }
    return couponRedemptions.filter(
      (r) => r.couponId === couponId && r.userId === userId && r.status === 'APPLIED'
    ).length;
  }

  /**
   * Commits point redemption and coupon redemption atomically for a newly placed order (idempotent).
   */
  async commitOrderRedemptions(params: {
    userId: string;
    orderId: string;
    orderNumber: string;
    evaluation: CheckoutRewardEvaluation;
  }): Promise<void> {
    const { userId, orderId, orderNumber, evaluation } = params;

    // 1. Coupon redemption tracking
    if (evaluation.couponApplied) {
      const { id: couponId, discountAmount } = evaluation.couponApplied;
      if (await isDbReachable()) {
        try {
          const existing = await prisma.couponRedemption.findUnique({ where: { orderId } });
          if (!existing) {
            await prisma.$transaction(async (tx) => {
              await tx.couponRedemption.create({
                data: {
                  couponId,
                  userId,
                  orderId,
                  discountAmount,
                  status: 'APPLIED',
                },
              });
              await tx.loyaltyCoupon.update({
                where: { id: couponId },
                data: { currentRedemptions: { increment: 1 } },
              });
            });
          }
        } catch {
          // Fallback below
        }
      } else if (!couponRedemptions.some((r) => r.orderId === orderId)) {
        couponRedemptions.push({
          id: `crem_${crypto.randomUUID()}`,
          couponId,
          userId,
          orderId,
          discountAmount,
          status: 'APPLIED',
          createdAt: new Date().toISOString(),
        });
        const coupon = loyaltyCoupons.find((c) => c.id === couponId);
        if (coupon) coupon.currentRedemptions += 1;
      }
    }

    // 2. Points redemption FIFO deduction (idempotent by redeem:<orderId>)
    if (evaluation.pointsRedeemed > 0) {
      const redeemKey = `redeem:${orderId}`;
      const ptsToRedeem = evaluation.pointsRedeemed;

      if (await isDbReachable()) {
        try {
          const existing = await prisma.loyaltyTransaction.findUnique({
            where: { idempotencyKey: redeemKey },
          });
          if (!existing) {
            await prisma.$transaction(async (tx) => {
              const wallet = await tx.loyaltyWallet.findUnique({ where: { userId } });
              if (!wallet || wallet.availablePoints < ptsToRedeem) {
                throw ApiError.badRequest('Insufficient points available during checkout commit.');
              }

              const lots = await tx.loyaltyTransaction.findMany({
                where: {
                  userId,
                  type: { in: ['EARN', 'REFERRAL_BONUS', 'REFUND_RESTORE'] },
                  expired: false,
                  remainingPoints: { gt: 0 },
                },
                orderBy: [{ expiresAt: 'asc' }, { createdAt: 'asc' }],
              });

              let remaining = ptsToRedeem;
              for (const lot of lots) {
                if (remaining <= 0) break;
                const deduct = Math.min(lot.remainingPoints, remaining);
                await tx.loyaltyTransaction.update({
                  where: { id: lot.id },
                  data: { remainingPoints: { decrement: deduct } },
                });
                remaining -= deduct;
              }

              await tx.loyaltyTransaction.create({
                data: {
                  walletId: wallet.id,
                  userId,
                  type: 'REDEEM',
                  points: -ptsToRedeem,
                  remainingPoints: 0,
                  referenceType: 'ORDER',
                  referenceId: orderId,
                  idempotencyKey: redeemKey,
                  description: `Redeemed ${ptsToRedeem} pts on Order #${orderNumber} (INR ${evaluation.pointsDiscountInr})`,
                },
              });

              await tx.loyaltyWallet.update({
                where: { id: wallet.id },
                data: {
                  availablePoints: { decrement: ptsToRedeem },
                  totalRedeemed: { increment: ptsToRedeem },
                },
              });
            });
          }
          return;
        } catch (err) {
          if (err instanceof ApiError) throw err;
        }
      }

      if (!ledgerTransactions.some((t) => t.idempotencyKey === redeemKey)) {
        const wallet = this.getOrCreateMockWallet(userId);
        if (wallet.availablePoints < ptsToRedeem) {
          throw ApiError.badRequest('Insufficient points available during checkout commit.');
        }

        const lots = ledgerTransactions
          .filter(
            (t) =>
              t.userId === userId &&
              (t.type === 'EARN' || t.type === 'REFERRAL_BONUS' || t.type === 'REFUND_RESTORE') &&
              !t.expired &&
              t.remainingPoints > 0
          )
          .sort((a, b) => {
            const expA = a.expiresAt ? new Date(a.expiresAt).getTime() : Infinity;
            const expB = b.expiresAt ? new Date(b.expiresAt).getTime() : Infinity;
            return expA - expB;
          });

        let remaining = ptsToRedeem;
        for (const lot of lots) {
          if (remaining <= 0) break;
          const deduct = Math.min(lot.remainingPoints, remaining);
          lot.remainingPoints -= deduct;
          remaining -= deduct;
        }

        ledgerTransactions.unshift({
          id: `ltx_${crypto.randomUUID()}`,
          walletId: wallet.id,
          userId,
          type: 'REDEEM',
          points: -ptsToRedeem,
          remainingPoints: 0,
          referenceType: 'ORDER',
          referenceId: orderId,
          idempotencyKey: redeemKey,
          description: `Redeemed ${ptsToRedeem} pts on Order #${orderNumber} (INR ${evaluation.pointsDiscountInr})`,
          expiresAt: null,
          expired: false,
          createdAt: new Date().toISOString(),
        });

        wallet.availablePoints -= ptsToRedeem;
        wallet.totalRedeemed += ptsToRedeem;
        wallet.updatedAt = new Date().toISOString();
      }
    }
  }

  /**
   * Credits earned points for an eligible paid/completed order idempotently (keyed by earn:<orderId>),
   * and fulfills any pending referral reward if applicable.
   */
  async creditOrderEarnedPoints(params: {
    userId: string;
    orderId: string;
    orderNumber: string;
    pointsToCredit: number;
    eligibleOtcSubtotal: number;
    expiresAtOverride?: Date;
  }): Promise<{ credited: boolean; points: number; entry?: LoyaltyLedgerEntry }> {
    const { userId, orderId, orderNumber, pointsToCredit, eligibleOtcSubtotal, expiresAtOverride } = params;
    const rules = await this.getRules();
    if (!rules.isEnabled || pointsToCredit <= 0) {
      return { credited: false, points: 0 };
    }

    const earnKey = `earn:${orderId}`;
    const expiresAt =
      expiresAtOverride || new Date(Date.now() + rules.pointsExpiryDays * 86_400_000);

    if (await isDbReachable()) {
      try {
        const existing = await prisma.loyaltyTransaction.findUnique({
          where: { idempotencyKey: earnKey },
        });
        if (existing) {
          return { credited: false, points: existing.points };
        }

        const wallet = await this.getOrCreateDbWallet(userId);
        const created = await prisma.$transaction(async (tx) => {
          const entry = await tx.loyaltyTransaction.create({
            data: {
              walletId: wallet.id,
              userId,
              type: 'EARN',
              points: pointsToCredit,
              remainingPoints: pointsToCredit,
              referenceType: 'ORDER',
              referenceId: orderId,
              idempotencyKey: earnKey,
              description: `Earned ${pointsToCredit} pts on Order #${orderNumber} (OTC eligible INR ${eligibleOtcSubtotal.toFixed(2)})`,
              expiresAt,
            },
          });

          await tx.loyaltyWallet.update({
            where: { id: wallet.id },
            data: {
              availablePoints: { increment: pointsToCredit },
              totalEarned: { increment: pointsToCredit },
            },
          });

          await this.completePendingReferralDb(tx, userId, orderId, eligibleOtcSubtotal, rules, expiresAt);
          return entry;
        });

        return {
          credited: true,
          points: pointsToCredit,
          entry: {
            id: created.id,
            walletId: created.walletId,
            userId: created.userId,
            type: 'EARN',
            points: created.points,
            remainingPoints: created.remainingPoints,
            referenceType: created.referenceType,
            referenceId: created.referenceId,
            idempotencyKey: created.idempotencyKey,
            description: created.description,
            expiresAt: created.expiresAt ? created.expiresAt.toISOString() : null,
            expired: created.expired,
            createdAt: created.createdAt.toISOString(),
          },
        };
      } catch {
        // Fallback below
      }
    }

    const existingMock = ledgerTransactions.find((t) => t.idempotencyKey === earnKey);
    if (existingMock) {
      return { credited: false, points: existingMock.points, entry: existingMock };
    }

    const wallet = this.getOrCreateMockWallet(userId);
    const entry: LoyaltyLedgerEntry = {
      id: `ltx_${crypto.randomUUID()}`,
      walletId: wallet.id,
      userId,
      type: 'EARN',
      points: pointsToCredit,
      remainingPoints: pointsToCredit,
      referenceType: 'ORDER',
      referenceId: orderId,
      idempotencyKey: earnKey,
      description: `Earned ${pointsToCredit} pts on Order #${orderNumber} (OTC eligible INR ${eligibleOtcSubtotal.toFixed(2)})`,
      expiresAt: expiresAt.toISOString(),
      expired: false,
      createdAt: new Date().toISOString(),
    };
    ledgerTransactions.unshift(entry);
    wallet.availablePoints += pointsToCredit;
    wallet.totalEarned += pointsToCredit;
    wallet.updatedAt = new Date().toISOString();

    this.completePendingReferralMock(userId, orderId, eligibleOtcSubtotal, rules, expiresAt);
    return { credited: true, points: pointsToCredit, entry };
  }

  private async completePendingReferralDb(
    tx: any,
    refereeUserId: string,
    orderId: string,
    eligibleOtcSubtotal: number,
    rules: LoyaltyRulesConfig,
    expiresAt: Date
  ) {
    const pendingRef = await tx.referralRecord.findUnique({ where: { refereeUserId } });
    if (!pendingRef || pendingRef.status !== 'PENDING') return;
    if (eligibleOtcSubtotal < rules.referralMinOrderAmount) return;

    const bonusKey = `referral_bonus:${refereeUserId}`;
    const existingBonus = await tx.loyaltyTransaction.findUnique({
      where: { idempotencyKey: bonusKey },
    });
    if (existingBonus) return;

    const bonus = pendingRef.bonusPoints || rules.referralBonusPoints;
    const referrerWallet = await tx.loyaltyWallet.findUnique({
      where: { userId: pendingRef.referrerUserId },
    });
    if (!referrerWallet) return;

    await tx.loyaltyTransaction.create({
      data: {
        walletId: referrerWallet.id,
        userId: pendingRef.referrerUserId,
        type: 'REFERRAL_BONUS',
        points: bonus,
        remainingPoints: bonus,
        referenceType: 'REFERRAL',
        referenceId: orderId,
        idempotencyKey: bonusKey,
        description: `Referral bonus (${bonus} pts) unlocked from invited customer order`,
        expiresAt,
      },
    });
    await tx.loyaltyWallet.update({
      where: { id: referrerWallet.id },
      data: {
        availablePoints: { increment: bonus },
        totalEarned: { increment: bonus },
      },
    });
    await tx.referralRecord.update({
      where: { id: pendingRef.id },
      data: { status: 'COMPLETED', orderId, completedAt: new Date() },
    });
  }

  private completePendingReferralMock(
    refereeUserId: string,
    orderId: string,
    eligibleOtcSubtotal: number,
    rules: LoyaltyRulesConfig,
    expiresAt: Date
  ) {
    const pendingRef = referralRecords.find(
      (r) => r.refereeUserId === refereeUserId && r.status === 'PENDING'
    );
    if (!pendingRef || eligibleOtcSubtotal < rules.referralMinOrderAmount) return;

    const bonusKey = `referral_bonus:${refereeUserId}`;
    if (ledgerTransactions.some((t) => t.idempotencyKey === bonusKey)) return;

    const bonus = pendingRef.bonusPoints || rules.referralBonusPoints;
    const referrerWallet = this.getOrCreateMockWallet(pendingRef.referrerUserId);
    ledgerTransactions.unshift({
      id: `ltx_${crypto.randomUUID()}`,
      walletId: referrerWallet.id,
      userId: referrerWallet.userId,
      type: 'REFERRAL_BONUS',
      points: bonus,
      remainingPoints: bonus,
      referenceType: 'REFERRAL',
      referenceId: orderId,
      idempotencyKey: bonusKey,
      description: `Referral bonus (${bonus} pts) unlocked from invited customer order`,
      expiresAt: expiresAt.toISOString(),
      expired: false,
      createdAt: new Date().toISOString(),
    });
    referrerWallet.availablePoints += bonus;
    referrerWallet.totalEarned += bonus;
    referrerWallet.updatedAt = new Date().toISOString();
    pendingRef.status = 'COMPLETED';
    pendingRef.orderId = orderId;
    pendingRef.completedAt = new Date().toISOString();
  }

  /**
   * Reverses earned points, restores redeemed points, and rolls back coupon usage when an order is
   * cancelled or refunded. Strictly idempotent per orderId.
   */
  async reverseOrderLoyalty(
    orderId: string,
    reason = 'Order cancelled or refunded'
  ): Promise<{ reversedEarnedPoints: number; restoredRedeemedPoints: number }> {
    const rules = await this.getRules();
    const earnKey = `earn:${orderId}`;
    const redeemKey = `redeem:${orderId}`;
    const reverseEarnKey = `reverse_earn:${orderId}`;
    const restoreRedeemKey = `refund_redeem:${orderId}`;

    let reversedEarnedPoints = 0;
    let restoredRedeemedPoints = 0;

    if (await isDbReachable()) {
      try {
        // 1. Reverse coupon usage
        const cRedemption = await prisma.couponRedemption.findUnique({ where: { orderId } });
        if (cRedemption && cRedemption.status === 'APPLIED') {
          await prisma.$transaction(async (tx) => {
            await tx.couponRedemption.update({
              where: { id: cRedemption.id },
              data: { status: 'CANCELLED' },
            });
            const cpn = await tx.loyaltyCoupon.findUnique({ where: { id: cRedemption.couponId } });
            if (cpn && cpn.currentRedemptions > 0) {
              await tx.loyaltyCoupon.update({
                where: { id: cpn.id },
                data: { currentRedemptions: { decrement: 1 } },
              });
            }
          });
        }

        // 2. Restore redeemed points
        const redeemTx = await prisma.loyaltyTransaction.findUnique({
          where: { idempotencyKey: redeemKey },
        });
        const alreadyRestored = await prisma.loyaltyTransaction.findUnique({
          where: { idempotencyKey: restoreRedeemKey },
        });
        if (redeemTx && !alreadyRestored) {
          const pts = Math.abs(redeemTx.points);
          restoredRedeemedPoints = pts;
          const expiresAt = new Date(Date.now() + rules.pointsExpiryDays * 86_400_000);
          await prisma.$transaction(async (tx) => {
            await tx.loyaltyTransaction.create({
              data: {
                walletId: redeemTx.walletId,
                userId: redeemTx.userId,
                type: 'REFUND_RESTORE',
                points: pts,
                remainingPoints: pts,
                referenceType: 'ORDER',
                referenceId: orderId,
                idempotencyKey: restoreRedeemKey,
                description: `Restored ${pts} redeemed pts (${reason})`,
                expiresAt,
              },
            });
            await tx.loyaltyWallet.update({
              where: { id: redeemTx.walletId },
              data: {
                availablePoints: { increment: pts },
                totalRestored: { increment: pts },
              },
            });
          });
        }

        // 3. Claw back earned points
        const earnTx = await prisma.loyaltyTransaction.findUnique({
          where: { idempotencyKey: earnKey },
        });
        const alreadyReversed = await prisma.loyaltyTransaction.findUnique({
          where: { idempotencyKey: reverseEarnKey },
        });
        if (earnTx && !alreadyReversed) {
          const ptsToClawBack = earnTx.points;
          reversedEarnedPoints = ptsToClawBack;
          await prisma.$transaction(async (tx) => {
            const wallet = await tx.loyaltyWallet.findUnique({ where: { id: earnTx.walletId } });
            if (wallet) {
              const deductAvail = Math.min(wallet.availablePoints, ptsToClawBack);
              await tx.loyaltyTransaction.update({
                where: { id: earnTx.id },
                data: { remainingPoints: 0 },
              });
              await tx.loyaltyTransaction.create({
                data: {
                  walletId: earnTx.walletId,
                  userId: earnTx.userId,
                  type: 'REVERSAL',
                  points: -ptsToClawBack,
                  remainingPoints: 0,
                  referenceType: 'ORDER',
                  referenceId: orderId,
                  idempotencyKey: reverseEarnKey,
                  description: `Reversed ${ptsToClawBack} earned pts (${reason})`,
                },
              });
              await tx.loyaltyWallet.update({
                where: { id: wallet.id },
                data: {
                  availablePoints: { decrement: deductAvail },
                  totalReversed: { increment: ptsToClawBack },
                },
              });
            }
          });
        }

        return { reversedEarnedPoints, restoredRedeemedPoints };
      } catch {
        // Fallback below
      }
    }

    // Mock fallback path
    const mockRedemption = couponRedemptions.find(
      (r) => r.orderId === orderId && r.status === 'APPLIED'
    );
    if (mockRedemption) {
      mockRedemption.status = 'CANCELLED';
      const cpn = loyaltyCoupons.find((c) => c.id === mockRedemption.couponId);
      if (cpn && cpn.currentRedemptions > 0) cpn.currentRedemptions -= 1;
    }

    const redeemTx = ledgerTransactions.find((t) => t.idempotencyKey === redeemKey);
    if (redeemTx && !ledgerTransactions.some((t) => t.idempotencyKey === restoreRedeemKey)) {
      const pts = Math.abs(redeemTx.points);
      restoredRedeemedPoints = pts;
      const wallet = this.getOrCreateMockWallet(redeemTx.userId);
      const expiresAt = new Date(Date.now() + rules.pointsExpiryDays * 86_400_000).toISOString();
      ledgerTransactions.unshift({
        id: `ltx_${crypto.randomUUID()}`,
        walletId: wallet.id,
        userId: wallet.userId,
        type: 'REFUND_RESTORE',
        points: pts,
        remainingPoints: pts,
        referenceType: 'ORDER',
        referenceId: orderId,
        idempotencyKey: restoreRedeemKey,
        description: `Restored ${pts} redeemed pts (${reason})`,
        expiresAt,
        expired: false,
        createdAt: new Date().toISOString(),
      });
      wallet.availablePoints += pts;
      wallet.totalRestored += pts;
      wallet.updatedAt = new Date().toISOString();
    }

    const earnTx = ledgerTransactions.find((t) => t.idempotencyKey === earnKey);
    if (earnTx && !ledgerTransactions.some((t) => t.idempotencyKey === reverseEarnKey)) {
      const ptsToClawBack = earnTx.points;
      reversedEarnedPoints = ptsToClawBack;
      const wallet = this.getOrCreateMockWallet(earnTx.userId);
      const deductAvail = Math.min(wallet.availablePoints, ptsToClawBack);
      earnTx.remainingPoints = 0;

      ledgerTransactions.unshift({
        id: `ltx_${crypto.randomUUID()}`,
        walletId: wallet.id,
        userId: wallet.userId,
        type: 'REVERSAL',
        points: -ptsToClawBack,
        remainingPoints: 0,
        referenceType: 'ORDER',
        referenceId: orderId,
        idempotencyKey: reverseEarnKey,
        description: `Reversed ${ptsToClawBack} earned pts (${reason})`,
        expiresAt: null,
        expired: false,
        createdAt: new Date().toISOString(),
      });
      wallet.availablePoints = Math.max(0, wallet.availablePoints - deductAvail);
      wallet.totalReversed += ptsToClawBack;
      wallet.updatedAt = new Date().toISOString();
    }

    return { reversedEarnedPoints, restoredRedeemedPoints };
  }

  /**
   * Admin loyalty analytics and governance overview (PLATFORM_ADMIN only).
   */
  async getAdminOverview(adminUser: AuthenticatedUser) {
    if (adminUser.role !== 'PLATFORM_ADMIN') {
      throw ApiError.forbidden('Only Platform Administrators may access loyalty governance analytics.');
    }

    const [rules, coupons, campaigns] = await Promise.all([
      this.getRules(),
      this.listCoupons(true),
      this.listCampaigns(true),
    ]);

    if (await isDbReachable()) {
      try {
        const [wallets, recentTransactions, referrals] = await Promise.all([
          prisma.loyaltyWallet.findMany(),
          prisma.loyaltyTransaction.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
          prisma.referralRecord.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
        ]);
        const totals = wallets.reduce(
          (acc, w) => {
            acc.totalAvailablePoints += w.availablePoints;
            acc.totalEarned += w.totalEarned;
            acc.totalRedeemed += w.totalRedeemed;
            acc.totalExpired += w.totalExpired;
            return acc;
          },
          { totalAvailablePoints: 0, totalEarned: 0, totalRedeemed: 0, totalExpired: 0 }
        );
        return {
          rules,
          coupons,
          campaigns,
          referrals,
          walletCount: wallets.length,
          ...totals,
          recentTransactions,
          complianceNotice: LOYALTY_COMPLIANCE_NOTICE,
        };
      } catch {
        // Fallback below
      }
    }

    const wallets = Array.from(walletsByUserId.values());
    const totals = wallets.reduce(
      (acc, w) => {
        acc.totalAvailablePoints += w.availablePoints;
        acc.totalEarned += w.totalEarned;
        acc.totalRedeemed += w.totalRedeemed;
        acc.totalExpired += w.totalExpired;
        return acc;
      },
      { totalAvailablePoints: 0, totalEarned: 0, totalRedeemed: 0, totalExpired: 0 }
    );

    return {
      rules,
      coupons,
      campaigns,
      referrals: [...referralRecords],
      walletCount: wallets.length,
      ...totals,
      recentTransactions: ledgerTransactions.slice(0, 50),
      complianceNotice: LOYALTY_COMPLIANCE_NOTICE,
    };
  }
}

export const loyaltyService = new LoyaltyService();
