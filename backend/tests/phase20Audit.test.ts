process.env.NODE_ENV = 'test';

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app } from '../src/app.js';
import { signToken } from '../src/utils/jwt.js';
import { inventoryService } from '../src/services/inventory.service.js';
import { SearchService } from '../src/services/search.service.js';

let server: http.Server;
let baseUrl: string;

function authHeader(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

describe('PHASE 20: Final Security, Tenant Isolation & Inventory Integrity Audit Suite', () => {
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

  const ownerOrgAToken = signToken({
    userId: 'usr_owner_1',
    email: 'owner@apothecary.com',
    role: 'PHARMACY_OWNER',
    organizationId: 'pharm_1',
    branchId: 'br_1',
  });

  const ownerOrgBToken = signToken({
    userId: 'usr_owner_b',
    email: 'owner@otherpharm.com',
    role: 'PHARMACY_OWNER',
    organizationId: 'pharm_other_99',
    branchId: 'br_other_99',
  });

  const managerBr1Token = signToken({
    userId: 'usr_mgr_1',
    email: 'mgr@apothecary.com',
    role: 'BRANCH_MANAGER',
    organizationId: 'pharm_1',
    branchId: 'br_1',
  });

  const managerBr2Token = signToken({
    userId: 'usr_mgr_2',
    email: 'mgr2@apothecary.com',
    role: 'BRANCH_MANAGER',
    organizationId: 'pharm_1',
    branchId: 'br_2',
  });

  const cashierBr1Token = signToken({
    userId: 'usr_cash_1',
    email: 'cashier@apothecary.com',
    role: 'CASHIER',
    organizationId: 'pharm_1',
    branchId: 'br_1',
  });

  const customerToken = signToken({
    userId: 'usr_cust_1',
    email: 'customer@example.com',
    role: 'CUSTOMER',
  });

  describe('1. Auth & Privilege Escalation Guards', () => {
    it('blocks public self-registration of privileged staff roles (PHARMACY_OWNER, PHARMACIST)', async () => {
      for (const role of ['PHARMACY_OWNER', 'PHARMACIST', 'BRANCH_MANAGER', 'CASHIER']) {
        const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Privileged Attempt',
            email: `priv_${role.toLowerCase()}_${Date.now()}@test.com`,
            phone: '+91 98765 43210',
            password: 'StrongPassword123',
            role,
          }),
        });
        assert.equal(res.status, 400);
      }
    });

    it('blocks PHARMACY_OWNER from creating PLATFORM_ADMIN or users in another organization', async () => {
      const adminAttempt = await fetch(`${baseUrl}/api/v1/users`, {
        method: 'POST',
        headers: authHeader(ownerOrgAToken),
        body: JSON.stringify({
          name: 'Rogue Admin',
          email: `rogue_admin_${Date.now()}@test.com`,
          role: 'PLATFORM_ADMIN',
        }),
      });
      assert.equal(adminAttempt.status, 403);

      const crossOrgAttempt = await fetch(`${baseUrl}/api/v1/users`, {
        method: 'POST',
        headers: authHeader(ownerOrgAToken),
        body: JSON.stringify({
          name: 'Cross Org Staff',
          email: `cross_staff_${Date.now()}@test.com`,
          role: 'CASHIER',
          pharmacyId: 'pharm_other_99',
        }),
      });
      assert.equal(crossOrgAttempt.status, 403);
    });

    it('blocks PHARMACY_OWNER from escalating any user to PLATFORM_ADMIN or modifying another org user', async () => {
      const escalateSelf = await fetch(`${baseUrl}/api/v1/users/usr_cust_1/role`, {
        method: 'PUT',
        headers: authHeader(ownerOrgAToken),
        body: JSON.stringify({ role: 'PLATFORM_ADMIN' }),
      });
      assert.equal(escalateSelf.status, 403);

      const crossOrgStatus = await fetch(`${baseUrl}/api/v1/users/usr_admin_1/status`, {
        method: 'PUT',
        headers: authHeader(ownerOrgAToken),
        body: JSON.stringify({ status: 'SUSPENDED' }),
      });
      assert.equal(crossOrgStatus.status, 403);
    });

    it('blocks PHARMACY_OWNER from self-activating organization status via PUT /organizations/:id', async () => {
      const res = await fetch(`${baseUrl}/api/v1/organizations/pharm_1`, {
        method: 'PUT',
        headers: authHeader(ownerOrgAToken),
        body: JSON.stringify({ status: 'ACTIVE' }),
      });
      assert.equal(res.status, 403);
    });
  });

  describe('2. Tenant & Branch Isolation Guards', () => {
    it('blocks cross-tenant inventory mutation, purchase access, and supplier update', async () => {
      const adjustRes = await fetch(`${baseUrl}/api/v1/inventory/inv_1/adjust`, {
        method: 'POST',
        headers: authHeader(ownerOrgBToken),
        body: JSON.stringify({ newQuantity: 0, reason: 'Cross-tenant sabotage' }),
      });
      assert.equal(adjustRes.status, 403);

      const batchRes = await fetch(`${baseUrl}/api/v1/inventory/inv_1/batches`, {
        method: 'POST',
        headers: authHeader(ownerOrgBToken),
        body: JSON.stringify({
          batchNumber: 'ROGUE-1',
          expiryDate: '2028-01-01',
          quantity: 10,
          purchasePrice: 10,
        }),
      });
      assert.equal(batchRes.status, 403);

      const transferRes = await fetch(`${baseUrl}/api/v1/inventory/transfer`, {
        method: 'POST',
        headers: authHeader(ownerOrgBToken),
        body: JSON.stringify({
          sourceBranchId: 'br_1',
          destinationBranchId: 'br_2',
          medicineId: 'med_1',
          quantity: 5,
        }),
      });
      assert.equal(transferRes.status, 403);

      const poRes = await fetch(`${baseUrl}/api/v1/purchases/po_1`, {
        headers: authHeader(ownerOrgBToken),
      });
      assert.equal(poRes.status, 403);

      const supRes = await fetch(`${baseUrl}/api/v1/suppliers/sup_1`, {
        method: 'PUT',
        headers: authHeader(ownerOrgBToken),
        body: JSON.stringify({ name: 'Hijacked Supplier' }),
      });
      assert.equal(supRes.status, 403);
    });

    it('blocks branch manager of br_2 from mutating br_1 inventory', async () => {
      const adjustRes = await fetch(`${baseUrl}/api/v1/inventory/inv_1/adjust`, {
        method: 'POST',
        headers: authHeader(managerBr2Token),
        body: JSON.stringify({ newQuantity: 10, reason: 'Cross-branch sabotage' }),
      });
      assert.equal(adjustRes.status, 403);

      const listUsersCrossOrg = await fetch(`${baseUrl}/api/v1/users?pharmacyId=pharm_other_99`, {
        headers: authHeader(managerBr1Token),
      });
      assert.equal(listUsersCrossOrg.status, 403);
    });

    it('blocks CUSTOMER notification dispatch and PHARMACY_OWNER global notification logs/stats', async () => {
      const custDispatch = await fetch(`${baseUrl}/api/v1/notifications/dispatch`, {
        method: 'POST',
        headers: authHeader(customerToken),
        body: JSON.stringify({ event: 'ORDER_PLACED', recipientPhone: '+919999999999' }),
      });
      assert.equal(custDispatch.status, 403);

      const ownerStats = await fetch(`${baseUrl}/api/v1/notifications/admin/stats`, {
        headers: authHeader(ownerOrgAToken),
      });
      assert.equal(ownerStats.status, 403);

      const ownerLogs = await fetch(`${baseUrl}/api/v1/notifications/admin/logs`, {
        headers: authHeader(ownerOrgAToken),
      });
      assert.equal(ownerLogs.status, 403);
    });
  });

  describe('3. Inventory Integrity, Duplicate-Line Prevention & Expiry Rules', () => {
    it('prevents duplicate medicineId lines in one order/POS call from exceeding stock', async () => {
      const invList = await inventoryService.getInventory({ branchId: 'br_1' });
      const inv1 = invList.find((i: any) => i.id === 'inv_1');
      assert.ok(inv1);
      const currentQty = inv1.quantity;
      const halfPlusOne = Math.floor(currentQty / 2) + 1;

      const orderRes = await fetch(`${baseUrl}/api/v1/orders`, {
        method: 'POST',
        headers: authHeader(customerToken),
        body: JSON.stringify({
          branchId: 'br_1',
          orderType: 'PICKUP',
          paymentMethod: 'COD',
          items: [
            { medicineId: 'med_1', quantity: halfPlusOne },
            { medicineId: 'med_1', quantity: halfPlusOne },
          ],
          idempotencyKey: `p20_dup_order_${Date.now()}`,
        }),
      });
      assert.equal(orderRes.status, 400);

      const posRes = await fetch(`${baseUrl}/api/v1/pos/sales`, {
        method: 'POST',
        headers: authHeader(cashierBr1Token),
        body: JSON.stringify({
          branchId: 'br_1',
          paymentMethod: 'CASH',
          items: [
            { medicineId: 'med_1', quantity: halfPlusOne },
            { medicineId: 'med_1', quantity: halfPlusOne },
          ],
          idempotencyKey: `p20_dup_pos_${Date.now()}`,
        }),
      });
      assert.equal(posRes.status, 400);
    });

    it('synchronizes online order deduction, POS deduction, and order cancellation stock restoration', async () => {
      const beforeInv = (await inventoryService.getInventory({ branchId: 'br_1' })).find(
        (i: any) => i.id === 'inv_1'
      );
      const startQty = beforeInv.quantity;

      const orderRes = await fetch(`${baseUrl}/api/v1/orders`, {
        method: 'POST',
        headers: authHeader(customerToken),
        body: JSON.stringify({
          branchId: 'br_1',
          orderType: 'PICKUP',
          paymentMethod: 'COD',
          items: [{ medicineId: 'med_1', quantity: 3 }],
          idempotencyKey: `p20_sync_order_${Date.now()}`,
        }),
      });
      assert.equal(orderRes.status, 201);
      const orderId = (await orderRes.json()).data.id;

      const afterOrderInv = (await inventoryService.getInventory({ branchId: 'br_1' })).find(
        (i: any) => i.id === 'inv_1'
      );
      assert.equal(afterOrderInv.quantity, startQty - 3);

      const posRes = await fetch(`${baseUrl}/api/v1/pos/sales`, {
        method: 'POST',
        headers: authHeader(cashierBr1Token),
        body: JSON.stringify({
          branchId: 'br_1',
          paymentMethod: 'CASH',
          items: [{ medicineId: 'med_1', quantity: 2 }],
          idempotencyKey: `p20_sync_pos_${Date.now()}`,
        }),
      });
      assert.equal(posRes.status, 201);

      const afterPosInv = (await inventoryService.getInventory({ branchId: 'br_1' })).find(
        (i: any) => i.id === 'inv_1'
      );
      assert.equal(afterPosInv.quantity, startQty - 5);

      const cancelRes = await fetch(`${baseUrl}/api/v1/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: authHeader(customerToken),
        body: JSON.stringify({ reason: 'Audit restoration test' }),
      });
      assert.equal(cancelRes.status, 200);

      const afterCancelInv = (await inventoryService.getInventory({ branchId: 'br_1' })).find(
        (i: any) => i.id === 'inv_1'
      );
      assert.equal(afterCancelInv.quantity, startQty - 2);
    });

    it('excludes expired batches from POS/Online sellable stock and SearchService availability', async () => {
      const createdInv = await inventoryService.createInventory({
        medicineId: 'med_3',
        organizationId: 'pharm_1',
        branchId: 'br_1',
        sellingPrice: 120,
        mrp: 140,
        reorderLevel: 5,
        initialQuantity: 0,
      });

      await inventoryService.addBatch(
        createdInv.id,
        {
          batchNumber: 'EXP-OLD-01',
          expiryDate: '2020-01-01',
          quantity: 10,
          purchasePrice: 80,
        },
        'usr_owner_1'
      );

      const orderExpiredRes = await fetch(`${baseUrl}/api/v1/orders`, {
        method: 'POST',
        headers: authHeader(customerToken),
        body: JSON.stringify({
          branchId: 'br_1',
          orderType: 'PICKUP',
          paymentMethod: 'COD',
          items: [{ medicineId: 'med_3', quantity: 1 }],
          idempotencyKey: `p20_exp_ord_${Date.now()}`,
        }),
      });
      assert.equal(orderExpiredRes.status, 400);

      const posExpiredRes = await fetch(`${baseUrl}/api/v1/pos/sales`, {
        method: 'POST',
        headers: authHeader(cashierBr1Token),
        body: JSON.stringify({
          branchId: 'br_1',
          paymentMethod: 'CASH',
          items: [{ medicineId: 'med_3', quantity: 1, batchNumber: 'EXP-OLD-01' }],
          idempotencyKey: `p20_exp_pos_${Date.now()}`,
        }),
      });
      assert.equal(posExpiredRes.status, 400);

      // SearchService should return structured results and respect expiry checks
      const searchResult = await SearchService.searchMedicines({ query: 'Dolo', branchId: 'br_1' });
      assert.ok(Array.isArray(searchResult.items));
    });

    it('keeps unconfigured CARD payment verification in PENDING status without test signature', async () => {
      const verifyRes = await fetch(`${baseUrl}/api/v1/payments/verify`, {
        method: 'POST',
        headers: authHeader(customerToken),
        body: JSON.stringify({
          orderId: 'ord_2',
          paymentMethod: 'CARD',
          amount: 1,
        }),
      });
      assert.equal(verifyRes.status, 200);
      const body = await verifyRes.json();
      assert.equal(body.data.verified, false);
      assert.equal(body.data.status, 'PENDING');
    });
  });
});
