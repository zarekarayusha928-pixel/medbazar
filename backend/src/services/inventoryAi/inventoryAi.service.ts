import { prisma, isDbReachable, isTestInMemoryMode } from '../../config/prisma.js';
import { ApiError } from '../../utils/apiError.js';
import { AuthenticatedUser } from '../../types/index.js';
import { inventoryService } from '../inventory.service.js';
import { purchaseService } from '../purchase.service.js';
import { posService } from '../pos.service.js';
import { orderService } from '../order.service.js';
import { supplierService } from '../supplier.service.js';
import { branchService } from '../branch.service.js';
import {
  AI_SAFETY_DISCLAIMER,
  DEFAULT_LEAD_TIME_DAYS,
  MIN_ACTIVE_DAYS_FOR_FORECAST,
  MIN_TOTAL_UNITS_FOR_FORECAST,
  analyzeMedicineVelocity,
  buildSalesTrendSeries,
  classifyInventoryAlerts,
  computeDemandForecast,
  computeReorderSuggestion,
  computeSellableAndExpiredStock,
} from './forecastingEngine.js';
import {
  BranchComparisonReport,
  BranchImbalanceOpportunity,
  BranchSummaryMetrics,
  DemandForecastItem,
  DemandForecastReport,
  InventoryInsightsReport,
  InventoryItemInput,
  PendingPurchaseContext,
  ReorderSuggestion,
  ReorderSuggestionsReport,
  SalesObservation,
  SupplierLeadTimeProfile,
} from './types.js';

interface ReorderDecisionRecord {
  reorderId: string;
  organizationId: string;
  branchId: string;
  status: 'APPROVED' | 'DISMISSED';
  approvedById?: string;
  approvedByName?: string;
  approvedAt?: string;
  purchaseOrderId?: string;
  purchaseNumber?: string;
  approvedQuantity?: number;
  dismissedById?: string;
  dismissedAt?: string;
  dismissedReason?: string;
  snapshot?: ReorderSuggestion;
}

const ALLOWED_AI_ROLES = ['PLATFORM_ADMIN', 'PHARMACY_OWNER', 'BRANCH_MANAGER', 'PHARMACIST'];

/**
 * Generates deterministic multi-day baseline sales observations for offline/mock demo & analytics
 * when PostgreSQL is unavailable. Kept strictly separated by organizationId & branchId.
 */
function buildBaselineMockSales(now: Date = new Date()): SalesObservation[] {
  const obs: SalesObservation[] = [];
  const dayMs = 86400000;

  // 1. Apothecary Main Branch (pharm_1 / br_1) — 52 days span for seasonal + trend testing
  for (let d = 51; d >= 0; d--) {
    const date = new Date(now.getTime() - d * dayMs).toISOString();
    // Dolo 650 (med_1): fast-moving, rising recent demand (seasonal lift)
    const doloPos = d < 18 ? 6 + (d % 3) : 3 + (d % 2);
    const doloOnline = d < 18 ? 3 + (d % 2) : 1 + (d % 2);
    obs.push({
      date,
      organizationId: 'pharm_1',
      branchId: 'br_1',
      medicineId: 'med_1',
      medicineName: 'Dolo 650 Tablet',
      channel: 'POS',
      quantity: doloPos,
      revenue: doloPos * 32.5,
    });
    obs.push({
      date,
      organizationId: 'pharm_1',
      branchId: 'br_1',
      medicineId: 'med_1',
      medicineName: 'Dolo 650 Tablet',
      channel: 'ONLINE',
      quantity: doloOnline,
      revenue: doloOnline * 32.5,
    });

    // Augmentin 625 (med_2): steady antibiotic demand (every ~2 days)
    if (d % 2 === 0 && d < 36) {
      obs.push({
        date,
        organizationId: 'pharm_1',
        branchId: 'br_1',
        medicineId: 'med_2',
        medicineName: 'Augmentin 625 Duo',
        channel: 'POS',
        quantity: 2,
        revenue: 330,
      });
      if (d % 4 === 0) {
        obs.push({
          date,
          organizationId: 'pharm_1',
          branchId: 'br_1',
          medicineId: 'med_2',
          medicineName: 'Augmentin 625 Duo',
          channel: 'ONLINE',
          quantity: 1,
          revenue: 165,
        });
      }
    }

    // Metformin 500mg (med_3): chronic care fast-moving at br_1
    if (d < 30 && d % 2 === 1) {
      obs.push({
        date,
        organizationId: 'pharm_1',
        branchId: 'br_1',
        medicineId: 'med_3',
        medicineName: 'Glycomet 500 SR',
        channel: 'POS',
        quantity: 3,
        revenue: 138,
      });
    }
  }

  // Slow-moving item (med_6 Dettol): only 1 sale 26 days ago
  obs.push({
    date: new Date(now.getTime() - 26 * dayMs).toISOString(),
    organizationId: 'pharm_1',
    branchId: 'br_1',
    medicineId: 'med_6',
    medicineName: 'Dettol Antiseptic Liquid 250ml',
    channel: 'POS',
    quantity: 1,
    revenue: 115,
  });

  // New item with insufficient data (med_7 Sebamed): only 2 sales days, 3 units total (< 3 days & < 5 units)
  obs.push({
    date: new Date(now.getTime() - 6 * dayMs).toISOString(),
    organizationId: 'pharm_1',
    branchId: 'br_1',
    medicineId: 'med_7',
    medicineName: 'Sebamed Gentle Baby Wash 200ml',
    channel: 'ONLINE',
    quantity: 2,
    revenue: 680,
  });
  obs.push({
    date: new Date(now.getTime() - 2 * dayMs).toISOString(),
    organizationId: 'pharm_1',
    branchId: 'br_1',
    medicineId: 'med_7',
    medicineName: 'Sebamed Gentle Baby Wash 200ml',
    channel: 'POS',
    quantity: 1,
    revenue: 340,
  });

  // 2. Apothecary Baner Branch (pharm_1 / br_2) — owner's second branch
  for (let d = 28; d >= 0; d -= 2) {
    const date = new Date(now.getTime() - d * dayMs).toISOString();
    obs.push({
      date,
      organizationId: 'pharm_1',
      branchId: 'br_2',
      medicineId: 'med_1',
      medicineName: 'Dolo 650 Tablet',
      channel: 'POS',
      quantity: 4,
      revenue: 130,
    });
    if (d % 4 === 0) {
      obs.push({
        date,
        organizationId: 'pharm_1',
        branchId: 'br_2',
        medicineId: 'med_2',
        medicineName: 'Augmentin 625 Duo',
        channel: 'ONLINE',
        quantity: 2,
        revenue: 330,
      });
    }
  }

  // 3. MediCure Pharmacy (pharm_2 / br_3) — strictly isolated tenant
  for (let d = 20; d >= 0; d -= 2) {
    const date = new Date(now.getTime() - d * dayMs).toISOString();
    obs.push({
      date,
      organizationId: 'pharm_2',
      branchId: 'br_3',
      medicineId: 'med_1',
      medicineName: 'Dolo 650 Tablet',
      channel: 'POS',
      quantity: 5,
      revenue: 162.5,
    });
  }

  return obs;
}

