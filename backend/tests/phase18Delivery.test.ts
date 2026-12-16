process.env.NODE_ENV = 'test';

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app } from '../src/app.js';
import { signToken } from '../src/utils/jwt.js';
import { deliveryRouteOptimizerService } from '../src/services/delivery/routeOptimizer.service.js';
import { DeliveryRecord } from '../src/services/delivery/types.js';

let server: http.Server;
let baseUrl: string;

function authHeader(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

// Valid minimal 1x1 PNG binary encoded as base64 (verified PNG magic bytes)
const VALID_PNG_BASE64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]).toString('base64');

describe('PHASE 18: Smart Delivery Management Test Suite', () => {
  const pharm1PharmacistToken = signToken({
    userId: 'usr_pharm_1',
    email: 'pharmacist@apothecary.com',
    role: 'PHARMACIST',
    organizationId: 'pharm_1',
    branchId: 'br_1',
  });

  const pharm2PharmacistToken = signToken({
    userId: 'usr_pharm_2',
    email: 'pharmacist@medicure.com',
    role: 'PHARMACIST',
    organizationId: 'pharm_2',
    branchId: 'br_2',
  });

  const customer1Token = signToken({
    userId: 'usr_cust_1',
    email: 'cust1@patient.com',
    role: 'CUSTOMER',
  });

  const customer2Token = signToken({
    userId: 'usr_cust_2',
    email: 'cust2@patient.com',
    role: 'CUSTOMER',
  });

  const rider1Token = signToken({
    userId: 'usr_rider_1',
    email: 'rider1@logistics.com',
    role: 'DELIVERY_STAFF',
    branchId: 'br_1',
  });

  const rider2Token = signToken({
    userId: 'usr_rider_2',
    email: 'rider2@logistics.com',
    role: 'DELIVERY_STAFF',
    branchId: 'br_2',
  });

  let readyOrderId: string;
  let delivery1Id: string;
  let delayedOrderId: string;
  let delayedDeliveryId: string;
  let cancellableOrderId: string;
  let cancellableDeliveryId: string;
  let pickupOrderId: string;

  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  async function createReadyOrder(address: string, orderType: 'ONLINE' | 'PICKUP' = 'ONLINE') {
    const createRes = await fetch(`${baseUrl}/api/v1/orders`, {
      method: 'POST',
      headers: authHeader(customer1Token),
      body: JSON.stringify({
        branchId: 'br_1',
        organizationId: 'pharm_1',
        items: [{ medicineId: 'med_1', quantity: 1 }],
        orderType,
        paymentMethod: 'COD',
        ...(orderType === 'ONLINE' ? { deliveryAddress: address } : {}),
        idempotencyKey: `p18_${Date.now()}_${Math.random()}`,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    const orderId = created.data.id as string;

    for (const st of ['CONFIRMED', 'PREPARING', 'READY']) {
      const sRes = await fetch(`${baseUrl}/api/v1/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({ status: st }),
      });
      assert.equal(sRes.status, 200);
    }
    return orderId;
  }

  describe('1. Ready-for-Delivery Queue, Assignment & SLA Delay Tracking', () => {
    it('surfaces READY online orders, rejects PICKUP dispatches, and supports unassigned -> assigned -> reassigned lifecycle', async () => {
      readyOrderId = await createReadyOrder(
        'Flat 501, Woodland Park, Kothrud, Pune 411038',
        'ONLINE'
      );
      pickupOrderId = await createReadyOrder('', 'PICKUP');

      // Ready orders queue lists ONLINE ready order and excludes PICKUP order
      const readyRes = await fetch(`${baseUrl}/api/v1/deliveries/ready-orders`, {
        headers: authHeader(pharm1PharmacistToken),
      });
      assert.equal(readyRes.status, 200);
      const readyJson = await readyRes.json();
      assert.equal(readyJson.success, true);
      assert.ok(readyJson.data.some((o: any) => o.orderId === readyOrderId));
      assert.equal(
        readyJson.data.some((o: any) => o.orderId === pickupOrderId),
        false
      );

      // Creating delivery for PICKUP order fails with 400
      const pickupDelRes = await fetch(`${baseUrl}/api/v1/deliveries`, {
        method: 'POST',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({
          orderId: pickupOrderId,
          branchId: 'br_1',
          deliveryAddress: 'Pickup Desk, Pune 411038',
        }),
      });
      assert.equal(pickupDelRes.status, 400);

      // Creating delivery without rider defaults to READY_FOR_PICKUP
      const createDelRes = await fetch(`${baseUrl}/api/v1/deliveries`, {
        method: 'POST',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({
          orderId: readyOrderId,
          branchId: 'br_1',
          deliveryAddress: 'Flat 501, Woodland Park, Kothrud, Pune 411038',
        }),
      });
      assert.equal(createDelRes.status, 201);
      const createdDel = await createDelRes.json();
      assert.equal(createdDel.data.status, 'READY_FOR_PICKUP');
      assert.equal(createdDel.data.deliveryStaffId, null);
      delivery1Id = createdDel.data.id;

      // Cannot move READY_FOR_PICKUP straight to OUT_FOR_DELIVERY without rider assignment
      const prematureRes = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/status`, {
        method: 'PATCH',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({ status: 'OUT_FOR_DELIVERY' }),
      });
      assert.equal(prematureRes.status, 400);

      // Assign delivery to rider usr_deliv_1 first, then reassign to usr_rider_1
      const assign1Res = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/assign`, {
        method: 'PATCH',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({
          deliveryStaffId: 'usr_deliv_1',
          notes: 'Initial courier allocation',
        }),
      });
      assert.equal(assign1Res.status, 200);
      const assign1Json = await assign1Res.json();
      assert.equal(assign1Json.data.status, 'ASSIGNED');
      assert.equal(assign1Json.data.deliveryStaffId, 'usr_deliv_1');

      const reassignRes = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/assign`, {
        method: 'PATCH',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({
          deliveryStaffId: 'usr_rider_1',
          notes: 'Reassigned for faster route batch',
        }),
      });
      assert.equal(reassignRes.status, 200);
      const reassignJson = await reassignRes.json();
      assert.equal(reassignJson.data.status, 'ASSIGNED');
      assert.equal(reassignJson.data.deliveryStaffId, 'usr_rider_1');
      assert.ok(reassignJson.data.statusHistory.length >= 3);
    });

    it('detects delayed deliveries and exposes accurate dashboard counts', async () => {
      delayedOrderId = await createReadyOrder(
        'Office 12, FC Road, Shivajinagar, Pune 411005',
        'ONLINE'
      );
      const pastDue = new Date(Date.now() - 45 * 60_000).toISOString();
      const delRes = await fetch(`${baseUrl}/api/v1/deliveries`, {
        method: 'POST',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({
          orderId: delayedOrderId,
          branchId: 'br_1',
          deliveryStaffId: 'usr_rider_1',
          deliveryAddress: 'Office 12, FC Road, Shivajinagar, Pune 411005',
          dueBy: pastDue,
        }),
      });
      assert.equal(delRes.status, 201);
      const delJson = await delRes.json();
      delayedDeliveryId = delJson.data.id;
      assert.equal(delJson.data.isDelayed, true);
      assert.ok(delJson.data.delayMinutes >= 40);

      const dashRes = await fetch(`${baseUrl}/api/v1/deliveries/dashboard`, {
        headers: authHeader(pharm1PharmacistToken),
      });
      assert.equal(dashRes.status, 200);
      const dashJson = await dashRes.json();
      assert.ok(dashJson.data.assignedCount >= 2);
      assert.ok(dashJson.data.delayedCount >= 1);
      assert.ok(dashJson.data.delayedDeliveries.some((d: any) => d.id === delayedDeliveryId));
    });
  });

  describe('2. State Transitions, Failure & Recovery Reassignment', () => {
    it('supports ASSIGNED -> PICKED_UP -> OUT_FOR_DELIVERY -> FAILED -> reassigned ASSIGNED -> PICKED_UP -> OUT_FOR_DELIVERY', async () => {
      // ASSIGNED -> PICKED_UP
      const pickupRes = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/status`, {
        method: 'PATCH',
        headers: authHeader(rider1Token),
        body: JSON.stringify({ status: 'PICKED_UP' }),
      });
      assert.equal(pickupRes.status, 200);
      const pickupJson = await pickupRes.json();
      assert.equal(pickupJson.data.status, 'PICKED_UP');
      assert.ok(pickupJson.data.pickedUpTime);

      // Reject jumping PICKED_UP -> DELIVERED without OUT_FOR_DELIVERY
      const jumpRes = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/status`, {
        method: 'PATCH',
        headers: authHeader(rider1Token),
        body: JSON.stringify({ status: 'DELIVERED' }),
      });
      assert.equal(jumpRes.status, 400);

      // PICKED_UP -> OUT_FOR_DELIVERY
      const outRes = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/status`, {
        method: 'PATCH',
        headers: authHeader(rider1Token),
        body: JSON.stringify({ status: 'OUT_FOR_DELIVERY' }),
      });
      assert.equal(outRes.status, 200);

      // OUT_FOR_DELIVERY -> FAILED
      const failRes = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/status`, {
        method: 'PATCH',
        headers: authHeader(rider1Token),
        body: JSON.stringify({
          status: 'FAILED',
          failureReason: 'Customer phone unreachable at gate',
        }),
      });
      assert.equal(failRes.status, 200);
      const failJson = await failRes.json();
      assert.equal(failJson.data.status, 'FAILED');
      assert.equal(failJson.data.failureReason, 'Customer phone unreachable at gate');
      assert.ok(failJson.data.failedTime);

      // Rider cannot unilaterally reset FAILED -> ASSIGNED (requires pharmacy staff)
      const unauthorizedRetryRes = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/status`, {
        method: 'PATCH',
        headers: authHeader(rider1Token),
        body: JSON.stringify({ status: 'ASSIGNED' }),
      });
      assert.equal(unauthorizedRetryRes.status, 403);

      // Staff reassigns FAILED delivery, moving to ASSIGNED and incrementing attemptCount
      const retryAssignRes = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/assign`, {
        method: 'PATCH',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({ deliveryStaffId: 'usr_rider_1', notes: 'Second delivery attempt' }),
      });
      assert.equal(retryAssignRes.status, 200);
      const retryJson = await retryAssignRes.json();
      assert.equal(retryJson.data.status, 'ASSIGNED');
      assert.equal(retryJson.data.attemptCount, 2);
      assert.equal(retryJson.data.failureReason, null);

      // Move back to OUT_FOR_DELIVERY for POD capture
      const out2Res = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/status`, {
        method: 'PATCH',
        headers: authHeader(rider1Token),
        body: JSON.stringify({ status: 'OUT_FOR_DELIVERY' }),
      });
      assert.equal(out2Res.status, 200);
    });
  });

  describe('3. Proof of Delivery Security & Delivery Completion', () => {
    it('rejects spoofed POD file attachment signatures and allows verified POD completion with authorized retrieval only', async () => {
      // Spoofed PNG magic bytes must be rejected
      const badPodRes = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/pod`, {
        method: 'POST',
        headers: authHeader(rider1Token),
        body: JSON.stringify({
          confirmationType: 'PHOTO_PROOF',
          recipientName: 'Rajesh Sharma',
          attachment: {
            fileName: 'fake.png',
            mimeType: 'image/png',
            contentBase64: Buffer.from('NOT_A_PNG_SCRIPT').toString('base64'),
          },
        }),
      });
      assert.equal(badPodRes.status, 400);

      // Valid POD marks delivery DELIVERED + stores attachment securely
      const goodPodRes = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/pod`, {
        method: 'POST',
        headers: authHeader(rider1Token),
        body: JSON.stringify({
          confirmationType: 'PHOTO_PROOF',
          recipientName: 'Rajesh Sharma',
          recipientRelation: 'Self',
          notes: 'Handed over in sealed cold pack',
          attachment: {
            fileName: 'handover-proof.png',
            mimeType: 'image/png',
            contentBase64: VALID_PNG_BASE64,
          },
        }),
      });
      assert.equal(goodPodRes.status, 200);
      const podDelivery = await goodPodRes.json();
      assert.equal(podDelivery.data.status, 'DELIVERED');
      assert.equal(podDelivery.data.hasProofOfDelivery, true);
      assert.ok(podDelivery.data.completedTime);
      assert.ok(podDelivery.data.proofOfDelivery.attachment.checksumSha256);

      // Parent order synced to DELIVERED
      const ordVerifyRes = await fetch(`${baseUrl}/api/v1/orders/${readyOrderId}`, {
        headers: authHeader(customer1Token),
      });
      assert.equal(ordVerifyRes.status, 200);
      const ordVerifyJson = await ordVerifyRes.json();
      assert.equal(ordVerifyJson.data.status, 'DELIVERED');

      // Owning customer can view POD and download attachment
      const custPodRes = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/pod`, {
        headers: authHeader(customer1Token),
      });
      assert.equal(custPodRes.status, 200);
      const fileRes = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/pod/file`, {
        headers: authHeader(customer1Token),
      });
      assert.equal(fileRes.status, 200);
      assert.equal(fileRes.headers.get('content-type'), 'image/png');
      assert.equal(fileRes.headers.get('x-content-type-options'), 'nosniff');

      // Unauthorized users cannot access POD metadata or binary file
      const intruderCustPod = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/pod`, {
        headers: authHeader(customer2Token),
      });
      assert.equal(intruderCustPod.status, 403);

      const foreignPharmPod = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/pod/file`, {
        headers: authHeader(pharm2PharmacistToken),
      });
      assert.equal(foreignPharmPod.status, 403);

      const foreignRiderPod = await fetch(`${baseUrl}/api/v1/deliveries/${delivery1Id}/pod`, {
        headers: authHeader(rider2Token),
      });
      assert.equal(foreignRiderPod.status, 403);
    });
  });

  describe('4. Authorization Isolation & Cancellation Scenarios', () => {
    it('enforces role/tenant boundaries and handles explicit cancellation & order cancellation sync', async () => {
      // Customer & Rider forbidden from staff-only dispatch endpoints
      for (const path of ['/api/v1/deliveries/ready-orders', '/api/v1/deliveries/dashboard']) {
        const custRes = await fetch(`${baseUrl}${path}`, { headers: authHeader(customer1Token) });
        assert.equal(custRes.status, 403);
        const riderRes = await fetch(`${baseUrl}${path}`, { headers: authHeader(rider1Token) });
        assert.equal(riderRes.status, 403);
      }

      // Cannot assign a rider from Pharmacy 2 to Pharmacy 1 delivery
      const crossRiderRes = await fetch(`${baseUrl}/api/v1/deliveries/${delayedDeliveryId}/assign`, {
        method: 'PATCH',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({ deliveryStaffId: 'usr_rider_2' }),
      });
      assert.equal(crossRiderRes.status, 403);

      // Foreign pharmacy staff cannot access or cancel Pharmacy 1 delivery
      const foreignGet = await fetch(`${baseUrl}/api/v1/deliveries/${delayedDeliveryId}`, {
        headers: authHeader(pharm2PharmacistToken),
      });
      assert.equal(foreignGet.status, 403);

      // Explicit delivery cancel/return
      const cancelDelRes = await fetch(`${baseUrl}/api/v1/deliveries/${delayedDeliveryId}/cancel`, {
        method: 'POST',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({ reason: 'Customer rescheduled via phone' }),
      });
      assert.equal(cancelDelRes.status, 200);
      const cancelDelJson = await cancelDelRes.json();
      assert.equal(cancelDelJson.data.status, 'RETURNED');
      assert.ok(cancelDelJson.data.returnedTime);

      // Returned delivery is terminal (cannot be reassigned)
      const reassignReturnedRes = await fetch(`${baseUrl}/api/v1/deliveries/${delayedDeliveryId}/assign`, {
        method: 'PATCH',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({ deliveryStaffId: 'usr_rider_1' }),
      });
      assert.equal(reassignReturnedRes.status, 400);

      // Order cancellation automatically moves active delivery to RETURNED
      cancellableOrderId = await createReadyOrder(
        'Plot 22, Prabhat Road, Deccan, Pune 411004',
        'ONLINE'
      );
      const dRes = await fetch(`${baseUrl}/api/v1/deliveries`, {
        method: 'POST',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({
          orderId: cancellableOrderId,
          branchId: 'br_1',
          deliveryStaffId: 'usr_rider_1',
          deliveryAddress: 'Plot 22, Prabhat Road, Deccan, Pune 411004',
        }),
      });
      assert.equal(dRes.status, 201);
      cancellableDeliveryId = (await dRes.json()).data.id;

      const cancelOrdRes = await fetch(`${baseUrl}/api/v1/orders/${cancellableOrderId}/status`, {
        method: 'PATCH',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({ status: 'CANCELLED' }),
      });
      assert.equal(cancelOrdRes.status, 200);

      const syncedDelRes = await fetch(`${baseUrl}/api/v1/deliveries/${cancellableDeliveryId}`, {
        headers: authHeader(pharm1PharmacistToken),
      });
      assert.equal(syncedDelRes.status, 200);
      const syncedDelJson = await syncedDelRes.json();
      assert.equal(syncedDelJson.data.status, 'RETURNED');
    });
  });

  describe('5. Honest Route Optimization & Address Grouping', () => {
    it('clusters by postal zone without inventing distances or ETAs when mapping service is unconfigured', async () => {
      const optRes = await fetch(`${baseUrl}/api/v1/deliveries/optimize`, {
        method: 'POST',
        headers: authHeader(pharm1PharmacistToken),
        body: JSON.stringify({ branchId: 'br_1' }),
      });
      assert.equal(optRes.status, 200);
      const optJson = await optRes.json();
      assert.equal(optJson.success, true);
      assert.equal(optJson.data.mappingService.configured, false);
      assert.equal(optJson.data.mappingService.liveTrackingAvailable, false);
      assert.equal(optJson.data.mappingService.etaGenerated, false);
      assert.equal(optJson.data.totalEstimatedDistanceKm, null);
      assert.ok(Array.isArray(optJson.data.clusters));
    });

    it('estimates route sequence & distances via configured mapping provider without fabricating ETAs', async () => {
      const sampleStops: DeliveryRecord[] = [
        {
          id: 'opt_1',
          orderId: 'o1',
          orderNumber: 'MB-1',
          branchId: 'br_1',
          customerName: 'Stop Far First',
          deliveryAddress: 'Viman Nagar, Pune 411014',
          status: 'ASSIGNED',
          assignedTime: new Date().toISOString(),
          isDelayed: false,
          delayMinutes: 0,
          attemptCount: 1,
          hasProofOfDelivery: false,
          statusHistory: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'opt_2',
          orderId: 'o2',
          orderNumber: 'MB-2',
          branchId: 'br_1',
          customerName: 'Stop Near First',
          deliveryAddress: 'Mayur Colony, Kothrud, Pune 411038',
          status: 'ASSIGNED',
          assignedTime: new Date().toISOString(),
          isDelayed: false,
          delayMinutes: 0,
          attemptCount: 1,
          hasProofOfDelivery: false,
          statusHistory: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'opt_bad',
          orderId: 'o3',
          orderNumber: 'MB-3',
          branchId: 'br_1',
          customerName: 'Vague Address',
          deliveryAddress: 'Near road',
          status: 'READY_FOR_PICKUP',
          assignedTime: null,
          isDelayed: false,
          delayMinutes: 0,
          attemptCount: 1,
          hasProofOfDelivery: false,
          statusHistory: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      const result = await deliveryRouteOptimizerService.optimize({
        branchId: 'br_1',
        branchName: 'Kothrud Main Branch',
        originCoordinates: { lat: 18.5074, lng: 73.8077 },
        deliveries: sampleStops,
        coordinatesByDeliveryId: {
          opt_1: { lat: 18.5679, lng: 73.9143 }, // ~13 km away
          opt_2: { lat: 18.5095, lng: 73.812 }, // ~0.5 km away
        },
        mappingProvider: {
          providerName: 'TEST_DISTANCE_MATRIX',
          async computeDistanceKm(a, b) {
            const dLat = (b.lat - a.lat) * 111;
            const dLng = (b.lng - a.lng) * 105;
            return Math.sqrt(dLat * dLat + dLng * dLng);
          },
        },
      });

      assert.equal(result.mappingService.configured, true);
      assert.equal(result.mappingService.distanceEstimationAvailable, true);
      assert.equal(result.mappingService.etaGenerated, false);
      assert.equal(result.optimizedCount, 2);
      assert.equal(result.unclusteredStops.length, 1);
      assert.equal(result.unclusteredStops[0].deliveryId, 'opt_bad');
      assert.equal(result.optimizedSequence[0].deliveryId, 'opt_2'); // Nearest stop first
      assert.equal(result.optimizedSequence[1].deliveryId, 'opt_1');
      assert.equal(result.optimizedSequence[0].estimatedEtaMinutes, null);
      assert.ok(typeof result.totalEstimatedDistanceKm === 'number' && result.totalEstimatedDistanceKm > 0);
    });
  });
});
