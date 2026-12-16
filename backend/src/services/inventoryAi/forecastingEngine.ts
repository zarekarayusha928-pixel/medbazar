import {
  BatchInput,
  DemandForecastItem,
  ExpiryBatchAlertItem,
  ForecastConfidenceLevel,
  ForecastTrendPoint,
  InventoryItemInput,
  LowStockAlertItem,
  MedicineVelocityItem,
  PendingPurchaseContext,
  ReorderSuggestion,
  ReorderUrgency,
  SalesObservation,
  SalesTrendPoint,
  StockAlertSeverity,
  SupplierLeadTimeProfile,
  TrendDirection,
} from './types.js';

export const AI_SAFETY_DISCLAIMER =
  'AI demand forecasts and reorder quantities are decision-support estimates based on historical sales and supplier lead times—not guaranteed outcomes. Authorized pharmacist or manager review is required before placing any Purchase Order.';

export const MIN_ACTIVE_DAYS_FOR_FORECAST = 3;
export const MIN_TOTAL_UNITS_FOR_FORECAST = 5;
export const MIN_SPAN_DAYS_FOR_SEASONALITY = 45;
export const DEFAULT_LEAD_TIME_DAYS = 3;
export const DEFAULT_REORDER_COVERAGE_DAYS = 14;

function toDateKey(input: string | Date): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  return d.toISOString().split('T')[0];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Computes sellable stock (excluding expired batches) and expired stock units.
 * If an inventory item has no batch records, falls back to item.quantity.
 */
export function computeSellableAndExpiredStock(
  item: InventoryItemInput,
  now: Date = new Date()
): { sellableStock: number; expiredStock: number } {
  const batches = item.batches || [];
  if (batches.length === 0) {
    return {
      sellableStock: Math.max(0, item.quantity),
      expiredStock: 0,
    };
  }

  let sellable = 0;
  let expired = 0;
  const nowMs = now.getTime();

  for (const batch of batches) {
    if (batch.quantity <= 0) continue;
    const expMs = new Date(batch.expiryDate).getTime();
    if (expMs <= nowMs) {
      expired += batch.quantity;
    } else {
      sellable += batch.quantity;
    }
  }

  // Reconcile if item.quantity was manually adjusted below batch total
  if (expired === 0 && item.quantity >= 0 && item.quantity < sellable) {
    sellable = item.quantity;
  }

  return {
    sellableStock: Math.max(0, sellable),
    expiredStock: Math.max(0, expired),
  };
}

/**
 * Classifies inventory items into low-stock, out-of-stock, near-expiry, and expired batch alerts.
 */
