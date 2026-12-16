import {
  DeliveryAssignment,
  DeliveryConfirmationType,
  DeliveryStatusType,
  ProofOfDeliveryRecord,
} from '@/types';
import { apiClient, isMockMode, mockDelay } from './client';
import { MOCK_DELIVERIES, MOCK_ORDERS, MOCK_STAFF } from './mockData';

let mockDeliveriesList: DeliveryAssignment[] = MOCK_DELIVERIES.map((d) => ({
  ...d,
  deliveryStaffId: d.deliveryStaffId || 'usr_deliv_1',
  isDelayed: d.status === 'ASSIGNED' && d.orderNumber === 'MB-2026-8804',
  delayMinutes: d.status === 'ASSIGNED' && d.orderNumber === 'MB-2026-8804' ? 28 : 0,
  attemptCount: 1,
  hasProofOfDelivery: d.status === 'DELIVERED',
  proofOfDelivery:
    d.status === 'DELIVERED'
      ? {
          id: `pod_${d.id}`,
          deliveryId: d.id,
          orderId: d.orderId,
          confirmationType: 'STAFF_CONFIRMED',
          deliveredAt: d.completedTime || new Date().toISOString(),
          confirmedByUserId: 'usr_deliv_1',
          confirmedByRole: 'DELIVERY_STAFF',
          confirmedByName: d.deliveryStaffName || 'Ramesh Pawar',
          recipientName: d.customerName,
          recipientRelation: 'Self',
          notes: 'Delivered at doorstep',
          attachment: null,
        }
      : null,
}));

export interface DeliveryQueryParams {
  branchId?: string;
  status?: string;
  deliveryStaffId?: string;
  delayedOnly?: boolean;
  search?: string;
}

export interface ReadyForDeliveryOrderSummary {
  orderId: string;
  orderNumber: string;
  organizationId: string;
  branchId: string;
  branchName?: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  deliveryAddress: string;
  total: number;
  paymentMethod: string;
  orderStatus: string;
  existingDeliveryId?: string | null;
  existingDeliveryStatus?: DeliveryStatusType | null;
  readySince: string;
  dueBy: string;
  isDelayed: boolean;
  delayMinutes: number;
}

export interface DeliveryDashboardSummary {
  slaMinutes: number;
  pendingCount: number;
  assignedCount: number;
  activeCount: number;
  completedCount: number;
  failedCount: number;
  returnedCount: number;
  delayedCount: number;
  readyOrdersCount: number;
  delayedDeliveries: DeliveryAssignment[];
  delayedReadyOrders: ReadyForDeliveryOrderSummary[];
}

export interface DeliveryStaffOption {
  id: string;
  name: string;
  phone: string;
  role: string;
  branchId?: string | null;
  branchName?: string | null;
}

export interface RouteOptimizationResult {
  branchId: string;
  branchName?: string;
  originAddress?: string;
  generatedAt: string;
  mappingService: {
    configured: boolean;
    provider: string;
    distanceEstimationAvailable: boolean;
    liveTrackingAvailable: boolean;
    etaGenerated: boolean;
    reason: string;
  };
  etaPolicy: string;
  totalStopsConsidered: number;
  optimizedCount: number;
  totalEstimatedDistanceKm: number | null;
  clusters: Array<{
    clusterId: string;
    label: string;
    pincode: string | null;
    stopCount: number;
    stops: Array<{
      sequence: number;
      deliveryId: string;
      orderId: string;
      orderNumber?: string;
      customerName?: string;
      deliveryAddress: string;
      status: DeliveryStatusType;
      pincode: string | null;
      locality: string | null;
      clusterId: string;
      distanceFromPreviousKm: number | null;
      cumulativeDistanceKm: number | null;
      estimatedEtaMinutes: null;
    }>;
  }>;
  optimizedSequence: Array<{
    sequence: number;
    deliveryId: string;
    orderId: string;
    orderNumber?: string;
    customerName?: string;
    deliveryAddress: string;
    status: DeliveryStatusType;
    pincode: string | null;
    locality: string | null;
    clusterId: string;
    distanceFromPreviousKm: number | null;
    cumulativeDistanceKm: number | null;
    estimatedEtaMinutes: null;
  }>;
  unclusteredStops: Array<{
    deliveryId: string;
    orderId: string;
    orderNumber?: string;
    deliveryAddress: string;
    reason: string;
  }>;
}

export interface SubmitPodPayload {
  confirmationType: DeliveryConfirmationType;
  recipientName: string;
  recipientRelation?: string;
  notes?: string;
  markDelivered?: boolean;
  attachment?: {
    fileName: string;
    mimeType: string;
    contentBase64: string;
  };
}

