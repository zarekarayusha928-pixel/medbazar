export type StockAlertSeverity = 'CRITICAL' | 'WARNING' | 'UPCOMING' | 'EXPIRED';
export type ForecastConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA';
export type TrendDirection = 'RISING' | 'STABLE' | 'DECLINING' | 'INSUFFICIENT_DATA';
export type ReorderUrgency = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type ReorderStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'DISMISSED';

export interface BatchInput {
  id: string;
  batchNumber: string;
  expiryDate: string | Date;
  quantity: number;
  purchasePrice: number;
}

export interface InventoryItemInput {
  id: string;
  organizationId: string;
  branchId: string;
  branchName: string;
  medicineId: string;
  medicineName: string;
  genericName: string;
  dosageForm: string;
  strength: string;
  categoryName?: string;
  quantity: number;
  reorderLevel: number;
  sellingPrice: number;
  mrp: number;
  status: string;
  batches: BatchInput[];
}

export interface SalesObservation {
  date: string; // YYYY-MM-DD or ISO timestamp
  branchId: string;
  organizationId: string;
  medicineId: string;
  medicineName?: string;
  channel: 'ONLINE' | 'POS';
  quantity: number;
  revenue: number;
}

export interface PendingPurchaseContext {
  purchaseOrderId: string;
  purchaseNumber: string;
  branchId: string;
  organizationId: string;
  medicineId: string;
  quantity: number;
  unitPrice: number;
  supplierId?: string;
  supplierName: string;
  purchaseDate: string;
}

export interface SupplierLeadTimeProfile {
  supplierId?: string;
  supplierName: string;
  leadTimeDays: number;
  avgUnitCost?: number;
  source: 'HISTORICAL_PO' | 'SUPPLIER_CONFIG' | 'DEFAULT_ESTIMATE';
}

export interface LowStockAlertItem {
  inventoryId: string;
  branchId: string;
  branchName: string;
  medicineId: string;
  medicineName: string;
  genericName: string;
  currentStock: number;
  expiredStockExcluded: number;
  reorderLevel: number;
  deficit: number;
  status: 'LOW_STOCK' | 'OUT_OF_STOCK';
}

export interface ExpiryBatchAlertItem {
  batchId: string;
  inventoryId: string;
  branchId: string;
  branchName: string;
  medicineId: string;
  medicineName: string;
  batchNumber: string;
  quantity: number;
  expiryDate: string;
  daysUntilExpiry: number;
  severity: StockAlertSeverity;
  estimatedValueAtRisk: number;
}

export interface MedicineVelocityItem {
  medicineId: string;
  medicineName: string;
  genericName: string;
  branchId: string;
  branchName: string;
  currentStock: number;
  totalUnitsSold: number;
  onlineUnitsSold: number;
  offlinePosUnitsSold: number;
  totalRevenue: number;
  avgDailyVelocity: number;
  turnoverRatio: number;
  daysSinceLastSale: number | null;
  capitalTiedUp: number;
  classification: 'FAST_MOVING' | 'NORMAL' | 'SLOW_MOVING';
}

export interface SalesTrendPoint {
  date: string;
  label: string;
  onlineUnits: number;
  offlinePosUnits: number;
  totalUnits: number;
  onlineRevenue: number;
  offlinePosRevenue: number;
  totalRevenue: number;
  dataType: 'ACTUAL_HISTORICAL';
  isEstimate: false;
}

export interface ForecastTrendPoint {
  date: string;
  label: string;
  estimatedUnits: number;
  lowerBound: number;
  upperBound: number;
  dataType: 'AI_ESTIMATE';
  isEstimate: true;
}

export interface InventoryInsightsReport {
  generatedAt: string;
  organizationId: string;
  branchId: string;
  lookbackDays: number;
  expiryWarningDays: number;
  summary: {
    totalSkus: number;
    totalSellableUnits: number;
    totalExpiredUnitsExcluded: number;
    lowStockCount: number;
    outOfStockCount: number;
    nearExpiryCount: number;
    expiredBatchCount: number;
    fastMovingCount: number;
    slowMovingCount: number;
  };
  lowStockAlerts: LowStockAlertItem[];
  outOfStockAlerts: LowStockAlertItem[];
  nearExpiryBatches: ExpiryBatchAlertItem[];
  expiredBatches: ExpiryBatchAlertItem[];
  fastMovingMedicines: MedicineVelocityItem[];
  slowMovingMedicines: MedicineVelocityItem[];
  salesTrend: {
    periodDays: number;
    dataType: 'ACTUAL_HISTORICAL';
    isEstimate: false;
    series: SalesTrendPoint[];
    totals: {
      onlineUnits: number;
      offlinePosUnits: number;
      totalUnits: number;
      onlineRevenue: number;
      offlinePosRevenue: number;
      totalRevenue: number;
    };
  };
  aiSafety: {
    disclaimer: string;
    dataCoverageNote: string;
  };
}