export function classifyInventoryAlerts(
  items: InventoryItemInput[],
  expiryWarningDays: number = 90,
  now: Date = new Date()
): {
  lowStockAlerts: LowStockAlertItem[];
  outOfStockAlerts: LowStockAlertItem[];
  nearExpiryBatches: ExpiryBatchAlertItem[];
  expiredBatches: ExpiryBatchAlertItem[];
  totalSellableUnits: number;
  totalExpiredUnitsExcluded: number;
} {
  const lowStockAlerts: LowStockAlertItem[] = [];
  const outOfStockAlerts: LowStockAlertItem[] = [];
  const nearExpiryBatches: ExpiryBatchAlertItem[] = [];
  const expiredBatches: ExpiryBatchAlertItem[] = [];

  let totalSellableUnits = 0;
  let totalExpiredUnitsExcluded = 0;
  const nowMs = now.getTime();

  for (const item of items) {
    const { sellableStock, expiredStock } = computeSellableAndExpiredStock(item, now);
    totalSellableUnits += sellableStock;
    totalExpiredUnitsExcluded += expiredStock;

    if (sellableStock <= 0) {
      outOfStockAlerts.push({
        inventoryId: item.id,
        branchId: item.branchId,
        branchName: item.branchName,
        medicineId: item.medicineId,
        medicineName: item.medicineName,
        genericName: item.genericName,
        currentStock: sellableStock,
        expiredStockExcluded: expiredStock,
        reorderLevel: item.reorderLevel,
        deficit: Math.max(1, item.reorderLevel),
        status: 'OUT_OF_STOCK',
      });
    } else if (sellableStock <= item.reorderLevel) {
      lowStockAlerts.push({
        inventoryId: item.id,
        branchId: item.branchId,
        branchName: item.branchName,
        medicineId: item.medicineId,
        medicineName: item.medicineName,
        genericName: item.genericName,
        currentStock: sellableStock,
        expiredStockExcluded: expiredStock,
        reorderLevel: item.reorderLevel,
        deficit: Math.max(0, item.reorderLevel - sellableStock),
        status: 'LOW_STOCK',
      });
    }

    for (const batch of item.batches || []) {
      if (batch.quantity <= 0) continue;
      const expMs = new Date(batch.expiryDate).getTime();
      const daysUntilExpiry = Math.ceil((expMs - nowMs) / 86400000);
      const valueAtRisk = round2(batch.quantity * Number(batch.purchasePrice || item.sellingPrice || 0));

      if (daysUntilExpiry <= 0) {
        expiredBatches.push({
          batchId: batch.id,
          inventoryId: item.id,
          branchId: item.branchId,
          branchName: item.branchName,
          medicineId: item.medicineId,
          medicineName: item.medicineName,
          batchNumber: batch.batchNumber,
          quantity: batch.quantity,
          expiryDate: new Date(batch.expiryDate).toISOString().split('T')[0],
          daysUntilExpiry,
          severity: 'EXPIRED',
          estimatedValueAtRisk: valueAtRisk,
        });
      } else if (daysUntilExpiry <= expiryWarningDays) {
        const severity: StockAlertSeverity =
          daysUntilExpiry <= 30 ? 'CRITICAL' : daysUntilExpiry <= 60 ? 'WARNING' : 'UPCOMING';
        nearExpiryBatches.push({
          batchId: batch.id,
          inventoryId: item.id,
          branchId: item.branchId,
          branchName: item.branchName,
          medicineId: item.medicineId,
          medicineName: item.medicineName,
          batchNumber: batch.batchNumber,
          quantity: batch.quantity,
          expiryDate: new Date(batch.expiryDate).toISOString().split('T')[0],
          daysUntilExpiry,
          severity,
          estimatedValueAtRisk: valueAtRisk,
        });
      }
    }
  }

  lowStockAlerts.sort((a, b) => a.currentStock - b.currentStock);
  outOfStockAlerts.sort((a, b) => b.reorderLevel - a.reorderLevel);
  nearExpiryBatches.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);
  expiredBatches.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);

  return {
    lowStockAlerts,
    outOfStockAlerts,
    nearExpiryBatches,
    expiredBatches,
    totalSellableUnits,
    totalExpiredUnitsExcluded,
  };
}

/**
 * Classifies stocked medicines into fast-moving, normal, and slow-moving tiers
 * using combined Online + Offline POS sales velocity and stock turnover.
 */