export const deliveryApi = {
  async getDeliveries(params?: DeliveryQueryParams): Promise<DeliveryAssignment[]> {
    if (!isMockMode()) {
      return apiClient.get<DeliveryAssignment[]>('/deliveries', { params: params as any });
    }

    await mockDelay(120);
    let list = [...mockDeliveriesList];

    if (params?.branchId && params.branchId !== 'ALL') {
      list = list.filter((d) => d.branchId === params.branchId);
    }
    if (params?.status && params.status !== 'ALL') {
      list = list.filter((d) => d.status === params.status);
    }
    if (params?.delayedOnly) {
      list = list.filter((d) => Boolean(d.isDelayed));
    }
    if (params?.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      list = list.filter(
        (d) =>
          d.orderNumber.toLowerCase().includes(q) ||
          d.customerName.toLowerCase().includes(q) ||
          (d.deliveryStaffName || '').toLowerCase().includes(q) ||
          d.deliveryAddress.toLowerCase().includes(q)
      );
    }

    return list;
  },

  async getDashboard(branchId?: string): Promise<DeliveryDashboardSummary> {
    if (!isMockMode()) {
      return apiClient.get<DeliveryDashboardSummary>('/deliveries/dashboard', {
        params: branchId && branchId !== 'ALL' ? { branchId } : undefined,
      });
    }

    await mockDelay(100);
    const deliveries = await deliveryApi.getDeliveries({ branchId });
    const readyOrders = await deliveryApi.getReadyOrders(branchId);
    const unDispatchedReady = readyOrders.filter((r) => !r.existingDeliveryId);
    const delayedDeliveries = deliveries.filter((d) => Boolean(d.isDelayed));
    const delayedReadyOrders = unDispatchedReady.filter((r) => r.isDelayed);

    return {
      slaMinutes: 90,
      pendingCount:
        deliveries.filter((d) => d.status === 'READY_FOR_PICKUP').length +
        unDispatchedReady.length,
      assignedCount: deliveries.filter((d) => d.status === 'ASSIGNED').length,
      activeCount: deliveries.filter(
        (d) => d.status === 'PICKED_UP' || d.status === 'OUT_FOR_DELIVERY'
      ).length,
      completedCount: deliveries.filter((d) => d.status === 'DELIVERED').length,
      failedCount: deliveries.filter((d) => d.status === 'FAILED').length,
      returnedCount: deliveries.filter((d) => d.status === 'RETURNED').length,
      delayedCount: delayedDeliveries.length + delayedReadyOrders.length,
      readyOrdersCount: readyOrders.length,
      delayedDeliveries,
      delayedReadyOrders,
    };
  },

  async getReadyOrders(branchId?: string): Promise<ReadyForDeliveryOrderSummary[]> {
    if (!isMockMode()) {
      return apiClient.get<ReadyForDeliveryOrderSummary[]>('/deliveries/ready-orders', {
        params: branchId && branchId !== 'ALL' ? { branchId } : undefined,
      });
    }

    await mockDelay(100);
    const existingByOrder = new Map(mockDeliveriesList.map((d) => [d.orderId, d]));
    return MOCK_ORDERS.filter((o) => {
      if (o.orderType === 'PICKUP') return false;
      if (branchId && branchId !== 'ALL' && o.branchId !== branchId) return false;
      if (!['READY', 'CONFIRMED', 'PREPARING'].includes(o.status)) return false;
      const existing = existingByOrder.get(o.id);
      return !existing || existing.status === 'READY_FOR_PICKUP' || existing.status === 'FAILED';
    }).map((o) => ({
      orderId: o.id,
      orderNumber: o.orderNumber,
      organizationId: o.organizationId,
      branchId: o.branchId,
      branchName: o.branchName,
      customerId: o.customerId,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      deliveryAddress: o.deliveryAddress || 'Address pending verification',
      total: o.total,
      paymentMethod: o.paymentMethod,
      orderStatus: o.status,
      existingDeliveryId: existingByOrder.get(o.id)?.id || null,
      existingDeliveryStatus: existingByOrder.get(o.id)?.status || null,
      readySince: o.createdAt,
      dueBy: new Date(new Date(o.createdAt).getTime() + 90 * 60_000).toISOString(),
      isDelayed: o.status === 'READY',
      delayMinutes: o.status === 'READY' ? 18 : 0,
    }));
  },

  async getDeliveryStaff(branchId?: string): Promise<DeliveryStaffOption[]> {
    if (!isMockMode()) {
      return apiClient.get<DeliveryStaffOption[]>('/deliveries/staff', {
        params: branchId && branchId !== 'ALL' ? { branchId } : undefined,
      });
    }

    await mockDelay(80);
    return MOCK_STAFF.filter((s) => s.role === 'DELIVERY_STAFF' || s.role === 'CASHIER').map(
      (s) => ({
        id: s.userId,
        name: s.name,
        phone: s.phone,
        role: s.role,
        branchId: s.branchId || null,
        branchName: s.branchName || null,
      })
    );
  },

  async getDeliveryById(id: string): Promise<DeliveryAssignment | undefined> {
    if (!isMockMode()) {
      return apiClient.get<DeliveryAssignment>(`/deliveries/${id}`);
    }

    await mockDelay(100);
    return mockDeliveriesList.find((d) => d.id === id);
  },

  async assignDelivery(data: Partial<DeliveryAssignment>): Promise<DeliveryAssignment> {
    if (!isMockMode()) {
      return apiClient.post<DeliveryAssignment>('/deliveries', data);
    }

    await mockDelay(160);
    const hasStaff = Boolean(data.deliveryStaffId || data.deliveryStaffName);
    const newDelivery: DeliveryAssignment = {
      id: `del_${Date.now()}`,
      orderId: data.orderId || 'ord_1',
      orderNumber: data.orderNumber || 'MB-771249',
      customerName: data.customerName || 'Patient Name',
      customerPhone: data.customerPhone || '+91 98000 00000',
      deliveryAddress: data.deliveryAddress || 'Delivery Address, Pune 411001',
      deliveryStaffId: data.deliveryStaffId || (hasStaff ? 'usr_deliv_1' : null),
      deliveryStaffName: hasStaff ? data.deliveryStaffName || 'Ramesh Pawar' : null,
      deliveryStaffPhone: hasStaff ? data.deliveryStaffPhone || '+91 98230 33221' : null,
      branchId: data.branchId || 'branch_1',
      branchName: data.branchName || 'Apothecary Main Branch',
      status: hasStaff ? 'ASSIGNED' : 'READY_FOR_PICKUP',
      assignedTime: hasStaff ? new Date().toISOString() : null,
      isDelayed: false,
      delayMinutes: 0,
      attemptCount: 1,
      hasProofOfDelivery: false,
    };

    mockDeliveriesList = [newDelivery, ...mockDeliveriesList];
    return newDelivery;
  },

  async reassignDelivery(
    id: string,
    payload: { deliveryStaffId: string; notes?: string; deliveryStaffName?: string; deliveryStaffPhone?: string }
  ): Promise<DeliveryAssignment> {
    if (!isMockMode()) {
      return apiClient.patch<DeliveryAssignment>(`/deliveries/${id}/assign`, {
        deliveryStaffId: payload.deliveryStaffId,
        notes: payload.notes,
      });
    }

    await mockDelay(140);
    const item = mockDeliveriesList.find((d) => d.id === id);
    if (!item) throw new Error(`Delivery assignment ${id} not found`);

    if (item.status === 'DELIVERED' || item.status === 'RETURNED') {
      throw new Error(`Cannot reassign delivery in ${item.status} status.`);
    }

    item.deliveryStaffId = payload.deliveryStaffId;
    item.deliveryStaffName = payload.deliveryStaffName || 'Assigned Rider';
    item.deliveryStaffPhone = payload.deliveryStaffPhone || '+91 98230 33221';
    if (item.status === 'READY_FOR_PICKUP' || item.status === 'FAILED') {
      if (item.status === 'FAILED') item.attemptCount = (item.attemptCount || 1) + 1;
      item.status = 'ASSIGNED';
      item.failureReason = null;
    }
    item.assignedTime = new Date().toISOString();
    return { ...item };
  },

  async updateDeliveryStatus(
    id: string,
    statusOrPayload:
      | DeliveryStatusType
      | {
          status: DeliveryStatusType;
          notes?: string;
          failureReason?: string;
          proofOfDelivery?: SubmitPodPayload;
        }
  ): Promise<DeliveryAssignment> {
    const payload =
      typeof statusOrPayload === 'string'
        ? { status: statusOrPayload }
        : statusOrPayload;

    if (!isMockMode()) {
      return apiClient.patch<DeliveryAssignment>(`/deliveries/${id}/status`, payload);
    }

    await mockDelay(140);
    const item = mockDeliveriesList.find((d) => d.id === id);
    if (!item) {
      throw new Error(`Delivery assignment ${id} not found`);
    }

    const nowIso = new Date().toISOString();
    item.status = payload.status;
    if (payload.status === 'PICKED_UP') item.pickedUpTime = nowIso;
    if (payload.status === 'OUT_FOR_DELIVERY') item.outForDeliveryTime = nowIso;
    if (payload.status === 'DELIVERED') {
      item.completedTime = nowIso;
      item.isDelayed = false;
      item.delayMinutes = 0;
      item.hasProofOfDelivery = true;
      item.proofOfDelivery = {
        id: `pod_${Date.now()}`,
        deliveryId: item.id,
        orderId: item.orderId,
        confirmationType: payload.proofOfDelivery?.confirmationType || 'STAFF_CONFIRMED',
        deliveredAt: nowIso,
        confirmedByUserId: 'usr_deliv_1',
        confirmedByRole: 'DELIVERY_STAFF',
        recipientName: payload.proofOfDelivery?.recipientName || item.customerName,
        recipientRelation: payload.proofOfDelivery?.recipientRelation,
        notes: payload.proofOfDelivery?.notes || payload.notes,
        attachment: null,
      };
    }
    if (payload.status === 'FAILED') {
      item.failedTime = nowIso;
      item.failureReason = payload.failureReason || payload.notes || 'Delivery attempt failed';
    }
    if (payload.status === 'RETURNED') {
      item.returnedTime = nowIso;
      item.isDelayed = false;
      item.delayMinutes = 0;
      if (payload.failureReason || payload.notes) {
        item.failureReason = payload.failureReason || payload.notes;
      }
    }

    return { ...item };
  },

  async cancelDelivery(id: string, reason?: string): Promise<DeliveryAssignment> {
    if (!isMockMode()) {
      return apiClient.post<DeliveryAssignment>(`/deliveries/${id}/cancel`, { reason });
    }
    return deliveryApi.updateDeliveryStatus(id, {
      status: 'RETURNED',
      failureReason: reason || 'Delivery cancelled by staff',
    });
  },

  async submitProofOfDelivery(
    id: string,
    payload: SubmitPodPayload
  ): Promise<DeliveryAssignment> {
    if (!isMockMode()) {
      return apiClient.post<DeliveryAssignment>(`/deliveries/${id}/pod`, payload);
    }
    return deliveryApi.updateDeliveryStatus(id, {
      status: 'DELIVERED',
      notes: payload.notes,
      proofOfDelivery: payload,
    });
  },

  async getProofOfDelivery(id: string): Promise<ProofOfDeliveryRecord> {
    if (!isMockMode()) {
      return apiClient.get<ProofOfDeliveryRecord>(`/deliveries/${id}/pod`);
    }
    await mockDelay(80);
    const item = mockDeliveriesList.find((d) => d.id === id);
    if (!item?.proofOfDelivery) {
      throw new Error('No Proof of Delivery recorded yet.');
    }
    return item.proofOfDelivery;
  },

  async optimizeRoute(payload: {
    branchId?: string;
    deliveryIds?: string[];
  }): Promise<RouteOptimizationResult> {
    if (!isMockMode()) {
      return apiClient.post<RouteOptimizationResult>('/deliveries/optimize', payload);
    }

    await mockDelay(150);
    const active = mockDeliveriesList.filter(
      (d) =>
        (!payload.branchId || payload.branchId === 'ALL' || d.branchId === payload.branchId) &&
        !['DELIVERED', 'RETURNED'].includes(d.status)
    );

    const clustersMap = new Map<string, RouteOptimizationResult['clusters'][number]>();
    for (const d of active) {
      const match = d.deliveryAddress.match(/\b(\d{6})\b/);
      const pincode = match ? match[1] : null;
      const clusterId = pincode ? `pin:${pincode}` : 'area:local';
      if (!clustersMap.has(clusterId)) {
        clustersMap.set(clusterId, {
          clusterId,
          label: pincode ? `PIN ${pincode}` : 'Local Zone',
          pincode,
          stopCount: 0,
          stops: [],
        });
      }
      const c = clustersMap.get(clusterId)!;
      c.stops.push({
        sequence: 0,
        deliveryId: d.id,
        orderId: d.orderId,
        orderNumber: d.orderNumber,
        customerName: d.customerName,
        deliveryAddress: d.deliveryAddress,
        status: d.status,
        pincode,
        locality: null,
        clusterId,
        distanceFromPreviousKm: null,
        cumulativeDistanceKm: null,
        estimatedEtaMinutes: null,
      });
      c.stopCount = c.stops.length;
    }

    const clusters = Array.from(clustersMap.values());
    const optimizedSequence: RouteOptimizationResult['optimizedSequence'] = [];
    for (const c of clusters) {
      for (const s of c.stops) {
        s.sequence = optimizedSequence.length + 1;
        optimizedSequence.push(s);
      }
    }

    return {
      branchId: payload.branchId || 'branch_1',
      branchName: 'Main Dispensary',
      generatedAt: new Date().toISOString(),
      mappingService: {
        configured: false,
        provider: 'NONE',
        distanceEstimationAvailable: false,
        liveTrackingAvailable: false,
        etaGenerated: false,
        reason:
          'External mapping service is not configured. Addresses grouped reliably by postal zone without inventing distances, live GPS, or ETAs.',
      },
      etaPolicy:
        'Live rider GPS locations and delivery ETAs are not invented.',
      totalStopsConsidered: active.length,
      optimizedCount: optimizedSequence.length,
      totalEstimatedDistanceKm: null,
      clusters,
      optimizedSequence,
      unclusteredStops: [],
    };
  },
};
