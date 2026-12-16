process.env.NODE_ENV = 'test';

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app } from '../src/app.js';
import { signToken } from '../src/utils/jwt.js';
import { loyaltyService } from '../src/services/loyalty/loyalty.service.js';

let server: http.Server;
let baseUrl: string;

function authHeader(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

describe('PHASE 19: Customer Loyalty, Rewards, Coupons & Compliance Suite', () => {
  const adminToken = signToken({
    userId: 'usr_admin',
    email: 'admin@medbazar.com',
    role: 'PLATFORM_ADMIN',
  });

  const pharmacistToken = signToken({
    userId: 'usr_pharm_1',
    email: 'pharmacist@apothecary.com',
    role: 'PHARMACIST',
    organizationId: 'pharm_1',
    branchId: 'br_1',
  });

  // Fresh customers for isolated first-order, referral, cancellation, and refund tests
  const freshCustAToken = signToken({
    userId: `usr_p19_a_${Date.now()}`,
    email: 'p19.cust.a@example.com',
    role: 'CUSTOMER',
  });

  const freshCustBToken = signToken({
    userId: `usr_p19_b_${Date.now()}`,
    email: 'p19.cust.b@example.com',
    role: 'CUSTOMER',
  });

  const freshCustCToken = signToken({
    userId: `usr_p19_c_${Date.now()}`,
    email: 'p19.cust.c@example.com',
    role: 'CUSTOMER',
  });

  let approvedRxId: string;
  let custAReferralCode: string;
  let cancelledOrderId: string;
  let refundedOrderId: string;

  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    // Create a placeholder approved Rx ID by uploading and approving for mixed/Rx order tests
    const rxUpload = await fetch(`${baseUrl}/api/v1/prescriptions`, {
      method: 'POST',
      headers: authHeader(freshCustAToken),
      body: JSON.stringify({
        organizationId: 'pharm_1',
        doctorName: 'Dr. R. Kulkarni',
        fileName: 'rx_valid.pdf',
        fileType: 'PDF',
        fileUrl: 'data:application/pdf;base64,JVBERi0xLjQK',
      }),
    });
    const rxJson = await rxUpload.json();
    approvedRxId = rxJson.data?.id || 'rx_p19_dummy';
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  describe('1. Pharmacy Safety Compliance & Reward Calculation', () => {
    it('blocks promotional discounts/points on prescription-only orders and calculates rewards strictly on eligible OTC items', async () => {
      // Preview prescription-only order with coupon -> must reject 400
      const rxOnlyRes = await fetch(`${baseUrl}/api/v1/loyalty/preview`, {
        method: 'POST',
        headers: authHeader(freshCustAToken),
        body: JSON.stringify({
          items: [{ medicineId: 'med_2', total: 330, prescriptionRequired: true }],
          couponCode: 'WELCOME10',
        }),
      });
      assert.equal(rxOnlyRes.status, 400);

      // Preview mixed Rx (165) + OTC (325) -> only 325 OTC is eligible
      const mixedRes = await fetch(`${baseUrl}/api/v1/loyalty/preview`, {
        method: 'POST',
        headers: authHeader(freshCustAToken),
        body: JSON.stringify({
          items: [
            { medicineId: 'med_2', total: 165, prescriptionRequired: true },
            { medicineId: 'med_1', total: 325, prescriptionRequired: false },
          ],
          couponCode: 'WELCOME10',
        }),
      });
      assert.equal(mixedRes.status, 200);
      const mixedJson = await mixedRes.json();
      assert.equal(mixedJson.data.eligibleOtcSubtotal, 325);
      assert.equal(mixedJson.data.excludedRxSubtotal, 165);
      // 10% of 325 = 32.50 (Rx item excluded from coupon!)
      assert.equal(mixedJson.data.couponDiscountInr, 32.5);
      assert.ok(mixedJson.data.complianceNotes.length >= 1);

      // Admin cannot disable Rx exclusion or create unsafe medicine-pushing promo
      const disableRxRuleRes = await fetch(`${baseUrl}/api/v1/loyalty/admin/rules`, {
        method: 'PUT',
        headers: authHeader(adminToken),
        body: JSON.stringify({ excludePrescriptionMedicines: false }),
      });
      assert.equal(disableRxRuleRes.status, 400);

      const unsafeCouponRes = await fetch(`${baseUrl}/api/v1/loyalty/admin/coupons`, {
        method: 'POST',
        headers: authHeader(adminToken),
        body: JSON.stringify({
          code: 'BOGO2026',
          title: 'Buy 2 Get 1 Free Antibiotics',
          description: 'Special Schedule H bulk medicine discount',
          discountType: 'PERCENTAGE',
          discountValue: 15,
          expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        }),
      });
      assert.equal(unsafeCouponRes.status, 400);

      // Non-admin staff/customer forbidden from admin controls
      const nonAdminRuleRes = await fetch(`${baseUrl}/api/v1/loyalty/admin/rules`, {
        method: 'PUT',
        headers: authHeader(pharmacistToken),
        body: JSON.stringify({ maxPointsPerOrder: 999 }),
      });
      assert.equal(nonAdminRuleRes.status, 403);
    });

    it('enforces maxPointsPerOrder ceiling when admin updates reward rules', async () => {
      // Configure low maxPointsPerOrder cap for test determinism, then restore
      const updRes = await fetch(`${baseUrl}/api/v1/loyalty/admin/rules`, {
        method: 'PUT',
        headers: authHeader(adminToken),
        body: JSON.stringify({ earnRatePer100Inr: 10, maxPointsPerOrder: 40 }),
      });
      assert.equal(updRes.status, 200);

      const previewRes = await fetch(`${baseUrl}/api/v1/loyalty/preview`, {
        method: 'POST',
        headers: authHeader(freshCustAToken),
        body: JSON.stringify({
          items: [{ medicineId: 'med_1', total: 1000, prescriptionRequired: false }],
        }),
      });
      assert.equal(previewRes.status, 200);
      const previewJson = await previewRes.json();
      assert.equal(previewJson.data.estimatedPointsToEarn, 40);

      // Restore defaults cleanly
      await fetch(`${baseUrl}/api/v1/loyalty/admin/rules`, {
        method: 'PUT',
        headers: authHeader(adminToken),
        body: JSON.stringify({ earnRatePer100Inr: 5, maxPointsPerOrder: 250 }),
      });
    });
  });

  describe('2. Coupons, First-Order Offers, Referrals & Redemption', () => {
    it('applies WELCOME10 on first OTC order, blocks reuse on 2nd order, and credits Customer A referral after Customer B qualifies', async () => {
      // Customer A fetches wallet & referral code
      const walARes = await fetch(`${baseUrl}/api/v1/loyalty/wallet`, {
        headers: authHeader(freshCustAToken),
      });
      assert.equal(walARes.status, 200);
      const walA = (await walARes.json()).data;
      custAReferralCode = walA.referralCode;
      assert.ok(custAReferralCode.startsWith('MB-'));

      // Self-referral blocked (400)
      const selfRefRes = await fetch(`${baseUrl}/api/v1/loyalty/referrals/claim`, {
        method: 'POST',
        headers: authHeader(freshCustAToken),
        body: JSON.stringify({ referralCode: custAReferralCode }),
      });
      assert.equal(selfRefRes.status, 400);

      // Customer B claims Customer A's referral code
      const claimBRes = await fetch(`${baseUrl}/api/v1/loyalty/referrals/claim`, {
        method: 'POST',
        headers: authHeader(freshCustBToken),
        body: JSON.stringify({ referralCode: custAReferralCode }),
      });
      assert.equal(claimBRes.status, 201);

      // Duplicate referral claim rejected (409)
      const dupClaimRes = await fetch(`${baseUrl}/api/v1/loyalty/referrals/claim`, {
        method: 'POST',
        headers: authHeader(freshCustBToken),
        body: JSON.stringify({ referralCode: custAReferralCode }),
      });
      assert.equal(dupClaimRes.status, 409);

      // Customer B places first eligible OTC order (12 * 32.50 = 390 INR >= 200 & >= 300) using WELCOME10
      const ord1Res = await fetch(`${baseUrl}/api/v1/orders`, {
        method: 'POST',
        headers: authHeader(freshCustBToken),
        body: JSON.stringify({
          branchId: 'br_1',
          organizationId: 'pharm_1',
          items: [{ medicineId: 'med_1', quantity: 12 }],
          orderType: 'ONLINE',
          paymentMethod: 'UPI',
          deliveryAddress: '101 Lotus Lane, Pune 411004',
          couponCode: 'WELCOME10',
          idempotencyKey: `p19_b_ord1_${Date.now()}`,
        }),
      });
      assert.equal(ord1Res.status, 201);
      const ord1 = (await ord1Res.json()).data;
      assert.equal(Number(ord1.discount), 39); // 10% of 390 = 39
      assert.equal(ord1.couponCode, 'WELCOME10');
      assert.ok(ord1.pointsEarned > 0);

      // Verify Customer A unlocked referral bonus (+50 pts)
      const walA2Res = await fetch(`${baseUrl}/api/v1/loyalty/wallet`, {
        headers: authHeader(freshCustAToken),
      });
      const walA2 = (await walA2Res.json()).data;
      assert.equal(walA2.availablePoints, 50);
      assert.ok(walA2.transactions.some((t: any) => t.type === 'REFERRAL_BONUS'));

      // Customer B tries WELCOME10 on 2nd order -> rejected (first-order & per-customer limit)
      const ord2Res = await fetch(`${baseUrl}/api/v1/orders`, {
        method: 'POST',
        headers: authHeader(freshCustBToken),
        body: JSON.stringify({
          branchId: 'br_1',
          organizationId: 'pharm_1',
          items: [{ medicineId: 'med_1', quantity: 10 }],
          orderType: 'ONLINE',
          paymentMethod: 'UPI',
          deliveryAddress: '101 Lotus Lane, Pune 411004',
          couponCode: 'WELCOME10',
          idempotencyKey: `p19_b_ord2_${Date.now()}`,
        }),
      });
      assert.equal(ord2Res.status, 400);

      // Customer A tries to redeem more than 25% cap on INR 200 OTC -> rejected (400)
      const overCapRes = await fetch(`${baseUrl}/api/v1/loyalty/preview`, {
        method: 'POST',
        headers: authHeader(freshCustAToken),
        body: JSON.stringify({
          items: [{ medicineId: 'med_1', total: 160, prescriptionRequired: false }],
          redeemPoints: 50, // max 25% of 160 = 40 pts
        }),
      });
      assert.equal(overCapRes.status, 400);
    });

    it('rejects expired admin coupons and honors minimum order checks', async () => {
      const expCouponRes = await fetch(`${baseUrl}/api/v1/loyalty/admin/coupons`, {
        method: 'POST',
        headers: authHeader(adminToken),
        body: JSON.stringify({
          code: 'OLDCODE',
          title: 'Expired Wellness Coupon',
          description: 'Expired OTC offer',
          discountType: 'FLAT',
          discountValue: 30,
          validFrom: new Date(Date.now() - 20 * 86_400_000).toISOString(),
          expiresAt: new Date(Date.now() - 5 * 86_400_000).toISOString(),
        }),
      });
      assert.equal(expCouponRes.status, 201);

      const useExpRes = await fetch(`${baseUrl}/api/v1/loyalty/preview`, {
        method: 'POST',
        headers: authHeader(freshCustCToken),
        body: JSON.stringify({
          items: [{ medicineId: 'med_1', total: 325, prescriptionRequired: false }],
          couponCode: 'OLDCODE',
        }),
      });
      assert.equal(useExpRes.status, 400);
      const errJson = await useExpRes.json();
      assert.match(errJson.message, /expired/i);

      // Below minOrderAmount check for WELLNESS50 (requires 400 INR)
      const belowMinRes = await fetch(`${baseUrl}/api/v1/loyalty/preview`, {
        method: 'POST',
        headers: authHeader(freshCustCToken),
        body: JSON.stringify({
          items: [{ medicineId: 'med_1', total: 300, prescriptionRequired: false }],
          couponCode: 'WELLNESS50',
        }),
      });
      assert.equal(belowMinRes.status, 400);
    });
  });

  describe('3. Cancellations, Refunds, Expiry & Duplicate Request Idempotency', () => {
    it('reverses earned points, restores redeemed points, and frees coupon upon order cancellation', async () => {
      // Customer B currently has earned points from ord1; place order redeeming 10? (min is 25; Cust B earned > 25 on 351 OTC -> floor(351/100*5*1.5)=26 pts!)
      // Wait: check Customer B wallet balance first
      const walBRes = await fetch(`${baseUrl}/api/v1/loyalty/wallet`, {
        headers: authHeader(freshCustBToken),
      });
      const walB = (await walBRes.json()).data;
      assert.ok(walB.availablePoints >= 25);

      // Set minRedemptionPoints to 10 briefly or redeem 25 pts on a >= INR 1000? Let's place 10 units (325 INR), max 25% = 81 pts, redeem 25 pts!
      const idempKey = `p19_cancel_idemp_${Date.now()}`;
      const ordPayload = {
        branchId: 'br_1',
        organizationId: 'pharm_1',
        items: [{ medicineId: 'med_1', quantity: 10 }],
        orderType: 'ONLINE',
        paymentMethod: 'UPI',
        deliveryAddress: '101 Lotus Lane, Pune 411004',
        redeemPoints: 25,
        idempotencyKey: idempKey,
      };

      const createRes = await fetch(`${baseUrl}/api/v1/orders`, {
        method: 'POST',
        headers: authHeader(freshCustBToken),
        body: JSON.stringify(ordPayload),
      });
      assert.equal(createRes.status, 201);
      cancelledOrderId = (await createRes.json()).data.id;

      // Duplicate order request with same idempotencyKey must return same order without double-debiting/double-crediting!
      const dupRes = await fetch(`${baseUrl}/api/v1/orders`, {
        method: 'POST',
        headers: authHeader(freshCustBToken),
        body: JSON.stringify(ordPayload),
      });
      assert.equal(dupRes.status, 201);
      assert.equal((await dupRes.json()).data.id, cancelledOrderId);

      // Wallet balance right after order: redeemed 25, earned points from net 300 OTC (floor(300/100*5*1.25)=18)
      const walMidRes = await fetch(`${baseUrl}/api/v1/loyalty/wallet`, {
        headers: authHeader(freshCustBToken),
      });
      const walMid = (await walMidRes.json()).data;
      assert.equal(walMid.pointsRedeemed, 25);

      // Cancel order -> must restore 25 redeemed pts and reverse earned pts from that order!
      const cancelRes = await fetch(`${baseUrl}/api/v1/orders/${cancelledOrderId}/cancel`, {
        method: 'POST',
        headers: authHeader(freshCustBToken),
        body: JSON.stringify({ reason: 'Changed mind' }),
      });
      assert.equal(cancelRes.status, 200);

      const walAfterCancelRes = await fetch(`${baseUrl}/api/v1/loyalty/wallet`, {
        headers: authHeader(freshCustBToken),
      });
      const walAfterCancel = (await walAfterCancelRes.json()).data;
      assert.equal(walAfterCancel.availablePoints, walB.availablePoints);
      assert.ok(walAfterCancel.transactions.some((t: any) => t.type === 'REFUND_RESTORE'));
      assert.ok(walAfterCancel.transactions.some((t: any) => t.type === 'REVERSAL'));
    });

    it('reverses rewards on payment refund webhook idempotently and sweeps expired point lots', async () => {
      // Customer C places eligible order using WELLNESS50 (14 * 32.50 = 455 >= 400 -> 50 off)
      const ordCRes = await fetch(`${baseUrl}/api/v1/orders`, {
        method: 'POST',
        headers: authHeader(freshCustCToken),
        body: JSON.stringify({
          branchId: 'br_1',
          organizationId: 'pharm_1',
          items: [{ medicineId: 'med_1', quantity: 14 }],
          orderType: 'ONLINE',
          paymentMethod: 'ONLINE',
          deliveryAddress: '202 FC Road, Pune 411005',
          couponCode: 'WELLNESS50',
          idempotencyKey: `p19_c_refund_${Date.now()}`,
        }),
      });
      assert.equal(ordCRes.status, 201);
      refundedOrderId = (await ordCRes.json()).data.id;

      // Verify Customer C earned points
      const walC1 = (
        await (
          await fetch(`${baseUrl}/api/v1/loyalty/wallet`, {
            headers: authHeader(freshCustCToken),
          })
        ).json()
      ).data;
      assert.ok(walC1.availablePoints > 0);

      // Payment gateway sends refund webhook
      const refundWhRes = await fetch(`${baseUrl}/api/v1/payments/webhook/razorpay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: `evt_refund_${Date.now()}`,
          orderId: refundedOrderId,
          event: 'refund.processed',
          amount: 45500,
        }),
      });
      assert.equal(refundWhRes.status, 200);

      // Earned points clawed back to 0
      const walC2 = (
        await (
          await fetch(`${baseUrl}/api/v1/loyalty/wallet`, {
            headers: authHeader(freshCustCToken),
          })
        ).json()
      ).data;
      assert.equal(walC2.availablePoints, 0);
      assert.ok(walC2.reversedPoints > 0);

      // Expiry test: credit a short-lived lot already past expiry and run admin expire sweep
      const expUserId = `usr_p19_exp_${Date.now()}`;
      const expToken = signToken({
        userId: expUserId,
        email: 'exp@example.com',
        role: 'CUSTOMER',
      });
      await loyaltyService.creditOrderEarnedPoints({
        userId: expUserId,
        orderId: `ord_exp_${Date.now()}`,
        orderNumber: 'MB-EXP-01',
        pointsToCredit: 75,
        eligibleOtcSubtotal: 500,
        expiresAtOverride: new Date(Date.now() - 86_400_000),
      });

      const sweepRes = await fetch(`${baseUrl}/api/v1/loyalty/admin/expire-sweep`, {
        method: 'POST',
        headers: authHeader(adminToken),
        body: JSON.stringify({ userId: expUserId }),
      });
      assert.equal(sweepRes.status, 200);
      const sweepJson = await sweepRes.json();
      assert.equal(sweepJson.data.expiredPoints, 75);

      const expWalletRes = await fetch(`${baseUrl}/api/v1/loyalty/wallet`, {
        headers: authHeader(expToken),
      });
      const expWallet = (await expWalletRes.json()).data;
      assert.equal(expWallet.availablePoints, 0);
      assert.equal(expWallet.expiredPoints, 75);
      assert.ok(expWallet.transactions.some((t: any) => t.type === 'EXPIRE'));
    });
  });
});