function buildSupplementalMockInventory(now: Date = new Date()): InventoryItemInput[] {
  const dayMs = 86400000;
  return [
    {
      id: 'inv_mock_m3_b1',
      organizationId: 'pharm_1',
      branchId: 'br_1',
      branchName: 'Kothrud Main Branch',
      medicineId: 'med_3',
      medicineName: 'Glycomet 500 SR',
      genericName: 'Metformin Hydrochloride',
      dosageForm: 'TABLET',
      strength: '500mg',
      categoryName: 'Diabetes Care',
      quantity: 0, // Out of stock!
      reorderLevel: 25,
      sellingPrice: 46,
      mrp: 52,
      status: 'OUT_OF_STOCK',
      batches: [
        {
          id: 'bat_m3_exp',
          batchNumber: 'GLY-2025-OLD',
          expiryDate: new Date(now.getTime() - 12 * dayMs).toISOString(), // Expired batch!
          quantity: 10,
          purchasePrice: 31,
        },
      ],
    },
    {
      id: 'inv_mock_m6_b1',
      organizationId: 'pharm_1',
      branchId: 'br_1',
      branchName: 'Kothrud Main Branch',
      medicineId: 'med_6',
      medicineName: 'Dettol Antiseptic Liquid 250ml',
      genericName: 'Chloroxylenol Solution',
      dosageForm: 'OTHER',
      strength: '250ml',
      categoryName: 'Personal Care',
      quantity: 48,
      reorderLevel: 10,
      sellingPrice: 115,
      mrp: 125,
      status: 'IN_STOCK',
      batches: [
        {
          id: 'bat_m6_1',
          batchNumber: 'DET-2026-04',
          expiryDate: new Date(now.getTime() + 72 * dayMs).toISOString(), // Near expiry (< 90d)
          quantity: 48,
          purchasePrice: 82,
        },
      ],
    },
    {
      id: 'inv_mock_m7_b1',
      organizationId: 'pharm_1',
      branchId: 'br_1',
      branchName: 'Kothrud Main Branch',
      medicineId: 'med_7',
      medicineName: 'Sebamed Gentle Baby Wash 200ml',
      genericName: 'pH 5.5 Gentle Syndet',
      dosageForm: 'OTHER',
      strength: '200ml',
      categoryName: 'Baby Care',
      quantity: 6, // Low stock + insufficient sales history
      reorderLevel: 10,
      sellingPrice: 340,
      mrp: 380,
      status: 'LOW_STOCK',
      batches: [
        {
          id: 'bat_m7_1',
          batchNumber: 'SEB-2026-11',
          expiryDate: new Date(now.getTime() + 260 * dayMs).toISOString(),
          quantity: 6,
          purchasePrice: 245,
        },
      ],
    },
    // Branch 2 (Apothecary Baner)
    {
      id: 'inv_mock_m1_b2',
      organizationId: 'pharm_1',
      branchId: 'br_2',
      branchName: 'Baner Express Branch',
      medicineId: 'med_1',
      medicineName: 'Dolo 650 Tablet',
      genericName: 'Paracetamol',
      dosageForm: 'TABLET',
      strength: '650mg',
      categoryName: 'Pain Relief',
      quantity: 18, // Low stock at br_2
      reorderLevel: 25,
      sellingPrice: 32.5,
      mrp: 35,
      status: 'LOW_STOCK',
      batches: [
        {
          id: 'bat_m1_b2',
          batchNumber: 'DL-BNR-01',
          expiryDate: new Date(now.getTime() + 210 * dayMs).toISOString(),
          quantity: 18,
          purchasePrice: 22,
        },
      ],
    },
    {
      id: 'inv_mock_m2_b2',
      organizationId: 'pharm_1',
      branchId: 'br_2',
      branchName: 'Baner Express Branch',
      medicineId: 'med_2',
      medicineName: 'Augmentin 625 Duo',
      genericName: 'Amoxicillin + Clavulanic Acid',
      dosageForm: 'TABLET',
      strength: '625mg',
      categoryName: 'Antibiotics',
      quantity: 75, // Surplus at br_2 while br_1 is low!
      reorderLevel: 15,
      sellingPrice: 165,
      mrp: 180,
      status: 'IN_STOCK',
      batches: [
        {
          id: 'bat_m2_b2',
          batchNumber: 'AUG-BNR-02',
          expiryDate: new Date(now.getTime() + 190 * dayMs).toISOString(),
          quantity: 75,
          purchasePrice: 124,
        },
      ],
    },
    // Tenant 2 (pharm_2 / br_3) — strictly isolated
    {
      id: 'inv_mock_m1_b3',
      organizationId: 'pharm_2',
      branchId: 'br_3',
      branchName: 'MediCure Kothrud Branch',
      medicineId: 'med_1',
      medicineName: 'Dolo 650 Tablet',
      genericName: 'Paracetamol',
      dosageForm: 'TABLET',
      strength: '650mg',
      categoryName: 'Pain Relief',
      quantity: 9,
      reorderLevel: 20,
      sellingPrice: 31.5,
      mrp: 35,
      status: 'LOW_STOCK',
      batches: [
        {
          id: 'bat_m1_b3',
          batchNumber: 'MC-DOLO-99',
          expiryDate: new Date(now.getTime() + 150 * dayMs).toISOString(),
          quantity: 9,
          purchasePrice: 21,
        },
      ],
    },
  ];
}

export class InventoryAiService {
  private reorderDecisions = new Map<string, ReorderDecisionRecord>();
  private customTestSales: SalesObservation[] | null = null;
  private customTestInventory: InventoryItemInput[] | null = null;
  private customSupplierLeadTimes = new Map<string, number>();

  /**
   * Resets in-memory Phase 15 test overrides and reorder approval decisions.
   */
  resetForTesting(): void {
    this.reorderDecisions.clear();
    this.customTestSales = null;
    this.customTestInventory = null;
    this.customSupplierLeadTimes.clear();
  }

  /**
   * Allows automated tests to inject deterministic historical sales and inventory scenarios.
   */
  setTestScenario(scenario: {
    sales?: SalesObservation[];
    inventory?: InventoryItemInput[];
    supplierLeadTimes?: Record<string, number>;
  }): void {
    if (scenario.sales) this.customTestSales = [...scenario.sales];
    if (scenario.inventory) this.customTestInventory = [...scenario.inventory];
    if (scenario.supplierLeadTimes) {
      Object.entries(scenario.supplierLeadTimes).forEach(([k, v]) =>
        this.customSupplierLeadTimes.set(k, v)
      );
    }
  }