export function analyzeMedicineVelocity(
  items: InventoryItemInput[],
  sales: SalesObservation[],
  lookbackDays: number = 30,
  now: Date = new Date()
): {
  fastMovingMedicines: MedicineVelocityItem[];
  slowMovingMedicines: MedicineVelocityItem[];
  allVelocities: MedicineVelocityItem[];
} {
  const cutoffMs = now.getTime() - lookbackDays * 86400000;
  const nowMs = now.getTime();
  const safeLookback = Math.max(1, lookbackDays);

  const velocityItems: MedicineVelocityItem[] = items.map((item) => {
    const { sellableStock } = computeSellableAndExpiredStock(item, now);
    const matchingSales = sales.filter(
      (s) =>
        s.branchId === item.branchId &&
        s.medicineId === item.medicineId &&
        new Date(s.date).getTime() >= cutoffMs &&
        new Date(s.date).getTime() <= nowMs
    );

    let onlineUnits = 0;
    let posUnits = 0;
    let totalRevenue = 0;
    let latestSaleMs = 0;

    for (const s of matchingSales) {
      if (s.channel === 'ONLINE') onlineUnits += s.quantity;
      else posUnits += s.quantity;
      totalRevenue += s.revenue;
      const ms = new Date(s.date).getTime();
      if (ms > latestSaleMs) latestSaleMs = ms;
    }

    const totalUnits = onlineUnits + posUnits;
    const avgDailyVelocity = round2(totalUnits / safeLookback);
    const avgStockBase = Math.max(1, sellableStock + totalUnits / 2);
    const turnoverRatio = round2(totalUnits / avgStockBase);
    const daysSinceLastSale =
      latestSaleMs > 0 ? Math.max(0, Math.floor((nowMs - latestSaleMs) / 86400000)) : null;
    const capitalTiedUp = round2(sellableStock * Number(item.sellingPrice || 0));

    let classification: MedicineVelocityItem['classification'] = 'NORMAL';
    if (avgDailyVelocity >= 2.0 || (totalUnits >= 25 && turnoverRatio >= 0.5)) {
      classification = 'FAST_MOVING';
    } else if (
      totalUnits <= 3 ||
      avgDailyVelocity < 0.2 ||
      (daysSinceLastSale !== null && daysSinceLastSale >= 21 && sellableStock > 0)
    ) {
      if (sellableStock > 0 || totalUnits > 0) {
        classification = 'SLOW_MOVING';
      }
    }

    return {
      medicineId: item.medicineId,
      medicineName: item.medicineName,
      genericName: item.genericName,
      branchId: item.branchId,
      branchName: item.branchName,
      currentStock: sellableStock,
      totalUnitsSold: totalUnits,
      onlineUnitsSold: onlineUnits,
      offlinePosUnitsSold: posUnits,
      totalRevenue: round2(totalRevenue),
      avgDailyVelocity,
      turnoverRatio,
      daysSinceLastSale,
      capitalTiedUp,
      classification,
    };
  });

  const fastMovingMedicines = velocityItems
    .filter((v) => v.classification === 'FAST_MOVING')
    .sort((a, b) => b.avgDailyVelocity - a.avgDailyVelocity || b.totalUnitsSold - a.totalUnitsSold);

  const slowMovingMedicines = velocityItems
    .filter((v) => v.classification === 'SLOW_MOVING')
    .sort((a, b) => a.avgDailyVelocity - b.avgDailyVelocity || b.capitalTiedUp - a.capitalTiedUp);

  return {
    fastMovingMedicines,
    slowMovingMedicines,
    allVelocities: velocityItems,
  };
}

/**
 * Builds an explicit actual-historical sales trend time-series separating Online vs Offline POS.
 */
export function buildSalesTrendSeries(
  sales: SalesObservation[],
  lookbackDays: number = 30,
  now: Date = new Date()
): {
  series: SalesTrendPoint[];
  totals: {
    onlineUnits: number;
    offlinePosUnits: number;
    totalUnits: number;
    onlineRevenue: number;
    offlinePosRevenue: number;
    totalRevenue: number;
  };
} {
  const days = Math.max(1, Math.min(180, lookbackDays));
  const dailyMap = new Map<
    string,
    { onlineUnits: number; posUnits: number; onlineRev: number; posRev: number }
  >();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    dailyMap.set(toDateKey(d), { onlineUnits: 0, posUnits: 0, onlineRev: 0, posRev: 0 });
  }

  for (const s of sales) {
    const key = toDateKey(s.date);
    const bucket = dailyMap.get(key);
    if (!bucket) continue;
    if (s.channel === 'ONLINE') {
      bucket.onlineUnits += s.quantity;
      bucket.onlineRev += s.revenue;
    } else {
      bucket.posUnits += s.quantity;
      bucket.posRev += s.revenue;
    }
  }

  let onlineUnitsTotal = 0;
  let posUnitsTotal = 0;
  let onlineRevTotal = 0;
  let posRevTotal = 0;

  const series: SalesTrendPoint[] = [];
  for (const [date, val] of dailyMap.entries()) {
    const totalUnits = val.onlineUnits + val.posUnits;
    const totalRev = round2(val.onlineRev + val.posRev);
    onlineUnitsTotal += val.onlineUnits;
    posUnitsTotal += val.posUnits;
    onlineRevTotal += val.onlineRev;
    posRevTotal += val.posRev;

    series.push({
      date,
      label: date.slice(5), // MM-DD
      onlineUnits: val.onlineUnits,
      offlinePosUnits: val.posUnits,
      totalUnits,
      onlineRevenue: round2(val.onlineRev),
      offlinePosRevenue: round2(val.posRev),
      totalRevenue: totalRev,
      dataType: 'ACTUAL_HISTORICAL',
      isEstimate: false,
    });
  }

  return {
    series,
    totals: {
      onlineUnits: onlineUnitsTotal,
      offlinePosUnits: posUnitsTotal,
      totalUnits: onlineUnitsTotal + posUnitsTotal,
      onlineRevenue: round2(onlineRevTotal),
      offlinePosRevenue: round2(posRevTotal),
      totalRevenue: round2(onlineRevTotal + posRevTotal),
    },
  };
}

