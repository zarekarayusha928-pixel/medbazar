import { apiClient, isMockMode, mockDelay } from './client';
import { MOCK_BRANCHES, MOCK_INVENTORY, MOCK_PURCHASES } from './mockData';
import { purchaseApi } from './purchaseApi';

const DEFAULT_MOCK_SUPPLIER = {
  id: 'sup_1',
  name: 'Cipla Wholesale Distributors Pvt Ltd',
};

export type StockAlertSeverity = 'CRITICAL' | 'WARNING' | 'UPCOMING' | 'EXPIRED';
export type ForecastConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA';
export type TrendDirection = 'RISING' | 'STABLE' | 'DECLINING' | 'INSUFFICIENT_DATA';
export type ReorderUrgency = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type ReorderStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'DISMISSED';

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
    preferredSupplier: {
      supplierId?: string;
      supplierName: string;
      leadTimeDays: number;
      avgUnitCost?: number;
      source: 'HISTORICAL_PO' | 'SUPPLIER_CONFIG' | 'DEFAULT_ESTIMATE';
    } | null;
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
    source: 'HISTORICAL_PO' | 'SUPPLIER_CONFIG' | 'DEFAULT_ESTIMATE';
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

// =====================================================
// Mock Mode State & Realistic Analytics Generator
// =====================================================

const MOCK_DISCLAIMER =
  'AI demand forecasts and reorder quantities are decision-support estimates based on historical sales and supplier lead times—not guaranteed outcomes. Authorized pharmacist or manager review is required before placing any Purchase Order.';

const mockReorderDecisions = new Map<
  string,
  {
    status: ReorderStatus;
    approvedAt?: string;
    approvedByName?: string;
    purchaseOrderId?: string;
    purchaseNumber?: string;
    approvedQuantity?: number;
    dismissedAt?: string;
    dismissedReason?: string;
  }
>();

interface MockSalesProfile {
  dailyOnline: number;
  dailyPos: number;
  activeDays: number;
  spanDays: number;
  trend: 'RISING' | 'STABLE' | 'DECLINING' | 'INSUFFICIENT_DATA';
  seasonalityFactor: number;
  seasonalityApplied: boolean;
  confidenceLevel: ForecastConfidenceLevel;
  confidenceScore: number;
  daysSinceLastSale: number | null;
}

const MOCK_SALES_PROFILES: Record<string, MockSalesProfile> = {
  med_1: {
    dailyOnline: 2.8,
    dailyPos: 5.4,
    activeDays: 48,
    spanDays: 54,
    trend: 'RISING',
    seasonalityFactor: 1.18,
    seasonalityApplied: true,
    confidenceLevel: 'HIGH',
    confidenceScore: 0.89,
    daysSinceLastSale: 0,
  },
  med_2: {
    dailyOnline: 1.1,
    dailyPos: 2.3,
    activeDays: 28,
    spanDays: 46,
    trend: 'STABLE',
    seasonalityFactor: 1.04,
    seasonalityApplied: true,
    confidenceLevel: 'HIGH',
    confidenceScore: 0.78,
    daysSinceLastSale: 1,
  },
  med_3: {
    dailyOnline: 0.9,
    dailyPos: 2.4,
    activeDays: 24,
    spanDays: 30,
    trend: 'RISING',
    seasonalityFactor: 1.0,
    seasonalityApplied: false,
    confidenceLevel: 'MEDIUM',
    confidenceScore: 0.68,
    daysSinceLastSale: 0,
  },
  med_4: {
    dailyOnline: 0.6,
    dailyPos: 1.3,
    activeDays: 19,
    spanDays: 30,
    trend: 'STABLE',
    seasonalityFactor: 1.0,
    seasonalityApplied: false,
    confidenceLevel: 'MEDIUM',
    confidenceScore: 0.64,
    daysSinceLastSale: 2,
  },
  med_5: {
    dailyOnline: 0.7,
    dailyPos: 1.8,
    activeDays: 22,
    spanDays: 35,
    trend: 'STABLE',
    seasonalityFactor: 1.0,
    seasonalityApplied: false,
    confidenceLevel: 'MEDIUM',
    confidenceScore: 0.69,
    daysSinceLastSale: 1,
  },
  med_6: {
    dailyOnline: 0.03,
    dailyPos: 0.07,
    activeDays: 3,
    spanDays: 28,
    trend: 'DECLINING',
    seasonalityFactor: 1.0,
    seasonalityApplied: false,
    confidenceLevel: 'LOW',
    confidenceScore: 0.36,
    daysSinceLastSale: 22,
  },
  med_7: {
    dailyOnline: 0.05,
    dailyPos: 0.05,
    activeDays: 2, // Insufficient data! (< 3 active days & < 5 units)
    spanDays: 8,
    trend: 'INSUFFICIENT_DATA',
    seasonalityFactor: 1.0,
    seasonalityApplied: false,
    confidenceLevel: 'INSUFFICIENT_DATA',
    confidenceScore: 0,
    daysSinceLastSale: 4,
  },
  med_8: {
    dailyOnline: 1.2,
    dailyPos: 2.6,
    activeDays: 32,
    spanDays: 48,
    trend: 'RISING',
    seasonalityFactor: 1.12,
    seasonalityApplied: true,
    confidenceLevel: 'HIGH',
    confidenceScore: 0.84,
    daysSinceLastSale: 0,
  },
};