  private assertAuthorizedRole(user: AuthenticatedUser): void {
    if (!user || !ALLOWED_AI_ROLES.includes(user.role)) {
      throw ApiError.forbidden(
        `Forbidden: Role '${user?.role || 'UNKNOWN'}' is not authorized to access inventory analytics or reorder approvals.`
      );
    }
  }

  /**
   * Resolves and strictly enforces multi-tenant organization and branch access.
   */
  private async resolveScope(
    params: { organizationId?: string; branchId?: string },
    user: AuthenticatedUser
  ): Promise<{ organizationId: string; branchId?: string; branches: Array<{ id: string; name: string; city: string; organizationId: string }> }> {
    this.assertAuthorizedRole(user);

    let organizationId = params.organizationId;
    let branchId = params.branchId && params.branchId !== 'ALL' ? params.branchId : undefined;

    if (user.role !== 'PLATFORM_ADMIN') {
      if (organizationId && organizationId !== user.organizationId) {
        throw ApiError.forbidden(
          'Tenant Access Violation: You cannot access inventory analytics for another pharmacy organization.'
        );
      }
      if (!user.organizationId) {
        throw ApiError.forbidden('Organization membership is required to access pharmacy inventory analytics.');
      }
      organizationId = user.organizationId;

      // Branch-level staff (BRANCH_MANAGER, PHARMACIST) are restricted to their assigned branch
      if (user.role !== 'PHARMACY_OWNER') {
        if (branchId && user.branchId && branchId !== user.branchId) {
          throw ApiError.forbidden(
            'Branch Access Violation: You do not have permission to access analytics for another branch.'
          );
        }
        branchId = user.branchId || branchId;
      }
    } else {
      organizationId = organizationId || user.organizationId || 'pharm_1';
    }

    const branches = await this.loadOrgBranches(organizationId);

    // Verify requested branch belongs to this organization (never cross-tenant)
    if (branchId) {
      const owned = branches.find((b) => b.id === branchId);
      if (!owned) {
        throw ApiError.forbidden(
          `Branch Access Violation: Branch '${branchId}' does not belong to organization '${organizationId}'.`
        );
      }
    }

    return { organizationId, branchId, branches };
  }

  private async loadOrgBranches(
    organizationId: string
  ): Promise<Array<{ id: string; name: string; city: string; organizationId: string }>> {
    if (await isDbReachable()) {
      try {
        return await prisma.branch.findMany({
          where: { organizationId },
          select: { id: true, name: true, city: true, organizationId: true },
        });
      } catch (err: any) {
        if (!isTestInMemoryMode()) {
          throw err;
        }
      }
    }

    const mockBranches = await branchService.getBranches(organizationId);
    const list = mockBranches.map((b: any) => ({
      id: b.id,
      name: b.name,
      city: b.city || 'Pune',
      organizationId: b.organizationId,
    }));

    // Include pharm_2 branch in mock mode for cross-tenant isolation testing
    if (organizationId === 'pharm_2' && !list.some((b: any) => b.id === 'br_3')) {
      list.push({
        id: 'br_3',
        name: 'MediCure Kothrud Branch',
        city: 'Pune',
        organizationId: 'pharm_2',
      });
    }

    return list;
  }