/**
 * Pure demand forecasting engine for a single (branch, medicine) SKU.
 * Strictly separates actual historical observations from AI estimated demand,
 * checks data sufficiency before generating predictions, and documents every assumption.
 */
export function computeDemandForecast(params: {
  item: InventoryItemInput;
  sales: SalesObservation[];
  pendingPurchases: PendingPurchaseContext[];
  preferredSupplier: SupplierLeadTimeProfile | null;
  horizonDays?: number;
  lookbackDays?: number;
  now?: Date;
}): DemandForecastItem {
  const {
    item,
    sales,
    pendingPurchases,
    preferredSupplier,
    horizonDays = 30,
    lookbackDays = 60,
    now = new Date(),
  } = params;

  const nowMs = now.getTime();
  const cutoffMs = nowMs - lookbackDays * 86400000;

  const { sellableStock, expiredStock } = computeSellableAndExpiredStock(item, now);

  const relevantSales = sales.filter((s) => {
    const ms = new Date(s.date).getTime();
    return (
      s.branchId === item.branchId &&
      s.medicineId === item.medicineId &&
      ms >= cutoffMs &&
      ms <= nowMs &&
      s.quantity > 0
    );
  });

  // Aggregate by date
  const dailyTotals = new Map<string, { online: number; pos: number; total: number; ageDays: number }>();
  let totalUnitsSold = 0;
  let onlineUnitsSold = 0;
  let offlinePosUnitsSold = 0;
  let earliestMs = nowMs;
  let latestMs = 0;

  for (const s of relevantSales) {
    const ms = new Date(s.date).getTime();
    if (ms < earliestMs) earliestMs = ms;
    if (ms > latestMs) latestMs = ms;
    const key = toDateKey(s.date);
    const ageDays = Math.max(0, Math.floor((nowMs - ms) / 86400000));
    const entry = dailyTotals.get(key) || { online: 0, pos: 0, total: 0, ageDays };
    if (s.channel === 'ONLINE') {
      entry.online += s.quantity;
      onlineUnitsSold += s.quantity;
    } else {
      entry.pos += s.quantity;
      offlinePosUnitsSold += s.quantity;
    }
    entry.total += s.quantity;
    totalUnitsSold += s.quantity;
    dailyTotals.set(key, entry);
  }

  const activeSalesDays = dailyTotals.size;
  const activeSpanDays =
    activeSalesDays > 0 ? Math.max(1, Math.floor((nowMs - earliestMs) / 86400000) + 1) : 0;
  const effectiveDenominatorDays = Math.max(1, Math.min(lookbackDays, Math.max(activeSpanDays, 7)));
  const avgDailyDemand =
    totalUnitsSold > 0 ? round2(totalUnitsSold / effectiveDenominatorDays) : 0;

  // Pending purchase orders for this branch + medicine
  const pendingQty = pendingPurchases
    .filter((p) => p.branchId === item.branchId && p.medicineId === item.medicineId)
    .reduce((sum, p) => sum + p.quantity, 0);

  const leadTimeDays = preferredSupplier?.leadTimeDays ?? DEFAULT_LEAD_TIME_DAYS;
  const effectiveStockPosition = sellableStock + pendingQty;

  const dataQualityWarnings: string[] = [];
  if (expiredStock > 0) {
    dataQualityWarnings.push(
      `${expiredStock} expired unit(s) were excluded from sellable stock calculation.`
    );
  }
  if (!preferredSupplier || preferredSupplier.source === 'DEFAULT_ESTIMATE') {
    dataQualityWarnings.push(
      `No historical supplier delivery lead time found; using default ${leadTimeDays}-day lead time assumption.`
    );
  }

  // AI SAFETY GATE: Refuse to generate speculative demand forecasts when data is insufficient
  const hasSufficientData =
    activeSalesDays >= MIN_ACTIVE_DAYS_FOR_FORECAST &&
    totalUnitsSold >= MIN_TOTAL_UNITS_FOR_FORECAST;

  if (!hasSufficientData) {
    const reason =
      activeSalesDays === 0
        ? `No historical Online or POS sales recorded in the past ${lookbackDays} days. At least ${MIN_ACTIVE_DAYS_FOR_FORECAST} active sales days and ${MIN_TOTAL_UNITS_FOR_FORECAST} sold units are required to generate an AI forecast.`
        : `Insufficient sales history (${activeSalesDays} active day(s), ${totalUnitsSold} unit(s) sold). Minimum ${MIN_ACTIVE_DAYS_FOR_FORECAST} active sales days and ${MIN_TOTAL_UNITS_FOR_FORECAST} units required for reliable AI prediction.`;

    return {
      inventoryId: item.id,
      organizationId: item.organizationId,
      branchId: item.branchId,
      branchName: item.branchName,
      medicineId: item.medicineId,
      medicineName: item.medicineName,
      genericName: item.genericName,
      horizonDays,
      actualHistorical: {
        lookbackDays,
        totalUnitsSold,
        onlineUnitsSold,
        offlinePosUnitsSold,
        avgDailyDemand,
        activeSalesDays,
        activeSpanDays,
        dataPointsCount: relevantSales.length,
        isEstimate: false,
      },
      prediction: {
        hasSufficientData: false,
        insufficientDataReason: reason,
        estimatedDailyDemand: null,
        estimatedHorizonDemand: null,
        confidenceLevel: 'INSUFFICIENT_DATA',
        confidenceScore: 0,
        seasonalityFactor: 1.0,
        seasonalityApplied: false,
        seasonalityNote: 'Seasonal analysis skipped due to insufficient historical data.',
        trendDirection: 'INSUFFICIENT_DATA',
        forecastSeries: [],
        isEstimate: true,
      },
      stockContext: {
        currentSellableStock: sellableStock,
        expiredStockExcluded: expiredStock,
        configuredReorderLevel: item.reorderLevel,
        pendingPurchaseOrderQty: pendingQty,
        effectiveStockPosition,
        estimatedDaysOfStockRemaining: null,
        supplierLeadTimeDays: leadTimeDays,
        preferredSupplier,
      },
      aiSafety: {
        disclaimer: AI_SAFETY_DISCLAIMER,
        basis: [
          reason,
          `Current sellable stock: ${sellableStock} units (configured branch reorder level: ${item.reorderLevel}).`,
          `Pending purchase orders: ${pendingQty} units.`,
        ],
        dataQualityWarnings,
      },
    };
  }

  // 1. Recency-weighted daily demand calculation across active span
  let recentUnits = 0; // <= 14 days
  let midUnits = 0; // 15-30 days
  let olderUnits = 0; // 31+ days

  for (const entry of dailyTotals.values()) {
    if (entry.ageDays <= 14) recentUnits += entry.total;
    else if (entry.ageDays <= 30) midUnits += entry.total;
    else olderUnits += entry.total;
  }

  const recentDays = Math.min(15, activeSpanDays);
  const midDays = Math.max(0, Math.min(16, activeSpanDays - 15));
  const olderDays = Math.max(0, activeSpanDays - 31);

  const recentRate = recentDays > 0 ? recentUnits / recentDays : 0;
  const midRate = midDays > 0 ? midUnits / midDays : recentRate;
  const olderRate = olderDays > 0 ? olderUnits / olderDays : midRate;

  // Weighted rate: 50% recent (0-14d), 30% mid (15-30d), 20% older (31d+)
  const baseWeightedDailyRate =
    activeSpanDays <= 14
      ? recentRate
      : activeSpanDays <= 30
      ? recentRate * 0.65 + midRate * 0.35
      : recentRate * 0.5 + midRate * 0.3 + olderRate * 0.2;

  // 2. Trend detection comparing recent 14 days vs baseline
  const baselineComparison = activeSpanDays > 14 ? (midRate * 0.6 + olderRate * 0.4) : recentRate;
  let trendDirection: TrendDirection = 'STABLE';
  let trendAdjustment = 1.0;

  if (baselineComparison > 0 && activeSpanDays > 14) {
    const pctChange = (recentRate - baselineComparison) / baselineComparison;
    if (pctChange >= 0.12) {
      trendDirection = 'RISING';
      trendAdjustment = Math.min(1.25, 1 + pctChange * 0.35);
    } else if (pctChange <= -0.12) {
      trendDirection = 'DECLINING';
      trendAdjustment = Math.max(0.8, 1 + pctChange * 0.35);
    }
  }

  // 3. Seasonal pattern detection (only when span >= 45 days and >= 10 active days)
  let seasonalityFactor = 1.0;
  let seasonalityApplied = false;
  let seasonalityNote =
    `History spans ${activeSpanDays} days (< ${MIN_SPAN_DAYS_FOR_SEASONALITY} days needed for seasonal pattern adjustment); neutral 1.00x applied.`;

  if (activeSpanDays >= MIN_SPAN_DAYS_FOR_SEASONALITY && activeSalesDays >= 10) {
    // Compare recent 21-day block vs overall mean rate to capture seasonal surges (e.g., monsoon/winter fever spikes)
    let recent21Units = 0;
    for (const entry of dailyTotals.values()) {
      if (entry.ageDays <= 21) recent21Units += entry.total;
    }
    const recent21Rate = recent21Units / 21;
    const rawSeasonalRatio = avgDailyDemand > 0 ? recent21Rate / avgDailyDemand : 1.0;
    seasonalityFactor = round2(Math.max(0.75, Math.min(1.35, rawSeasonalRatio)));
    seasonalityApplied = true;
    const deltaPct = Math.round((seasonalityFactor - 1) * 100);
    seasonalityNote =
      deltaPct >= 5
        ? `Seasonal uplift detected (+${deltaPct}% recent 21-day velocity vs ${activeSpanDays}-day baseline).`
        : deltaPct <= -5
        ? `Seasonal softening detected (${deltaPct}% recent 21-day velocity vs ${activeSpanDays}-day baseline).`
        : `Steady seasonal demand across ${activeSpanDays}-day history (factor ${seasonalityFactor.toFixed(2)}x).`;
  }

  // Combine weighted rate, bounded trend, and bounded seasonality (avoid double-counting by dampening)
  const combinedMultiplier = seasonalityApplied
    ? 1 + (trendAdjustment - 1) * 0.4 + (seasonalityFactor - 1) * 0.6
    : trendAdjustment;

  const estimatedDailyDemand = round2(Math.max(0.1, baseWeightedDailyRate * combinedMultiplier));
  const estimatedHorizonDemand = Math.ceil(estimatedDailyDemand * horizonDays);

  // 4. Demand volatility & Confidence Score
  const dailyValues = Array.from(dailyTotals.values()).map((d) => d.total);
  const meanActive = totalUnitsSold / activeSalesDays;
  const variance =
    dailyValues.reduce((acc, v) => acc + Math.pow(v - meanActive, 2), 0) /
    Math.max(1, dailyValues.length);
  const stdDev = Math.sqrt(variance);
  const cv = meanActive > 0 ? stdDev / meanActive : 1;

  const sampleScore = Math.min(1, activeSalesDays / 20) * 0.45;
  const spanScore = Math.min(1, activeSpanDays / 45) * 0.25;
  const stabilityScore = Math.max(0, 1 - Math.min(1, cv / 1.5)) * 0.3;
  const confidenceScore = round2(Math.max(0.25, Math.min(0.95, sampleScore + spanScore + stabilityScore)));

  const confidenceLevel: ForecastConfidenceLevel =
    confidenceScore >= 0.72 ? 'HIGH' : confidenceScore >= 0.48 ? 'MEDIUM' : 'LOW';

  // Generate day-by-day forecast curve with uncertainty bounds (+/- 15% to 30% based on confidence)
  const marginPct = confidenceLevel === 'HIGH' ? 0.15 : confidenceLevel === 'MEDIUM' ? 0.25 : 0.35;
  const forecastSeries: ForecastTrendPoint[] = [];
  for (let d = 1; d <= horizonDays; d++) {
    const futureDate = new Date(nowMs + d * 86400000);
    // Mild day-of-week modulation (+/- 8% weekends vs weekdays)
    const dow = futureDate.getDay();
    const dowFactor = dow === 0 || dow === 6 ? 0.94 : 1.02;
    const est = round2(estimatedDailyDemand * dowFactor);
    forecastSeries.push({
      date: toDateKey(futureDate),
      label: toDateKey(futureDate).slice(5),
      estimatedUnits: est,
      lowerBound: round2(Math.max(0, est * (1 - marginPct))),
      upperBound: round2(est * (1 + marginPct)),
      dataType: 'AI_ESTIMATE',
      isEstimate: true,
    });
  }

  const estimatedDaysOfStockRemaining =
    estimatedDailyDemand > 0 ? round2(effectiveStockPosition / estimatedDailyDemand) : null;

  const basis: string[] = [
    `Historical sales: ${totalUnitsSold} units across ${activeSalesDays} active days (Online: ${onlineUnitsSold}, Offline POS: ${offlinePosUnitsSold}) over ${activeSpanDays}-day span.`,
    `Weighted daily run-rate: ${round2(baseWeightedDailyRate)} units/day; trend: ${trendDirection}; projected daily demand: ${estimatedDailyDemand} units/day.`,
    seasonalityNote,
    `Stock position: ${sellableStock} sellable units + ${pendingQty} pending PO units = ${effectiveStockPosition} effective units (supplier lead time: ${leadTimeDays} days).`,
  ];

  return {
    inventoryId: item.id,
    organizationId: item.organizationId,
    branchId: item.branchId,
    branchName: item.branchName,
    medicineId: item.medicineId,
    medicineName: item.medicineName,
    genericName: item.genericName,
    horizonDays,
    actualHistorical: {
      lookbackDays,
      totalUnitsSold,
      onlineUnitsSold,
      offlinePosUnitsSold,
      avgDailyDemand,
      activeSalesDays,
      activeSpanDays,
      dataPointsCount: relevantSales.length,
      isEstimate: false,
    },
    prediction: {
      hasSufficientData: true,
      estimatedDailyDemand,
      estimatedHorizonDemand,
      confidenceLevel,
      confidenceScore,
      seasonalityFactor,
      seasonalityApplied,
      seasonalityNote,
      trendDirection,
      forecastSeries,
      isEstimate: true,
    },
    stockContext: {
      currentSellableStock: sellableStock,
      expiredStockExcluded: expiredStock,
      configuredReorderLevel: item.reorderLevel,
      pendingPurchaseOrderQty: pendingQty,
      effectiveStockPosition,
      estimatedDaysOfStockRemaining,
      supplierLeadTimeDays: leadTimeDays,
      preferredSupplier,
    },
    aiSafety: {
      disclaimer: AI_SAFETY_DISCLAIMER,
      basis,
      dataQualityWarnings,
    },
  };
}