function getMockScopedInventory(orgId: string, branchId?: string) {
  const base = MOCK_INVENTORY.filter(
    (item) => item.organizationId === orgId && (!branchId || branchId === 'ALL' || item.branchId === branchId)
  );
  // Ensure realistic out-of-stock / low-stock / expired showcase in mock mode for branch_1
  return base.map((item) => {
    if (item.id === 'inv_8' || (item.medicineId === 'med_8' && item.branchId === 'branch_1')) {
      return { ...item, quantity: 0, status: 'OUT_OF_STOCK' as const };
    }
    return item;
  });
}

function buildMockHistoricalSeries(
  items: ReturnType<typeof getMockScopedInventory>,
  days: number
): SalesTrendPoint[] {
  const now = Date.now();
  const series: SalesTrendPoint[] = [];
  const totalOnlineDaily = items.reduce(
    (acc, i) => acc + (MOCK_SALES_PROFILES[i.medicineId]?.dailyOnline || 0.5),
    0
  );
  const totalPosDaily = items.reduce(
    (acc, i) => acc + (MOCK_SALES_PROFILES[i.medicineId]?.dailyPos || 1.2),
    0
  );
  const avgUnitPrice =
    items.length > 0
      ? items.reduce((sum, i) => sum + i.sellingPrice, 0) / items.length
      : 65;

  for (let d = days - 1; d >= 0; d--) {
    const dt = new Date(now - d * 86400000);
    const iso = dt.toISOString().split('T')[0];
    const wave = 0.85 + ((d % 7) / 7) * 0.35;
    const onlineUnits = Math.max(1, Math.round(totalOnlineDaily * wave));
    const offlinePosUnits = Math.max(2, Math.round(totalPosDaily * wave));
    const onlineRevenue = Math.round(onlineUnits * avgUnitPrice * 100) / 100;
    const offlinePosRevenue = Math.round(offlinePosUnits * avgUnitPrice * 100) / 100;

    series.push({
      date: iso,
      label: iso.slice(5),
      onlineUnits,
      offlinePosUnits,
      totalUnits: onlineUnits + offlinePosUnits,
      onlineRevenue,
      offlinePosRevenue,
      totalRevenue: Math.round((onlineRevenue + offlinePosRevenue) * 100) / 100,
      dataType: 'ACTUAL_HISTORICAL',
      isEstimate: false,
    });
  }

  return series;
}

