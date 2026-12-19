import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShoppingCart,
  Pill,
  FileText,
  UserPlus,
  Package,
  ShieldAlert,
  BarChart3,
  AlertTriangle,
  PackageX,
  Building2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { usePharmacyScope } from '@/layouts/PharmacyDashboardLayout';
import { reportApi } from '@/services/api/reportApi';
import { orderApi } from '@/services/api/orderApi';
import { inventoryApi } from '@/services/api/inventoryApi';
import { purchaseApi } from '@/services/api/purchaseApi';
import { Order, Inventory, PurchaseOrder } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { KpiCard } from '@/components/ui/KpiCard';
import { QuickAction } from '@/components/ui/QuickAction';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ChartCard, AreaLineChart, DonutChart, AreaLinePoint, DonutSlice } from '@/components/ui/ChartCard';
import { DataTable, DataTableColumn } from '@/components/ui/DataTable';
import { StatusPill } from '@/components/ui/StatusPill';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonKpiCard, Skeleton } from '@/components/ui/Skeleton';

type ChartPeriod = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

interface ExpiringRow {
  id: string;
  medicineName: string;
  batchNumber: string;
  stock: number;
  expiryDate: string;
  daysLeft: number;
  status: 'CRITICAL' | 'SOON' | 'MONITOR';
}

const formatINR = (amount: number): string =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);