/**
 * Generates a smart reorder suggestion from a DemandForecastItem.
 * Returns null if effective stock is comfortably above reorder point.
 * Never places any order automatically; marks every item PENDING_APPROVAL.
 */
export function computeReorderSuggestion(
  forecast: DemandForecastItem,
  item: InventoryItemInput,
  coverageDays: number = DEFAULT_REORDER_COVERAGE_DAYS
): ReorderSuggestion | null {
  const { sellableStock, expiredStock } = {
    sellableStock: forecast.stockContext.currentSellableStock,
    expiredStock: forecast.stockContext.expiredStockExcluded,
  };
  const pendingQty = forecast.stockContext.pendingPurchaseOrderQty;
  const effectiveStock = forecast.stockContext.effectiveStockPosition;
  const leadTimeDays = forecast.stockContext.supplierLeadTimeDays;
  const supplier = forecast.stockContext.preferredSupplier;

  const estimatedUnitCost = round2(
    supplier?.avgUnitCost ??
      (item.batches?.[0]?.purchasePrice
        ? Number(item.batches[0].purchasePrice)
        : Number(item.sellingPrice || 20) * 0.72)
  );

  let reorderPoint = item.reorderLevel;
  let suggestedQuantity = 0;
  let estimatedDemand: number | null = null;
  let estimatedDailyDemand: number | null = null;
  const basis: string[] = [];

  if (forecast.prediction.hasSufficientData && forecast.prediction.estimatedDailyDemand !== null) {
    estimatedDailyDemand = forecast.prediction.estimatedDailyDemand;
    const leadTimeDemand = Math.ceil(estimatedDailyDemand * leadTimeDays);
    const safetyBuffer = Math.max(3, Math.ceil(estimatedDailyDemand * Math.max(2, Math.ceil(leadTimeDays * 0.5))));
    const dynamicReorderPoint = Math.max(item.reorderLevel, leadTimeDemand + safetyBuffer);
    reorderPoint = dynamicReorderPoint;

    const cycleDemand = Math.ceil(estimatedDailyDemand * (leadTimeDays + coverageDays));
    estimatedDemand = cycleDemand;

    if (effectiveStock > dynamicReorderPoint) {
      return null; // Healthy stock position
    }

    const targetStock = cycleDemand + safetyBuffer;
    suggestedQuantity = Math.max(1, targetStock - effectiveStock);

    basis.push(
      `Forecasted demand: ${estimatedDailyDemand} units/day (Online: ${forecast.actualHistorical.onlineUnitsSold}, POS: ${forecast.actualHistorical.offlinePosUnitsSold} over ${forecast.actualHistorical.activeSpanDays}d).`
    );
    basis.push(
      `Dynamic reorder point: ${dynamicReorderPoint} units (${leadTimeDays}d lead-time demand ${leadTimeDemand} + safety stock ${safetyBuffer}).`
    );
    basis.push(
      `Effective stock (${sellableStock} sellable + ${pendingQty} pending PO = ${effectiveStock}) is at or below reorder point (${dynamicReorderPoint}).`
    );
    basis.push(
      `Suggested order (${suggestedQuantity} units) covers ${leadTimeDays + coverageDays} days plus safety stock, minus current effective stock.`
    );
  } else {
    // Insufficient AI sales history: only alert if physical stock is <= configured branch minimum reorderLevel
    if (effectiveStock > item.reorderLevel) {
      return null;
    }

    // Rule-based safety recommendation without fabricated AI demand numbers
    const targetBaseline = Math.max(item.reorderLevel * 2, 20);
    suggestedQuantity = Math.max(1, targetBaseline - effectiveStock);
    basis.push(
      `Insufficient historical sales data for AI forecast (${forecast.actualHistorical.activeSalesDays} active day(s), ${forecast.actualHistorical.totalUnitsSold} unit(s) sold).`
    );
    basis.push(
      `Triggered by branch safety minimum threshold: effective stock (${effectiveStock}) <= configured reorder level (${item.reorderLevel}).`
    );
    basis.push(
      `Suggested fallback quantity (${suggestedQuantity}) replenishes to 2x configured reorder level (${targetBaseline}); pharmacist verification recommended.`
    );
  }

  let urgency: ReorderUrgency = 'LOW';
  const daysLeft = forecast.stockContext.estimatedDaysOfStockRemaining;
  if (sellableStock <= 0) {
    urgency = 'CRITICAL';
  } else if (
    (daysLeft !== null && daysLeft <= leadTimeDays) ||
    sellableStock <= Math.ceil(reorderPoint * 0.4)
  ) {
    urgency = 'HIGH';
  } else if (effectiveStock <= reorderPoint) {
    urgency = 'MEDIUM';
  }

  return {
    id: `reorder_${item.branchId}_${item.medicineId}`,
    organizationId: item.organizationId,
    branchId: item.branchId,
    branchName: item.branchName,
    inventoryId: item.id,
    medicineId: item.medicineId,
    medicineName: item.medicineName,
    genericName: item.genericName,
    dosageForm: item.dosageForm,
    strength: item.strength,
    currentStock: sellableStock,
    expiredStockExcluded: expiredStock,
    pendingOrderQuantity: pendingQty,
    effectiveStockPosition: effectiveStock,
    reorderPoint,
    suggestedQuantity,
    estimatedDemand,
    estimatedDailyDemand,
    horizonDays: leadTimeDays + coverageDays,
    preferredSupplier: supplier
      ? {
          id: supplier.supplierId,
          name: supplier.supplierName,
          leadTimeDays: supplier.leadTimeDays,
          estimatedUnitCost,
          source: supplier.source,
        }
      : null,
    estimatedTotalCost: round2(suggestedQuantity * estimatedUnitCost),
    urgency,
    status: 'PENDING_APPROVAL',
    hasSufficientData: forecast.prediction.hasSufficientData,
    confidenceLevel: forecast.prediction.confidenceLevel,
    basis,
    disclaimer: AI_SAFETY_DISCLAIMER,
  };
}