  /**
   * Loads normalized inventory, sales, pending POs, and supplier lead-time data
   * strictly scoped to the resolved organizationId (and optional branchId).
   */
  private async loadAnalyticsDataset(
    organizationId: string,
    branchId: string | undefined,
    branches: Array<{ id: string; name: string; city: string; organizationId: string }>,
    lookbackDays: number
  ): Promise<{
    inventory: InventoryItemInput[];
    sales: SalesObservation[];
    pendingPurchases: PendingPurchaseContext[];
    suppliersByMedicine: Map<string, SupplierLeadTimeProfile>;
    defaultSupplier: SupplierLeadTimeProfile | null;
    decisions: Map<string, ReorderDecisionRecord>;
  }> {
    const now = new Date();
    const cutoff = new Date(now.getTime() - lookbackDays * 86400000);
    const branchNameMap = new Map(branches.map((b) => [b.id, b.name]));

    if (await isDbReachable()) {
      try {
        const invWhere: any = { organizationId };
        if (branchId) invWhere.branchId = branchId;

        const [dbInv, dbOrders, dbPosSales, dbPOs, dbSuppliers, dbAuditLogs] = await Promise.all([
          prisma.inventory.findMany({
            where: invWhere,
            include: {
              medicine: { include: { category: true } },
              batches: true,
              branch: { select: { id: true, name: true } },
            },
          }),
          prisma.order.findMany({
            where: {
              organizationId,
              ...(branchId ? { branchId } : {}),
              status: { notIn: ['CANCELLED', 'REJECTED'] },
              createdAt: { gte: cutoff },
            },
            include: { items: true },
          }),
          prisma.pOSSale.findMany({
            where: {
              organizationId,
              ...(branchId ? { branchId } : {}),
              createdAt: { gte: cutoff },
            },
            include: { items: true },
          }),
          prisma.purchaseOrder.findMany({
            where: {
              organizationId,
              ...(branchId ? { branchId } : {}),
            },
            include: { items: true, supplier: true },
            orderBy: { purchaseDate: 'desc' },
          }),
          prisma.supplier.findMany({
            where: { organizationId },
            orderBy: { name: 'asc' },
          }),
          prisma.auditLog.findMany({
            where: {
              organizationId,
              action: { in: ['AI_REORDER_APPROVED', 'AI_REORDER_DISMISSED'] },
            },
            orderBy: { createdAt: 'desc' },
            take: 250,
          }),
        ]);

        const inventory: InventoryItemInput[] = dbInv.map((row) => ({
          id: row.id,
          organizationId: row.organizationId,
          branchId: row.branchId,
          branchName: row.branch?.name || branchNameMap.get(row.branchId) || row.branchId,
          medicineId: row.medicineId,
          medicineName: row.medicine.name,
          genericName: row.medicine.genericName,
          dosageForm: row.medicine.dosageForm,
          strength: row.medicine.strength,
          categoryName: row.medicine.category?.name,
          quantity: row.quantity,
          reorderLevel: row.reorderLevel,
          sellingPrice: Number(row.sellingPrice),
          mrp: Number(row.mrp),
          status: row.status,
          batches: row.batches.map((b) => ({
            id: b.id,
            batchNumber: b.batchNumber,
            expiryDate: b.expiryDate,
            quantity: b.quantity,
            purchasePrice: Number(b.purchasePrice),
          })),
        }));

        const sales: SalesObservation[] = [];
        for (const ord of dbOrders) {
          for (const item of ord.items) {
            sales.push({
              date: ord.createdAt.toISOString(),
              organizationId: ord.organizationId,
              branchId: ord.branchId,
              medicineId: item.medicineId,
              medicineName: item.medicineName,
              channel: 'ONLINE',
              quantity: item.quantity,
              revenue: Number(item.total),
            });
          }
        }
        for (const sale of dbPosSales) {
          for (const item of sale.items) {
            sales.push({
              date: sale.createdAt.toISOString(),
              organizationId: sale.organizationId,
              branchId: sale.branchId,
              medicineId: item.medicineId,
              medicineName: item.medicineName,
              channel: 'POS',
              quantity: item.quantity,
              revenue: Number(item.total),
            });
          }
        }

        const pendingPurchases: PendingPurchaseContext[] = [];
        const suppliersByMedicine = new Map<string, SupplierLeadTimeProfile>();

        for (const po of dbPOs) {
          if (po.status === 'PENDING') {
            for (const item of po.items) {
              pendingPurchases.push({
                purchaseOrderId: po.id,
                purchaseNumber: po.purchaseNumber,
                branchId: po.branchId,
                organizationId: po.organizationId,
                medicineId: item.medicineId,
                quantity: item.quantity,
                unitPrice: Number(item.unitPrice),
                supplierId: po.supplierId || undefined,
                supplierName: po.supplierName,
                purchaseDate: po.purchaseDate.toISOString(),
              });
            }
          }
          // Derive preferred supplier & lead time from historical POs
          const observedLeadDays =
            po.status === 'RECEIVED' && po.updatedAt > po.purchaseDate
              ? Math.max(
                  1,
                  Math.min(
                    21,
                    Math.round((po.updatedAt.getTime() - po.purchaseDate.getTime()) / 86400000)
                  )
                )
              : DEFAULT_LEAD_TIME_DAYS;

          for (const item of po.items) {
            if (!suppliersByMedicine.has(item.medicineId)) {
              suppliersByMedicine.set(item.medicineId, {
                supplierId: po.supplierId || undefined,
                supplierName: po.supplierName,
                leadTimeDays:
                  this.customSupplierLeadTimes.get(po.supplierId || po.supplierName) ??
                  observedLeadDays,
                avgUnitCost: Number(item.unitPrice),
                source: po.status === 'RECEIVED' ? 'HISTORICAL_PO' : 'DEFAULT_ESTIMATE',
              });
            }
          }
        }

        const defaultSupplier: SupplierLeadTimeProfile | null =
          dbSuppliers.length > 0
            ? {
                supplierId: dbSuppliers[0].id,
                supplierName: dbSuppliers[0].name,
                leadTimeDays:
                  this.customSupplierLeadTimes.get(dbSuppliers[0].id) ?? DEFAULT_LEAD_TIME_DAYS,
                source: 'DEFAULT_ESTIMATE',
              }
            : null;

        const decisions = new Map<string, ReorderDecisionRecord>();
        for (const log of dbAuditLogs) {
          if (!log.entityId || decisions.has(log.entityId)) continue;
          const details = (log.details as any) || {};
          decisions.set(log.entityId, {
            reorderId: log.entityId,
            organizationId,
            branchId: log.branchId || details.branchId || '',
            status: log.action === 'AI_REORDER_APPROVED' ? 'APPROVED' : 'DISMISSED',
            approvedById: details.approvedById || log.userId || undefined,
            approvedByName: details.approvedByName,
            approvedAt: details.approvedAt || log.createdAt.toISOString(),
            purchaseOrderId: details.purchaseOrderId,
            purchaseNumber: details.purchaseNumber,
            approvedQuantity: details.approvedQuantity,
            dismissedById: details.dismissedById,
            dismissedAt: details.dismissedAt,
            dismissedReason: details.dismissedReason,
            snapshot: details.snapshot,
          });
        }

        return {
          inventory,
          sales,
          pendingPurchases,
          suppliersByMedicine,
          defaultSupplier,
          decisions,
        };
      } catch (_err) {
        // Fallback to offline mock dataset below
      }
    }

    // ====================================================
    // Synchronized Offline / Test Dataset (Strict Tenant Isolation)
    // ====================================================
    const liveInv = await inventoryService.getInventory({ organizationId });
    const normalizedLiveInv: InventoryItemInput[] = liveInv.map((row: any) => ({
      id: row.id,
      organizationId: row.organizationId,
      branchId: row.branchId,
      branchName: branchNameMap.get(row.branchId) || row.branchName || row.branchId,
      medicineId: row.medicineId,
      medicineName: row.medicine?.name || row.medicineName || row.medicineId,
      genericName: row.medicine?.genericName || row.genericName || 'Generic',
      dosageForm: row.medicine?.dosageForm || 'TABLET',
      strength: row.medicine?.strength || '',
      categoryName: row.medicine?.category?.name,
      quantity: Number(row.quantity ?? 0),
      reorderLevel: Number(row.reorderLevel ?? 10),
      sellingPrice: Number(row.sellingPrice ?? 0),
      mrp: Number(row.mrp ?? 0),
      status: row.status,
      batches: (row.batches || []).map((b: any) => ({
        id: b.id,
        batchNumber: b.batchNumber,
        expiryDate: b.expiryDate,
        quantity: Number(b.quantity ?? 0),
        purchasePrice: Number(b.purchasePrice ?? 0),
      })),
    }));

    let mergedInventory: InventoryItemInput[];
    if (this.customTestInventory) {
      mergedInventory = this.customTestInventory.filter((i) => i.organizationId === organizationId);
    } else {
      const supplemental = buildSupplementalMockInventory(now).filter(
        (s) => s.organizationId === organizationId
      );
      const liveKeySet = new Set(normalizedLiveInv.map((i) => `${i.branchId}::${i.medicineId}`));
      mergedInventory = [
        ...normalizedLiveInv,
        ...supplemental.filter((s) => !liveKeySet.has(`${s.branchId}::${s.medicineId}`)),
      ];
    }

    if (branchId) {
      mergedInventory = mergedInventory.filter((i) => i.branchId === branchId);
    }

    // Sales: merge baseline mock observations + live POS sales + live online orders
    const adminSystemUser: AuthenticatedUser = {
      id: 'system_ai',
      name: 'Inventory AI System',
      email: 'ai@medbazar.com',
      role: 'PLATFORM_ADMIN',
      status: 'ACTIVE',
    };
    const [liveOrders, livePosSales, allPOs, orgSuppliers] = await Promise.all([
      orderService.getOrders({ organizationId, branchId }, adminSystemUser),
      posService.getSales({ organizationId, branchId }, adminSystemUser),
      purchaseService.getPurchaseOrders({ organizationId, branchId }),
      supplierService.getSuppliers(organizationId),
    ]);

    const baselineSales = this.customTestSales
      ? [...this.customTestSales]
      : buildBaselineMockSales(now);

    const sales: SalesObservation[] = baselineSales.filter(
      (s) => s.organizationId === organizationId && (!branchId || s.branchId === branchId)
    );

    for (const ord of liveOrders as any[]) {
      if (ord.status === 'CANCELLED' || ord.status === 'REJECTED') continue;
      if (ord.organizationId !== organizationId) continue;
      if (branchId && ord.branchId !== branchId) continue;
      for (const item of ord.items || []) {
        sales.push({
          date: ord.createdAt || now.toISOString(),
          organizationId: ord.organizationId,
          branchId: ord.branchId,
          medicineId: item.medicineId,
          medicineName: item.medicineName,
          channel: 'ONLINE',
          quantity: Number(item.quantity),
          revenue: Number(item.total),
        });
      }
    }

    for (const sale of livePosSales as any[]) {
      if (sale.organizationId !== organizationId) continue;
      if (branchId && sale.branchId !== branchId) continue;
      for (const item of sale.items || []) {
        sales.push({
          date: sale.createdAt || now.toISOString(),
          organizationId: sale.organizationId,
          branchId: sale.branchId,
          medicineId: item.medicineId,
          medicineName: item.medicineName,
          channel: 'POS',
          quantity: Number(item.quantity),
          revenue: Number(item.total),
        });
      }
    }

    const pendingPurchases: PendingPurchaseContext[] = [];
    const suppliersByMedicine = new Map<string, SupplierLeadTimeProfile>();

    for (const po of allPOs as any[]) {
      if (po.organizationId !== organizationId) continue;
      if (branchId && po.branchId !== branchId) continue;
      if (po.status === 'PENDING') {
        for (const item of po.items || []) {
          pendingPurchases.push({
            purchaseOrderId: po.id,
            purchaseNumber: po.purchaseNumber,
            branchId: po.branchId,
            organizationId: po.organizationId,
            medicineId: item.medicineId,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
            supplierId: po.supplierId,
            supplierName: po.supplierName,
            purchaseDate: po.purchaseDate,
          });
        }
      }

      for (const item of po.items || []) {
        if (!suppliersByMedicine.has(item.medicineId)) {
          const leadDays =
            this.customSupplierLeadTimes.get(po.supplierId || po.supplierName) ??
            (po.supplierId === 'sup_1' ? 3 : po.supplierId === 'sup_2' ? 5 : DEFAULT_LEAD_TIME_DAYS);
          suppliersByMedicine.set(item.medicineId, {
            supplierId: po.supplierId,
            supplierName: po.supplierName,
            leadTimeDays: leadDays,
            avgUnitCost: Number(item.unitPrice),
            source: po.supplierId ? 'SUPPLIER_CONFIG' : 'DEFAULT_ESTIMATE',
          });
        }
      }
    }

    const defaultSupplier: SupplierLeadTimeProfile | null =
      orgSuppliers.length > 0
        ? {
            supplierId: orgSuppliers[0].id,
            supplierName: orgSuppliers[0].name,
            leadTimeDays:
              this.customSupplierLeadTimes.get(orgSuppliers[0].id) ?? DEFAULT_LEAD_TIME_DAYS,
            source: 'SUPPLIER_CONFIG',
          }
        : null;

    return {
      inventory: mergedInventory,
      sales,
      pendingPurchases,
      suppliersByMedicine,
      defaultSupplier,
      decisions: this.reorderDecisions,
    };
  }