const formatDateShort = (iso: string): string => {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const PharmacyDashboardPage: React.FC = () => {
  const { t } = useTranslation(['pharmacy', 'common']);
  const { user } = useAuth();
  const {
    activeBranch,
    availableBranches,
    selectedPharmacyId,
    setSelectedBranchId,
  } = usePharmacyScope();

  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>('MONTHLY');
  const [telemetry, setTelemetry] = useState<any>(null);
  const [inventoryList, setInventoryList] = useState<Inventory[]>([]);
  const [ordersList, setOrdersList] = useState<Order[]>([]);
  const [purchasesList, setPurchasesList] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    const periodParam =
      chartPeriod === 'DAILY'
        ? 'today'
        : chartPeriod === 'WEEKLY'
        ? '7d'
        : chartPeriod === 'MONTHLY'
        ? '30d'
        : 'ytd';

    try {
      const [tele, inv, orders, purchases] = await Promise.all([
        reportApi.getDashboardTelemetry({
          organizationId: selectedPharmacyId || undefined,
          branchId: activeBranch.id || undefined,
          period: periodParam as any,
        }),
        inventoryApi
          .getInventory({
            organizationId: selectedPharmacyId || undefined,
            branchId: activeBranch.id || undefined,
          })
          .catch(() => []),
        orderApi
          .getOrders({
            organizationId: selectedPharmacyId || undefined,
            branchId: activeBranch.id || undefined,
          })
          .catch(() => []),
        purchaseApi
          .getPurchases({
            organizationId: selectedPharmacyId || undefined,
            branchId: activeBranch.id || undefined,
          })
          .catch(() => []),
      ]);
      setTelemetry(tele);
      setInventoryList(inv || []);
      setOrdersList(orders || []);
      setPurchasesList(purchases || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load pharmacy telemetry.');
    } finally {
      setLoading(false);
    }
  }, [chartPeriod, selectedPharmacyId, activeBranch.id]);

  useEffect(() => {
    loadDashboard();
    const onModeChange = () => loadDashboard();
    window.addEventListener('medbazar:mock-mode-changed', onModeChange);
    return () => window.removeEventListener('medbazar:mock-mode-changed', onModeChange);
  }, [loadDashboard]);

  // Real derived KPIs (zero invented numbers)
  const todayTotalSales = Number(telemetry?.sales?.todayTotal ?? 0);
  const totalRevenue = Number(
    telemetry?.sales?.periodTotal ??
      telemetry?.sales?.totalRevenue ??
      ordersList.reduce((acc, o) => acc + (o.total || 0), 0)
  );
  const totalPurchasesAmount = purchasesList.reduce((acc, p) => acc + (p.total || 0), 0);
  const totalMedicinesCount = inventoryList.length;
  const lowStockCount =
    telemetry?.lowStockCount ??
    inventoryList.filter((i) => i.status === 'LOW_STOCK').length;
  const outOfStockCount = inventoryList.filter((i) => i.quantity <= 0 || i.status === 'OUT_OF_STOCK').length;
  const pendingPOsCount = purchasesList.filter((p) => p.status === 'PENDING').length;

  // Compute expiring soon rows from REAL inventory batches (no fabricated fallback date!)
  const expiringRows: ExpiringRow[] = useMemo(() => {
    const now = Date.now();
    const rows: ExpiringRow[] = [];

    inventoryList.forEach((item) => {
      const batches = item.batches || [];
      batches.forEach((batch) => {
        if (!batch.expiryDate) return;
        const expTime = new Date(batch.expiryDate).getTime();
        if (Number.isNaN(expTime)) return;
        const daysLeft = Math.ceil((expTime - now) / (1000 * 60 * 60 * 24));
        if (daysLeft <= 120) {
          rows.push({
            id: `${item.id}-${batch.id}`,
            medicineName: item.medicine?.name || 'Medicine',
            batchNumber: batch.batchNumber || '—',
            stock: batch.quantity ?? item.quantity,
            expiryDate: batch.expiryDate,
            daysLeft,
            status: daysLeft <= 30 ? 'CRITICAL' : daysLeft <= 60 ? 'SOON' : 'MONITOR',
          });
        }
      });
    });

    return rows.sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 8);
  }, [inventoryList]);

  const expiringSoonCount = telemetry?.expiringBatchesCount ?? expiringRows.length;

  // Build real trend chart points from telemetry / orders / purchases (never hard-coded placeholder series)
  const chartSeries: AreaLinePoint[] = useMemo(() => {
    const rawTrend = telemetry?.salesTrend || telemetry?.revenueTrend;
    if (Array.isArray(rawTrend) && rawTrend.length > 0) {
      return rawTrend.map((pt: any) => ({
        label: String(pt.label ?? pt.month ?? pt.date ?? ''),
        primary: Number(pt.sales ?? pt.revenue ?? pt.total ?? pt.gmv ?? 0),
        secondary: pt.purchases !== undefined ? Number(pt.purchases) : undefined,
      }));
    }

    // Group real orders & purchases by time bucket based on selected period
    const buckets = new Map<string, { label: string; sales: number; purchases: number; order: number }>();
    const makeKey = (dateStr: string) => {
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) return null;
      if (chartPeriod === 'DAILY') {
        const hr = `${String(d.getHours()).padStart(2, '0')}:00`;
        return { key: hr, label: hr, order: d.getHours() };
      }
      if (chartPeriod === 'WEEKLY') {
        const label = d.toLocaleDateString('en-IN', { weekday: 'short' });
        return { key: d.toISOString().slice(0, 10), label, order: d.getTime() };
      }
      if (chartPeriod === 'YEARLY') {
        const label = d.toLocaleDateString('en-IN', { month: 'short' });
        return { key: `${d.getFullYear()}-${d.getMonth()}`, label, order: d.getFullYear() * 12 + d.getMonth() };
      }
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      return { key: d.toISOString().slice(0, 10), label, order: d.getTime() };
    };

    ordersList.forEach((o) => {
      const b = makeKey(o.createdAt);
      if (!b) return;
      const cur = buckets.get(b.key) || { label: b.label, sales: 0, purchases: 0, order: b.order };
      cur.sales += o.total || 0;
      buckets.set(b.key, cur);
    });

    purchasesList.forEach((p) => {
      const b = makeKey(p.purchaseDate);
      if (!b) return;
      const cur = buckets.get(b.key) || { label: b.label, sales: 0, purchases: 0, order: b.order };
      cur.purchases += p.total || 0;
      buckets.set(b.key, cur);
    });

    return Array.from(buckets.values())
      .sort((a, b) => a.order - b.order)
      .slice(-8)
      .map((b) => ({
        label: b.label,
        primary: Math.round(b.sales),
        secondary: Math.round(b.purchases),
      }));
  }, [telemetry, ordersList, purchasesList, chartPeriod]);

  // Inventory distribution by category computed from REAL inventory
  const categorySlices: DonutSlice[] = useMemo(() => {
    const counts = new Map<string, number>();
    inventoryList.forEach((item) => {
      const cat = item.medicine?.categoryName || 'General';
      counts.set(cat, (counts.get(cat) || 0) + Math.max(1, item.quantity || 0));
    });
    const total = Array.from(counts.values()).reduce((s, v) => s + v, 0);
    if (total === 0) return [];
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([label, value]) => ({
        label,
        value,
        percentage: Math.round((value / total) * 100),
      }));
  }, [inventoryList]);

  const expiringColumns: DataTableColumn<ExpiringRow>[] = [
    {
      key: 'medicineName',
      header: 'Medicine',
      sortable: true,
      render: (r) => <span className="font-medium text-ink">{r.medicineName}</span>,
    },
    {
      key: 'batchNumber',
      header: 'Batch',
      sortable: true,
      render: (r) => <span className="text-ink-muted tabular-nums">{r.batchNumber}</span>,
    },
    {
      key: 'stock',
      header: 'Stock',
      sortable: true,
      sortValue: (r) => r.stock,
      render: (r) => <span className="tabular-nums">{r.stock}</span>,
    },
    {
      key: 'expiryDate',
      header: 'Expires',
      sortable: true,
      sortValue: (r) => new Date(r.expiryDate),
      render: (r) => <span className="text-ink-muted tabular-nums">{formatDateShort(r.expiryDate)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      align: 'right',
      sortable: true,
      render: (r) => <StatusPill status={r.status} />,
    },
  ];

  const firstName = (user?.name || 'Owner').replace(/^Dr\.\s*/i, '').split(' ')[0];

  if (error && !telemetry) {
    return (
      <div className="py-12 max-w-xl mx-auto">
        <ErrorState message={error} onRetry={loadDashboard} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title={t('pharmacy:dashboard.title', 'Dashboard')}
        subtitle={`Welcome back, ${firstName}. Here's your pharmacy overview.`}
        actions={
          availableBranches.length > 1 ? (
            <div className="flex xl:hidden items-center gap-2 bg-surface border border-line rounded-lg px-3 py-1.5 text-label-md">
              <Building2 className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.7} />
              <label htmlFor="dash-branch-select" className="sr-only">Select branch</label>
              <select
                id="dash-branch-select"
                value={activeBranch.id}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="bg-transparent font-medium text-ink focus:outline-none cursor-pointer"
              >
                {availableBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null
        }
      />

      {/* Quick Actions Card */}
      <section className="bg-surface rounded-card border border-line shadow-card p-5" aria-labelledby="quick-actions-heading">
        <h2 id="quick-actions-heading" className="text-card-title text-ink mb-4">
          Quick Actions
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-4">
          <QuickAction
            label="New Sale"
            tint="lime"
            to="/pharmacy/pos"
            icon={<ShoppingCart className="w-5 h-5" strokeWidth={1.7} />}
          />
          <QuickAction
            label="Add Medicine"
            tint="lime"
            to="/pharmacy/inventory?view=medicines"
            icon={<Pill className="w-5 h-5" strokeWidth={1.7} />}
          />
          <QuickAction
            label="Create PO"
            tint="blue"
            to="/pharmacy/purchases"
            icon={<FileText className="w-5 h-5" strokeWidth={1.7} />}
          />
          <QuickAction
            label="Add Customer"
            tint="green"
            to="/pharmacy/customers"
            icon={<UserPlus className="w-5 h-5" strokeWidth={1.7} />}
          />
          <QuickAction
            label="Add Supplier"
            tint="orange"
            to="/pharmacy/purchases"
            icon={<Package className="w-5 h-5" strokeWidth={1.7} />}
          />
          <QuickAction
            label="Expiry Alerts"
            tint="red"
            to="/pharmacy/inventory?view=expiry"
            icon={<ShieldAlert className="w-5 h-5" strokeWidth={1.7} />}
          />
        </div>
      </section>

      {/* 8 KPI Cards Grid (4x2 on desktop) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5" aria-label="Key metrics">
        {loading && !telemetry ? (
          Array.from({ length: 8 }).map((_, i) => <SkeletonKpiCard key={i} />)
        ) : (
          <>
            <KpiCard
              label="Today's sales"
              value={formatINR(todayTotalSales)}
              delta={`${ordersList.length} total orders`}
              deltaTone="positive"
              tint="lime"
              icon={<ShoppingCart className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Total revenue"
              value={formatINR(totalRevenue)}
              delta={`Branch: ${activeBranch.city || 'Active'}`}
              deltaTone="positive"
              tint="green"
              icon={<BarChart3 className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Total purchases"
              value={formatINR(totalPurchasesAmount)}
              delta={`${purchasesList.length} purchase orders`}
              deltaTone="neutral"
              tint="blue"
              icon={<FileText className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Total medicines"
              value={totalMedicinesCount.toLocaleString('en-IN')}
              delta={`${categorySlices.length} active categories`}
              deltaTone="positive"
              tint="grey"
              icon={<Package className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Low stock"
              value={lowStockCount}
              delta={lowStockCount > 0 ? 'Needs attention' : 'All stocked'}
              deltaTone={lowStockCount > 0 ? 'negative' : 'positive'}
              tint="orange"
              icon={<AlertTriangle className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Expiring soon"
              value={expiringSoonCount}
              delta={expiringSoonCount > 0 ? 'Within 120 days' : 'No alerts'}
              deltaTone={expiringSoonCount > 0 ? 'negative' : 'positive'}
              tint="orange"
              icon={<ShieldAlert className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Out of stock"
              value={outOfStockCount}
              delta={outOfStockCount > 0 ? 'Reorder required' : 'None depleted'}
              deltaTone={outOfStockCount > 0 ? 'negative' : 'positive'}
              tint="red"
              icon={<PackageX className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Pending POs"
              value={pendingPOsCount}
              delta={pendingPOsCount > 0 ? 'Awaiting delivery' : 'No pending POs'}
              deltaTone="neutral"
              tint="blue"
              icon={<FileText className="w-4 h-4" strokeWidth={1.7} />}
            />
          </>
        )}
      </section>

      {/* Charts Row: Sales & Purchase Overview (2/3) + Inventory by Category Donut (1/3) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 min-w-0">
          <ChartCard
            title="Sales & purchase overview"
            subtitle="Revenue and expenditure comparison"
            actions={
              <SegmentedControl<ChartPeriod>
                ariaLabel="Chart time range"
                value={chartPeriod}
                onChange={setChartPeriod}
                options={[
                  { value: 'DAILY', label: 'Daily' },
                  { value: 'WEEKLY', label: 'Weekly' },
                  { value: 'MONTHLY', label: 'Monthly' },
                  { value: 'YEARLY', label: 'Yearly' },
                ]}
              />
            }
          >
            {loading && chartSeries.length === 0 ? (
              <Skeleton className="h-[220px] w-full rounded-lg" />
            ) : (
              <AreaLineChart
                data={chartSeries}
                primaryLabel="Sales"
                secondaryLabel="Purchases"
                formatValue={formatINR}
                height={220}
                emptyMessage="No sales or purchase transactions recorded for this period yet."
              />
            )}
          </ChartCard>
        </div>

        <div className="min-w-0">
          <ChartCard
            title="Inventory by category"
            subtitle="Product distribution across categories"
          >
            {loading && categorySlices.length === 0 ? (
              <div className="flex flex-col items-center gap-4 py-4">
                <Skeleton className="w-36 h-36 rounded-full" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            ) : (
              <DonutChart
                slices={categorySlices}
                emptyMessage="No categorized inventory found for this branch."
              />
            )}
          </ChartCard>
        </div>
      </section>

      {/* Bottom Expiring Soon Table */}
      <section className="space-y-3" aria-labelledby="expiring-soon-heading">
        <div className="bg-surface rounded-card border border-line shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <h2 id="expiring-soon-heading" className="text-card-title text-ink">
              Expiring soon
            </h2>
            <span className="text-label text-ink-muted tabular-nums">
              {expiringRows.length} batch{expiringRows.length === 1 ? '' : 'es'}
            </span>
          </div>
          <DataTable
            columns={expiringColumns}
            data={expiringRows}
            rowKey={(r) => r.id}
            loading={loading && inventoryList.length === 0}
            emptyTitle="No expiring batches"
            emptyDescription="No batches with expiry dates within the next 120 days."
            className="border-0 rounded-none"
          />
        </div>
      </section>
    </div>
  );
};
