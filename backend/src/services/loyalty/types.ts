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
  idempotencyKey?: string | null;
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
  rules: Pick<
    LoyaltyRulesConfig,
    | 'isEnabled'
    | 'earnRatePer100Inr'
    | 'pointValueInr'
    | 'minEligibleOrderAmount'
    | 'maxPointsPerOrder'
    | 'pointsExpiryDays'
    | 'maxRedemptionPercentOfOrder'
    | 'maxRedeemablePointsPerOrder'
    | 'minRedemptionPoints'
    | 'referralBonusPoints'
    | 'excludePrescriptionMedicines'
  >;
  transactions: LoyaltyLedgerEntry[];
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

export interface ReferralRecordDto {
  id: string;
  referrerUserId: string;
  refereeUserId: string;
  referralCode: string;
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  bonusPoints: number;
  orderId?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export interface CheckoutRewardItem {
  medicineId: string;
  total: number;
  prescriptionRequired: boolean;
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
