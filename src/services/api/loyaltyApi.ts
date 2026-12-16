import { apiClient, isMockMode, mockDelay } from './client';

export type LoyaltyTransactionType =
  | 'EARN'
  | 'REDEEM'
  | 'EXPIRE'
  | 'REVERSAL'
  | 'REFUND_RESTORE'
  | 'REFERRAL_BONUS';

export type CouponDiscountType = 'PERCENTAGE' | 'FLAT';

export type CampaignType =
  | 'SEASONAL_WELLNESS'
  | 'FIRST_ORDER_WELCOME'
  | 'REFERRAL_PROGRAM'
  | 'BONUS_POINTS_OTC';

export interface LoyaltyRulesConfig {
  isEnabled: boolean;
  earnRatePer100Inr: number;
  pointValueInr: number;
  minEligibleOrderAmount: number;
  maxPointsPerOrder: number;
  pointsExpiryDays: number;
  maxRedemptionPercentOfOrder: number;
  maxRedeemablePointsPerOrder: number;
  minRedemptionPoints: number;
  referralBonusPoints: number;
  referralMinOrderAmount: number;
  excludePrescriptionMedicines: boolean;
  updatedAt: string;
}

export interface LoyaltyLedgerEntry {
  id: string;
  walletId: string;
  userId: string;
  type: LoyaltyTransactionType;
  points: number;
  remainingPoints: number;
  referenceType?: string | null;
  referenceId?: string | null;
  description: string;
  expiresAt?: string | null;
  expired: boolean;
  createdAt: string;
}

export interface LoyaltyWalletSummary {
  walletId: string;
  userId: string;
  referralCode: string;
  referredByUserId?: string | null;
  availablePoints: number;
  availableValueInr: number;
  pointsEarned: number;
  pointsRedeemed: number;
  expiredPoints: number;
  reversedPoints: number;
  restoredPoints: number;
  expiringSoonPoints: number;
  complianceNotice: string;
  rules: LoyaltyRulesConfig;
  transactions: LoyaltyLedgerEntry[];
}

