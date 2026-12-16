import { Report } from '@/types';
import { apiClient, isMockMode, mockDelay } from './client';
import { MOCK_BRANCHES, MOCK_INVENTORY, MOCK_MEDICINES, MOCK_ORDERS } from './mockData';

export type ReportPeriodFilter =
  | 'today'
  | '7d'
  | '30d'
  | 'monthly'
  | '90d'
  | 'ytd'
  | 'custom';

export interface PharmacyReportFilterParams {
  organizationId?: string;
  branchId?: string;
  period?: ReportPeriodFilter | string;
  startDate?: string;
  endDate?: string;
}

export interface PharmacyAnalyticsReport {
  period: string;
  dateRange: {
    startDate: string;
    endDate: string;
  };
  generatedAt: string;
  organizationId: string;
  branchId: string;
  salesSummary: {
    totalSales: number;
    onlineSales: number;
    offlineSales: number;
    totalDiscounts: number;
    totalDeliveryFees: number;
    totalTransactions: number;
    totalOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    averageOrderValue: number;
  };
  financialSummary: {
    grossSales: number;
    discounts: number;
    refunds: number;
    netRevenue: number;
    onlineSales: number;
    offlineSales: number;
    deliveryFees: number;
    estimatedGrossProfit: number | null;
    estimatedGrossMarginPct: number | null;
    costDataCoveragePct: number;
    actualProfit: null;
    actualProfitAvailable: false;
    actualProfitUnavailableReason: string;
  };
  revenueTrend: Array<{
    date: string;
    label: string;
    onlineSales: number;
    offlineSales: number;
    totalSales: number;
    discounts: number;
    refunds: number;
    netRevenue: number;
    orderCount: number;
  }>;
  ordersByStatus: Record<string, number>;
  topSellingMedicines: Array<{
    id: string;
    name: string;
    category: string;
    onlineUnits: number;
    posUnits: number;
    unitsSold: number;
    revenue: number;
    estimatedGrossProfit: number | null;
  }>;
  inventorySummary: {
    totalSkus: number;
    totalUnits: number;
    totalInventoryValue: number;
    totalInventoryCostValue: number | null;
    costValuationCoveragePct: number;
    statusDistribution: {
      IN_STOCK: number;
      LOW_STOCK: number;
      OUT_OF_STOCK: number;
    };
  };
  lowStockCount: number;
  lowStockItems: Array<{
    inventoryId: string;
    medicineName: string;
    quantity: number;
    reorderLevel: number;
    status: string;
    branchName: string;
  }>;
  expiringBatchesCount: number;
  expiringBatches: Array<{
    batchId: string;
    batchNumber: string;
    medicineName: string;
    branchName: string;
    quantity: number;
    expiryDate: string;
    isExpired: boolean;
  }>;
  paymentSummary: Record<string, { count: number; total: number }>;
  branchPerformance: Array<{
    branchId: string;
    branchName: string;
    city: string;
    totalSales: number;
    onlineSales: number;
    offlineSales: number;
    netRevenue: number;
    orderCount: number;
    completedOrders: number;
    cancelledOrders: number;
    inventoryValue: number;
  }>;
}