  /**
   * 1. Inventory Insights: Low-stock, out-of-stock, near-expiry, expired, fast/slow movers, and actual sales trends.
   */
  async getInventoryInsights(
    params: {
      organizationId?: string;
      branchId?: string;
      lookbackDays?: number;
      expiryWarningDays?: number;
    },
    user: AuthenticatedUser
  ): Promise<InventoryInsightsReport> {
    const lookbackDays = Math.max(7, Math.min(180, params.lookbackDays || 30));
    const expiryWarningDays = Math.max(7, Math.min(365, params.expiryWarningDays || 90));
    const scope = await this.resolveScope(params, user);
    const dataset = await this.loadAnalyticsDataset(
      scope.organizationId,
      scope.branchId,
      scope.branches,
      lookbackDays
    );

    const alerts = classifyInventoryAlerts(dataset.inventory, expiryWarningDays);
    const velocity = analyzeMedicineVelocity(dataset.inventory, dataset.sales, lookbackDays);
    const trend = buildSalesTrendSeries(dataset.sales, lookbackDays);

    return {
      generatedAt: new Date().toISOString(),
      organizationId: scope.organizationId,
      branchId: scope.branchId || 'ALL',
      lookbackDays,
      expiryWarningDays,
      summary: {
        totalSkus: dataset.inventory.length,
        totalSellableUnits: alerts.totalSellableUnits,
        totalExpiredUnitsExcluded: alerts.totalExpiredUnitsExcluded,
        lowStockCount: alerts.lowStockAlerts.length,
        outOfStockCount: alerts.outOfStockAlerts.length,
        nearExpiryCount: alerts.nearExpiryBatches.length,
        expiredBatchCount: alerts.expiredBatches.length,
        fastMovingCount: velocity.fastMovingMedicines.length,
        slowMovingCount: velocity.slowMovingMedicines.length,
      },
      lowStockAlerts: alerts.lowStockAlerts,
      outOfStockAlerts: alerts.outOfStockAlerts,
      nearExpiryBatches: alerts.nearExpiryBatches,
      expiredBatches: alerts.expiredBatches,
      fastMovingMedicines: velocity.fastMovingMedicines,
      slowMovingMedicines: velocity.slowMovingMedicines,
      salesTrend: {
        periodDays: lookbackDays,
        dataType: 'ACTUAL_HISTORICAL',
        isEstimate: false,
        series: trend.series,
        totals: trend.totals,
      },
      aiSafety: {
        disclaimer: AI_SAFETY_DISCLAIMER,
        dataCoverageNote: `Insights derived from ${dataset.inventory.length} SKU(s) and ${trend.totals.totalUnits} actual historical units sold (Online: ${trend.totals.onlineUnits}, POS: ${trend.totals.offlinePosUnits}) over the last ${lookbackDays} days.`,
      },
    };
  }

