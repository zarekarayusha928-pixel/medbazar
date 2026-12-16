import { ApiError } from '../../utils/apiError.js';
import { CheckoutRewardItem } from './types.js';

const UNSAFE_PHARMA_PROMO_PATTERNS = [
  /buy\s*\d+\s*get\s*\d+/i,
  /bogo/i,
  /prescription\s*(discount|cashback|bonus|offer|free)/i,
  /\brx\s*(discount|cashback|bonus|promo|offer|sale)/i,
  /schedule\s*h\b/i,
  /schedule\s*x\b/i,
  /antibiotic/i,
  /narcotic/i,
  /sedative/i,
  /bulk\s*(medicine|pill|tablet|strip)/i,
];

export const LOYALTY_COMPLIANCE_NOTICE =
  'Pharmacy Compliance Policy: Loyalty points, coupons, and promotional campaigns apply exclusively to eligible non-prescription OTC/wellness items and never subsidize or incentivize prescription (Schedule H/H1) medicines.';

/**
 * Enforces regulatory and medical-safety restrictions on reward rules.
 */
export function assertCompliantRulesUpdate(rules: {
  excludePrescriptionMedicines?: boolean;
  maxRedemptionPercentOfOrder?: number;
  earnRatePer100Inr?: number;
  maxPointsPerOrder?: number;
  pointsExpiryDays?: number;
}): void {
  if (rules.excludePrescriptionMedicines === false) {
    throw ApiError.badRequest(
      'Compliance violation: Prescription medicines (Schedule H/H1) must remain excluded from promotional reward incentives.'
    );
  }
  if (
    rules.maxRedemptionPercentOfOrder !== undefined &&
    (rules.maxRedemptionPercentOfOrder < 0 || rules.maxRedemptionPercentOfOrder > 50)
  ) {
    throw ApiError.badRequest(
      'Redemption limit must be between 0% and 50% of eligible OTC order value.'
    );
  }
  if (rules.earnRatePer100Inr !== undefined && (rules.earnRatePer100Inr < 0 || rules.earnRatePer100Inr > 50)) {
    throw ApiError.badRequest('Points earn rate per INR 100 must be between 0 and 50.');
  }
  if (rules.maxPointsPerOrder !== undefined && rules.maxPointsPerOrder < 0) {
    throw ApiError.badRequest('Maximum points per order cannot be negative.');
  }
  if (rules.pointsExpiryDays !== undefined && rules.pointsExpiryDays < 1) {
    throw ApiError.badRequest('Points expiry period must be at least 1 day.');
  }
}

/**
 * Prevents unsafe pharmacy promotional offers (e.g., BOGO, bulk medicine pushes, or Rx discounts).
 */
export function assertCompliantPromotionPayload(payload: {
  titleOrName: string;
  description: string;
  appliesTo?: string;
  discountType?: string;
  discountValue?: number;
  bonusMultiplier?: number;
}): void {
  if (payload.appliesTo && payload.appliesTo !== 'OTC_ONLY') {
    throw ApiError.badRequest(
      'Compliance restriction: Coupons and campaigns may only target OTC_ONLY non-prescription items.'
    );
  }

  const combinedText = `${payload.titleOrName} ${payload.description}`;
  for (const pattern of UNSAFE_PHARMA_PROMO_PATTERNS) {
    if (pattern.test(combinedText)) {
      throw ApiError.badRequest(
        'Compliance restriction: Promotion wording violates pharmacy safety guidelines (cannot incentivize prescription drugs or bulk/BOGO medication purchases).'
      );
    }
  }

  if (payload.discountType === 'PERCENTAGE' && payload.discountValue !== undefined && payload.discountValue > 40) {
    throw ApiError.badRequest(
      'Compliance restriction: Percentage coupon discounts cannot exceed 40%.'
    );
  }

  if (payload.bonusMultiplier !== undefined && (payload.bonusMultiplier < 1 || payload.bonusMultiplier > 3)) {
    throw ApiError.badRequest(
      'Compliance restriction: Campaign bonus point multiplier must stay between 1x and 3x.'
    );
  }
}

/**
 * Separates eligible OTC/wellness line totals from prescription-only items.
 */
export function partitionOrderEligibility(items: CheckoutRewardItem[]): {
  eligibleOtcSubtotal: number;
  excludedRxSubtotal: number;
} {
  let eligibleOtcSubtotal = 0;
  let excludedRxSubtotal = 0;

  for (const item of items) {
    const lineTotal = Math.max(0, Number(item.total || 0));
    if (item.prescriptionRequired) {
      excludedRxSubtotal += lineTotal;
    } else {
      eligibleOtcSubtotal += lineTotal;
    }
  }

  return {
    eligibleOtcSubtotal: Math.round(eligibleOtcSubtotal * 100) / 100,
    excludedRxSubtotal: Math.round(excludedRxSubtotal * 100) / 100,
  };
}
