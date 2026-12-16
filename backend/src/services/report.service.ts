import { prisma, isDbReachable } from '../config/prisma.js';
import { ApiError } from '../utils/apiError.js';
import { AuthenticatedUser } from '../types/index.js';
import { generateAnalyticsPdfBuffer } from '../utils/pdfGenerator.js';
import { inventoryService } from './inventory.service.js';
import { orderService } from './order.service.js';
import { posService } from './pos.service.js';
import { branchService } from './branch.service.js';

export type ReportPeriod =
  | 'today'
  | 'week'
  | '7d'
  | 'month'
  | 'monthly'
  | '30d'
  | '90d'
  | 'ytd'
  | 'custom';

export interface ReportQueryParams {
  organizationId?: string;
  branchId?: string;
  period?: ReportPeriod | string;
  startDate?: string;
  endDate?: string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function toDateKey(d: Date): string {
  return d.toISOString().split('T')[0];
}

function csvEscape(val: string | number | boolean | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export class ReportService {
  /**
   * Resolves validated [startDate, endDate] range for presets or custom ranges.
   */
  private resolveDateRange(params: ReportQueryParams): {
    period: string;
    startDate: Date;
    endDate: Date;
  } {
    const now = new Date();
    const rawPeriod = (params.period || '30d').toLowerCase();

    if (params.startDate || params.endDate || rawPeriod === 'custom') {
      if (!params.startDate || !params.endDate) {
        throw ApiError.badRequest(
          'Both startDate and endDate are required when using a custom date range.'
        );
      }
      const start = new Date(params.startDate);
      const end = new Date(params.endDate);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        throw ApiError.badRequest('Invalid custom date range format.');
      }
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      if (start.getTime() > end.getTime()) {
        throw ApiError.badRequest('startDate cannot be later than endDate.');
      }
      return { period: 'custom', startDate: start, endDate: end };
    }

    const end = new Date(now);
    const start = new Date(now);

    switch (rawPeriod) {
      case 'today': {
        start.setHours(0, 0, 0, 0);
        break;
      }
      case 'week':
      case '7d': {
        start.setDate(now.getDate() - 7);
        start.setHours(0, 0, 0, 0);
        break;
      }
      case 'monthly': {
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
        break;
      }
      case 'month':
      case '30d': {
        start.setDate(now.getDate() - 30);
        start.setHours(0, 0, 0, 0);
        break;
      }
      case '90d': {
        start.setDate(now.getDate() - 90);
        start.setHours(0, 0, 0, 0);
        break;
      }
      case 'ytd': {
        start.setMonth(0, 1);
        start.setHours(0, 0, 0, 0);
        break;
      }
      default: {
        start.setDate(now.getDate() - 30);
        start.setHours(0, 0, 0, 0);
      }
    }

    return { period: rawPeriod, startDate: start, endDate: end };
  }

  /**
   * Resolves & strictly enforces multi-tenant organization and branch access.
   */
  private async resolveScope(
    params: ReportQueryParams,
    user: AuthenticatedUser
  ): Promise<{
    orgId: string;
    branchId?: string;
    branches: Array<{ id: string; name: string; city: string; organizationId: string }>;
  }> {
    let orgId = params.organizationId;
    let branchId = params.branchId && params.branchId !== 'ALL' ? params.branchId : undefined;

    if (user.role !== 'PLATFORM_ADMIN') {
      if (orgId && orgId !== user.organizationId) {
        throw ApiError.forbidden(
          'Access denied: You cannot view reports for another pharmacy organization.'
        );
      }
      if (!user.organizationId) {
        throw ApiError.badRequest('Organization ID is required.');
      }
      orgId = user.organizationId;

      if (user.role !== 'PHARMACY_OWNER') {
        if (branchId && user.branchId && branchId !== user.branchId) {
          throw ApiError.forbidden(
            'Branch Access Violation: You can only view analytics for your assigned branch.'
          );
        }
        branchId = user.branchId || branchId;
      }
    } else {
      orgId = orgId || user.organizationId || 'pharm_1';
    }

    let orgBranches: Array<{ id: string; name: string; city: string; organizationId: string }> =
      [];

    if (await isDbReachable()) {
      try {
        orgBranches = await prisma.branch.findMany({
          where: { organizationId: orgId },
          select: { id: true, name: true, city: true, organizationId: true },
        });
      } catch {
        // Fallback
      }
    }

    if (orgBranches.length === 0) {
      const mockBranches = await branchService.getBranches(orgId);
      orgBranches = mockBranches.map((b: any) => ({
        id: b.id,
        name: b.name,
        city: b.city || 'Pune',
        organizationId: b.organizationId,
      }));
      if (orgId === 'pharm_2' && !orgBranches.some((b) => b.id === 'br_3')) {
        orgBranches.push({
          id: 'br_3',
          name: 'MediCure Kothrud Branch',
          city: 'Pune',
          organizationId: 'pharm_2',
        });
      }
    }

    if (branchId) {
      const belongs = orgBranches.some((b) => b.id === branchId);
      if (!belongs) {
        throw ApiError.forbidden(
          `Branch Access Violation: Branch '${branchId}' does not belong to organization '${orgId}'.`
        );
      }
    }

    return { orgId, branchId, branches: orgBranches };
  }

  /**
   * Builds a daily or monthly time-series revenue trend bucketed accurately from transactions.
   */
  private buildRevenueTrend(
    startDate: Date,
    endDate: Date,
    onlineOrders: Array<{
      createdAt: string | Date;
      status: string;
      total: number;
      discount: number;
      refundAmount: number;
    }>,
    posSales: Array<{ createdAt: string | Date; total: number; discount: number }>
  ) {
    const spanDays = Math.max(
      1,
      Math.ceil((endDate.getTime() - startDate.getTime()) / 86400000)
    );
    const useMonthly = spanDays > 62;
    const buckets = new Map<
      string,
      {
        date: string;
        label: string;
        onlineSales: number;
        offlineSales: number;
        totalSales: number;
        discounts: number;
        refunds: number;
        netRevenue: number;
        orderCount: number;
      }
    >();

    if (!useMonthly) {
      const totalDays = Math.min(62, spanDays);
      for (let i = 0; i < totalDays; i++) {
        const d = new Date(startDate.getTime() + i * 86400000);
        if (d.getTime() > endDate.getTime()) break;
        const key = toDateKey(d);
        buckets.set(key, {
          date: key,
          label: key.slice(5),
          onlineSales: 0,
          offlineSales: 0,
          totalSales: 0,
          discounts: 0,
          refunds: 0,
          netRevenue: 0,
          orderCount: 0,
        });
      }
    } else {
      const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
      while (cursor <= endDate) {
        const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
        buckets.set(key, {
          date: key,
          label: cursor.toLocaleString('en-US', { month: 'short', year: '2-digit' }),
          onlineSales: 0,
          offlineSales: 0,
          totalSales: 0,
          discounts: 0,
          refunds: 0,
          netRevenue: 0,
          orderCount: 0,
        });
        cursor.setMonth(cursor.getMonth() + 1);
      }
    }

    const bucketKeyFor = (dt: Date) =>
      useMonthly
        ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
        : toDateKey(dt);

    for (const o of onlineOrders) {
      const dt = new Date(o.createdAt);
      const bucket = buckets.get(bucketKeyFor(dt));
      if (!bucket) continue;
      if (o.status !== 'CANCELLED' && o.status !== 'REJECTED') {
        bucket.onlineSales = round2(bucket.onlineSales + o.total);
        bucket.discounts = round2(bucket.discounts + o.discount);
        bucket.orderCount += 1;
      }
      if (o.refundAmount > 0) {
        bucket.refunds = round2(bucket.refunds + o.refundAmount);
      }
    }

    for (const s of posSales) {
      const dt = new Date(s.createdAt);
      const bucket = buckets.get(bucketKeyFor(dt));
      if (!bucket) continue;
      bucket.offlineSales = round2(bucket.offlineSales + s.total);
      bucket.discounts = round2(bucket.discounts + s.discount);
      bucket.orderCount += 1;
    }

    return Array.from(buckets.values()).map((b) => {
      const totalSales = round2(b.onlineSales + b.offlineSales);
      return {
        ...b,
        totalSales,
        netRevenue: round2(Math.max(0, totalSales - b.refunds)),
      };
    });
  }

  /**
   * Comprehensive Server-Side Pharmacy & Branch Business Analytics Report.
   * Clearly separates Gross Sales, Discounts, Refunds, Net Revenue, and Estimated Gross Margin.
   */
  async getPharmacyReport(params: ReportQueryParams, user: AuthenticatedUser) {
    const { period, startDate, endDate } = this.resolveDateRange(params);
    const { orgId, branchId, branches } = await this.resolveScope(params, user);
    const visibleBranches = branchId ? branches.filter((b) => b.id === branchId) : branches;

    if (await isDbReachable()) {
      try {
        const orgFilter = { organizationId: orgId };
        const branchFilter = branchId ? { branchId } : {};

        const [onlineOrders, posSales, inventoryRows] = await Promise.all([
          prisma.order.findMany({
            where: {
              ...orgFilter,
              ...branchFilter,
              createdAt: { gte: startDate, lte: endDate },
            },
            include: {
              items: true,
              payment: true,
            },
          }),
          prisma.pOSSale.findMany({
            where: {
              ...orgFilter,
              ...branchFilter,
              createdAt: { gte: startDate, lte: endDate },
            },
            include: {
              items: true,
              payment: true,
            },
          }),
          prisma.inventory.findMany({
            where: {
              ...orgFilter,
              ...branchFilter,
            },
            include: {
              medicine: {
                select: { id: true, name: true, genericName: true, category: { select: { name: true } } },
              },
              branch: { select: { id: true, name: true } },
              batches: true,
            },
          }),
        ]);

        const activeOnlineOrders = onlineOrders.filter(
          (o) => o.status !== 'CANCELLED' && o.status !== 'REJECTED'
        );
        const cancelledOnlineOrders = onlineOrders.filter(
          (o) => o.status === 'CANCELLED' || o.status === 'REJECTED'
        );
        const completedOnlineOrders = onlineOrders.filter((o) => o.status === 'DELIVERED');

        const onlineGrossSales = round2(
          activeOnlineOrders.reduce(
            (sum, o) => sum + Number(o.subtotal) + Number(o.deliveryFee),
            0
          )
        );
        const onlineNetCollected = round2(
          activeOnlineOrders.reduce((sum, o) => sum + Number(o.total), 0)
        );
        const onlineDiscounts = round2(
          activeOnlineOrders.reduce((sum, o) => sum + Number(o.discount), 0)
        );
        const onlineDeliveryFees = round2(
          activeOnlineOrders.reduce((sum, o) => sum + Number(o.deliveryFee), 0)
        );

        const posGrossSales = round2(
          posSales.reduce((sum, s) => sum + Number(s.subtotal), 0)
        );
        const posNetCollected = round2(
          posSales.reduce((sum, s) => sum + Number(s.total), 0)
        );
        const posDiscounts = round2(
          posSales.reduce((sum, s) => sum + Number(s.discount), 0)
        );

        const refunds = round2(
          onlineOrders.reduce(
            (sum, o) => sum + (o.payment?.status === 'REFUNDED' ? Number(o.payment.amount) : 0),
            0
          ) +
            posSales.reduce(
              (sum, s) => sum + (s.payment?.status === 'REFUNDED' ? Number(s.payment.amount) : 0),
              0
            )
        );

        // Only subtract refunds for orders still included in grossSales (activeOnlineOrders + posSales)
        // so CANCELLED/REJECTED orders already excluded from activeOnlineOrders are not double-deducted.
        const activeRefunds = round2(
          activeOnlineOrders.reduce(
            (sum, o) => sum + (o.payment?.status === 'REFUNDED' ? Number(o.payment.amount) : 0),
            0
          ) +
            posSales.reduce(
              (sum, s) => sum + (s.payment?.status === 'REFUNDED' ? Number(s.payment.amount) : 0),
              0
            )
        );

        const grossSales = round2(onlineGrossSales + posGrossSales);
        const totalDiscounts = round2(onlineDiscounts + posDiscounts);
        const totalSales = round2(onlineNetCollected + posNetCollected);
        const netRevenue = round2(Math.max(0, grossSales - totalDiscounts - activeRefunds));
        const totalTransactions = activeOnlineOrders.length + posSales.length;
        const totalOrdersCount = onlineOrders.length + posSales.length;
        const completedOrdersCount = completedOnlineOrders.length + posSales.length;
        const cancelledOrdersCount = cancelledOnlineOrders.length;

        const ordersByStatus: Record<string, number> = {
          PENDING: 0,
          PRESCRIPTION_REVIEW: 0,
          CONFIRMED: 0,
          PREPARING: 0,
          READY: 0,
          OUT_FOR_DELIVERY: 0,
          DELIVERED: 0,
          POS_COMPLETED: posSales.length,
          CANCELLED: 0,
          REJECTED: 0,
        };
        onlineOrders.forEach((o) => {
          ordersByStatus[o.status] = (ordersByStatus[o.status] || 0) + 1;
        });

        const costByMedicine = new Map<string, number>();
        for (const inv of inventoryRows) {
          const pricedBatches = inv.batches.filter(
            (b) => Number(b.purchasePrice) > 0 && b.quantity >= 0
          );
          if (pricedBatches.length > 0) {
            const totalQty = pricedBatches.reduce((s, b) => s + Math.max(1, b.quantity), 0);
            const weightedCost = pricedBatches.reduce(
              (s, b) => s + Number(b.purchasePrice) * Math.max(1, b.quantity),
              0
            );
            costByMedicine.set(inv.medicineId, weightedCost / totalQty);
          }
        }

        const medicineSalesMap = new Map<
          string,
          {
            id: string;
            name: string;
            category: string;
            onlineUnits: number;
            posUnits: number;
            unitsSold: number;
            revenue: number;
            estimatedGrossProfit: number | null;
          }
        >();

        let unitsWithKnownCost = 0;
        let totalSoldUnits = 0;
        let knownCostTotal = 0;
        let knownRevenueForCostedUnits = 0;

        const recordItem = (
          medicineId: string,
          medicineName: string,
          quantity: number,
          lineTotal: number,
          channel: 'ONLINE' | 'POS'
        ) => {
          const invMatch = inventoryRows.find((r) => r.medicineId === medicineId);
          const category = invMatch?.medicine.category?.name || 'Pharmacy';
          const existing = medicineSalesMap.get(medicineId) || {
            id: medicineId,
            name: medicineName,
            category,
            onlineUnits: 0,
            posUnits: 0,
            unitsSold: 0,
            revenue: 0,
            estimatedGrossProfit: null,
          };
          if (channel === 'ONLINE') existing.onlineUnits += quantity;
          else existing.posUnits += quantity;
          existing.unitsSold += quantity;
          existing.revenue = round2(existing.revenue + lineTotal);

          totalSoldUnits += quantity;
          const unitCost = costByMedicine.get(medicineId);
          if (unitCost !== undefined) {
            unitsWithKnownCost += quantity;
            knownCostTotal += unitCost * quantity;
            knownRevenueForCostedUnits += lineTotal;
            const margin = round2(lineTotal - unitCost * quantity);
            existing.estimatedGrossProfit = round2((existing.estimatedGrossProfit ?? 0) + margin);
          }
          medicineSalesMap.set(medicineId, existing);
        };

        activeOnlineOrders.forEach((o) =>
          o.items.forEach((it) =>
            recordItem(it.medicineId, it.medicineName, it.quantity, Number(it.total), 'ONLINE')
          )
        );
        posSales.forEach((s) =>
          s.items.forEach((it) =>
            recordItem(it.medicineId, it.medicineName, it.quantity, Number(it.total), 'POS')
          )
        );

        const costDataCoveragePct =
          totalSoldUnits > 0 ? round2((unitsWithKnownCost / totalSoldUnits) * 100) : 0;
        const estimatedGrossProfit =
          unitsWithKnownCost > 0
            ? round2(knownRevenueForCostedUnits - knownCostTotal - activeRefunds)
            : null;

        const topSellingMedicines = Array.from(medicineSalesMap.values())
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 12);

        const now = new Date();
        const ninetyDaysFuture = new Date(now.getTime() + 90 * 86400000);
        let totalInventorySellingValue = 0;
        let totalInventoryCostValue = 0;
        let costValuedBatches = 0;
        let totalBatches = 0;
        let inStockCount = 0;
        let lowStockCount = 0;
        let outOfStockCount = 0;

        const lowStockItems: any[] = [];
        const expiringBatches: any[] = [];

        for (const inv of inventoryRows) {
          totalInventorySellingValue += inv.quantity * Number(inv.sellingPrice);
          if (inv.quantity <= 0 || inv.status === 'OUT_OF_STOCK') {
            outOfStockCount += 1;
            lowStockItems.push({
              inventoryId: inv.id,
              medicineName: inv.medicine.name,
              quantity: inv.quantity,
              reorderLevel: inv.reorderLevel,
              status: 'OUT_OF_STOCK',
              branchName: inv.branch.name,
            });
          } else if (inv.quantity <= inv.reorderLevel || inv.status === 'LOW_STOCK') {
            lowStockCount += 1;
            lowStockItems.push({
              inventoryId: inv.id,
              medicineName: inv.medicine.name,
              quantity: inv.quantity,
              reorderLevel: inv.reorderLevel,
              status: 'LOW_STOCK',
              branchName: inv.branch.name,
            });
          } else {
            inStockCount += 1;
          }

          for (const b of inv.batches) {
            if (b.quantity <= 0) continue;
            totalBatches += 1;
            if (Number(b.purchasePrice) > 0) {
              costValuedBatches += 1;
              totalInventoryCostValue += b.quantity * Number(b.purchasePrice);
            }
            if (b.expiryDate <= ninetyDaysFuture) {
              expiringBatches.push({
                batchId: b.id,
                batchNumber: b.batchNumber,
                medicineName: inv.medicine.name,
                branchName: inv.branch.name,
                quantity: b.quantity,
                expiryDate: b.expiryDate.toISOString(),
                isExpired: b.expiryDate <= now,
              });
            }
          }
        }

        expiringBatches.sort(
          (a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()
        );

        const paymentSummary: Record<string, { count: number; total: number }> = {
          ONLINE: { count: 0, total: 0 },
          UPI: { count: 0, total: 0 },
          COD: { count: 0, total: 0 },
          CASH: { count: 0, total: 0 },
          CARD: { count: 0, total: 0 },
        };
        activeOnlineOrders.forEach((o) => {
          if (paymentSummary[o.paymentMethod]) {
            paymentSummary[o.paymentMethod].count += 1;
            paymentSummary[o.paymentMethod].total = round2(
              paymentSummary[o.paymentMethod].total + Number(o.total)
            );
          }
        });
        posSales.forEach((s) => {
          if (paymentSummary[s.paymentMethod]) {
            paymentSummary[s.paymentMethod].count += 1;
            paymentSummary[s.paymentMethod].total = round2(
              paymentSummary[s.paymentMethod].total + Number(s.total)
            );
          }
        });

        const branchPerformance = visibleBranches.map((b) => {
          const bActiveOnline = activeOnlineOrders.filter((o) => o.branchId === b.id);
          const bCancelled = cancelledOnlineOrders.filter((o) => o.branchId === b.id);
          const bCompleted = completedOnlineOrders.filter((o) => o.branchId === b.id);
          const bPos = posSales.filter((s) => s.branchId === b.id);
          const bOnlineSum = round2(
            bActiveOnline.reduce((sum, o) => sum + Number(o.total), 0)
          );
          const bPosSum = round2(bPos.reduce((sum, s) => sum + Number(s.total), 0));
          const bInvVal = round2(
            inventoryRows
              .filter((i) => i.branchId === b.id)
              .reduce((sum, i) => sum + i.quantity * Number(i.sellingPrice), 0)
          );

          return {
            branchId: b.id,
            branchName: b.name,
            city: b.city,
            totalSales: round2(bOnlineSum + bPosSum),
            onlineSales: bOnlineSum,
            offlineSales: bPosSum,
            netRevenue: round2(bOnlineSum + bPosSum),
            orderCount: bActiveOnline.length + bPos.length,
            completedOrders: bCompleted.length + bPos.length,
            cancelledOrders: bCancelled.length,
            inventoryValue: bInvVal,
          };
        });

        const revenueTrend = this.buildRevenueTrend(
          startDate,
          endDate,
          onlineOrders.map((o) => ({
            createdAt: o.createdAt,
            status: o.status,
            total: Number(o.total),
            discount: Number(o.discount),
            refundAmount:
              o.payment?.status === 'REFUNDED' ? Number(o.payment.amount) : 0,
          })),
          posSales.map((s) => ({
            createdAt: s.createdAt,
            total: Number(s.total),
            discount: Number(s.discount),
          }))
        );

        return {
          period,
          dateRange: {
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString(),
          },
          generatedAt: new Date().toISOString(),
          organizationId: orgId,
          branchId: branchId || 'ALL',
          salesSummary: {
            totalSales,
            onlineSales: onlineNetCollected,
            offlineSales: posNetCollected,
            totalDiscounts,
            totalDeliveryFees: onlineDeliveryFees,
            totalTransactions,
            totalOrders: totalOrdersCount,
            completedOrders: completedOrdersCount,
            cancelledOrders: cancelledOrdersCount,
            averageOrderValue:
              totalTransactions > 0 ? Math.round(totalSales / totalTransactions) : 0,
          },
          financialSummary: {
            grossSales,
            discounts: totalDiscounts,
            refunds,
            netRevenue,
            onlineSales: onlineNetCollected,
            offlineSales: posNetCollected,
            deliveryFees: onlineDeliveryFees,
            estimatedGrossProfit,
            estimatedGrossMarginPct:
              estimatedGrossProfit !== null && knownRevenueForCostedUnits > 0
                ? round2((estimatedGrossProfit / knownRevenueForCostedUnits) * 100)
                : null,
            costDataCoveragePct,
            actualProfit: null,
            actualProfitAvailable: false,
            actualProfitUnavailableReason:
              'Actual net profit is not calculated because operating expenses (rent, payroll, utilities) are not stored in the database. Estimated gross margin reflects batch purchase cost (COGS) only.',
          },
          revenueTrend,
          ordersByStatus,
          topSellingMedicines,
          inventorySummary: {
            totalSkus: inventoryRows.length,
            totalUnits: inventoryRows.reduce((s, r) => s + r.quantity, 0),
            totalInventoryValue: round2(totalInventorySellingValue),
            totalInventoryCostValue:
              costValuedBatches > 0 ? round2(totalInventoryCostValue) : null,
            costValuationCoveragePct:
              totalBatches > 0 ? round2((costValuedBatches / totalBatches) * 100) : 0,
            statusDistribution: {
              IN_STOCK: inStockCount,
              LOW_STOCK: lowStockCount,
              OUT_OF_STOCK: outOfStockCount,
            },
          },
          lowStockCount: lowStockItems.length,
          lowStockItems: lowStockItems.slice(0, 25),
          expiringBatchesCount: expiringBatches.length,
          expiringBatches: expiringBatches.slice(0, 25),
          paymentSummary,
          branchPerformance,
        };
      } catch (_err) {
        // Fallback to synchronized live mock calculation below
      }
    }

    // =========================================================================
    // Synchronized Offline / Test Calculation (Combines Live Mock Store Records)
    // =========================================================================
    const systemAdmin: AuthenticatedUser = {
      id: 'system_rep',
      name: 'Report Engine',
      email: 'reports@medbazar.com',
      role: 'PLATFORM_ADMIN',
      status: 'ACTIVE',
    };

    const [liveOrders, livePosSales, liveInventory] = await Promise.all([
      orderService.getOrders({ organizationId: orgId, branchId }, systemAdmin),
      posService.getSales({ organizationId: orgId, branchId }, systemAdmin),
      inventoryService.getInventory({ organizationId: orgId, branchId }),
    ]);

    const inRange = (dtStr: string | Date) => {
      const t = new Date(dtStr).getTime();
      return t >= startDate.getTime() && t <= endDate.getTime();
    };

    const scopedOrders = (liveOrders as any[]).filter(
      (o) =>
        o.organizationId === orgId &&
        (!branchId || o.branchId === branchId) &&
        inRange(o.createdAt)
    );
    const scopedPos = (livePosSales as any[]).filter(
      (s) =>
        s.organizationId === orgId &&
        (!branchId || s.branchId === branchId) &&
        inRange(s.createdAt)
    );
    const scopedInv = (liveInventory as any[]).filter(
      (i) => i.organizationId === orgId && (!branchId || i.branchId === branchId)
    );

    const activeOnline = scopedOrders.filter(
      (o) => o.status !== 'CANCELLED' && o.status !== 'REJECTED'
    );
    const cancelledOnline = scopedOrders.filter(
      (o) => o.status === 'CANCELLED' || o.status === 'REJECTED'
    );
    const completedOnline = scopedOrders.filter((o) => o.status === 'DELIVERED');

    const onlineGross = round2(
      activeOnline.reduce(
        (s, o) => s + Number(o.subtotal ?? o.total) + Number(o.deliveryFee ?? 0),
        0
      )
    );
    const onlineTotal = round2(activeOnline.reduce((s, o) => s + Number(o.total || 0), 0));
    const onlineDiscounts = round2(
      activeOnline.reduce((s, o) => s + Number(o.discount || 0), 0)
    );
    const onlineDeliveryFees = round2(
      activeOnline.reduce((s, o) => s + Number(o.deliveryFee || 0), 0)
    );

    const posGross = round2(
      scopedPos.reduce((s, p) => s + Number(p.subtotal ?? p.total), 0)
    );
    const posTotal = round2(scopedPos.reduce((s, p) => s + Number(p.total || 0), 0));
    const posDiscounts = round2(scopedPos.reduce((s, p) => s + Number(p.discount || 0), 0));

    const refunds = round2(
      scopedOrders.reduce(
        (s, o) => s + (o.payment?.status === 'REFUNDED' ? Number(o.payment.amount || o.total) : 0),
        0
      )
    );

    const grossSales = round2(onlineGross + posGross);
    const totalDiscounts = round2(onlineDiscounts + posDiscounts);
    const totalSales = round2(onlineTotal + posTotal);
    const netRevenue = round2(Math.max(0, grossSales - totalDiscounts - refunds));
    const totalTransactions = activeOnline.length + scopedPos.length;

    const ordersByStatus: Record<string, number> = {
      PENDING: 0,
      PRESCRIPTION_REVIEW: 0,
      CONFIRMED: 0,
      PREPARING: 0,
      READY: 0,
      OUT_FOR_DELIVERY: 0,
      DELIVERED: 0,
      POS_COMPLETED: scopedPos.length,
      CANCELLED: 0,
      REJECTED: 0,
    };
    scopedOrders.forEach((o) => {
      ordersByStatus[o.status] = (ordersByStatus[o.status] || 0) + 1;
    });

    const costByMedicine = new Map<string, number>();
    for (const inv of scopedInv) {
      const batches = (inv.batches || []).filter((b: any) => Number(b.purchasePrice) > 0);
      if (batches.length > 0) {
        costByMedicine.set(inv.medicineId, Number(batches[0].purchasePrice));
      }
    }

    const medMap = new Map<string, any>();
    let totalSoldUnits = 0;
    let unitsWithCost = 0;
    let knownRev = 0;
    let knownCost = 0;

    const addMed = (
      medId: string,
      medName: string,
      qty: number,
      total: number,
      channel: 'ONLINE' | 'POS'
    ) => {
      const cur = medMap.get(medId) || {
        id: medId,
        name: medName,
        category: 'Pharmacy',
        onlineUnits: 0,
        posUnits: 0,
        unitsSold: 0,
        revenue: 0,
        estimatedGrossProfit: null as number | null,
      };
      if (channel === 'ONLINE') cur.onlineUnits += qty;
      else cur.posUnits += qty;
      cur.unitsSold += qty;
      cur.revenue = round2(cur.revenue + total);

      totalSoldUnits += qty;
      const cost = costByMedicine.get(medId);
      if (cost !== undefined) {
        unitsWithCost += qty;
        knownRev += total;
        knownCost += cost * qty;
        cur.estimatedGrossProfit = round2((cur.estimatedGrossProfit ?? 0) + (total - cost * qty));
      }
      medMap.set(medId, cur);
    };

    activeOnline.forEach((o) =>
      (o.items || []).forEach((i: any) =>
        addMed(i.medicineId, i.medicineName, i.quantity, Number(i.total), 'ONLINE')
      )
    );
    scopedPos.forEach((s) =>
      (s.items || []).forEach((i: any) =>
        addMed(i.medicineId, i.medicineName, i.quantity, Number(i.total), 'POS')
      )
    );

    const estimatedGrossProfit =
      unitsWithCost > 0 ? round2(knownRev - knownCost - refunds) : null;

    const now = new Date();
    const ninetyDaysFuture = new Date(now.getTime() + 90 * 86400000);
    let totalInvVal = 0;
    let totalInvCost = 0;
    let hasCostInv = false;
    let inStockCount = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    const lowStockItems: any[] = [];
    const expiringBatches: any[] = [];

    for (const inv of scopedInv) {
      totalInvVal += Number(inv.quantity) * Number(inv.sellingPrice || 0);
      if (inv.quantity <= 0) {
        outOfStockCount += 1;
        lowStockItems.push({
          inventoryId: inv.id,
          medicineName: inv.medicine?.name || inv.medicineId,
          quantity: inv.quantity,
          reorderLevel: inv.reorderLevel,
          status: 'OUT_OF_STOCK',
          branchName: inv.branchId,
        });
      } else if (inv.quantity <= inv.reorderLevel) {
        lowStockCount += 1;
        lowStockItems.push({
          inventoryId: inv.id,
          medicineName: inv.medicine?.name || inv.medicineId,
          quantity: inv.quantity,
          reorderLevel: inv.reorderLevel,
          status: 'LOW_STOCK',
          branchName: inv.branchId,
        });
      } else {
        inStockCount += 1;
      }

      for (const b of inv.batches || []) {
        if (b.quantity <= 0) continue;
        if (Number(b.purchasePrice) > 0) {
          hasCostInv = true;
          totalInvCost += b.quantity * Number(b.purchasePrice);
        }
        if (new Date(b.expiryDate) <= ninetyDaysFuture) {
          expiringBatches.push({
            batchId: b.id,
            batchNumber: b.batchNumber,
            medicineName: inv.medicine?.name || inv.medicineId,
            branchName: inv.branchId,
            quantity: b.quantity,
            expiryDate: new Date(b.expiryDate).toISOString(),
            isExpired: new Date(b.expiryDate) <= now,
          });
        }
      }
    }

    const paymentSummary: Record<string, { count: number; total: number }> = {
      ONLINE: { count: 0, total: 0 },
      UPI: { count: 0, total: 0 },
      COD: { count: 0, total: 0 },
      CASH: { count: 0, total: 0 },
      CARD: { count: 0, total: 0 },
    };
    activeOnline.forEach((o) => {
      if (paymentSummary[o.paymentMethod]) {
        paymentSummary[o.paymentMethod].count += 1;
        paymentSummary[o.paymentMethod].total = round2(
          paymentSummary[o.paymentMethod].total + Number(o.total)
        );
      }
    });
    scopedPos.forEach((s) => {
      if (paymentSummary[s.paymentMethod]) {
        paymentSummary[s.paymentMethod].count += 1;
        paymentSummary[s.paymentMethod].total = round2(
          paymentSummary[s.paymentMethod].total + Number(s.total)
        );
      }
    });

    const branchPerformance = visibleBranches.map((b) => {
      const bOnline = activeOnline.filter((o) => o.branchId === b.id);
      const bCancelled = cancelledOnline.filter((o) => o.branchId === b.id);
      const bCompleted = completedOnline.filter((o) => o.branchId === b.id);
      const bPos = scopedPos.filter((s) => s.branchId === b.id);
      const onlineSum = round2(bOnline.reduce((s, o) => s + Number(o.total), 0));
      const posSum = round2(bPos.reduce((s, p) => s + Number(p.total), 0));
      const invVal = round2(
        scopedInv
          .filter((i) => i.branchId === b.id)
          .reduce((s, i) => s + Number(i.quantity) * Number(i.sellingPrice || 0), 0)
      );
      return {
        branchId: b.id,
        branchName: b.name,
        city: b.city,
        totalSales: round2(onlineSum + posSum),
        onlineSales: onlineSum,
        offlineSales: posSum,
        netRevenue: round2(onlineSum + posSum),
        orderCount: bOnline.length + bPos.length,
        completedOrders: bCompleted.length + bPos.length,
        cancelledOrders: bCancelled.length,
        inventoryValue: invVal,
      };
    });

    const revenueTrend = this.buildRevenueTrend(
      startDate,
      endDate,
      scopedOrders.map((o) => ({
        createdAt: o.createdAt,
        status: o.status,
        total: Number(o.total),
        discount: Number(o.discount || 0),
        refundAmount: o.payment?.status === 'REFUNDED' ? Number(o.payment.amount || o.total) : 0,
      })),
      scopedPos.map((s) => ({
        createdAt: s.createdAt,
        total: Number(s.total),
        discount: Number(s.discount || 0),
      }))
    );

    return {
      period,
      dateRange: {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      },
      generatedAt: new Date().toISOString(),
      organizationId: orgId,
      branchId: branchId || 'ALL',
      salesSummary: {
        totalSales,
        onlineSales: onlineTotal,
        offlineSales: posTotal,
        totalDiscounts,
        totalDeliveryFees: onlineDeliveryFees,
        totalTransactions,
        totalOrders: scopedOrders.length + scopedPos.length,
        completedOrders: completedOnline.length + scopedPos.length,
        cancelledOrders: cancelledOnline.length,
        averageOrderValue:
          totalTransactions > 0 ? Math.round(totalSales / totalTransactions) : 0,
      },
      financialSummary: {
        grossSales,
        discounts: totalDiscounts,
        refunds,
        netRevenue,
        onlineSales: onlineTotal,
        offlineSales: posTotal,
        deliveryFees: onlineDeliveryFees,
        estimatedGrossProfit,
        estimatedGrossMarginPct:
          estimatedGrossProfit !== null && knownRev > 0
            ? round2((estimatedGrossProfit / knownRev) * 100)
            : null,
        costDataCoveragePct:
          totalSoldUnits > 0 ? round2((unitsWithCost / totalSoldUnits) * 100) : 0,
        actualProfit: null,
        actualProfitAvailable: false,
        actualProfitUnavailableReason:
          'Actual net profit is not calculated because operating expenses (rent, payroll, utilities) are not stored in the database. Estimated gross margin reflects batch purchase cost (COGS) only.',
      },
      revenueTrend,
      ordersByStatus,
      topSellingMedicines: Array.from(medMap.values()).sort((a, b) => b.revenue - a.revenue),
      inventorySummary: {
        totalSkus: scopedInv.length,
        totalUnits: scopedInv.reduce((s, i) => s + Number(i.quantity || 0), 0),
        totalInventoryValue: round2(totalInvVal),
        totalInventoryCostValue: hasCostInv ? round2(totalInvCost) : null,
        costValuationCoveragePct: scopedInv.length > 0 && hasCostInv ? 100 : 0,
        statusDistribution: {
          IN_STOCK: inStockCount,
          LOW_STOCK: lowStockCount,
          OUT_OF_STOCK: outOfStockCount,
        },
      },
      lowStockCount: lowStockItems.length,
      lowStockItems,
      expiringBatchesCount: expiringBatches.length,
      expiringBatches,
      paymentSummary,
      branchPerformance,
    };
  }

  /**
   * Quick telemetry metrics for Pharmacy Operations Dashboard.
   */
  async getDashboardTelemetry(params: ReportQueryParams, user: AuthenticatedUser) {
    const report = await this.getPharmacyReport(
      { ...params, period: params.period || 'today' },
      user
    );

    return {
      activeBranchId: report.branchId,
      timeRange: report.period,
      sales: {
        todayTotal: report.salesSummary.totalSales,
        todayOnline: report.salesSummary.onlineSales,
        todayOffline: report.salesSummary.offlineSales,
        totalOrders: report.salesSummary.totalTransactions,
      },
      pendingPrescriptionsCount: report.ordersByStatus.PRESCRIPTION_REVIEW || 0,
      lowStockCount: report.lowStockCount,
      expiringBatchesCount: report.expiringBatchesCount,
      topMedicines: report.topSellingMedicines.slice(0, 5),
    };
  }

  /**
   * Superadmin Global Marketplace Aggregation (strictly PLATFORM_ADMIN only).
   */
  async getAdminReport(
    paramsOrPeriod: string | ReportQueryParams = '30d',
    user: AuthenticatedUser
  ) {
    if (user.role !== 'PLATFORM_ADMIN') {
      throw ApiError.forbidden(
        'Superadmin credentials required to access platform-wide reports.'
      );
    }

    const params: ReportQueryParams =
      typeof paramsOrPeriod === 'string' ? { period: paramsOrPeriod } : paramsOrPeriod;
    const { period, startDate, endDate } = this.resolveDateRange(params);

    if (await isDbReachable()) {
      try {
        const organizations = await prisma.organization.findMany({
          select: { id: true, name: true, branches: { select: { id: true } } },
        });

        const allOrders = await prisma.order.findMany({
          where: {
            createdAt: { gte: startDate, lte: endDate },
          },
          include: { payment: true },
        });

        const allPosSales = await prisma.pOSSale.findMany({
          where: { createdAt: { gte: startDate, lte: endDate } },
          include: { payment: true },
        });

        const activeOrders = allOrders.filter(
          (o) => o.status !== 'CANCELLED' && o.status !== 'REJECTED'
        );

        const totalOnlineGmv = round2(
          activeOrders.reduce((sum, o) => sum + Number(o.total), 0)
        );
        const totalPosGmv = round2(
          allPosSales.reduce((sum, s) => sum + Number(s.total), 0)
        );
        const totalDiscounts = round2(
          activeOrders.reduce((s, o) => s + Number(o.discount), 0) +
            allPosSales.reduce((s, p) => s + Number(p.discount), 0)
        );
        const totalRefunds = round2(
          allOrders.reduce(
            (s, o) => s + (o.payment?.status === 'REFUNDED' ? Number(o.payment.amount) : 0),
            0
          )
        );
        const activeOrderRefunds = round2(
          activeOrders.reduce(
            (s, o) => s + (o.payment?.status === 'REFUNDED' ? Number(o.payment.amount) : 0),
            0
          )
        );

        const totalGmv = round2(totalOnlineGmv + totalPosGmv);
        const totalOrders = activeOrders.length + allPosSales.length;
        const platformCommission = Math.round(totalOnlineGmv * 0.15);
        const netPayouts = round2(totalGmv - platformCommission - activeOrderRefunds);

        const pharmacyPerformance = organizations.map((org) => {
          const orgOrders = activeOrders.filter((o) => o.organizationId === org.id);
          const orgPos = allPosSales.filter((s) => s.organizationId === org.id);
          const orgGmv = round2(
            orgOrders.reduce((sum, o) => sum + Number(o.total), 0) +
              orgPos.reduce((sum, s) => sum + Number(s.total), 0)
          );
          const commission = Math.round(
            orgOrders.reduce((sum, o) => sum + Number(o.total), 0) * 0.15
          );

          return {
            id: org.id,
            pharmacyName: org.name,
            branchCount: org.branches.length,
            totalOrders: orgOrders.length + orgPos.length,
            gmv: orgGmv,
            platformCommission: commission,
            netPayout: round2(orgGmv - commission),
          };
        });

        return {
          id: `rep_${period}`,
          period,
          dateRange: {
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString(),
          },
          generatedAt: new Date().toISOString(),
          summary: {
            period,
            totalGmv,
            onlineGmv: totalOnlineGmv,
            offlineGmv: totalPosGmv,
            totalDiscounts,
            totalRefunds,
            totalOrders,
            totalRevenue: platformCommission,
            platformCommissions: platformCommission,
            netPayouts,
          },
          pharmacyPerformance,
        };
      } catch (_e) {
        // Fallback
      }
    }

    const mult = period === 'ytd' ? 12 : period === '90d' ? 3 : 1;
    return {
      id: `rep_${period}`,
      period,
      dateRange: {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      },
      generatedAt: new Date().toISOString(),
      summary: {
        period,
        totalGmv: 1845000 * mult,
        onlineGmv: 720000 * mult,
        offlineGmv: 1125000 * mult,
        totalDiscounts: 28500 * mult,
        totalRefunds: 12400 * mult,
        totalOrders: 342 * mult,
        totalRevenue: 276750 * mult,
        platformCommissions: 276750 * mult,
        netPayouts: 1555850 * mult,
      },
      pharmacyPerformance: [
        {
          id: 'pharm_1',
          pharmacyName: 'Apothecary Healthcare',
          branchCount: 3,
          totalOrders: 198 * mult,
          gmv: 968000 * mult,
          platformCommission: 145200 * mult,
          netPayout: 822800 * mult,
        },
        {
          id: 'pharm_2',
          pharmacyName: 'MediCure Pharmacy',
          branchCount: 2,
          totalOrders: 88 * mult,
          gmv: 485000 * mult,
          platformCommission: 72750 * mult,
          netPayout: 412250 * mult,
        },
        {
          id: 'pharm_3',
          pharmacyName: 'Wellness Chemist Network',
          branchCount: 2,
          totalOrders: 56 * mult,
          gmv: 392000 * mult,
          platformCommission: 58800 * mult,
          netPayout: 333200 * mult,
        },
      ],
    };
  }

  /**
   * Export financial, inventory, and branch analytics in CSV, JSON, or PDF format.
   */
  async exportReportData(
    paramsOrPeriod: string | ReportQueryParams = '30d',
    format: 'csv' | 'json' | 'pdf' = 'csv',
    user: AuthenticatedUser
  ): Promise<string | Buffer> {
    const params: ReportQueryParams =
      typeof paramsOrPeriod === 'string' ? { period: paramsOrPeriod } : paramsOrPeriod;
    const report = await this.getPharmacyReport(params, user);

    if (format === 'json') {
      return JSON.stringify(report, null, 2);
    }

    if (format === 'pdf') {
      return generateAnalyticsPdfBuffer({
        title: 'Med Bazar — Pharmacy Business Analytics Report',
        subtitle: `Organization: ${report.organizationId} | Branch: ${report.branchId} | Period: ${report.period.toUpperCase()} (${report.dateRange.startDate.slice(0, 10)} to ${report.dateRange.endDate.slice(0, 10)})`,
        generatedAt: report.generatedAt,
        sections: [
          {
            heading: '1. Financial Summary (Server-Calculated)',
            lines: [
              `Gross Sales: INR ${report.financialSummary.grossSales.toFixed(2)}`,
              `Online Sales: INR ${report.financialSummary.onlineSales.toFixed(2)} | Offline POS Sales: INR ${report.financialSummary.offlineSales.toFixed(2)}`,
              `Discounts Granted: INR ${report.financialSummary.discounts.toFixed(2)} | Refunds Issued: INR ${report.financialSummary.refunds.toFixed(2)}`,
              `Net Revenue (Gross - Discounts - Refunds): INR ${report.financialSummary.netRevenue.toFixed(2)}`,
              `Estimated Gross Profit (COGS Cost Basis Only, ${report.financialSummary.costDataCoveragePct}% coverage): ${
                report.financialSummary.estimatedGrossProfit !== null
                  ? `INR ${report.financialSummary.estimatedGrossProfit.toFixed(2)} (${report.financialSummary.estimatedGrossMarginPct}%)`
                  : 'Insufficient batch purchase cost data'
              }`,
              `Actual Net Profit: Not available (operating expense ledger is not tracked in DB).`,
            ],
          },
          {
            heading: '2. Order & Fulfillment Summary',
            lines: [
              `Total Orders & POS Sales: ${report.salesSummary.totalOrders} | Completed: ${report.salesSummary.completedOrders} | Cancelled/Rejected: ${report.salesSummary.cancelledOrders}`,
              `Average Order Value: INR ${report.salesSummary.averageOrderValue}`,
            ],
          },
          {
            heading: '3. Inventory Valuation & Health',
            lines: [
              `Total SKUs: ${report.inventorySummary.totalSkus} | Total Units: ${report.inventorySummary.totalUnits}`,
              `Retail Inventory Value: INR ${report.inventorySummary.totalInventoryValue.toFixed(2)}`,
              `Low/Out-of-Stock Items: ${report.lowStockCount} | Expiring Batches (<90d): ${report.expiringBatchesCount}`,
            ],
          },
          {
            heading: '4. Top Selling Medicines',
            lines:
              report.topSellingMedicines.length > 0
                ? report.topSellingMedicines
                    .slice(0, 10)
                    .map(
                      (m: any, idx: number) =>
                        `${idx + 1}. ${m.name} — ${m.unitsSold} units (POS: ${m.posUnits}, Online: ${m.onlineUnits}) | Rev: INR ${Number(m.revenue).toFixed(2)}`
                    )
                : ['No medicine sales recorded in selected period.'],
          },
          {
            heading: '5. Branch Performance',
            lines:
              report.branchPerformance.length > 0
                ? report.branchPerformance.map(
                    (b: any) =>
                      `- ${b.branchName} (${b.city}): Sales INR ${b.totalSales.toFixed(2)} | Orders: ${b.orderCount} | Completed: ${b.completedOrders} | Cancelled: ${b.cancelledOrders}`
                  )
                : ['No branch activity recorded.'],
          },
        ],
      });
    }

    // CSV format
    const rows: string[] = [
      'Category,Metric,Value',
      `Metadata,Organization,${csvEscape(report.organizationId)}`,
      `Metadata,Branch,${csvEscape(report.branchId)}`,
      `Metadata,Period,${csvEscape(report.period)}`,
      `Metadata,Start Date,${csvEscape(report.dateRange.startDate)}`,
      `Metadata,End Date,${csvEscape(report.dateRange.endDate)}`,
      `Metadata,Generated At,${csvEscape(report.generatedAt)}`,
      `Sales,Total Sales (INR),${report.salesSummary.totalSales}`,
      `Financial,Gross Sales (INR),${report.financialSummary.grossSales}`,
      `Financial,Discounts (INR),${report.financialSummary.discounts}`,
      `Financial,Refunds (INR),${report.financialSummary.refunds}`,
      `Financial,Net Revenue (INR),${report.financialSummary.netRevenue}`,
      `Financial,Online Sales (INR),${report.financialSummary.onlineSales}`,
      `Financial,Offline POS Sales (INR),${report.financialSummary.offlineSales}`,
      `Financial,Estimated Gross Profit (INR),${report.financialSummary.estimatedGrossProfit ?? 'N/A'}`,
      `Financial,Actual Profit Available,${report.financialSummary.actualProfitAvailable}`,
      `Orders,Total Orders & POS,${report.salesSummary.totalOrders}`,
      `Orders,Completed Orders,${report.salesSummary.completedOrders}`,
      `Orders,Cancelled Orders,${report.salesSummary.cancelledOrders}`,
      `Orders,Average Order Value (INR),${report.salesSummary.averageOrderValue}`,
      `Inventory,Total Inventory Value (INR),${report.inventorySummary.totalInventoryValue}`,
      `Inventory,Low Stock Items,${report.lowStockCount}`,
      `Inventory,Expiring Batches (<90 Days),${report.expiringBatchesCount}`,
    ];

    for (const m of report.topSellingMedicines) {
      rows.push(
        `TopMedicine,${csvEscape(m.name)},${m.unitsSold} units / INR ${m.revenue}`
      );
    }
    for (const b of report.branchPerformance) {
      rows.push(
        `Branch,${csvEscape(b.branchName)},Sales INR ${b.totalSales} (${b.orderCount} orders)`
      );
    }

    return rows.join('\n');
  }
}

export const reportService = new ReportService();