function buildMockForecastReport(params?: {
  organizationId?: string;
  branchId?: string;
  medicineId?: string;
  horizonDays?: number;
  lookbackDays?: number;
}): DemandForecastReport {
  const orgId = params?.organizationId || 'pharm_1';
  const branchId = params?.branchId || 'ALL';
  const horizonDays = params?.horizonDays || 30;
  const lookbackDays = params?.lookbackDays || 60;
  const scopedItems = getMockScopedInventory(orgId, branchId).filter(
    (i) => !params?.medicineId || i.medicineId === params.medicineId
  );

  const now = Date.now();
  const orgSupplier = DEFAULT_MOCK_SUPPLIER;

  const forecasts: DemandForecastItem[] = scopedItems.map((item) => {
    const branchLabel = item.branchName || item.branchId;
    const profile = MOCK_SALES_PROFILES[item.medicineId] || MOCK_SALES_PROFILES.med_4;
    const isMed7Insufficient = profile.confidenceLevel === 'INSUFFICIENT_DATA';
    const onlineSold = isMed7Insufficient ? 2 : Math.round(profile.dailyOnline * profile.spanDays);
    const posSold = isMed7Insufficient ? 1 : Math.round(profile.dailyPos * profile.spanDays);
    const totalSold = onlineSold + posSold;
    const avgDaily = Math.round(((profile.dailyOnline + profile.dailyPos) || 0.1) * 100) / 100;

    const pendingPOQty = MOCK_PURCHASES.filter(
      (p) => p.organizationId === orgId && p.branchId === item.branchId && p.status === 'PENDING'
    ).reduce((acc, p) => acc + (p.itemsCount ? Math.round(p.itemsCount / 4) : 10), 0);

    const leadTimeDays = item.medicineId === 'med_2' ? 4 : 3;
    const effectiveStock = item.quantity + pendingPOQty;

    if (isMed7Insufficient) {
      const reason = `Insufficient sales history (${profile.activeDays} active day(s), ${totalSold} unit(s) sold). Minimum 3 active sales days and 5 units required for reliable AI prediction.`;
      return {
        inventoryId: item.id,
        organizationId: item.organizationId,
        branchId: item.branchId,
        branchName: branchLabel,
        medicineId: item.medicineId,
        medicineName: item.medicine?.name || item.medicineId,
        genericName: item.medicine?.genericName || 'Generic',
        horizonDays,
        actualHistorical: {
          lookbackDays,
          totalUnitsSold: totalSold,
          onlineUnitsSold: onlineSold,
          offlinePosUnitsSold: posSold,
          avgDailyDemand: Math.round((totalSold / 8) * 100) / 100,
          activeSalesDays: profile.activeDays,
          activeSpanDays: profile.spanDays,
          dataPointsCount: profile.activeDays,
          isEstimate: false,
        },
        prediction: {
          hasSufficientData: false,
          insufficientDataReason: reason,
          estimatedDailyDemand: null,
          estimatedHorizonDemand: null,
          confidenceLevel: 'INSUFFICIENT_DATA',
          confidenceScore: 0,
          seasonalityFactor: 1,
          seasonalityApplied: false,
          seasonalityNote: 'Seasonal analysis skipped due to insufficient historical data.',
          trendDirection: 'INSUFFICIENT_DATA',
          forecastSeries: [],
          isEstimate: true,
        },
        stockContext: {
          currentSellableStock: item.quantity,
          expiredStockExcluded: 0,
          configuredReorderLevel: item.reorderLevel,
          pendingPurchaseOrderQty: pendingPOQty,
          effectiveStockPosition: effectiveStock,
          estimatedDaysOfStockRemaining: null,
          supplierLeadTimeDays: leadTimeDays,
          preferredSupplier: orgSupplier
            ? {
                supplierId: orgSupplier.id,
                supplierName: orgSupplier.name,
                leadTimeDays,
                avgUnitCost: Math.round(item.sellingPrice * 0.72 * 100) / 100,
                source: 'SUPPLIER_CONFIG',
              }
            : null,
        },
        aiSafety: {
          disclaimer: MOCK_DISCLAIMER,
          basis: [
            reason,
            `Current sellable stock: ${item.quantity} units (branch reorder level: ${item.reorderLevel}).`,
          ],
          dataQualityWarnings: ['Minimum sales threshold not met; prediction withheld for safety.'],
        },
      };
    }

    const estDaily =
      Math.round(avgDaily * (profile.trend === 'RISING' ? 1.12 : profile.trend === 'DECLINING' ? 0.88 : 1.0) * profile.seasonalityFactor * 100) /
      100;
    const estHorizon = Math.ceil(estDaily * horizonDays);
    const margin = profile.confidenceLevel === 'HIGH' ? 0.15 : 0.25;
    const forecastSeries: ForecastTrendPoint[] = [];

    for (let d = 1; d <= horizonDays; d++) {
      const iso = new Date(now + d * 86400000).toISOString().split('T')[0];
      const dow = new Date(now + d * 86400000).getDay();
      const val = Math.round(estDaily * (dow === 0 || dow === 6 ? 0.94 : 1.02) * 100) / 100;
      forecastSeries.push({
        date: iso,
        label: iso.slice(5),
        estimatedUnits: val,
        lowerBound: Math.round(val * (1 - margin) * 100) / 100,
        upperBound: Math.round(val * (1 + margin) * 100) / 100,
        dataType: 'AI_ESTIMATE',
        isEstimate: true,
      });
    }

    const seasonalityNote = profile.seasonalityApplied
      ? `Seasonal uplift detected (+${Math.round((profile.seasonalityFactor - 1) * 100)}% recent velocity vs ${profile.spanDays}-day baseline).`
      : `History spans ${profile.spanDays} days (< 45 days needed for seasonal pattern adjustment); neutral 1.00x applied.`;

    return {
      inventoryId: item.id,
      organizationId: item.organizationId,
      branchId: item.branchId,
      branchName: branchLabel,
      medicineId: item.medicineId,
      medicineName: item.medicine?.name || item.medicineId,
      genericName: item.medicine?.genericName || 'Generic',
      horizonDays,
      actualHistorical: {
        lookbackDays,
        totalUnitsSold: totalSold,
        onlineUnitsSold: onlineSold,
        offlinePosUnitsSold: posSold,
        avgDailyDemand: avgDaily,
        activeSalesDays: profile.activeDays,
        activeSpanDays: profile.spanDays,
        dataPointsCount: profile.activeDays * 2,
        isEstimate: false,
      },
      prediction: {
        hasSufficientData: true,
        estimatedDailyDemand: estDaily,
        estimatedHorizonDemand: estHorizon,
        confidenceLevel: profile.confidenceLevel,
        confidenceScore: profile.confidenceScore,
        seasonalityFactor: profile.seasonalityFactor,
        seasonalityApplied: profile.seasonalityApplied,
        seasonalityNote,
        trendDirection: profile.trend,
        forecastSeries,
        isEstimate: true,
      },
      stockContext: {
        currentSellableStock: item.quantity,
        expiredStockExcluded: item.medicineId === 'med_3' ? 8 : 0,
        configuredReorderLevel: item.reorderLevel,
        pendingPurchaseOrderQty: pendingPOQty,
        effectiveStockPosition: effectiveStock,
        estimatedDaysOfStockRemaining: estDaily > 0 ? Math.round((effectiveStock / estDaily) * 10) / 10 : null,
        supplierLeadTimeDays: leadTimeDays,
        preferredSupplier: orgSupplier
          ? {
              supplierId: orgSupplier.id,
              supplierName: orgSupplier.name,
              leadTimeDays,
              avgUnitCost: Math.round(item.sellingPrice * 0.72 * 100) / 100,
              source: 'HISTORICAL_PO',
            }
          : null,
      },
      aiSafety: {
        disclaimer: MOCK_DISCLAIMER,
        basis: [
          `Historical sales: ${totalSold} units across ${profile.activeDays} active days (Online: ${onlineSold}, Offline POS: ${posSold}).`,
          `Projected daily demand: ${estDaily} units/day (${profile.trend} trend).`,
          seasonalityNote,
          `Stock position: ${item.quantity} sellable + ${pendingPOQty} pending PO = ${effectiveStock} units (Lead time: ${leadTimeDays}d).`,
        ],
        dataQualityWarnings: [],
      },
    };
  });

  const historicalSeries = buildMockHistoricalSeries(scopedItems, 21);
  const forecastable = forecasts.filter((f) => f.prediction.hasSufficientData);
  const aggForecastMap = new Map<string, ForecastTrendPoint>();
  for (const f of forecastable) {
    for (const pt of f.prediction.forecastSeries) {
      const cur = aggForecastMap.get(pt.date) || {
        date: pt.date,
        label: pt.label,
        estimatedUnits: 0,
        lowerBound: 0,
        upperBound: 0,
        dataType: 'AI_ESTIMATE' as const,
        isEstimate: true as const,
      };
      cur.estimatedUnits = Math.round((cur.estimatedUnits + pt.estimatedUnits) * 100) / 100;
      cur.lowerBound = Math.round((cur.lowerBound + pt.lowerBound) * 100) / 100;
      cur.upperBound = Math.round((cur.upperBound + pt.upperBound) * 100) / 100;
      aggForecastMap.set(pt.date, cur);
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    organizationId: orgId,
    branchId,
    horizonDays,
    lookbackDays,
    summary: {
      totalEvaluatedSkus: forecasts.length,
      forecastableSkus: forecastable.length,
      insufficientDataSkus: forecasts.length - forecastable.length,
      totalEstimatedHorizonUnits: forecastable.reduce(
        (s, f) => s + (f.prediction.estimatedHorizonDemand || 0),
        0
      ),
    },
    forecasts,
    aggregateComparison: {
      historicalSeries,
      forecastSeries: Array.from(aggForecastMap.values()),
    },
    aiSafety: {
      disclaimer: MOCK_DISCLAIMER,
      minimumDataRule:
        'AI predictions require at least 3 active sales days and 5 units sold. Items below this threshold are marked INSUFFICIENT_DATA.',
    },
  };
}

export const inventoryAiApi = {
  async getInsights(params?: {
    organizationId?: string;
    branchId?: string;
    lookbackDays?: number;
    expiryWarningDays?: number;
  }): Promise<InventoryInsightsReport> {
    if (!isMockMode()) {
      return apiClient.get<InventoryInsightsReport>('/inventory-ai/insights', {
        params: params as any,
      });
    }

    await mockDelay(160);
    const orgId = params?.organizationId || 'pharm_1';
    const branchId = params?.branchId || 'ALL';
    const lookbackDays = params?.lookbackDays || 30;
    const expiryWarningDays = params?.expiryWarningDays || 90;
    const items = getMockScopedInventory(orgId, branchId);

    const lowStockAlerts: LowStockAlertItem[] = [];
    const outOfStockAlerts: LowStockAlertItem[] = [];
    const nearExpiryBatches: ExpiryBatchAlertItem[] = [];
    const expiredBatches: ExpiryBatchAlertItem[] = [];
    const fastMovingMedicines: MedicineVelocityItem[] = [];
    const slowMovingMedicines: MedicineVelocityItem[] = [];

    for (const item of items) {
      const branchLabel = item.branchName || item.branchId;
      if (item.quantity <= 0) {
        outOfStockAlerts.push({
          inventoryId: item.id,
          branchId: item.branchId,
          branchName: branchLabel,
          medicineId: item.medicineId,
          medicineName: item.medicine?.name || item.medicineId,
          genericName: item.medicine?.genericName || '',
          currentStock: 0,
          expiredStockExcluded: item.medicineId === 'med_3' ? 8 : 0,
          reorderLevel: item.reorderLevel,
          deficit: item.reorderLevel,
          status: 'OUT_OF_STOCK',
        });
      } else if (item.quantity <= item.reorderLevel) {
        lowStockAlerts.push({
          inventoryId: item.id,
          branchId: item.branchId,
          branchName: branchLabel,
          medicineId: item.medicineId,
          medicineName: item.medicine?.name || item.medicineId,
          genericName: item.medicine?.genericName || '',
          currentStock: item.quantity,
          expiredStockExcluded: 0,
          reorderLevel: item.reorderLevel,
          deficit: item.reorderLevel - item.quantity,
          status: 'LOW_STOCK',
        });
      }

      // Near expiry & expired showcase aligned with branch inventory
      if (item.medicineId === 'med_2' && item.branchId === 'branch_1') {
        nearExpiryBatches.push({
          batchId: 'bat_mock_aug_1',
          inventoryId: item.id,
          branchId: item.branchId,
          branchName: branchLabel,
          medicineId: item.medicineId,
          medicineName: item.medicine?.name || 'Augmentin 625',
          batchNumber: 'AUG-2026-9A',
          quantity: item.quantity,
          expiryDate: new Date(Date.now() + 24 * 86400000).toISOString().split('T')[0],
          daysUntilExpiry: 24,
          severity: 'CRITICAL',
          estimatedValueAtRisk: Math.round(item.quantity * item.sellingPrice * 0.72),
        });
      }
      if (item.medicineId === 'med_6' && item.branchId === 'branch_1') {
        nearExpiryBatches.push({
          batchId: 'bat_mock_det_1',
          inventoryId: item.id,
          branchId: item.branchId,
          branchName: branchLabel,
          medicineId: item.medicineId,
          medicineName: item.medicine?.name || 'Dettol 250ml',
          batchNumber: 'DET-2026-04',
          quantity: item.quantity,
          expiryDate: new Date(Date.now() + 68 * 86400000).toISOString().split('T')[0],
          daysUntilExpiry: 68,
          severity: 'UPCOMING',
          estimatedValueAtRisk: Math.round(item.quantity * item.sellingPrice * 0.72),
        });
      }
      if (item.medicineId === 'med_3' && item.branchId === 'branch_1') {
        expiredBatches.push({
          batchId: 'bat_mock_gly_exp',
          inventoryId: item.id,
          branchId: item.branchId,
          branchName: branchLabel,
          medicineId: item.medicineId,
          medicineName: item.medicine?.name || 'Glycomet 500 SR',
          batchNumber: 'GLY-2025-OLD',
          quantity: 8,
          expiryDate: new Date(Date.now() - 10 * 86400000).toISOString().split('T')[0],
          daysUntilExpiry: -10,
          severity: 'EXPIRED',
          estimatedValueAtRisk: 248,
        });
      }

      const profile = MOCK_SALES_PROFILES[item.medicineId] || MOCK_SALES_PROFILES.med_4;
      const avgDaily = Math.round((profile.dailyOnline + profile.dailyPos) * 100) / 100;
      const onlineSold = Math.round(profile.dailyOnline * lookbackDays);
      const posSold = Math.round(profile.dailyPos * lookbackDays);
      const totalSold = onlineSold + posSold;

      const velItem: MedicineVelocityItem = {
        medicineId: item.medicineId,
        medicineName: item.medicine?.name || item.medicineId,
        genericName: item.medicine?.genericName || '',
        branchId: item.branchId,
        branchName: branchLabel,
        currentStock: item.quantity,
        totalUnitsSold: totalSold,
        onlineUnitsSold: onlineSold,
        offlinePosUnitsSold: posSold,
        totalRevenue: Math.round(totalSold * item.sellingPrice * 100) / 100,
        avgDailyVelocity: avgDaily,
        turnoverRatio: Math.round((totalSold / Math.max(1, item.quantity + totalSold / 2)) * 100) / 100,
        daysSinceLastSale: profile.daysSinceLastSale,
        capitalTiedUp: Math.round(item.quantity * item.sellingPrice * 100) / 100,
        classification:
          avgDaily >= 2.0 ? 'FAST_MOVING' : avgDaily < 0.25 ? 'SLOW_MOVING' : 'NORMAL',
      };

      if (velItem.classification === 'FAST_MOVING') fastMovingMedicines.push(velItem);
      else if (velItem.classification === 'SLOW_MOVING') slowMovingMedicines.push(velItem);
    }

    const series = buildMockHistoricalSeries(items, lookbackDays);
    const totals = series.reduce(
      (acc, p) => {
        acc.onlineUnits += p.onlineUnits;
        acc.offlinePosUnits += p.offlinePosUnits;
        acc.totalUnits += p.totalUnits;
        acc.onlineRevenue = Math.round((acc.onlineRevenue + p.onlineRevenue) * 100) / 100;
        acc.offlinePosRevenue =
          Math.round((acc.offlinePosRevenue + p.offlinePosRevenue) * 100) / 100;
        acc.totalRevenue = Math.round((acc.totalRevenue + p.totalRevenue) * 100) / 100;
        return acc;
      },
      {
        onlineUnits: 0,
        offlinePosUnits: 0,
        totalUnits: 0,
        onlineRevenue: 0,
        offlinePosRevenue: 0,
        totalRevenue: 0,
      }
    );

    return {
      generatedAt: new Date().toISOString(),
      organizationId: orgId,
      branchId,
      lookbackDays,
      expiryWarningDays,
      summary: {
        totalSkus: items.length,
        totalSellableUnits: items.reduce((s, i) => s + i.quantity, 0),
        totalExpiredUnitsExcluded: expiredBatches.reduce((s, b) => s + b.quantity, 0),
        lowStockCount: lowStockAlerts.length,
        outOfStockCount: outOfStockAlerts.length,
        nearExpiryCount: nearExpiryBatches.length,
        expiredBatchCount: expiredBatches.length,
        fastMovingCount: fastMovingMedicines.length,
        slowMovingCount: slowMovingMedicines.length,
      },
      lowStockAlerts,
      outOfStockAlerts,
      nearExpiryBatches,
      expiredBatches,
      fastMovingMedicines: fastMovingMedicines.sort((a, b) => b.avgDailyVelocity - a.avgDailyVelocity),
      slowMovingMedicines: slowMovingMedicines.sort((a, b) => a.avgDailyVelocity - b.avgDailyVelocity),
      salesTrend: {
        periodDays: lookbackDays,
        dataType: 'ACTUAL_HISTORICAL',
        isEstimate: false,
        series,
        totals,
      },
      aiSafety: {
        disclaimer: MOCK_DISCLAIMER,
        dataCoverageNote: `Insights derived from ${items.length} SKU(s) and ${totals.totalUnits} actual historical units sold (Online: ${totals.onlineUnits}, POS: ${totals.offlinePosUnits}) over the last ${lookbackDays} days.`,
      },
    };
  },

  async getForecast(params?: {
    organizationId?: string;
    branchId?: string;
    medicineId?: string;
    horizonDays?: number;
    lookbackDays?: number;
  }): Promise<DemandForecastReport> {
    if (!isMockMode()) {
      return apiClient.get<DemandForecastReport>('/inventory-ai/forecast', {
        params: params as any,
      });
    }

    await mockDelay(180);
    return buildMockForecastReport(params);
  },

  async getReorderSuggestions(params?: {
    organizationId?: string;
    branchId?: string;
    status?: string;
    coverageDays?: number;
  }): Promise<ReorderSuggestionsReport> {
    if (!isMockMode()) {
      return apiClient.get<ReorderSuggestionsReport>('/inventory-ai/reorders', {
        params: params as any,
      });
    }

    await mockDelay(160);
    const forecastReport = buildMockForecastReport({
      organizationId: params?.organizationId,
      branchId: params?.branchId,
      horizonDays: 30,
    });
    const coverageDays = params?.coverageDays || 14;
    const orgId = forecastReport.organizationId;
    const branchId = forecastReport.branchId;
    const items = getMockScopedInventory(orgId, branchId);
    const supplier = DEFAULT_MOCK_SUPPLIER;

    const suggestions: ReorderSuggestion[] = [];
    for (const f of forecastReport.forecasts) {
      const item = items.find((i) => i.id === f.inventoryId);
      if (!item) continue;

      const estDaily = f.prediction.estimatedDailyDemand;
      const lead = f.stockContext.supplierLeadTimeDays;
      const eff = f.stockContext.effectiveStockPosition;
      const dynReorderPt =
        estDaily !== null
          ? Math.max(item.reorderLevel, Math.ceil(estDaily * lead) + Math.max(3, Math.ceil(estDaily * 2)))
          : item.reorderLevel;

      // Include low/out-of-stock or projected stockout within coverage window in mock showcase
      const shouldSuggest = eff <= dynReorderPt || item.quantity <= item.reorderLevel * 1.5;
      if (!shouldSuggest) continue;

      const sugQty =
        estDaily !== null
          ? Math.max(10, Math.ceil(estDaily * (lead + coverageDays)) + 5 - eff)
          : Math.max(10, item.reorderLevel * 2 - eff);
      const unitCost = Math.round(item.sellingPrice * 0.72 * 100) / 100;
      const id = `reorder_${item.branchId}_${item.medicineId}`;
      const decision = mockReorderDecisions.get(id);

      const urgency: ReorderUrgency =
        item.quantity <= 0
          ? 'CRITICAL'
          : item.quantity <= item.reorderLevel
          ? 'HIGH'
          : 'MEDIUM';

      suggestions.push({
        id,
        organizationId: item.organizationId,
        branchId: item.branchId,
        branchName: item.branchName || item.branchId,
        inventoryId: item.id,
        medicineId: item.medicineId,
        medicineName: item.medicine?.name || item.medicineId,
        genericName: item.medicine?.genericName || '',
        dosageForm: item.medicine?.dosageForm || 'TABLET',
        strength: item.medicine?.strength || '',
        currentStock: item.quantity,
        expiredStockExcluded: f.stockContext.expiredStockExcluded,
        pendingOrderQuantity: f.stockContext.pendingPurchaseOrderQty,
        effectiveStockPosition: eff,
        reorderPoint: dynReorderPt,
        suggestedQuantity: decision?.approvedQuantity || sugQty,
        estimatedDemand: estDaily !== null ? Math.ceil(estDaily * (lead + coverageDays)) : null,
        estimatedDailyDemand: estDaily,
        horizonDays: lead + coverageDays,
        preferredSupplier: supplier
          ? {
              id: supplier.id,
              name: supplier.name,
              leadTimeDays: lead,
              estimatedUnitCost: unitCost,
              source: 'SUPPLIER_CONFIG',
            }
          : null,
        estimatedTotalCost: Math.round((decision?.approvedQuantity || sugQty) * unitCost * 100) / 100,
        urgency,
        status: decision?.status || 'PENDING_APPROVAL',
        hasSufficientData: f.prediction.hasSufficientData,
        confidenceLevel: f.prediction.confidenceLevel,
        basis: f.aiSafety.basis,
        disclaimer: MOCK_DISCLAIMER,
        approvedAt: decision?.approvedAt,
        approvedByName: decision?.approvedByName,
        purchaseOrderId: decision?.purchaseOrderId,
        purchaseNumber: decision?.purchaseNumber,
        dismissedAt: decision?.dismissedAt,
        dismissedReason: decision?.dismissedReason,
      });
    }

    const pending = suggestions.filter((s) => s.status === 'PENDING_APPROVAL');
    return {
      generatedAt: new Date().toISOString(),
      organizationId: orgId,
      branchId,
      autoOrderPlaced: false,
      approvalPolicy: 'AUTHORIZED_STAFF_APPROVAL_REQUIRED',
      summary: {
        pendingApprovalCount: pending.length,
        criticalCount: pending.filter((s) => s.urgency === 'CRITICAL').length,
        highCount: pending.filter((s) => s.urgency === 'HIGH').length,
        approvedCount: suggestions.filter((s) => s.status === 'APPROVED').length,
        dismissedCount: suggestions.filter((s) => s.status === 'DISMISSED').length,
        totalEstimatedCost:
          Math.round(pending.reduce((s, r) => s + r.estimatedTotalCost, 0) * 100) / 100,
      },
      suggestions:
        params?.status && params.status !== 'ALL'
          ? suggestions.filter((s) => s.status === params.status)
          : suggestions,
      aiSafety: { disclaimer: MOCK_DISCLAIMER },
    };
  },

  async approveReorder(
    reorderId: string,
    payload: {
      organizationId?: string;
      approvedQuantity?: number;
      supplierId?: string;
      supplierName?: string;
      unitPrice?: number;
      batchNumber?: string;
      expiryDate?: string;
      notes?: string;
    }
  ): Promise<{ suggestion: ReorderSuggestion; purchaseOrder: any }> {
    if (!isMockMode()) {
      return apiClient.post(`/inventory-ai/reorders/${reorderId}/approve`, payload);
    }

    await mockDelay(220);
    const report = await this.getReorderSuggestions({ organizationId: payload.organizationId });
    const suggestion = report.suggestions.find((s) => s.id === reorderId);
    if (!suggestion) {
      throw new Error(`Reorder suggestion '${reorderId}' not found.`);
    }

    const qty = payload.approvedQuantity || suggestion.suggestedQuantity;
    const unitPrice = payload.unitPrice ?? suggestion.preferredSupplier?.estimatedUnitCost ?? 25;
    const supplierName =
      payload.supplierName || suggestion.preferredSupplier?.name || 'Approved Supplier';

    const po = await purchaseApi.createPurchase({
      organizationId: suggestion.organizationId,
      branchId: suggestion.branchId,
      branchName: suggestion.branchName,
      supplierName,
      itemsCount: qty,
      itemsSummary: `${suggestion.medicineName} (${qty} units — AI Reorder Approved)`,
      total: Math.round(qty * unitPrice * 100) / 100,
      items: [
        {
          medicineId: suggestion.medicineId,
          batchNumber: payload.batchNumber || `AI-PO-${Date.now().toString().slice(-4)}`,
          expiryDate:
            payload.expiryDate || new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
          quantity: qty,
          unitPrice,
        },
      ],
    });

    const approvedAt = new Date().toISOString();
    mockReorderDecisions.set(reorderId, {
      status: 'APPROVED',
      approvedAt,
      approvedByName: 'Dr. Suresh Mehta',
      purchaseOrderId: po.id,
      purchaseNumber: po.purchaseNumber,
      approvedQuantity: qty,
    });

    return {
      suggestion: {
        ...suggestion,
        status: 'APPROVED',
        suggestedQuantity: qty,
        approvedAt,
        approvedByName: 'Dr. Suresh Mehta',
        purchaseOrderId: po.id,
        purchaseNumber: po.purchaseNumber,
      },
      purchaseOrder: po,
    };
  },

  async dismissReorder(
    reorderId: string,
    payload: { organizationId?: string; reason?: string }
  ): Promise<ReorderSuggestion> {
    if (!isMockMode()) {
      return apiClient.post(`/inventory-ai/reorders/${reorderId}/dismiss`, payload);
    }

    await mockDelay(150);
    const report = await this.getReorderSuggestions({ organizationId: payload.organizationId });
    const suggestion = report.suggestions.find((s) => s.id === reorderId);
    if (!suggestion) {
      throw new Error(`Reorder suggestion '${reorderId}' not found.`);
    }

    const dismissedAt = new Date().toISOString();
    mockReorderDecisions.set(reorderId, {
      status: 'DISMISSED',
      dismissedAt,
      dismissedReason: payload.reason || 'Dismissed after pharmacist review',
    });

    return {
      ...suggestion,
      status: 'DISMISSED',
      dismissedAt,
      dismissedReason: payload.reason || 'Dismissed after pharmacist review',
    };
  },

  async getBranchComparison(params?: {
    organizationId?: string;
    lookbackDays?: number;
  }): Promise<BranchComparisonReport> {
    if (!isMockMode()) {
      return apiClient.get<BranchComparisonReport>('/inventory-ai/branch-comparison', {
        params: params as any,
      });
    }

    await mockDelay(160);
    const orgId = params?.organizationId || 'pharm_1';
    const lookbackDays = params?.lookbackDays || 30;
    const orgBranches = MOCK_BRANCHES.filter((b) => b.organizationId === orgId);

    const branches: BranchSummaryMetrics[] = orgBranches.map((b) => {
      const bInv = getMockScopedInventory(orgId, b.id);
      const series = buildMockHistoricalSeries(bInv, lookbackDays);
      const online = series.reduce((s, p) => s + p.onlineUnits, 0);
      const pos = series.reduce((s, p) => s + p.offlinePosUnits, 0);
      const revenue = Math.round(series.reduce((s, p) => s + p.totalRevenue, 0) * 100) / 100;

      const lowStockCount = bInv.filter((i) => i.quantity > 0 && i.quantity <= i.reorderLevel).length;
      const outOfStockCount = bInv.filter((i) => i.quantity <= 0).length;

      return {
        branchId: b.id,
        branchName: b.name,
        city: b.city,
        totalSkus: bInv.length,
        totalSellableUnits: bInv.reduce((s, i) => s + i.quantity, 0),
        lowStockCount,
        outOfStockCount,
        nearExpiryCount: b.id === 'branch_1' ? 2 : 0,
        expiredBatchCount: b.id === 'branch_1' ? 1 : 0,
        periodOnlineUnits: online,
        periodOfflinePosUnits: pos,
        periodTotalUnits: online + pos,
        periodRevenue: revenue,
        pendingReorderCount: lowStockCount + outOfStockCount,
        topFastMover: bInv[0]
          ? {
              medicineId: bInv[0].medicineId,
              medicineName: bInv[0].medicine?.name || 'Dolo 650',
              avgDailyVelocity: 8.2,
            }
          : null,
      };
    });

    const imbalanceOpportunities: BranchImbalanceOpportunity[] =
      orgBranches.length >= 2
        ? [
            {
              medicineId: 'med_3',
              medicineName: 'Metformin HCl 500mg (Glycomet 500 SR)',
              surplusBranchId: orgBranches[0].id,
              surplusBranchName: orgBranches[0].name,
              surplusStock: 90,
              shortageBranchId: orgBranches[1].id,
              shortageBranchName: orgBranches[1].name,
              shortageStock: 35,
              shortageReorderLevel: 15,
              recommendedTransferQty: 20,
              basis: `${orgBranches[0].name} carries 90 units while ${orgBranches[1].name} can be balanced via internal transfer before external procurement.`,
            },
          ]
        : [];

    return {
      generatedAt: new Date().toISOString(),
      organizationId: orgId,
      lookbackDays,
      branchCount: branches.length,
      branches,
      imbalanceOpportunities,
      aiSafety: {
        tenantIsolationNote: `Strictly scoped to organization '${orgId}'. Zero cross-tenant pharmacy data is included.`,
        disclaimer: MOCK_DISCLAIMER,
      },
    };
  },
};