  /**
   * 2. Demand Forecasting: Estimates future demand per medicine/branch while separating actual vs estimated data.
   */
  async getDemandForecast(
    params: {
      organizationId?: string;
      branchId?: string;
      medicineId?: string;
      horizonDays?: number;
      lookbackDays?: number;
    },
    user: AuthenticatedUser
  ): Promise<DemandForecastReport> {
    const horizonDays = Math.max(7, Math.min(90, params.horizonDays || 30));
    const lookbackDays = Math.max(14, Math.min(180, params.lookbackDays || 60));
    const scope = await this.resolveScope(params, user);
    const dataset = await this.loadAnalyticsDataset(
      scope.organizationId,
      scope.branchId,
      scope.branches,
      lookbackDays
    );

    const targetInventory = params.medicineId
      ? dataset.inventory.filter((i) => i.medicineId === params.medicineId)
      : dataset.inventory;

    const forecasts: DemandForecastItem[] = targetInventory.map((item) => {
      const supplier =
        dataset.suppliersByMedicine.get(item.medicineId) || dataset.defaultSupplier;
      return computeDemandForecast({
        item,
        sales: dataset.sales,
        pendingPurchases: dataset.pendingPurchases,
        preferredSupplier: supplier,
        horizonDays,
        lookbackDays,
      });
    });

    // Sort by estimated daily demand descending, placing insufficient-data items cleanly after forecastable ones
    forecasts.sort((a, b) => {
      if (a.prediction.hasSufficientData !== b.prediction.hasSufficientData) {
        return a.prediction.hasSufficientData ? -1 : 1;
      }
      return (b.prediction.estimatedDailyDemand ?? 0) - (a.prediction.estimatedDailyDemand ?? 0);
    });

    const forecastable = forecasts.filter((f) => f.prediction.hasSufficientData);
    const totalEstimatedHorizonUnits = forecastable.reduce(
      (sum, f) => sum + (f.prediction.estimatedHorizonDemand || 0),
      0
    );

    // Build aggregate historical vs forecast comparison series for charts
    const filteredSales = params.medicineId
      ? dataset.sales.filter((s) => s.medicineId === params.medicineId)
      : dataset.sales;
    const historicalTrend = buildSalesTrendSeries(filteredSales, Math.min(30, lookbackDays));

    const forecastSeriesMap = new Map<
      string,
      { date: string; label: string; estimatedUnits: number; lowerBound: number; upperBound: number }
    >();
    for (const f of forecastable) {
      for (const pt of f.prediction.forecastSeries) {
        const cur = forecastSeriesMap.get(pt.date) || {
          date: pt.date,
          label: pt.label,
          estimatedUnits: 0,
          lowerBound: 0,
          upperBound: 0,
        };
        cur.estimatedUnits = Math.round((cur.estimatedUnits + pt.estimatedUnits) * 100) / 100;
        cur.lowerBound = Math.round((cur.lowerBound + pt.lowerBound) * 100) / 100;
        cur.upperBound = Math.round((cur.upperBound + pt.upperBound) * 100) / 100;
        forecastSeriesMap.set(pt.date, cur);
      }
    }

    return {
      generatedAt: new Date().toISOString(),
      organizationId: scope.organizationId,
      branchId: scope.branchId || 'ALL',
      horizonDays,
      lookbackDays,
      summary: {
        totalEvaluatedSkus: forecasts.length,
        forecastableSkus: forecastable.length,
        insufficientDataSkus: forecasts.length - forecastable.length,
        totalEstimatedHorizonUnits,
      },
      forecasts,
      aggregateComparison: {
        historicalSeries: historicalTrend.series,
        forecastSeries: Array.from(forecastSeriesMap.values()).map((pt) => ({
          ...pt,
          dataType: 'AI_ESTIMATE' as const,
          isEstimate: true as const,
        })),
      },
      aiSafety: {
        disclaimer: AI_SAFETY_DISCLAIMER,
        minimumDataRule: `AI predictions require at least ${MIN_ACTIVE_DAYS_FOR_FORECAST} active sales days and ${MIN_TOTAL_UNITS_FOR_FORECAST} units sold. Items below this threshold are explicitly marked INSUFFICIENT_DATA.`,
      },
    };
  }

  /**
   * 3. Smart Reorder Suggestions: Recommends quantities without auto-placing purchase orders.
   */
  async getReorderSuggestions(
    params: {
      organizationId?: string;
      branchId?: string;
      status?: 'ALL' | 'PENDING_APPROVAL' | 'APPROVED' | 'DISMISSED';
      coverageDays?: number;
    },
    user: AuthenticatedUser
  ): Promise<ReorderSuggestionsReport> {
    const coverageDays = Math.max(7, Math.min(60, params.coverageDays || 14));
    const scope = await this.resolveScope(params, user);
    const dataset = await this.loadAnalyticsDataset(
      scope.organizationId,
      scope.branchId,
      scope.branches,
      60
    );

    const suggestions: ReorderSuggestion[] = [];

    for (const item of dataset.inventory) {
      const supplier =
        dataset.suppliersByMedicine.get(item.medicineId) || dataset.defaultSupplier;
      const forecast = computeDemandForecast({
        item,
        sales: dataset.sales,
        pendingPurchases: dataset.pendingPurchases,
        preferredSupplier: supplier,
        horizonDays: 30,
        lookbackDays: 60,
      });

      const suggestion = computeReorderSuggestion(forecast, item, coverageDays);
      if (!suggestion) continue;

      const decision = dataset.decisions.get(suggestion.id);
      if (decision) {
        suggestion.status = decision.status;
        suggestion.approvedById = decision.approvedById;
        suggestion.approvedByName = decision.approvedByName;
        suggestion.approvedAt = decision.approvedAt;
        suggestion.purchaseOrderId = decision.purchaseOrderId;
        suggestion.purchaseNumber = decision.purchaseNumber;
        if (decision.approvedQuantity) {
          suggestion.suggestedQuantity = decision.approvedQuantity;
        }
        suggestion.dismissedById = decision.dismissedById;
        suggestion.dismissedAt = decision.dismissedAt;
        suggestion.dismissedReason = decision.dismissedReason;
      }

      suggestions.push(suggestion);
    }

    // Preserve recently approved/dismissed reorder decisions even after the created PENDING PO
    // raises effectiveStockPosition above the reorder threshold
    const emittedIds = new Set(suggestions.map((s) => s.id));
    for (const decision of dataset.decisions.values()) {
      if (emittedIds.has(decision.reorderId)) continue;
      if (decision.organizationId !== scope.organizationId) continue;
      if (scope.branchId && decision.branchId !== scope.branchId) continue;
      if (decision.snapshot) {
        suggestions.push({
          ...decision.snapshot,
          status: decision.status,
          approvedById: decision.approvedById,
          approvedByName: decision.approvedByName,
          approvedAt: decision.approvedAt,
          purchaseOrderId: decision.purchaseOrderId,
          purchaseNumber: decision.purchaseNumber,
          suggestedQuantity: decision.approvedQuantity || decision.snapshot.suggestedQuantity,
          dismissedById: decision.dismissedById,
          dismissedAt: decision.dismissedAt,
          dismissedReason: decision.dismissedReason,
        });
      }
    }

    const urgencyWeight: Record<string, number> = {
      CRITICAL: 4,
      HIGH: 3,
      MEDIUM: 2,
      LOW: 1,
    };
    suggestions.sort((a, b) => {
      if (a.status !== b.status) {
        if (a.status === 'PENDING_APPROVAL') return -1;
        if (b.status === 'PENDING_APPROVAL') return 1;
      }
      return (urgencyWeight[b.urgency] || 0) - (urgencyWeight[a.urgency] || 0);
    });

    const statusFilter = params.status || 'ALL';
    const filtered =
      statusFilter === 'ALL' ? suggestions : suggestions.filter((s) => s.status === statusFilter);

    const pendingList = suggestions.filter((s) => s.status === 'PENDING_APPROVAL');

    return {
      generatedAt: new Date().toISOString(),
      organizationId: scope.organizationId,
      branchId: scope.branchId || 'ALL',
      autoOrderPlaced: false,
      approvalPolicy: 'AUTHORIZED_STAFF_APPROVAL_REQUIRED',
      summary: {
        pendingApprovalCount: pendingList.length,
        criticalCount: pendingList.filter((s) => s.urgency === 'CRITICAL').length,
        highCount: pendingList.filter((s) => s.urgency === 'HIGH').length,
        approvedCount: suggestions.filter((s) => s.status === 'APPROVED').length,
        dismissedCount: suggestions.filter((s) => s.status === 'DISMISSED').length,
        totalEstimatedCost:
          Math.round(pendingList.reduce((sum, s) => sum + s.estimatedTotalCost, 0) * 100) / 100,
      },
      suggestions: filtered,
      aiSafety: {
        disclaimer: AI_SAFETY_DISCLAIMER,
      },
    };
  }

