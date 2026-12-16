export type DeliveryStatusType =
  | 'READY_FOR_PICKUP'
  | 'ASSIGNED'
  | 'PICKED_UP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'FAILED'
  | 'RETURNED';

export type DeliveryConfirmationType =
  | 'OTP_VERIFIED'
  | 'RECIPIENT_SIGNATURE'
  | 'PHOTO_PROOF'
  | 'STAFF_CONFIRMED';

export interface PodAttachmentRecord {
  originalFileName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  storageKey: string;
}

export interface ProofOfDeliveryRecord {
  id: string;
  deliveryId: string;
  orderId: string;
  confirmationType: DeliveryConfirmationType;
  deliveredAt: string;
  confirmedByUserId: string;
  confirmedByRole: string;
  confirmedByName?: string;
  recipientName: string;
  recipientRelation?: string;
  notes?: string;
  attachment?: PodAttachmentRecord | null;
}

export interface DeliveryStatusHistoryEntry {
  status: DeliveryStatusType;
  changedAt: string;
  changedByUserId: string;
  changedByRole: string;
  deliveryStaffId?: string | null;
  deliveryStaffName?: string | null;
  notes?: string;
}

export interface DeliveryRecord {
  id: string;
  orderId: string;
  orderNumber?: string;
  organizationId?: string;
  branchId: string;
  branchName?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  orderTotal?: number;
  paymentMethod?: string;
  deliveryStaffId?: string | null;
  deliveryStaffName?: string | null;
  deliveryStaffPhone?: string | null;
  deliveryAddress: string;
  status: DeliveryStatusType;
  assignedTime: string | null;
  pickedUpTime?: string | null;
  outForDeliveryTime?: string | null;
  completedTime?: string | null;
  failedTime?: string | null;
  returnedTime?: string | null;
  dueBy?: string | null;
  isDelayed: boolean;
  delayMinutes: number;
  failureReason?: string | null;
  notes?: string | null;
  attemptCount: number;
  hasProofOfDelivery: boolean;
  proofOfDelivery?: ProofOfDeliveryRecord | null;
  statusHistory: DeliveryStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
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
  delayedDeliveries: DeliveryRecord[];
  delayedReadyOrders: ReadyForDeliveryOrderSummary[];
}

export interface MappingServiceStatus {
  configured: boolean;
  provider: string;
  distanceEstimationAvailable: boolean;
  liveTrackingAvailable: boolean;
  etaGenerated: boolean;
  reason: string;
}

export interface CoordinatePoint {
  lat: number;
  lng: number;
}

export interface OptimizedDeliveryStop {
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
  estimatedEtaMinutes: null; // Never invented
}

export interface DeliveryZoneCluster {
  clusterId: string;
  label: string;
  pincode: string | null;
  stopCount: number;
  stops: OptimizedDeliveryStop[];
}

export interface UnclusteredDeliveryStop {
  deliveryId: string;
  orderId: string;
  orderNumber?: string;
  deliveryAddress: string;
  reason: string;
}

export interface RouteOptimizationResult {
  branchId: string;
  branchName?: string;
  originAddress?: string;
  generatedAt: string;
  mappingService: MappingServiceStatus;
  etaPolicy: string;
  totalStopsConsidered: number;
  optimizedCount: number;
  totalEstimatedDistanceKm: number | null;
  clusters: DeliveryZoneCluster[];
  optimizedSequence: OptimizedDeliveryStop[];
  unclusteredStops: UnclusteredDeliveryStop[];
}