export interface LoyaltyCouponRecord {
  id: string;
  code: string;
  title: string;
  description: string;
  campaignId?: string | null;
  discountType: CouponDiscountType;
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderAmount: number;
  firstOrderOnly: boolean;
  appliesTo: 'OTC_ONLY';
  validFrom: string;
  expiresAt: string;
  maxTotalRedemptions?: number | null;
  currentRedemptions: number;
  perCustomerLimit: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PromotionalCampaignRecord {
  id: string;
  name: string;
  description: string;
  campaignType: CampaignType;
  bonusMultiplier: number;
  minOrderAmount: number;
  firstOrderOnly: boolean;
  appliesTo: 'OTC_ONLY';
  startsAt: string;
  endsAt: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CheckoutRewardEvaluation {
  eligibleOtcSubtotal: number;
  excludedRxSubtotal: number;
  couponApplied?: {
    id: string;
    code: string;
    discountAmount: number;
  } | null;
  couponDiscountInr: number;
  pointsRedeemed: number;
  pointsDiscountInr: number;
  totalDiscountInr: number;
  estimatedPointsToEarn: number;
  complianceNotes: string[];
}

export interface AdminLoyaltyOverview {
  rules: LoyaltyRulesConfig;
  coupons: LoyaltyCouponRecord[];
  campaigns: PromotionalCampaignRecord[];
  referrals: Array<{
    id: string;
    referrerUserId: string;
    refereeUserId: string;
    referralCode: string;
    status: string;
    bonusPoints: number;
    createdAt: string;
  }>;
  walletCount: number;
  totalAvailablePoints: number;
  totalEarned: number;
  totalRedeemed: number;
  totalExpired: number;
  recentTransactions: LoyaltyLedgerEntry[];
  complianceNotice: string;
}

const nowMs = Date.now();
let mockRulesState: LoyaltyRulesConfig = {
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
  updatedAt: new Date(nowMs).toISOString(),
};

let mockCouponsState: LoyaltyCouponRecord[] = [
  {
    id: 'cpn_welcome10',
    code: 'WELCOME10',
    title: '10% Off First Wellness Order',
    description: 'Applies to non-prescription OTC health and wellness items only (max INR 100).',
    campaignId: 'camp_first_order',
    discountType: 'PERCENTAGE',
    discountValue: 10,
    maxDiscountAmount: 100,
    minOrderAmount: 200,
    firstOrderOnly: true,
    appliesTo: 'OTC_ONLY',
    validFrom: new Date(nowMs - 7 * 86_400_000).toISOString(),
    expiresAt: new Date(nowMs + 180 * 86_400_000).toISOString(),
    maxTotalRedemptions: 1000,
    currentRedemptions: 0,
    perCustomerLimit: 1,
    active: true,
    createdAt: new Date(nowMs - 7 * 86_400_000).toISOString(),
    updatedAt: new Date(nowMs - 7 * 86_400_000).toISOString(),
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
    validFrom: new Date(nowMs - 3 * 86_400_000).toISOString(),
    expiresAt: new Date(nowMs + 90 * 86_400_000).toISOString(),
    maxTotalRedemptions: 500,
    currentRedemptions: 0,
    perCustomerLimit: 3,
    active: true,
    createdAt: new Date(nowMs - 3 * 86_400_000).toISOString(),
    updatedAt: new Date(nowMs - 3 * 86_400_000).toISOString(),
  },
];

let mockCampaignsState: PromotionalCampaignRecord[] = [
  {
    id: 'camp_first_order',
    name: 'First Wellness Order Welcome',
    description: '10% welcome discount and bonus wellness points on your first eligible OTC order.',
    campaignType: 'FIRST_ORDER_WELCOME',
    bonusMultiplier: 1.5,
    minOrderAmount: 200,
    firstOrderOnly: true,
    appliesTo: 'OTC_ONLY',
    startsAt: new Date(nowMs - 7 * 86_400_000).toISOString(),
    endsAt: new Date(nowMs + 180 * 86_400_000).toISOString(),
    active: true,
    createdAt: new Date(nowMs - 7 * 86_400_000).toISOString(),
    updatedAt: new Date(nowMs - 7 * 86_400_000).toISOString(),
  },
  {
    id: 'camp_seasonal',
    name: 'Daily Wellness & Immunity Care',
    description: '1.25x bonus loyalty points on eligible vitamins and OTC immunity products.',
    campaignType: 'SEASONAL_WELLNESS',
    bonusMultiplier: 1.25,
    minOrderAmount: 300,
    firstOrderOnly: false,
    appliesTo: 'OTC_ONLY',
    startsAt: new Date(nowMs - 3 * 86_400_000).toISOString(),
    endsAt: new Date(nowMs + 90 * 86_400_000).toISOString(),
    active: true,
    createdAt: new Date(nowMs - 3 * 86_400_000).toISOString(),
    updatedAt: new Date(nowMs - 3 * 86_400_000).toISOString(),
  },
];

const mockWalletTransactions: LoyaltyLedgerEntry[] = [
  {
    id: 'ltx_mock_1',
    walletId: 'wal_seed_1',
    userId: 'usr_cust_1',
    type: 'EARN',
    points: 120,
    remainingPoints: 120,
    referenceType: 'ORDER',
    referenceId: 'ord_101',
    description: 'Earned 120 pts on eligible OTC wellness order (#MB-2026-8801)',
    expiresAt: new Date(nowMs + 150 * 86_400_000).toISOString(),
    expired: false,
    createdAt: new Date(nowMs - 2 * 86_400_000).toISOString(),
  },
  {
    id: 'ltx_mock_2',
    walletId: 'wal_seed_1',
    userId: 'usr_cust_1',
    type: 'EXPIRE',
    points: -10,
    remainingPoints: 0,
    referenceType: 'LOT_EXPIRY',
    referenceId: 'ltx_old',
    description: 'Expired 10 points after 180-day validity window',
    expiresAt: null,
    expired: false,
    createdAt: new Date(nowMs - 5 * 86_400_000).toISOString(),
  },
  {
    id: 'ltx_mock_3',
    walletId: 'wal_seed_1',
    userId: 'usr_cust_1',
    type: 'REDEEM',
    points: -20,
    remainingPoints: 0,
    referenceType: 'ORDER',
    referenceId: 'ord_100',
    description: 'Redeemed 20 pts on OTC wellness checkout',
    expiresAt: null,
    expired: false,
    createdAt: new Date(nowMs - 20 * 86_400_000).toISOString(),
  },
];

let mockAvailablePoints = 120;

export const loyaltyApi = {
  async getMyWallet(): Promise<LoyaltyWalletSummary> {
    if (!isMockMode()) {
      return apiClient.get<LoyaltyWalletSummary>('/loyalty/wallet');
    }
    await mockDelay(100);
    return {
      walletId: 'wal_seed_1',
      userId: 'usr_cust_1',
      referralCode: 'MB-CUST1-8F2A',
      referredByUserId: null,
      availablePoints: mockAvailablePoints,
      availableValueInr: mockAvailablePoints * mockRulesState.pointValueInr,
      pointsEarned: 150,
      pointsRedeemed: 20,
      expiredPoints: 10,
      reversedPoints: 0,
      restoredPoints: 0,
      expiringSoonPoints: 0,
      complianceNotice:
        'Pharmacy Compliance Policy: Loyalty points, coupons, and promotional campaigns apply exclusively to eligible non-prescription OTC/wellness items and never subsidize or incentivize prescription (Schedule H/H1) medicines.',
      rules: mockRulesState,
      transactions: [...mockWalletTransactions],
    };
  },

  async getAvailableOffers(): Promise<{
    coupons: LoyaltyCouponRecord[];
    campaigns: PromotionalCampaignRecord[];
    rules: LoyaltyRulesConfig;
  }> {
    if (!isMockMode()) {
      return apiClient.get('/loyalty/offers');
    }
    await mockDelay(80);
    return {
      coupons: mockCouponsState.filter((c) => c.active),
      campaigns: mockCampaignsState.filter((c) => c.active),
      rules: mockRulesState,
    };
  },

  async previewRewards(payload: {
    items: Array<{ medicineId: string; total: number; prescriptionRequired: boolean }>;
    couponCode?: string;
    redeemPoints?: number;
  }): Promise<CheckoutRewardEvaluation> {
    if (!isMockMode()) {
      return apiClient.post<CheckoutRewardEvaluation>('/loyalty/preview', payload);
    }

    await mockDelay(80);
    const eligibleOtcSubtotal = payload.items
      .filter((i) => !i.prescriptionRequired)
      .reduce((s, i) => s + i.total, 0);
    const excludedRxSubtotal = payload.items
      .filter((i) => i.prescriptionRequired)
      .reduce((s, i) => s + i.total, 0);

    let couponDiscountInr = 0;
    let couponApplied: CheckoutRewardEvaluation['couponApplied'] = null;
    if (payload.couponCode?.trim()) {
      const code = payload.couponCode.trim().toUpperCase();
      if (eligibleOtcSubtotal <= 0) {
        throw new Error('Coupons cannot be applied to prescription-only orders.');
      }
      const cpn = mockCouponsState.find((c) => c.code === code && c.active);
      if (!cpn) throw new Error(`Coupon '${code}' not found or inactive.`);
      if (eligibleOtcSubtotal < cpn.minOrderAmount) {
        throw new Error(`Requires INR ${cpn.minOrderAmount} of OTC items.`);
      }
      couponDiscountInr =
        cpn.discountType === 'PERCENTAGE'
          ? Math.min(
              (eligibleOtcSubtotal * cpn.discountValue) / 100,
              cpn.maxDiscountAmount || eligibleOtcSubtotal
            )
          : Math.min(cpn.discountValue, eligibleOtcSubtotal);
      couponApplied = { id: cpn.id, code: cpn.code, discountAmount: couponDiscountInr };
    }

    const afterCoupon = Math.max(0, eligibleOtcSubtotal - couponDiscountInr);
    const reqPts = Math.max(0, payload.redeemPoints || 0);
    let pointsRedeemed = 0;
    let pointsDiscountInr = 0;

    if (reqPts > 0) {
      if (afterCoupon <= 0) throw new Error('Points can only redeem OTC items.');
      if (reqPts > mockAvailablePoints) throw new Error('Insufficient loyalty points.');
      const maxVal = (afterCoupon * mockRulesState.maxRedemptionPercentOfOrder) / 100;
      if (reqPts * mockRulesState.pointValueInr > maxVal) {
        throw new Error(`Exceeds ${mockRulesState.maxRedemptionPercentOfOrder}% OTC limit.`);
      }
      pointsRedeemed = reqPts;
      pointsDiscountInr = reqPts * mockRulesState.pointValueInr;
    }

    const netEarnBase = Math.max(0, afterCoupon - pointsDiscountInr);
    const estimatedPointsToEarn =
      netEarnBase >= mockRulesState.minEligibleOrderAmount
        ? Math.min(
            mockRulesState.maxPointsPerOrder,
            Math.floor((netEarnBase / 100) * mockRulesState.earnRatePer100Inr)
          )
        : 0;

    return {
      eligibleOtcSubtotal,
      excludedRxSubtotal,
      couponApplied,
      couponDiscountInr,
      pointsRedeemed,
      pointsDiscountInr,
      totalDiscountInr: couponDiscountInr + pointsDiscountInr,
      estimatedPointsToEarn,
      complianceNotes:
        excludedRxSubtotal > 0
          ? ['Prescription items excluded from loyalty rewards and coupon discounts.']
          : [],
    };
  },

  async applyReferralCode(referralCode: string) {
    if (!isMockMode()) {
      return apiClient.post('/loyalty/referrals/claim', { referralCode });
    }
    await mockDelay(100);
    return { referralCode: referralCode.toUpperCase(), status: 'PENDING' };
  },

  async getAdminOverview(): Promise<AdminLoyaltyOverview> {
    if (!isMockMode()) {
      return apiClient.get<AdminLoyaltyOverview>('/loyalty/admin/overview');
    }
    await mockDelay(120);
    return {
      rules: mockRulesState,
      coupons: [...mockCouponsState],
      campaigns: [...mockCampaignsState],
      referrals: [],
      walletCount: 1,
      totalAvailablePoints: mockAvailablePoints,
      totalEarned: 150,
      totalRedeemed: 20,
      totalExpired: 10,
      recentTransactions: [...mockWalletTransactions],
      complianceNotice:
        'Pharmacy Compliance Policy: Loyalty points, coupons, and promotional campaigns apply exclusively to eligible non-prescription OTC/wellness items.',
    };
  },

  async updateRules(updates: Partial<LoyaltyRulesConfig>): Promise<LoyaltyRulesConfig> {
    if (!isMockMode()) {
      return apiClient.put<LoyaltyRulesConfig>('/loyalty/admin/rules', updates);
    }
    await mockDelay(120);
    mockRulesState = {
      ...mockRulesState,
      ...updates,
      excludePrescriptionMedicines: true,
      updatedAt: new Date().toISOString(),
    };
    return mockRulesState;
  },

  async createCoupon(payload: {
    code: string;
    title: string;
    description: string;
    discountType: CouponDiscountType;
    discountValue: number;
    maxDiscountAmount?: number | null;
    minOrderAmount?: number;
    firstOrderOnly?: boolean;
    expiresAt: string;
    maxTotalRedemptions?: number | null;
    perCustomerLimit?: number;
  }): Promise<LoyaltyCouponRecord> {
    if (!isMockMode()) {
      return apiClient.post<LoyaltyCouponRecord>('/loyalty/admin/coupons', payload);
    }
    await mockDelay(120);
    const created: LoyaltyCouponRecord = {
      id: `cpn_${Date.now()}`,
      code: payload.code.toUpperCase(),
      title: payload.title,
      description: payload.description,
      discountType: payload.discountType,
      discountValue: payload.discountValue,
      maxDiscountAmount: payload.maxDiscountAmount ?? null,
      minOrderAmount: payload.minOrderAmount || 0,
      firstOrderOnly: Boolean(payload.firstOrderOnly),
      appliesTo: 'OTC_ONLY',
      validFrom: new Date().toISOString(),
      expiresAt: new Date(payload.expiresAt).toISOString(),
      maxTotalRedemptions: payload.maxTotalRedemptions ?? null,
      currentRedemptions: 0,
      perCustomerLimit: payload.perCustomerLimit || 1,
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    mockCouponsState = [created, ...mockCouponsState];
    return created;
  },

  async updateCoupon(
    id: string,
    updates: Partial<{ active: boolean }>
  ): Promise<LoyaltyCouponRecord> {
    if (!isMockMode()) {
      return apiClient.patch<LoyaltyCouponRecord>(`/loyalty/admin/coupons/${id}`, updates);
    }
    await mockDelay(100);
    mockCouponsState = mockCouponsState.map((c) =>
      c.id === id ? { ...c, ...updates, updatedAt: new Date().toISOString() } : c
    );
    return mockCouponsState.find((c) => c.id === id)!;
  },

  async createCampaign(payload: {
    name: string;
    description: string;
    campaignType: CampaignType;
    bonusMultiplier?: number;
    minOrderAmount?: number;
    firstOrderOnly?: boolean;
    endsAt: string;
  }): Promise<PromotionalCampaignRecord> {
    if (!isMockMode()) {
      return apiClient.post<PromotionalCampaignRecord>('/loyalty/admin/campaigns', payload);
    }
    await mockDelay(120);
    const created: PromotionalCampaignRecord = {
      id: `camp_${Date.now()}`,
      name: payload.name,
      description: payload.description,
      campaignType: payload.campaignType,
      bonusMultiplier: payload.bonusMultiplier || 1,
      minOrderAmount: payload.minOrderAmount || 0,
      firstOrderOnly: Boolean(payload.firstOrderOnly),
      appliesTo: 'OTC_ONLY',
      startsAt: new Date().toISOString(),
      endsAt: new Date(payload.endsAt).toISOString(),
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    mockCampaignsState = [created, ...mockCampaignsState];
    return created;
  },

  async updateCampaign(
    id: string,
    updates: Partial<{ active: boolean }>
  ): Promise<PromotionalCampaignRecord> {
    if (!isMockMode()) {
      return apiClient.patch<PromotionalCampaignRecord>(`/loyalty/admin/campaigns/${id}`, updates);
    }
    await mockDelay(100);
    mockCampaignsState = mockCampaignsState.map((c) =>
      c.id === id ? { ...c, ...updates, updatedAt: new Date().toISOString() } : c
    );
    return mockCampaignsState.find((c) => c.id === id)!;
  },

  async triggerExpirySweep(userId?: string) {
    if (!isMockMode()) {
      return apiClient.post('/loyalty/admin/expire-sweep', { userId });
    }
    await mockDelay(80);
    return { expiredCount: 0, expiredPoints: 0 };
  },
};