export interface DemandForecastItem {
  inventoryId: string;
  organizationId: string;
  branchId: string;
  branchName: string;
  medicineId: string;
  medicineName: string;
  genericName: string;
  horizonDays: number;
  actualHistorical: {
    lookbackDays: number;
    totalUnitsSold: number;
    onlineUnitsSold: number;
    offlinePosUnitsSold: number;
    avgDailyDemand: number;
    activeSalesDays: number;
    activeSpanDays: number;
    dataPointsCount: number;
    isEstimate: false;
  };
  prediction: {
    hasSufficientData: boolean;
    insufficientDataReason?: string;
    estimatedDailyDemand: number | null;
    estimatedHorizonDemand: number | null;
    confidenceLevel: ForecastConfidenceLevel;
    confidenceScore: number;
    seasonalityFactor: number;
    seasonalityApplied: boolean;
    seasonalityNote: string;
    trendDirection: TrendDirection;
    forecastSeries: ForecastTrendPoint[];
    isEstimate: true;
  };
  stockContext: {
    currentSellableStock: number;
    expiredStockExcluded: number;
    configuredReorderLevel: number;
    pendingPurchaseOrderQty: number;
    effectiveStockPosition: number;
    estimatedDaysOfStockRemaining: number | null;
    supplierLeadTimeDays: number;
    preferredSupplier: SupplierLeadTimeProfile | null;
  };
  aiSafety: {
    disclaimer: string;
    basis: string[];
    dataQualityWarnings: string[];
  };
}

export interface DemandForecastReport {
  generatedAt: string;
  organizationId: string;
  branchId: string;
  horizonDays: number;
  lookbackDays: number;
  summary: {
    totalEvaluatedSkus: number;
    forecastableSkus: number;
    insufficientDataSkus: number;
    totalEstimatedHorizonUnits: number;
  };
  forecasts: DemandForecastItem[];
  aggregateComparison: {
    historicalSeries: SalesTrendPoint[];
    forecastSeries: ForecastTrendPoint[];
  };
  aiSafety: {
    disclaimer: string;
    minimumDataRule: string;
  };
}

export interface ReorderSuggestion {
  id: string;
  organizationId: string;
  branchId: string;
  branchName: string;
  inventoryId: string;
  medicineId: string;
  medicineName: string;
  genericName: string;
  dosageForm: string;
  strength: string;
  currentStock: number;
  expiredStockExcluded: number;
  pendingOrderQuantity: number;
  effectiveStockPosition: number;
  reorderPoint: number;
  suggestedQuantity: number;
  estimatedDemand: number | null;
  estimatedDailyDemand: number | null;
  horizonDays: number;
  preferredSupplier: {
    id?: string;
    name: string;
    leadTimeDays: number;
    estimatedUnitCost: number;
    source: SupplierLeadTimeProfile['source'];
  } | null;
  estimatedTotalCost: number;
  urgency: ReorderUrgency;
  status: ReorderStatus;
  hasSufficientData: boolean;
  confidenceLevel: ForecastConfidenceLevel;
  basis: string[];
  disclaimer: string;
  approvedById?: string;
  approvedByName?: string;
  approvedAt?: string;
  purchaseOrderId?: string;
  purchaseNumber?: string;
  dismissedById?: string;
  dismissedAt?: string;
  dismissedReason?: string;
}

export interface ReorderSuggestionsReport {
  generatedAt: string;
  organizationId: string;
  branchId: string;
  autoOrderPlaced: false;
  approvalPolicy: 'AUTHORIZED_STAFF_APPROVAL_REQUIRED';
  summary: {
    pendingApprovalCount: number;
    criticalCount: number;
    highCount: number;
    approvedCount: number;
    dismissedCount: number;
    totalEstimatedCost: number;
  };
  suggestions: ReorderSuggestion[];
  aiSafety: {
    disclaimer: string;
  };
}

export interface BranchSummaryMetrics {
  branchId: string;
  branchName: string;
  city: string;
  totalSkus: number;
  totalSellableUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
  nearExpiryCount: number;
  expiredBatchCount: number;
  periodOnlineUnits: number;
  periodOfflinePosUnits: number;
  periodTotalUnits: number;
  periodRevenue: number;
  pendingReorderCount: number;
  topFastMover: {
    medicineId: string;
    medicineName: string;
    avgDailyVelocity: number;
  } | null;
}

export interface BranchImbalanceOpportunity {
  medicineId: string;
  medicineName: string;
  surplusBranchId: string;
  surplusBranchName: string;
  surplusStock: number;
  shortageBranchId: string;
  shortageBranchName: string;
  shortageStock: number;
  shortageReorderLevel: number;
  recommendedTransferQty: number;
  basis: string;
}

export interface BranchComparisonReport {
  generatedAt: string;
  organizationId: string;
  lookbackDays: number;
  branchCount: number;
  branches: BranchSummaryMetrics[];
  imbalanceOpportunities: BranchImbalanceOpportunity[];
  aiSafety: {
    tenantIsolationNote: string;
    disclaimer: string;
  };
}
