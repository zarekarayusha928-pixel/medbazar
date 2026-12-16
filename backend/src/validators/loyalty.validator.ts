import { z } from 'zod';

export const previewRewardsSchema = z.object({
  body: z.object({
    items: z
      .array(
        z.object({
          medicineId: z.string().min(1),
          total: z.number().nonnegative(),
          prescriptionRequired: z.boolean().default(false),
        })
      )
      .min(1, 'At least one item is required to preview rewards.'),
    couponCode: z.string().trim().max(40).optional(),
    redeemPoints: z.number().int().min(0).optional().default(0),
  }),
});

export const applyReferralSchema = z.object({
  body: z.object({
    referralCode: z.string().trim().min(3, 'Referral code is required').max(40),
  }),
});

export const updateLoyaltyRulesSchema = z.object({
  body: z.object({
    isEnabled: z.boolean().optional(),
    earnRatePer100Inr: z.number().int().min(0).max(50).optional(),
    pointValueInr: z.number().positive().max(10).optional(),
    minEligibleOrderAmount: z.number().min(0).optional(),
    maxPointsPerOrder: z.number().int().min(0).max(5000).optional(),
    pointsExpiryDays: z.number().int().min(1).max(1825).optional(),
    maxRedemptionPercentOfOrder: z.number().int().min(0).max(50).optional(),
    maxRedeemablePointsPerOrder: z.number().int().min(0).max(10000).optional(),
    minRedemptionPoints: z.number().int().min(0).max(1000).optional(),
    referralBonusPoints: z.number().int().min(0).max(1000).optional(),
    referralMinOrderAmount: z.number().min(0).optional(),
    excludePrescriptionMedicines: z.boolean().optional(),
  }),
});

export const createCouponSchema = z.object({
  body: z.object({
    code: z.string().trim().min(3, 'Coupon code must be at least 3 characters').max(32),
    title: z.string().trim().min(3, 'Title is required').max(120),
    description: z.string().trim().min(5, 'Description is required').max(500),
    campaignId: z.string().optional(),
    discountType: z.enum(['PERCENTAGE', 'FLAT']),
    discountValue: z.number().positive('Discount value must be greater than zero'),
    maxDiscountAmount: z.number().positive().nullable().optional(),
    minOrderAmount: z.number().min(0).optional().default(0),
    firstOrderOnly: z.boolean().optional().default(false),
    appliesTo: z.string().optional().default('OTC_ONLY'),
    validFrom: z.string().optional(),
    expiresAt: z.string().min(1, 'Expiry date is required'),
    maxTotalRedemptions: z.number().int().positive().nullable().optional(),
    perCustomerLimit: z.number().int().positive().optional().default(1),
    active: z.boolean().optional().default(true),
  }),
});

export const updateCouponSchema = z.object({
  body: z.object({
    active: z.boolean().optional(),
    expiresAt: z.string().optional(),
    maxTotalRedemptions: z.number().int().positive().nullable().optional(),
    perCustomerLimit: z.number().int().positive().optional(),
  }),
});

export const createCampaignSchema = z.object({
  body: z.object({
    name: z.string().trim().min(3, 'Campaign name is required').max(120),
    description: z.string().trim().min(5, 'Campaign description is required').max(500),
    campaignType: z.enum([
      'SEASONAL_WELLNESS',
      'FIRST_ORDER_WELCOME',
      'REFERRAL_PROGRAM',
      'BONUS_POINTS_OTC',
    ]),
    bonusMultiplier: z.number().min(1).max(3).optional().default(1),
    minOrderAmount: z.number().min(0).optional().default(0),
    firstOrderOnly: z.boolean().optional().default(false),
    appliesTo: z.string().optional().default('OTC_ONLY'),
    startsAt: z.string().optional(),
    endsAt: z.string().min(1, 'Campaign end date is required'),
    active: z.boolean().optional().default(true),
  }),
});

export const updateCampaignSchema = z.object({
  body: z.object({
    active: z.boolean().optional(),
    endsAt: z.string().optional(),
    bonusMultiplier: z.number().min(1).max(3).optional(),
  }),
});

export const expireSweepSchema = z.object({
  body: z
    .object({
      userId: z.string().optional(),
      asOfDate: z.string().optional(),
    })
    .optional()
    .default({}),
});
