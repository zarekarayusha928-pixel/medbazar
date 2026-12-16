process.env.NODE_ENV = 'test';

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app } from '../src/app.js';
import { signToken } from '../src/utils/jwt.js';
import { reportService } from '../src/services/report.service.js';
import { posService } from '../src/services/pos.service.js';
import { orderService } from '../src/services/order.service.js';
import { inventoryService } from '../src/services/inventory.service.js';
import { AuthenticatedUser } from '../src/types/index.js';

let server: http.Server;
let baseUrl: string;

function authHeader(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

const adminUser: AuthenticatedUser = {
  id: 'usr_admin',
  name: 'Platform Admin',
  email: 'admin@medbazar.com',
  role: 'PLATFORM_ADMIN',
  status: 'ACTIVE',
};

const ownerPharm1: AuthenticatedUser = {
  id: 'usr_owner_1',
  name: 'Dr. Suresh Mehta',
  email: 'owner@apothecary.com',
  role: 'PHARMACY_OWNER',
  organizationId: 'pharm_1',
  status: 'ACTIVE',
};

const branchMgrBr1: AuthenticatedUser = {
  id: 'usr_mgr_1',
  name: 'Branch Manager 1',
  email: 'mgr1@apothecary.com',
  role: 'BRANCH_MANAGER',
  organizationId: 'pharm_1',
  branchId: 'br_1',
  status: 'ACTIVE',
};

const cashierBr1: AuthenticatedUser = {
  id: 'usr_cashier_1',
  name: 'Cashier 1',
  email: 'cashier1@apothecary.com',
  role: 'CASHIER',
  organizationId: 'pharm_1',
  branchId: 'br_1',
  status: 'ACTIVE',
};

const customerUser: AuthenticatedUser = {
  id: 'usr_cust_1',
  name: 'Rajesh Sharma',
  email: 'customer@gmail.com',
  role: 'CUSTOMER',
  status: 'ACTIVE',
};

describe('PHASE 17: Advanced Business Analytics Dashboard Test Suite', () => {
  const adminToken = signToken({
    userId: adminUser.id,
    email: adminUser.email,
    role: 'PLATFORM_ADMIN',
  });

  const owner1Token = signToken({
    userId: ownerPharm1.id,
    email: ownerPharm1.email,
    role: 'PHARMACY_OWNER',
    organizationId: 'pharm_1',
  });

  const branchMgr1Token = signToken({
    userId: branchMgrBr1.id,
    email: branchMgrBr1.email,
    role: 'BRANCH_MANAGER',
    organizationId: 'pharm_1',
    branchId: 'br_1',
  });

  const customerToken = signToken({
    userId: customerUser.id,
    email: customerUser.email,
    role: 'CUSTOMER',
  });

  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address();
        if (address && typeof address === 'object') {
          baseUrl = `http://localhost:${address.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      (server as any).closeAllConnections?.();
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });

  // =========================================================================
  // 1. FINANCIAL ACCURACY & SERVER-SIDE CALCULATIONS
  // =========================================================================
  describe('1. Financial Accuracy & Live Transaction Aggregation', () => {
    it('should distinguish grossSales, discounts, refunds, netRevenue, and keep actualProfit null', async () => {
      const baseline = await reportService.getPharmacyReport({ period: '30d' }, ownerPharm1);

      // Verify financial separation and AI/Accounting Safety rule
      assert.equal(baseline.financialSummary.actualProfit, null);
      assert.equal(baseline.financialSummary.actualProfitAvailable, false);
      assert.ok(baseline.financialSummary.actualProfitUnavailableReason.includes('operating expenses'));

      // Execute a POS counter sale with a ₹10 discount & an online order
      const invBefore = await inventoryService.getInventoryById('inv_1');
      const origQty = invBefore.quantity;

      try {
        await inventoryService.adjustStock('inv_1', 100, 'Phase 17 analytics test stock', ownerPharm1.id);

        const posSale = await posService.createSale(
          {
            organizationId: 'pharm_1',
            branchId: 'br_1',
            items: [{ medicineId: 'med_1', quantity: 2 }], // 2 * 32.50 = 65
            discount: 10, // net 55
            paymentMethod: 'CASH',
            idempotencyKey: `p17_pos_${Date.now()}`,
          },
          cashierBr1
        );

        const onlineOrd = await orderService.createOrder(
          {
            organizationId: 'pharm_1',
            branchId: 'br_1',
            items: [{ medicineId: 'med_1', quantity: 2 }], // 2 * 32.50 = 65 + 50 delivery = 115
            deliveryAddress: 'Pune Station Road',
            paymentMethod: 'COD',
            idempotencyKey: `p17_ord_${Date.now()}`,
          },
          customerUser
        );

        const updated = await reportService.getPharmacyReport({ period: 'today' }, ownerPharm1);

        assert.ok(updated.financialSummary.grossSales >= 65 + 115);
        assert.ok(updated.financialSummary.discounts >= 10);
        assert.equal(
          updated.financialSummary.netRevenue,
          Math.round(
            Math.max(
              0,
              updated.financialSummary.grossSales -
                updated.financialSummary.discounts -
                updated.financialSummary.refunds
            ) * 100
          ) / 100
        );
        assert.ok(updated.salesSummary.completedOrders >= 1);
        assert.ok(updated.salesSummary.totalOrders >= 2);
        assert.ok(updated.inventorySummary.totalInventoryValue > 0);
        assert.ok(updated.topSellingMedicines.some((m: any) => m.id === 'med_1'));
        assert.ok(posSale.id && onlineOrd.id);
      } finally {
        await inventoryService.adjustStock('inv_1', origQty, 'Restore after Phase 17 test', ownerPharm1.id);
      }
    });
  });

  // =========================================================================
  // 2. DATE RANGE & BRANCH FILTERS
  // =========================================================================
  describe('2. Period Presets & Custom Date Range Filters', () => {
    it('should support today, 7d, 30d, monthly, 90d, ytd, and valid custom date ranges', async () => {
      for (const period of ['today', '7d', '30d', 'monthly', '90d', 'ytd'] as const) {
        const rep = await reportService.getPharmacyReport({ period }, ownerPharm1);
        assert.equal(rep.period, period);
        assert.ok(Array.isArray(rep.revenueTrend));
        assert.ok(rep.ordersByStatus);
        assert.ok(rep.inventorySummary.statusDistribution);
      }

      const todayStr = new Date().toISOString().split('T')[0];
      const weekAgoStr = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
      const customRep = await reportService.getPharmacyReport(
        { period: 'custom', startDate: weekAgoStr, endDate: todayStr },
        ownerPharm1
      );
      assert.equal(customRep.period, 'custom');
      assert.ok(customRep.revenueTrend.length >= 7);
    });

    it('should reject invalid custom date ranges with 400 Bad Request', async () => {
      await assert.rejects(
        () =>
          reportService.getPharmacyReport(
            { period: 'custom', startDate: '2026-12-10', endDate: '2026-12-01' },
            ownerPharm1
          ),
        (err: any) => err.statusCode === 400
      );

      await assert.rejects(
        () =>
          reportService.getPharmacyReport(
            { period: 'custom', startDate: '2026-12-01' },
            ownerPharm1
          ),
        (err: any) => err.statusCode === 400
      );
    });
  });

  // =========================================================================
  // 3. EXPORT (CSV & PDF)
  // =========================================================================
  describe('3. CSV & PDF Report Export Endpoints', () => {
    it('GET /api/v1/reports/export should export valid CSV and valid PDF binary documents', async () => {
      const csvRes = await fetch(
        `${baseUrl}/api/v1/reports/export?period=30d&format=csv`,
        { headers: authHeader(owner1Token) }
      );
      assert.equal(csvRes.status, 200);
      assert.ok(csvRes.headers.get('content-type')?.includes('text/csv'));
      const csvText = await csvRes.text();
      assert.ok(csvText.includes('Gross Sales (INR)'));
      assert.ok(csvText.includes('Net Revenue (INR)'));
      assert.ok(csvText.includes('Actual Profit Available,false'));

      const pdfRes = await fetch(
        `${baseUrl}/api/v1/reports/export?period=30d&format=pdf`,
        { headers: authHeader(owner1Token) }
      );
      assert.equal(pdfRes.status, 200);
      assert.ok(pdfRes.headers.get('content-type')?.includes('application/pdf'));
      const pdfBytes = Buffer.from(await pdfRes.arrayBuffer());
      const pdfHeader = pdfBytes.subarray(0, 8).toString('ascii');
      const pdfTail = pdfBytes.subarray(-10).toString('ascii');
      assert.ok(pdfHeader.startsWith('%PDF-1.4'));
      assert.ok(pdfTail.includes('%%EOF'));

      // Unsupported format -> 400
      const badRes = await fetch(
        `${baseUrl}/api/v1/reports/export?period=30d&format=xlsx`,
        { headers: authHeader(owner1Token) }
      );
      assert.equal(badRes.status, 400);
    });
  });

  // =========================================================================
  // 4. SECURITY & MULTI-TENANT / ROLE ACCESS CONTROL
  // =========================================================================
  describe('4. Multi-Tenant & Role Security Enforcement', () => {
    it('should forbid Pharmacy Owner from accessing another organization or foreign branch', async () => {
      const otherOrgRes = await fetch(
        `${baseUrl}/api/v1/reports/pharmacy?organizationId=pharm_2`,
        { headers: authHeader(owner1Token) }
      );
      assert.equal(otherOrgRes.status, 403);

      const foreignBranchRes = await fetch(
        `${baseUrl}/api/v1/reports/pharmacy?branchId=br_3`,
        { headers: authHeader(owner1Token) }
      );
      assert.equal(foreignBranchRes.status, 403);
    });

    it('should restrict Branch Manager strictly to assigned branch br_1 and forbid sibling br_2', async () => {
      const okRes = await fetch(
        `${baseUrl}/api/v1/reports/pharmacy?branchId=br_1`,
        { headers: authHeader(branchMgr1Token) }
      );
      assert.equal(okRes.status, 200);
      const okBody = (await okRes.json()) as any;
      assert.equal(okBody.data.branchId, 'br_1');
      assert.ok(
        okBody.data.branchPerformance.every((b: any) => b.branchId === 'br_1'),
        'Branch Manager should only see assigned branch performance'
      );

      const forbiddenSibling = await fetch(
        `${baseUrl}/api/v1/reports/pharmacy?branchId=br_2`,
        { headers: authHeader(branchMgr1Token) }
      );
      assert.equal(forbiddenSibling.status, 403);
    });

    it('should forbid non-admins from /reports/admin and forbid customers from all reports', async () => {
      const ownerAdminRes = await fetch(`${baseUrl}/api/v1/reports/admin`, {
        headers: authHeader(owner1Token),
      });
      assert.equal(ownerAdminRes.status, 403);

      const custRes = await fetch(`${baseUrl}/api/v1/reports/pharmacy`, {
        headers: authHeader(customerToken),
      });
      assert.equal(custRes.status, 403);

      const adminRes = await fetch(`${baseUrl}/api/v1/reports/admin?period=30d`, {
        headers: authHeader(adminToken),
      });
      assert.equal(adminRes.status, 200);
      const adminBody = (await adminRes.json()) as any;
      assert.equal(adminBody.success, true);
      assert.ok(typeof adminBody.data.summary.totalGmv === 'number');
    });
  });
});