function buildMockPharmacyAnalytics(
  params?: PharmacyReportFilterParams
): PharmacyAnalyticsReport {
  const orgId = params?.organizationId || 'pharm_1';
  const branchId = params?.branchId && params.branchId !== 'ALL' ? params.branchId : 'ALL';
  const period = (params?.period || '30d').toLowerCase();

  const daysCount =
    period === 'today'
      ? 1
      : period === '7d'
      ? 7
      : period === 'monthly'
      ? new Date().getDate()
      : period === '90d'
      ? 30
      : period === 'ytd'
      ? 45
      : period === 'custom' && params?.startDate && params?.endDate
      ? Math.max(
          1,
          Math.min(
            60,
            Math.ceil(
              (new Date(params.endDate).getTime() - new Date(params.startDate).getTime()) /
                86400000
            ) + 1
          )
        )
      : 30;

  const mult =
    period === 'today'
      ? 0.06
      : period === '7d'
      ? 0.28
      : period === '90d'
      ? 2.8
      : period === 'ytd'
      ? 8.5
      : Math.max(0.2, daysCount / 30);

  const orgBranches = MOCK_BRANCHES.filter(
    (b) => b.organizationId === orgId && (branchId === 'ALL' || b.id === branchId)
  );
  const scopedInv = MOCK_INVENTORY.filter(
    (i) => i.organizationId === orgId && (branchId === 'ALL' || i.branchId === branchId)
  );

  const branchFactor =
    branchId === 'ALL' ? 1 : branchId === orgBranches[0]?.id ? 0.64 : 0.36;

  const onlineSales = Math.round(185400 * mult * branchFactor);
  const offlineSales = Math.round(297100 * mult * branchFactor);
  const discounts = Math.round(14500 * mult * branchFactor);
  const refunds = Math.round(4200 * mult * branchFactor);
  const deliveryFees = Math.round(4800 * mult * branchFactor);
  const grossSales = onlineSales + offlineSales + discounts;
  const totalSales = onlineSales + offlineSales;
  const netRevenue = Math.max(0, grossSales - discounts - refunds);

  const totalOrders = Math.max(4, Math.round(248 * mult * branchFactor));
  const cancelledOrders = Math.max(0, Math.round(9 * mult * branchFactor));
  const completedOrders = Math.max(2, totalOrders - cancelledOrders - Math.round(18 * mult * branchFactor));

  const now = Date.now();
  const pointsCount = Math.min(30, Math.max(7, daysCount));
  const revenueTrend = Array.from({ length: pointsCount }, (_, idx) => {
    const dt = new Date(now - (pointsCount - 1 - idx) * 86400000);
    const iso = dt.toISOString().split('T')[0];
    const wave = 0.8 + ((idx % 6) / 6) * 0.45;
    const dayOnline = Math.round((onlineSales / pointsCount) * wave);
    const dayPos = Math.round((offlineSales / pointsCount) * wave);
    const dayRefund = idx % 7 === 0 ? Math.round(refunds / Math.max(1, Math.floor(pointsCount / 7))) : 0;
    return {
      date: iso,
      label: iso.slice(5),
      onlineSales: dayOnline,
      offlineSales: dayPos,
      totalSales: dayOnline + dayPos,
      discounts: Math.round(discounts / pointsCount),
      refunds: dayRefund,
      netRevenue: Math.max(0, dayOnline + dayPos - dayRefund),
      orderCount: Math.max(1, Math.round((totalOrders / pointsCount) * wave)),
    };
  });

  const topSellingMedicines = MOCK_MEDICINES.slice(0, 6).map((med, i) => {
    const inv = scopedInv.find((x) => x.medicineId === med.id);
    const posUnits = Math.max(2, Math.round((120 - i * 14) * mult * branchFactor));
    const onlineUnits = Math.max(1, Math.round((45 - i * 5) * mult * branchFactor));
    const price = inv?.sellingPrice || 45;
    const rev = Math.round((posUnits + onlineUnits) * price);
    return {
      id: med.id,
      name: med.name,
      category: med.categoryName || 'Pharmacy',
      onlineUnits,
      posUnits,
      unitsSold: posUnits + onlineUnits,
      revenue: rev,
      estimatedGrossProfit: Math.round(rev * 0.24),
    };
  });

  const totalInventoryValue = Math.round(
    scopedInv.reduce((sum, i) => sum + i.quantity * i.sellingPrice, 0)
  );
  const lowStockItems = scopedInv
    .filter((i) => i.quantity <= i.reorderLevel)
    .map((i) => ({
      inventoryId: i.id,
      medicineName: i.medicine?.name || i.medicineId,
      quantity: i.quantity,
      reorderLevel: i.reorderLevel,
      status: i.quantity === 0 ? 'OUT_OF_STOCK' : 'LOW_STOCK',
      branchName: i.branchName || i.branchId,
    }));

  const expiringBatches = [
    {
      batchId: 'bat_exp_1',
      batchNumber: 'AUG-2026-9A',
      medicineName: 'Amoxicillin & Clavulanate 625mg (Augmentin)',
      branchName: orgBranches[0]?.name || 'Main Branch',
      quantity: 14,
      expiryDate: new Date(now + 24 * 86400000).toISOString(),
      isExpired: false,
    },
    {
      batchId: 'bat_exp_2',
      batchNumber: 'DET-2026-04',
      medicineName: 'Dettol Antiseptic Liquid 250ml',
      branchName: orgBranches[0]?.name || 'Main Branch',
      quantity: 40,
      expiryDate: new Date(now + 68 * 86400000).toISOString(),
      isExpired: false,
    },
  ];

  const branchPerformance = orgBranches.map((b, idx) => {
    const share = orgBranches.length === 1 ? 1 : idx === 0 ? 0.64 : 0.36;
    const bOnline = Math.round(onlineSales * share);
    const bPos = Math.round(offlineSales * share);
    const bInvVal = Math.round(
      MOCK_INVENTORY.filter((i) => i.branchId === b.id).reduce(
        (s, i) => s + i.quantity * i.sellingPrice,
        0
      )
    );
    return {
      branchId: b.id,
      branchName: b.name,
      city: b.city,
      totalSales: bOnline + bPos,
      onlineSales: bOnline,
      offlineSales: bPos,
      netRevenue: bOnline + bPos,
      orderCount: Math.max(1, Math.round(totalOrders * share)),
      completedOrders: Math.max(1, Math.round(completedOrders * share)),
      cancelledOrders: Math.round(cancelledOrders * share),
      inventoryValue: bInvVal,
    };
  });

  const estimatedGrossProfit = Math.round(netRevenue * 0.24);

  return {
    period,
    dateRange: {
      startDate:
        params?.startDate ||
        new Date(now - daysCount * 86400000).toISOString(),
      endDate: params?.endDate || new Date(now).toISOString(),
    },
    generatedAt: new Date().toISOString(),
    organizationId: orgId,
    branchId,
    salesSummary: {
      totalSales,
      onlineSales,
      offlineSales,
      totalDiscounts: discounts,
      totalDeliveryFees: deliveryFees,
      totalTransactions: totalOrders - cancelledOrders,
      totalOrders,
      completedOrders,
      cancelledOrders,
      averageOrderValue: Math.round(totalSales / Math.max(1, totalOrders - cancelledOrders)),
    },
    financialSummary: {
      grossSales,
      discounts,
      refunds,
      netRevenue,
      onlineSales,
      offlineSales,
      deliveryFees,
      estimatedGrossProfit,
      estimatedGrossMarginPct: netRevenue > 0 ? Math.round((estimatedGrossProfit / netRevenue) * 1000) / 10 : null,
      costDataCoveragePct: 100,
      actualProfit: null,
      actualProfitAvailable: false,
      actualProfitUnavailableReason:
        'Actual net profit is not calculated because operating expenses (rent, payroll, utilities) are not stored in the database. Estimated gross margin reflects batch purchase cost (COGS) only.',
    },
    revenueTrend,
    ordersByStatus: {
      DELIVERED: Math.max(1, Math.round(completedOrders * 0.35)),
      POS_COMPLETED: Math.max(1, Math.round(completedOrders * 0.65)),
      CONFIRMED: Math.max(0, Math.round(8 * mult * branchFactor)),
      PREPARING: Math.max(0, Math.round(5 * mult * branchFactor)),
      OUT_FOR_DELIVERY: Math.max(0, Math.round(4 * mult * branchFactor)),
      PRESCRIPTION_REVIEW: Math.max(0, Math.round(3 * mult * branchFactor)),
      CANCELLED: cancelledOrders,
    },
    topSellingMedicines,
    inventorySummary: {
      totalSkus: scopedInv.length,
      totalUnits: scopedInv.reduce((s, i) => s + i.quantity, 0),
      totalInventoryValue,
      totalInventoryCostValue: Math.round(totalInventoryValue * 0.74),
      costValuationCoveragePct: 100,
      statusDistribution: {
        IN_STOCK: scopedInv.filter((i) => i.quantity > i.reorderLevel).length,
        LOW_STOCK: scopedInv.filter((i) => i.quantity > 0 && i.quantity <= i.reorderLevel).length,
        OUT_OF_STOCK: scopedInv.filter((i) => i.quantity === 0).length,
      },
    },
    lowStockCount: lowStockItems.length,
    lowStockItems,
    expiringBatchesCount: expiringBatches.length,
    expiringBatches,
    paymentSummary: {
      ONLINE: { count: Math.round(45 * mult), total: Math.round(onlineSales * 0.5) },
      UPI: { count: Math.round(85 * mult), total: Math.round(totalSales * 0.35) },
      COD: { count: Math.round(18 * mult), total: Math.round(onlineSales * 0.25) },
      CASH: { count: Math.round(68 * mult), total: Math.round(offlineSales * 0.45) },
      CARD: { count: Math.round(32 * mult), total: Math.round(offlineSales * 0.2) },
    },
    branchPerformance,
  };
}