  /**
   * 3b. Authorized Staff Approval Workflow: Converts an approved reorder suggestion into a PENDING PurchaseOrder.
   */
  async approveReorderSuggestion(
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
    },
    user: AuthenticatedUser
  ) {
    this.assertAuthorizedRole(user);

    const report = await this.getReorderSuggestions(
      { organizationId: payload.organizationId, status: 'ALL' },
      user
    );
    const suggestion = report.suggestions.find((s) => s.id === reorderId);
    if (!suggestion) {
      throw ApiError.notFound(
        `Reorder suggestion '${reorderId}' was not found or is not accessible in your scope.`
      );
    }

    if (suggestion.status === 'APPROVED') {
      throw ApiError.conflict(
        `Reorder suggestion '${reorderId}' has already been approved (PO: ${suggestion.purchaseNumber || suggestion.purchaseOrderId}).`
      );
    }

    const quantity = payload.approvedQuantity ?? suggestion.suggestedQuantity;
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw ApiError.badRequest('Approved reorder quantity must be a positive integer.');
    }

    const supplierName =
      payload.supplierName ||
      suggestion.preferredSupplier?.name ||
      'Approved Pharmaceutical Distributor';
    const supplierId = payload.supplierId || suggestion.preferredSupplier?.id;
    const unitPrice =
      payload.unitPrice ?? suggestion.preferredSupplier?.estimatedUnitCost ?? 25;
    const batchNumber =
      payload.batchNumber ||
      `AI-PO-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const expiryDate =
      payload.expiryDate ||
      new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0];

    const purchaseOrder = await purchaseService.createPurchaseOrder({
      organizationId: suggestion.organizationId,
      branchId: suggestion.branchId,
      supplierId,
      supplierName,
      items: [
        {
          medicineId: suggestion.medicineId,
          batchNumber,
          expiryDate,
          quantity,
          unitPrice,
        },
      ],
    });

    const userId = user.id || (user as any).userId || 'staff';
    const approvedAt = new Date().toISOString();
    const updatedSnapshot: ReorderSuggestion = {
      ...suggestion,
      status: 'APPROVED',
      approvedById: userId,
      approvedByName: user.name || user.email,
      approvedAt,
      purchaseOrderId: (purchaseOrder as any).id,
      purchaseNumber: (purchaseOrder as any).purchaseNumber,
      suggestedQuantity: quantity,
    };

    const record: ReorderDecisionRecord = {
      reorderId,
      organizationId: suggestion.organizationId,
      branchId: suggestion.branchId,
      status: 'APPROVED',
      approvedById: userId,
      approvedByName: user.name || user.email,
      approvedAt,
      purchaseOrderId: (purchaseOrder as any).id,
      purchaseNumber: (purchaseOrder as any).purchaseNumber,
      approvedQuantity: quantity,
      snapshot: updatedSnapshot,
    };

    this.reorderDecisions.set(reorderId, record);

    if (await isDbReachable()) {
      try {
        await prisma.auditLog.create({
          data: {
            organizationId: suggestion.organizationId,
            branchId: suggestion.branchId,
            userId: user.id || (user as any).userId,
            action: 'AI_REORDER_APPROVED',
            entityType: 'ReorderSuggestion',
            entityId: reorderId,
            details: {
              ...record,
              medicineId: suggestion.medicineId,
              medicineName: suggestion.medicineName,
              notes: payload.notes,
              basis: suggestion.basis,
            } as any,
          },
        });
      } catch (_err) {
        // Non-blocking audit write
      }
    }

    return {
      suggestion: updatedSnapshot,
      purchaseOrder,
    };
  }

  /**
   * 3c. Dismisses a reorder suggestion with audit trail.
   */
  async dismissReorderSuggestion(
    reorderId: string,
    payload: { organizationId?: string; reason?: string },
    user: AuthenticatedUser
  ) {
    this.assertAuthorizedRole(user);

    const report = await this.getReorderSuggestions(
      { organizationId: payload.organizationId, status: 'ALL' },
      user
    );
    const suggestion = report.suggestions.find((s) => s.id === reorderId);
    if (!suggestion) {
      throw ApiError.notFound(
        `Reorder suggestion '${reorderId}' was not found or is not accessible in your scope.`
      );
    }

    if (suggestion.status === 'APPROVED') {
      throw ApiError.conflict('Cannot dismiss a reorder suggestion that has already been approved.');
    }

    const userId = user.id || (user as any).userId || 'staff';
    const dismissedAt = new Date().toISOString();
    const updatedSnapshot: ReorderSuggestion = {
      ...suggestion,
      status: 'DISMISSED',
      dismissedById: userId,
      dismissedAt,
      dismissedReason: payload.reason || 'Dismissed by authorized pharmacy staff',
    };
    const record: ReorderDecisionRecord = {
      reorderId,
      organizationId: suggestion.organizationId,
      branchId: suggestion.branchId,
      status: 'DISMISSED',
      dismissedById: userId,
      dismissedAt,
      dismissedReason: payload.reason || 'Dismissed by authorized pharmacy staff',
      snapshot: updatedSnapshot,
    };

    this.reorderDecisions.set(reorderId, record);

    if (await isDbReachable()) {
      try {
        await prisma.auditLog.create({
          data: {
            organizationId: suggestion.organizationId,
            branchId: suggestion.branchId,
            userId: user.id || (user as any).userId,
            action: 'AI_REORDER_DISMISSED',
            entityType: 'ReorderSuggestion',
            entityId: reorderId,
            details: {
              ...record,
              medicineId: suggestion.medicineId,
              medicineName: suggestion.medicineName,
            } as any,
          },
        });
      } catch (_err) {
        // Non-blocking audit write
      }
    }

    return updatedSnapshot;
  }

  /**
   * 4. Multi-Branch Intelligence: Allows authorized pharmacy owners to compare their own branches
   * without ever exposing or mixing private data from other pharmacy tenants.
   */
  async getBranchComparison(
    params: { organizationId?: string; lookbackDays?: number },
    user: AuthenticatedUser
  ): Promise<BranchComparisonReport> {
    if (!user || (user.role !== 'PLATFORM_ADMIN' && user.role !== 'PHARMACY_OWNER')) {
      throw ApiError.forbidden(
        'Forbidden: Multi-branch comparison is restricted to Pharmacy Owners and Platform Administrators.'
      );
    }

    const lookbackDays = Math.max(7, Math.min(180, params.lookbackDays || 30));
    const scope = await this.resolveScope({ organizationId: params.organizationId }, user);
    const dataset = await this.loadAnalyticsDataset(
      scope.organizationId,
      undefined,
      scope.branches,
      lookbackDays
    );

    const branchSummaries: BranchSummaryMetrics[] = scope.branches.map((branch) => {
      const bInv = dataset.inventory.filter((i) => i.branchId === branch.id);
      const bSales = dataset.sales.filter((s) => s.branchId === branch.id);

      const alerts = classifyInventoryAlerts(bInv, 90);
      const velocity = analyzeMedicineVelocity(bInv, bSales, lookbackDays);
      const trend = buildSalesTrendSeries(bSales, lookbackDays);

      let pendingReorders = 0;
      for (const item of bInv) {
        const supplier =
          dataset.suppliersByMedicine.get(item.medicineId) || dataset.defaultSupplier;
        const forecast = computeDemandForecast({
          item,
          sales: bSales,
          pendingPurchases: dataset.pendingPurchases,
          preferredSupplier: supplier,
          horizonDays: 30,
          lookbackDays: 60,
        });
        const rec = computeReorderSuggestion(forecast, item);
        if (rec && dataset.decisions.get(rec.id)?.status !== 'APPROVED') {
          pendingReorders += 1;
        }
      }

      const topFast = velocity.fastMovingMedicines[0] || velocity.allVelocities[0] || null;

      return {
        branchId: branch.id,
        branchName: branch.name,
        city: branch.city,
        totalSkus: bInv.length,
        totalSellableUnits: alerts.totalSellableUnits,
        lowStockCount: alerts.lowStockAlerts.length,
        outOfStockCount: alerts.outOfStockAlerts.length,
        nearExpiryCount: alerts.nearExpiryBatches.length,
        expiredBatchCount: alerts.expiredBatches.length,
        periodOnlineUnits: trend.totals.onlineUnits,
        periodOfflinePosUnits: trend.totals.offlinePosUnits,
        periodTotalUnits: trend.totals.totalUnits,
        periodRevenue: trend.totals.totalRevenue,
        pendingReorderCount: pendingReorders,
        topFastMover: topFast
          ? {
              medicineId: topFast.medicineId,
              medicineName: topFast.medicineName,
              avgDailyVelocity: topFast.avgDailyVelocity,
            }
          : null,
      };
    });

    // Identify inter-branch rebalancing opportunities within the SAME organization
    const imbalanceOpportunities: BranchImbalanceOpportunity[] = [];
    const byMedicine = new Map<string, InventoryItemInput[]>();
    for (const item of dataset.inventory) {
      const arr = byMedicine.get(item.medicineId) || [];
      arr.push(item);
      byMedicine.set(item.medicineId, arr);
    }

    for (const [medicineId, items] of byMedicine.entries()) {
      if (items.length < 2) continue;
      const shortages = items.filter((i) => {
        const { sellableStock } = computeSellableAndExpiredStock(i);
        return sellableStock <= i.reorderLevel;
      });
      const surpluses = items.filter((i) => {
        const { sellableStock } = computeSellableAndExpiredStock(i);
        return sellableStock >= Math.max(i.reorderLevel * 2, 30);
      });

      for (const shortItem of shortages) {
        const shortStock = computeSellableAndExpiredStock(shortItem).sellableStock;
        for (const surpItem of surpluses) {
          if (surpItem.branchId === shortItem.branchId) continue;
          const surpStock = computeSellableAndExpiredStock(surpItem).sellableStock;
          const transferable = Math.min(
            Math.max(1, shortItem.reorderLevel * 2 - shortStock),
            Math.floor((surpStock - surpItem.reorderLevel * 1.5))
          );
          if (transferable >= 5) {
            imbalanceOpportunities.push({
              medicineId,
              medicineName: shortItem.medicineName,
              surplusBranchId: surpItem.branchId,
              surplusBranchName: surpItem.branchName,
              surplusStock: surpStock,
              shortageBranchId: shortItem.branchId,
              shortageBranchName: shortItem.branchName,
              shortageStock: shortStock,
              shortageReorderLevel: shortItem.reorderLevel,
              recommendedTransferQty: transferable,
              basis: `${surpItem.branchName} holds ${surpStock} units (reorder level ${surpItem.reorderLevel}), while ${shortItem.branchName} is at ${shortStock} units (reorder level ${shortItem.reorderLevel}).`,
            });
          }
        }
      }
    }

    return {
      generatedAt: new Date().toISOString(),
      organizationId: scope.organizationId,
      lookbackDays,
      branchCount: branchSummaries.length,
      branches: branchSummaries,
      imbalanceOpportunities,
      aiSafety: {
        tenantIsolationNote: `Strictly scoped to organization '${scope.organizationId}'. Zero cross-tenant pharmacy data is included.`,
        disclaimer: AI_SAFETY_DISCLAIMER,
      },
    };
  }
}

export const inventoryAiService = new InventoryAiService();
