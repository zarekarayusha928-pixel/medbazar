process.env.NODE_ENV = 'test';

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app } from '../src/app.js';
import { signToken } from '../src/utils/jwt.js';
import {
  analyzeMedicineVelocity,
  buildSalesTrendSeries,
  classifyInventoryAlerts,
  computeDemandForecast,
  computeReorderSuggestion,
} from '../src/services/inventoryAi/forecastingEngine.js';
import { inventoryAiService } from '../src/services/inventoryAi/inventoryAi.service.js';
import { InventoryItemInput, SalesObservation } from '../src/services/inventoryAi/types.js';
import { inventoryService } from '../src/services/inventory.service.js';
import { purchaseService } from '../src/services/purchase.service.js';
import { posService } from '../src/services/pos.service.js';
import { AuthenticatedUser } from '../src/types/index.js';

let server: http.Server;
let baseUrl: string;

function authHeader(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

const ownerPharm1: AuthenticatedUser = {
  id: 'usr_owner_1',
  name: 'Dr. Suresh Mehta',
  email: 'owner@apothecary.com',
  role: 'PHARMACY_OWNER',
  organizationId: 'pharm_1',
  status: 'ACTIVE',
};

const managerBr1: AuthenticatedUser = {
  id: 'usr_mgr_1',
  name: 'Branch Manager 1',
  email: 'mgr1@apothecary.com',
  role: 'BRANCH_MANAGER',
  organizationId: 'pharm_1',
  branchId: 'br_1',
  status: 'ACTIVE',
};

const pharmacistBr1: AuthenticatedUser = {
  id: 'usr_pharm_1',
  name: 'Amit Deshmukh',
  email: 'pharm1@apothecary.com',
  role: 'PHARMACIST',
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

const ownerPharm2: AuthenticatedUser = {
  id: 'usr_owner_2',
  name: 'Dr. Rajiv Nair',
  email: 'owner@medicure.com',
  role: 'PHARMACY_OWNER',
  organizationId: 'pharm_2',
  status: 'ACTIVE',
};

const customerUser: AuthenticatedUser = {
  id: 'usr_cust_1',
  name: 'Patient',
  email: 'patient@gmail.com',
  role: 'CUSTOMER',
  status: 'ACTIVE',
};

describe('PHASE 15: AI Inventory Prediction & Smart Reorder Test Suite', () => {
  const owner1Token = signToken({
    userId: ownerPharm1.id,
    email: ownerPharm1.email,
    role: 'PHARMACY_OWNER',
    organizationId: 'pharm_1',
  });

  const managerBr1Token = signToken({
    userId: managerBr1.id,
    email: managerBr1.email,
    role: 'BRANCH_MANAGER',
    organizationId: 'pharm_1',
    branchId: 'br_1',
  });

  const cashierToken = signToken({
    userId: cashierBr1.id,
    email: cashierBr1.email,
    role: 'CASHIER',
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

  beforeEach(() => {
    inventoryAiService.resetForTesting();
  });

  // =========================================================================
  // 1. PURE FORECASTING MATH & AI SAFETY GATEKEEPING
  // =========================================================================
  describe('1. Historical Demand Forecasting Engine & AI Safety', () => {
    it('should combine Online + Offline POS sales, detect rising seasonal trend, and separate actual vs estimate', () => {
      const now = new Date();
      const dayMs = 86400000;

      const item: InventoryItemInput = {
        id: 'inv_test_1',
        organizationId: 'pharm_1',
        branchId: 'br_1',
        branchName: 'Kothrud Main Branch',
        medicineId: 'med_1',
        medicineName: 'Dolo 650 Tablet',
        genericName: 'Paracetamol',
        dosageForm: 'TABLET',
        strength: '650mg',
        quantity: 35,
        reorderLevel: 25,
        sellingPrice: 32.5,
        mrp: 35,
        status: 'IN_STOCK',
        batches: [
          {
            id: 'b_valid',
            batchNumber: 'DL-OK',
            expiryDate: new Date(now.getTime() + 180 * dayMs).toISOString(),
            quantity: 25,
            purchasePrice: 22,
          },
          {
            id: 'b_expired',
            batchNumber: 'DL-EXP',
            expiryDate: new Date(now.getTime() - 5 * dayMs).toISOString(),
            quantity: 10,
            purchasePrice: 22,
          },
        ],
      };

      // 52 days of history with seasonal uplift in recent 20 days
      const sales: SalesObservation[] = [];
      for (let d = 51; d >= 0; d--) {
        const date = new Date(now.getTime() - d * dayMs).toISOString();
        const posQty = d < 20 ? 6 : 3;
        const onlineQty = d < 20 ? 3 : 1;
        sales.push({
          date,
          organizationId: 'pharm_1',
          branchId: 'br_1',
          medicineId: 'med_1',
          channel: 'POS',
          quantity: posQty,
          revenue: posQty * 32.5,
        });
        sales.push({
          date,
          organizationId: 'pharm_1',
          branchId: 'br_1',
          medicineId: 'med_1',
          channel: 'ONLINE',
          quantity: onlineQty,
          revenue: onlineQty * 32.5,
        });
      }

      const forecast = computeDemandForecast({
        item,
        sales,
        pendingPurchases: [
          {
            purchaseOrderId: 'po_pend_1',
            purchaseNumber: 'PO-PEND-1',
            branchId: 'br_1',
            organizationId: 'pharm_1',
            medicineId: 'med_1',
            quantity: 15,
            unitPrice: 22,
            supplierName: 'Cipla Distributors',
            purchaseDate: now.toISOString(),
          },
        ],
        preferredSupplier: {
          supplierId: 'sup_1',
          supplierName: 'Cipla Distributors',
          leadTimeDays: 4,
          avgUnitCost: 22,
          source: 'HISTORICAL_PO',
        },
        horizonDays: 30,
        lookbackDays: 60,
        now,
      });

      assert.equal(forecast.actualHistorical.isEstimate, false);
      assert.equal(forecast.prediction.isEstimate, true);
      assert.equal(forecast.prediction.hasSufficientData, true);
      assert.ok(forecast.actualHistorical.onlineUnitsSold > 0);
      assert.ok(forecast.actualHistorical.offlinePosUnitsSold > 0);
      assert.equal(
        forecast.actualHistorical.totalUnitsSold,
        forecast.actualHistorical.onlineUnitsSold + forecast.actualHistorical.offlinePosUnitsSold
      );

      // Expired batch excluded from sellable stock!
      assert.equal(forecast.stockContext.currentSellableStock, 25);
      assert.equal(forecast.stockContext.expiredStockExcluded, 10);
      assert.equal(forecast.stockContext.pendingPurchaseOrderQty, 15);
      assert.equal(forecast.stockContext.effectiveStockPosition, 40);
      assert.equal(forecast.stockContext.supplierLeadTimeDays, 4);

      assert.equal(forecast.prediction.trendDirection, 'RISING');
      assert.equal(forecast.prediction.seasonalityApplied, true);
      assert.ok(forecast.prediction.seasonalityFactor > 1.0);
      assert.ok((forecast.prediction.estimatedDailyDemand || 0) > 5);
      assert.equal(forecast.prediction.forecastSeries.length, 30);
      assert.equal(forecast.prediction.forecastSeries[0].isEstimate, true);
      assert.ok(forecast.aiSafety.basis.length >= 3);
      assert.ok(forecast.aiSafety.disclaimer.includes('not guaranteed'));
    });

    it('should refuse to generate speculative predictions when historical sales data is insufficient', () => {
      const now = new Date();
      const item: InventoryItemInput = {
        id: 'inv_new',
        organizationId: 'pharm_1',
        branchId: 'br_1',
        branchName: 'Kothrud Main Branch',
        medicineId: 'med_7',
        medicineName: 'Sebamed Baby Wash',
        genericName: 'Syndet Wash',
        dosageForm: 'OTHER',
        strength: '200ml',
        quantity: 6,
        reorderLevel: 10,
        sellingPrice: 340,
        mrp: 380,
        status: 'LOW_STOCK',
        batches: [],
      };

      // Only 2 days & 3 units (< minimum 3 days & 5 units)
      const sparseSales: SalesObservation[] = [
        {
          date: new Date(now.getTime() - 4 * 86400000).toISOString(),
          organizationId: 'pharm_1',
          branchId: 'br_1',
          medicineId: 'med_7',
          channel: 'POS',
          quantity: 2,
          revenue: 680,
        },
        {
          date: new Date(now.getTime() - 1 * 86400000).toISOString(),
          organizationId: 'pharm_1',
          branchId: 'br_1',
          medicineId: 'med_7',
          channel: 'ONLINE',
          quantity: 1,
          revenue: 340,
        },
      ];

      const forecast = computeDemandForecast({
        item,
        sales: sparseSales,
        pendingPurchases: [],
        preferredSupplier: null,
        horizonDays: 30,
        lookbackDays: 60,
        now,
      });

      assert.equal(forecast.prediction.hasSufficientData, false);
      assert.equal(forecast.prediction.confidenceLevel, 'INSUFFICIENT_DATA');
      assert.equal(forecast.prediction.estimatedDailyDemand, null);
      assert.equal(forecast.prediction.estimatedHorizonDemand, null);
      assert.equal(forecast.prediction.forecastSeries.length, 0);
      assert.ok(forecast.prediction.insufficientDataReason?.includes('Insufficient'));

      // Reorder suggestion should still flag low-stock via safe rule-based minimum without fabricating demand
      const suggestion = computeReorderSuggestion(forecast, item);
      assert.ok(suggestion);
      assert.equal(suggestion.hasSufficientData, false);
      assert.equal(suggestion.estimatedDemand, null);
      assert.equal(suggestion.status, 'PENDING_APPROVAL');
      assert.ok(suggestion.basis.some((b) => b.includes('Insufficient historical sales data')));
    });
  });

  // =========================================================================
  // 2. INVENTORY INSIGHTS (LOW STOCK, OUT OF STOCK, EXPIRY, FAST/SLOW MOVERS)
  // =========================================================================
  describe('2. Inventory Insights Classification', () => {
    it('should identify low stock, out of stock, near-expiry, expired, fast-moving and slow-moving medicines', () => {
      const now = new Date();
      const dayMs = 86400000;

      const items: InventoryItemInput[] = [
        {
          id: 'inv_fast',
          organizationId: 'pharm_1',
          branchId: 'br_1',
          branchName: 'Main Branch',
          medicineId: 'med_1',
          medicineName: 'Dolo 650',
          genericName: 'Paracetamol',
          dosageForm: 'TABLET',
          strength: '650mg',
          quantity: 12,
          reorderLevel: 25,
          sellingPrice: 32,
          mrp: 35,
          status: 'LOW_STOCK',
          batches: [
            {
              id: 'b1',
              batchNumber: 'B-NEAR',
              expiryDate: new Date(now.getTime() + 20 * dayMs).toISOString(),
              quantity: 12,
              purchasePrice: 20,
            },
          ],
        },
        {
          id: 'inv_oos_exp',
          organizationId: 'pharm_1',
          branchId: 'br_1',
          branchName: 'Main Branch',
          medicineId: 'med_3',
          medicineName: 'Glycomet 500',
          genericName: 'Metformin',
          dosageForm: 'TABLET',
          strength: '500mg',
          quantity: 10,
          reorderLevel: 20,
          sellingPrice: 46,
          mrp: 52,
          status: 'IN_STOCK',
          batches: [
            {
              id: 'b_exp',
              batchNumber: 'B-EXPIRED',
              expiryDate: new Date(now.getTime() - 10 * dayMs).toISOString(), // Expired -> 0 sellable!
              quantity: 10,
              purchasePrice: 30,
            },
          ],
        },
        {
          id: 'inv_slow',
          organizationId: 'pharm_1',
          branchId: 'br_1',
          branchName: 'Main Branch',
          medicineId: 'med_6',
          medicineName: 'Dettol 250ml',
          genericName: 'Chloroxylenol',
          dosageForm: 'OTHER',
          strength: '250ml',
          quantity: 50,
          reorderLevel: 10,
          sellingPrice: 115,
          mrp: 125,
          status: 'IN_STOCK',
          batches: [
            {
              id: 'b_ok',
              batchNumber: 'B-OK',
              expiryDate: new Date(now.getTime() + 300 * dayMs).toISOString(),
              quantity: 50,
              purchasePrice: 80,
            },
          ],
        },
      ];

      const sales: SalesObservation[] = [];
      for (let d = 0; d < 20; d++) {
        sales.push({
          date: new Date(now.getTime() - d * dayMs).toISOString(),
          organizationId: 'pharm_1',
          branchId: 'br_1',
          medicineId: 'med_1',
          channel: 'POS',
          quantity: 4,
          revenue: 128,
        });
      }
      sales.push({
        date: new Date(now.getTime() - 25 * dayMs).toISOString(),
        organizationId: 'pharm_1',
        branchId: 'br_1',
        medicineId: 'med_6',
        channel: 'POS',
        quantity: 1,
        revenue: 115,
      });

      const alerts = classifyInventoryAlerts(items, 90, now);
      assert.equal(alerts.lowStockAlerts.length, 1);
      assert.equal(alerts.lowStockAlerts[0].medicineId, 'med_1');
      assert.equal(alerts.outOfStockAlerts.length, 1);
      assert.equal(alerts.outOfStockAlerts[0].medicineId, 'med_3'); // Because only batch is expired!
      assert.equal(alerts.nearExpiryBatches.length, 1);
      assert.equal(alerts.nearExpiryBatches[0].severity, 'CRITICAL');
      assert.equal(alerts.expiredBatches.length, 1);
      assert.equal(alerts.expiredBatches[0].severity, 'EXPIRED');

      const velocity = analyzeMedicineVelocity(items, sales, 30, now);
      assert.equal(velocity.fastMovingMedicines[0].medicineId, 'med_1');
      assert.ok(velocity.slowMovingMedicines.some((m) => m.medicineId === 'med_6'));

      const trend = buildSalesTrendSeries(sales, 30, now);
      assert.equal(trend.totals.offlinePosUnits, 81);
      assert.equal(trend.series.every((pt) => pt.isEstimate === false), true);
    });
  });

  // =========================================================================
  // 3. MULTI-BRANCH & TENANT ISOLATION
  // =========================================================================
  describe('3. Multi-Branch Intelligence & Tenant Isolation', () => {
    it('should allow Pharmacy Owner of pharm_1 to compare own branches without ever exposing pharm_2 data', async () => {
      const comparison = await inventoryAiService.getBranchComparison(
        { lookbackDays: 30 },
        ownerPharm1
      );

      assert.equal(comparison.organizationId, 'pharm_1');
      assert.ok(comparison.branches.some((b) => b.branchId === 'br_1'));
      assert.ok(comparison.branches.some((b) => b.branchId === 'br_2'));
      assert.ok(!comparison.branches.some((b) => b.branchId === 'br_3'));
      assert.ok(comparison.aiSafety.tenantIsolationNote.includes('pharm_1'));
    });

    it('should reject cross-tenant access when pharm_1 owner requests pharm_2 or br_3', async () => {
      await assert.rejects(
        () =>
          inventoryAiService.getInventoryInsights(
            { organizationId: 'pharm_2' },
            ownerPharm1
          ),
        (err: any) => err.statusCode === 403
      );

      await assert.rejects(
        () =>
          inventoryAiService.getBranchComparison(
            { organizationId: 'pharm_2' },
            ownerPharm1
          ),
        (err: any) => err.statusCode === 403
      );

      await assert.rejects(
        () =>
          inventoryAiService.getInventoryInsights(
            { branchId: 'br_3' },
            ownerPharm1
          ),
        (err: any) => err.statusCode === 403
      );
    });

    it('should isolate branch manager to assigned branch br_1 and forbid sibling br_2 or branch comparison', async () => {
      const br1Insights = await inventoryAiService.getInventoryInsights({}, managerBr1);
      assert.equal(br1Insights.branchId, 'br_1');

      await assert.rejects(
        () => inventoryAiService.getInventoryInsights({ branchId: 'br_2' }, managerBr1),
        (err: any) => err.statusCode === 403
      );

      await assert.rejects(
        () => inventoryAiService.getBranchComparison({}, managerBr1),
        (err: any) => err.statusCode === 403
      );
    });

    it('should isolate pharm_2 owner strictly to pharm_2 data', async () => {
      const p2Insights = await inventoryAiService.getInventoryInsights({}, ownerPharm2);
      assert.equal(p2Insights.organizationId, 'pharm_2');
      assert.ok(p2Insights.lowStockAlerts.every((a) => a.branchId === 'br_3'));
    });
  });

  // =========================================================================
  // 4. LIVE STOCK UPDATES & REORDER QUANTITY RECALCULATION
  // =========================================================================
  describe('4. Stock Updates Updating Insights & Reorder Suggestions', () => {
    it('should dynamically recalculate reorder suggestions when stock is adjusted or sold via POS', async () => {
      // 1. Ensure inv_1 (med_1 at br_1) is initially well stocked, then drop stock to low level
      const initialInv = await inventoryService.getInventoryById('inv_1');
      const originalQty = initialInv.quantity;

      try {
        // Drop stock down to 10 units -> triggers AI reorder suggestion
        await inventoryService.adjustStock('inv_1', 10, 'Test stock depletion', pharmacistBr1.id);

        const insightsLow = await inventoryAiService.getInventoryInsights({ branchId: 'br_1' }, pharmacistBr1);
        assert.ok(
          insightsLow.lowStockAlerts.some((a) => a.medicineId === 'med_1' && a.currentStock === 10)
        );

        const reordersLow = await inventoryAiService.getReorderSuggestions(
          { branchId: 'br_1' },
          pharmacistBr1
        );
        const med1RecLow = reordersLow.suggestions.find((s) => s.medicineId === 'med_1');
        assert.ok(med1RecLow, 'med_1 should receive a reorder suggestion when stock drops to 10');
        const suggestedWhen10 = med1RecLow!.suggestedQuantity;

        // Execute a POS sale of 4 units (stock drops from 10 -> 6)
        await posService.createSale(
          {
            branchId: 'br_1',
            organizationId: 'pharm_1',
            items: [{ medicineId: 'med_1', quantity: 4 }],
            paymentMethod: 'CASH',
          },
          cashierBr1
        );

        const reordersAfterPos = await inventoryAiService.getReorderSuggestions(
          { branchId: 'br_1' },
          pharmacistBr1
        );
        const med1RecAfterPos = reordersAfterPos.suggestions.find((s) => s.medicineId === 'med_1');
        assert.ok(med1RecAfterPos);
        assert.equal(med1RecAfterPos!.currentStock, 6);
        assert.ok(
          med1RecAfterPos!.suggestedQuantity >= suggestedWhen10 + 4,
          `Suggested reorder quantity (${med1RecAfterPos!.suggestedQuantity}) should increase by at least 4 from ${suggestedWhen10} after selling 4 units`
        );

        // Replenish stock to 300 units -> reorder suggestion should clear
        await inventoryService.adjustStock('inv_1', 300, 'Test replenishment', pharmacistBr1.id);
        const reordersHealthy = await inventoryAiService.getReorderSuggestions(
          { branchId: 'br_1' },
          pharmacistBr1
        );
        assert.ok(
          !reordersHealthy.suggestions.some((s) => s.medicineId === 'med_1'),
          'Reorder suggestion should clear once stock is replenished well above reorder point'
        );
      } finally {
        await inventoryService.adjustStock('inv_1', originalQty, 'Restore test stock', pharmacistBr1.id);
      }
    });
  });

  // =========================================================================
  // 5. SMART REORDER APPROVAL & DISMISSAL WORKFLOW (NO AUTO-ORDERING)
  // =========================================================================
  describe('5. Reorder Approval Workflow & No Auto-Ordering Guarantee', () => {
    it('should never auto-place purchase orders when generating reorder suggestions', async () => {
      const beforePOs = await purchaseService.getPurchaseOrders({ organizationId: 'pharm_1' });
      const report = await inventoryAiService.getReorderSuggestions({ branchId: 'br_1' }, ownerPharm1);
      const afterPOs = await purchaseService.getPurchaseOrders({ organizationId: 'pharm_1' });

      assert.equal(report.autoOrderPlaced, false);
      assert.equal(report.approvalPolicy, 'AUTHORIZED_STAFF_APPROVAL_REQUIRED');
      assert.ok(report.suggestions.length > 0);
      assert.equal(afterPOs.length, beforePOs.length, 'Reading suggestions must NOT create any PO');
    });

    it('should create a PENDING PurchaseOrder when authorized staff approves a reorder suggestion', async () => {
      const report = await inventoryAiService.getReorderSuggestions({ branchId: 'br_1' }, pharmacistBr1);
      const target = report.suggestions.find((s) => s.status === 'PENDING_APPROVAL');
      assert.ok(target, 'Expected at least one pending reorder suggestion');

      const approvalResult = await inventoryAiService.approveReorderSuggestion(
        target!.id,
        {
          approvedQuantity: target!.suggestedQuantity + 10,
          supplierName: 'Cipla Wholesale Distributors Pvt Ltd',
          unitPrice: 120,
          notes: 'Reviewed and approved by pharmacist',
        },
        pharmacistBr1
      );

      assert.equal(approvalResult.suggestion.status, 'APPROVED');
      assert.equal(approvalResult.purchaseOrder.status, 'PENDING');
      assert.equal(approvalResult.purchaseOrder.items[0].quantity, target!.suggestedQuantity + 10);

      // Re-reading suggestions should reflect APPROVED status and reduce pending PO need
      const updatedReport = await inventoryAiService.getReorderSuggestions(
        { branchId: 'br_1' },
        pharmacistBr1
      );
      const updatedItem = updatedReport.suggestions.find((s) => s.id === target!.id);
      assert.equal(updatedItem?.status, 'APPROVED');
      assert.equal(updatedItem?.purchaseOrderId, approvalResult.purchaseOrder.id);

      // Double-approval must be blocked with 409 Conflict
      await assert.rejects(
        () =>
          inventoryAiService.approveReorderSuggestion(
            target!.id,
            { approvedQuantity: 10 },
            pharmacistBr1
          ),
        (err: any) => err.statusCode === 409
      );
    });

    it('should reject unauthorized roles (CUSTOMER, CASHIER) from approving or viewing reorders', async () => {
      await assert.rejects(
        () => inventoryAiService.getReorderSuggestions({}, customerUser),
        (err: any) => err.statusCode === 403
      );

      await assert.rejects(
        () =>
          inventoryAiService.approveReorderSuggestion(
            'reorder_br_1_med_2',
            { approvedQuantity: 20 },
            cashierBr1
          ),
        (err: any) => err.statusCode === 403
      );
    });

    it('should allow dismissing a reorder suggestion with audit reason without creating a PO', async () => {
      const beforePOs = await purchaseService.getPurchaseOrders({ organizationId: 'pharm_1' });
      const report = await inventoryAiService.getReorderSuggestions({ branchId: 'br_1' }, ownerPharm1);
      const target = report.suggestions.find((s) => s.status === 'PENDING_APPROVAL');
      assert.ok(target);

      const dismissed = await inventoryAiService.dismissReorderSuggestion(
        target!.id,
        { reason: 'Manual stock audit found unopened cartons' },
        ownerPharm1
      );

      assert.equal(dismissed.status, 'DISMISSED');
      assert.equal(dismissed.dismissedReason, 'Manual stock audit found unopened cartons');

      const afterPOs = await purchaseService.getPurchaseOrders({ organizationId: 'pharm_1' });
      assert.equal(afterPOs.length, beforePOs.length);
    });
  });

  // =========================================================================
  // 6. HTTP REST API ENDPOINTS & RBAC VERIFICATION
  // =========================================================================
  describe('6. Phase 15 REST API Endpoints', () => {
    it('GET /api/v1/inventory-ai/insights should reject unauthenticated and CUSTOMER/CASHIER requests', async () => {
      const unauth = await fetch(`${baseUrl}/api/v1/inventory-ai/insights`);
      assert.equal(unauth.status, 401);

      const cust = await fetch(`${baseUrl}/api/v1/inventory-ai/insights`, {
        headers: authHeader(customerToken),
      });
      assert.equal(cust.status, 403);

      const cash = await fetch(`${baseUrl}/api/v1/inventory-ai/insights`, {
        headers: authHeader(cashierToken),
      });
      assert.equal(cash.status, 403);
    });

    it('GET /api/v1/inventory-ai/insights & /forecast & /reorders & /branch-comparison should succeed for Pharmacy Owner', async () => {
      const insRes = await fetch(`${baseUrl}/api/v1/inventory-ai/insights`, {
        headers: authHeader(owner1Token),
      });
      assert.equal(insRes.status, 200);
      const insBody = (await insRes.json()) as any;
      assert.equal(insBody.success, true);
      assert.equal(insBody.data.salesTrend.isEstimate, false);

      const fcRes = await fetch(`${baseUrl}/api/v1/inventory-ai/forecast?horizonDays=14`, {
        headers: authHeader(owner1Token),
      });
      assert.equal(fcRes.status, 200);
      const fcBody = (await fcRes.json()) as any;
      assert.equal(fcBody.success, true);
      assert.equal(fcBody.data.horizonDays, 14);
      assert.ok(Array.isArray(fcBody.data.forecasts));

      const reoRes = await fetch(`${baseUrl}/api/v1/inventory-ai/reorders`, {
        headers: authHeader(owner1Token),
      });
      assert.equal(reoRes.status, 200);
      const reoBody = (await reoRes.json()) as any;
      assert.equal(reoBody.success, true);
      assert.equal(reoBody.data.autoOrderPlaced, false);

      const compRes = await fetch(`${baseUrl}/api/v1/inventory-ai/branch-comparison`, {
        headers: authHeader(owner1Token),
      });
      assert.equal(compRes.status, 200);
      const compBody = (await compRes.json()) as any;
      assert.equal(compBody.success, true);
      assert.equal(compBody.data.organizationId, 'pharm_1');
    });

    it('GET /api/v1/inventory-ai/branch-comparison should return 403 for Branch Manager', async () => {
      const res = await fetch(`${baseUrl}/api/v1/inventory-ai/branch-comparison`, {
        headers: authHeader(managerBr1Token),
      });
      assert.equal(res.status, 403);
    });
  });
});