export const reportApi = {
  async getAdminReports(
    period: '30d' | '90d' | 'ytd' = '30d'
  ): Promise<Report> {
    if (!isMockMode()) {
      return apiClient.get<Report>('/reports/admin', { params: { period } });
    }

    await mockDelay(200);
    const multiplier = period === 'ytd' ? 12 : period === '90d' ? 3 : 1;

    return {
      id: `rep_${period}`,
      period,
      generatedAt: new Date().toISOString(),
      summary: {
        period,
        totalGmv: 1845000 * multiplier,
        totalOrders: 342 * multiplier,
        totalRevenue: 276750 * multiplier,
        platformCommissions: 276750 * multiplier,
        netPayouts: 1568250 * multiplier,
      },
      salesTrend: [
        { month: 'May 2026', gmv: 920000, orders: 180 },
        { month: 'Jun 2026', gmv: 1140000, orders: 215 },
        { month: 'Jul 2026', gmv: 1380000, orders: 260 },
        { month: 'Aug 2026', gmv: 1510000, orders: 290 },
        { month: 'Sep 2026', gmv: 1720000, orders: 320 },
        { month: 'Oct 2026', gmv: 1845000, orders: 342 },
      ],
      pharmacyPerformance: [
        {
          id: 'pharm_1',
          pharmacyName: 'Apothecary Healthcare',
          branchCount: 3,
          totalOrders: 198 * multiplier,
          gmv: 968000 * multiplier,
          platformCommission: 145200 * multiplier,
          netPayout: 822800 * multiplier,
        },
        {
          id: 'pharm_2',
          pharmacyName: 'MediCure Pharmacy',
          branchCount: 2,
          totalOrders: 88 * multiplier,
          gmv: 485000 * multiplier,
          platformCommission: 72750 * multiplier,
          netPayout: 412250 * multiplier,
        },
        {
          id: 'pharm_3',
          pharmacyName: 'Wellness Chemist Network',
          branchCount: 2,
          totalOrders: 56 * multiplier,
          gmv: 392000 * multiplier,
          platformCommission: 58800 * multiplier,
          netPayout: 333200 * multiplier,
        },
      ],
      medicineDemand: [
        { id: 'med_1', name: 'Paracetamol 650mg (Dolo)', unitsSold: 480 * multiplier, revenue: 15600 * multiplier },
        { id: 'med_2', name: 'Azithromycin 500mg', unitsSold: 210 * multiplier, revenue: 25200 * multiplier },
        { id: 'med_3', name: 'Amoxicillin + Clavulanic Acid', unitsSold: 165 * multiplier, revenue: 33000 * multiplier },
        { id: 'med_4', name: 'Metformin 500mg ER', unitsSold: 390 * multiplier, revenue: 17550 * multiplier },
        { id: 'med_5', name: 'Atorvastatin 10mg', unitsSold: 240 * multiplier, revenue: 21600 * multiplier },
      ],
    };
  },

  async getPharmacyReports(
    params?: PharmacyReportFilterParams
  ): Promise<PharmacyAnalyticsReport> {
    if (!isMockMode()) {
      return apiClient.get<PharmacyAnalyticsReport>('/reports/pharmacy', {
        params: params as any,
      });
    }

    await mockDelay(150);
    return buildMockPharmacyAnalytics(params);
  },

  async getDashboardTelemetry(params?: PharmacyReportFilterParams): Promise<any> {
    if (!isMockMode()) {
      return apiClient.get('/reports/dashboard', { params: params as any });
    }

    await mockDelay(150);
    return {
      activeBranchId: params?.branchId || 'br_1',
      timeRange: params?.period || 'today',
      sales: {
        todayTotal: 18450,
        todayOnline: 5820,
        todayOffline: 12630,
        totalOrders: 24,
      },
      pendingPrescriptionsCount: 2,
      lowStockCount: 4,
      expiringBatchesCount: 3,
      topMedicines: [],
    };
  },

  async downloadReportBlob(
    params: PharmacyReportFilterParams,
    format: 'csv' | 'json' | 'pdf'
  ): Promise<Blob> {
    if (!isMockMode()) {
      const token = localStorage.getItem('medbazar_auth_token');
      const base = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '');
      const qs = new URLSearchParams();
      if (params.period) qs.set('period', params.period);
      if (params.branchId) qs.set('branchId', params.branchId);
      if (params.organizationId) qs.set('organizationId', params.organizationId);
      if (params.startDate) qs.set('startDate', params.startDate);
      if (params.endDate) qs.set('endDate', params.endDate);
      qs.set('format', format);

      const res = await fetch(`${base}/reports/export?${qs.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) {
        throw new Error('Failed to export report.');
      }
      return res.blob();
    }

    await mockDelay(180);
    const report = buildMockPharmacyAnalytics(params);

    if (format === 'json') {
      return new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    }

    if (format === 'pdf') {
      const lines = [
        'Med Bazar - Pharmacy Business Analytics Report',
        `Period: ${report.period.toUpperCase()} | Branch: ${report.branchId}`,
        `Gross Sales: INR ${report.financialSummary.grossSales}`,
        `Discounts: INR ${report.financialSummary.discounts} | Refunds: INR ${report.financialSummary.refunds}`,
        `Net Revenue: INR ${report.financialSummary.netRevenue}`,
        `Estimated Gross Profit (COGS only): INR ${report.financialSummary.estimatedGrossProfit ?? 'N/A'}`,
        `Orders: ${report.salesSummary.totalOrders} (Completed: ${report.salesSummary.completedOrders}, Cancelled: ${report.salesSummary.cancelledOrders})`,
        `Inventory Value: INR ${report.inventorySummary.totalInventoryValue}`,
      ];
      const stream = lines
        .map((l, idx) => `BT /F1 10 Tf 1 0 0 1 48 ${750 - idx * 16} Tm (${l.replace(/[()\\]/g, '')}) Tj ET`)
        .join('\n');
      const pdf = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n5 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream\nendobj\ntrailer << /Root 1 0 R >>\n%%EOF`;
      return new Blob([pdf], { type: 'application/pdf' });
    }

    const csv = [
      'Section,Metric,Value',
      `Financial,Gross Sales (INR),${report.financialSummary.grossSales}`,
      `Financial,Discounts (INR),${report.financialSummary.discounts}`,
      `Financial,Refunds (INR),${report.financialSummary.refunds}`,
      `Financial,Net Revenue (INR),${report.financialSummary.netRevenue}`,
      `Financial,Online Sales (INR),${report.financialSummary.onlineSales}`,
      `Financial,Offline POS Sales (INR),${report.financialSummary.offlineSales}`,
      `Financial,Estimated Gross Profit (INR),${report.financialSummary.estimatedGrossProfit ?? 'N/A'}`,
      `Orders,Total Orders,${report.salesSummary.totalOrders}`,
      `Orders,Completed Orders,${report.salesSummary.completedOrders}`,
      `Orders,Cancelled Orders,${report.salesSummary.cancelledOrders}`,
      `Inventory,Total Value (INR),${report.inventorySummary.totalInventoryValue}`,
      `Inventory,Low Stock Count,${report.lowStockCount}`,
      `Inventory,Expiring Batches Count,${report.expiringBatchesCount}`,
    ].join('\n');
    return new Blob([csv], { type: 'text/csv;charset=utf-8' });
  },

  async exportReportData(period: string, format: 'csv' | 'json' = 'csv'): Promise<string> {
    const blob = await this.downloadReportBlob({ period }, format);
    return blob.text();
  },
};
