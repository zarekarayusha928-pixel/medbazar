import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Info,
  Package,
  RefreshCw,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { LoadingState } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { usePharmacyScope } from '@/layouts/PharmacyDashboardLayout';
import { pharmacyApi } from '@/services/api/pharmacyApi';
import {
  PharmacyAnalyticsReport,
  ReportPeriodFilter,
  reportApi,
} from '@/services/api/reportApi';
import { Branch } from '@/types';
import { useTranslation } from 'react-i18next';

export const PharmacyReportsPage: React.FC = () => {
  const { t } = useTranslation(['pharmacy', 'common']);
  const { showToast } = useToast();
  const { user } = useAuth();
  const { selectedPharmacyId } = usePharmacyScope();

  const [period, setPeriod] = useState<ReportPeriodFilter>('30d');
  const [branchId, setBranchId] = useState<string>('ALL');
  const [startDate, setStartDate] = useState<string>(
    new Date(Date.now() - 14 * 86400000).toISOString().split('T')[0]
  );
  const [endDate, setEndDate] = useState<string>(new Date().toISOString().split('T')[0]);

  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<'csv' | 'pdf' | null>(null);
  const [report, setReport] = useState<PharmacyAnalyticsReport | null>(null);

  const orgId = user?.pharmacyId || selectedPharmacyId || 'pharm_1';
  const canPickBranch =
    !user || user.role === 'PLATFORM_ADMIN' || user.role === 'PHARMACY_OWNER';

  const loadReports = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const effectiveBranch = canPickBranch ? branchId : user?.branchId || 'ALL';

      const [branchList, rep] = await Promise.all([
        pharmacyApi.getBranches(orgId).catch(() => []),
        reportApi.getPharmacyReports({
          organizationId: orgId,
          branchId: effectiveBranch === 'ALL' ? undefined : effectiveBranch,
          period,
          startDate: period === 'custom' ? startDate : undefined,
          endDate: period === 'custom' ? endDate : undefined,
        }),
      ]);

      setBranches(branchList);
      setReport(rep);
    } catch (err: any) {
      setError(err.message || 'Failed to generate pharmacy business analytics.');
    } finally {
      setLoading(false);
    }
  }, [orgId, branchId, period, startDate, endDate, canPickBranch, user?.branchId]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleExport = async (format: 'csv' | 'pdf') => {
    try {
      setIsExporting(format);
      const blob = await reportApi.downloadReportBlob(
        {
          organizationId: orgId,
          branchId: branchId === 'ALL' ? undefined : branchId,
          period,
          startDate: period === 'custom' ? startDate : undefined,
          endDate: period === 'custom' ? endDate : undefined,
        },
        format
      );
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `medbazar_pharmacy_analytics_${period}.${format}`;
      a.click();
      window.URL.revokeObjectURL(url);
      showToast(
        'Report Exported',
        `Pharmacy analytics exported as ${format.toUpperCase()} successfully.`,
        'success'
      );
    } catch (err: any) {
      showToast('Export Failed', err.message || `Could not export ${format.toUpperCase()}.`, 'error');
    } finally {
      setIsExporting(null);
    }
  };

  if (loading && !report) {
    return (
      <div className="py-20">
        <LoadingState message="Compiling server-side financial & operational analytics..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-12">
        <ErrorState
          title="Analytics Service Unavailable"
          message={error}
          onRetry={loadReports}
        />
      </div>
    );
  }

  if (!report) return null;

  const { salesSummary, financialSummary, inventorySummary, revenueTrend, ordersByStatus } = report;
  const totalSales = salesSummary.totalSales || 0;
  const onlinePct = totalSales > 0 ? Math.round((salesSummary.onlineSales / totalSales) * 100) : 0;
  const posPct = totalSales > 0 ? 100 - onlinePct : 0;

  const invDist = inventorySummary.statusDistribution;
  const invTotalCount = Math.max(
    1,
    invDist.IN_STOCK + invDist.LOW_STOCK + invDist.OUT_OF_STOCK
  );

  return (
    <div className="space-y-6 font-sans text-gray-900 antialiased">
      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-sand-300 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
              {t('pharmacy:reports.title', 'Advanced Business Analytics & BI')}
            </h1>
            <Badge variant="brand" size="sm">
              Server-Calculated Ledger
            </Badge>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Gross sales, discounts, refunds, net revenue, branch comparison, and inventory valuation
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Branch Selector */}
          {canPickBranch && (
            <div className="flex items-center gap-1.5 bg-white border border-sand-300 rounded-md px-2.5 py-1.5 text-xs shadow-sm">
              <Building2 className="w-3.5 h-3.5 text-pine-700" />
              <label htmlFor="reports-branch-select" className="sr-only">
                Branch filter
              </label>
              <select
                id="reports-branch-select"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="bg-transparent font-semibold text-gray-800 focus:outline-none cursor-pointer text-xs"
              >
                <option value="ALL">All Authorized Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Period Selector */}
          <div
            className="inline-flex rounded-lg border border-sand-300 p-0.5 bg-white text-[11px] font-mono shadow-sm flex-wrap"
            role="group"
            aria-label="Report period filter"
          >
            {(
              [
                { id: 'today', label: 'Today' },
                { id: '7d', label: '7 Days' },
                { id: '30d', label: '30 Days' },
                { id: 'monthly', label: 'Monthly' },
                { id: '90d', label: '90 Days' },
                { id: 'ytd', label: 'YTD' },
                { id: 'custom', label: 'Custom' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`px-2.5 py-1 rounded transition-colors ${
                  period === opt.id
                    ? 'bg-pine-700 text-white font-bold'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport('csv')}
            isLoading={isExporting === 'csv'}
            leftIcon={<Download className="w-3.5 h-3.5" />}
          >
            Export CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => handleExport('pdf')}
            isLoading={isExporting === 'pdf'}
            leftIcon={<FileText className="w-3.5 h-3.5" />}
          >
            Export PDF
          </Button>
          <button
            type="button"
            onClick={loadReports}
            title="Refresh analytics"
            className="p-1.5 rounded border border-sand-300 bg-white text-gray-600 hover:text-pine-800"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Custom Date Range Picker */}
      {period === 'custom' && (
        <div className="bg-white border border-sand-300 rounded-lg p-3 flex flex-wrap items-center gap-3 text-xs shadow-sm">
          <Calendar className="w-4 h-4 text-pine-700" />
          <label className="font-semibold text-gray-700">From:</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1 border border-sand-300 rounded font-mono"
          />
          <label className="font-semibold text-gray-700">To:</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-1 border border-sand-300 rounded font-mono"
          />
          <Button size="sm" variant="outline" onClick={loadReports}>
            Apply Range
          </Button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <Card className="border-sand-300">
          <CardBody className="p-4 space-y-1">
            <span className="text-[10px] font-mono uppercase font-bold text-gray-500">
              Total Gross Sales
            </span>
            <p className="text-2xl font-extrabold text-gray-900 font-mono">
              ₹{financialSummary.grossSales.toLocaleString('en-IN')}
            </p>
            <span className="text-[11px] text-gray-500 block">
              POS: ₹{salesSummary.offlineSales.toLocaleString('en-IN')} • Online: ₹
              {salesSummary.onlineSales.toLocaleString('en-IN')}
            </span>
          </CardBody>
        </Card>

        <Card className="border-sand-300">
          <CardBody className="p-4 space-y-1">
            <span className="text-[10px] font-mono uppercase font-bold text-pine-800">
              Net Revenue
            </span>
            <p className="text-2xl font-extrabold text-pine-800 font-mono">
              ₹{financialSummary.netRevenue.toLocaleString('en-IN')}
            </p>
            <span className="text-[11px] text-gray-500 block font-mono">
              Discounts: -₹{financialSummary.discounts.toLocaleString('en-IN')} | Refunds: -₹
              {financialSummary.refunds.toLocaleString('en-IN')}
            </span>
          </CardBody>
        </Card>

        <Card className="border-sand-300">
          <CardBody className="p-4 space-y-1">
            <span className="text-[10px] font-mono uppercase font-bold text-gray-500">
              Orders & Counter Sales
            </span>
            <p className="text-2xl font-extrabold text-gray-900 font-mono">
              {salesSummary.totalOrders}
            </p>
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <span className="text-emerald-700 font-semibold">
                {salesSummary.completedOrders} completed
              </span>
              <span className="text-gray-300">•</span>
              <span className="text-red-700 font-semibold">
                {salesSummary.cancelledOrders} cancelled
              </span>
            </div>
          </CardBody>
        </Card>

        <Card className="border-sand-300 bg-sand-50/60">
          <CardBody className="p-4 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase font-bold text-brand-800">
                Est. Gross Profit (COGS)
              </span>
              <Badge variant="info" size="sm">
                Estimate
              </Badge>
            </div>
            <p className="text-2xl font-extrabold text-brand-800 font-mono">
              {financialSummary.estimatedGrossProfit !== null
                ? `₹${financialSummary.estimatedGrossProfit.toLocaleString('en-IN')}`
                : 'N/A'}
            </p>
            <span className="text-[10px] text-gray-600 block">
              {financialSummary.estimatedGrossMarginPct !== null
                ? `~${financialSummary.estimatedGrossMarginPct}% margin (${financialSummary.costDataCoveragePct}% cost coverage)`
                : 'Insufficient batch purchase cost records'}
            </span>
          </CardBody>
        </Card>
      </div>

      {/* Financial Accounting Transparency Banner */}
      <div className="bg-white border border-sand-300 rounded-lg px-4 py-2.5 flex items-start gap-2.5 text-xs text-gray-700 shadow-sm">
        <Info className="w-4 h-4 text-pine-700 shrink-0 mt-0.5" />
        <span>
          <strong>Financial Accuracy Policy:</strong>{' '}
          {financialSummary.actualProfitUnavailableReason}
        </span>
      </div>

      {/* Row 1 Charts: Revenue Trend + Online vs Offline Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 border-sand-300">
          <CardHeader className="bg-sand-50/70 py-3">
            <div>
              <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-gray-800">
                Revenue & Sales Trend
              </h2>
              <p className="text-[11px] text-gray-500">
                Online marketplace vs offline POS counter revenue over selected window
              </p>
            </div>
          </CardHeader>
          <CardBody className="p-4">
            <RevenueTrendChart series={revenueTrend} />
          </CardBody>
        </Card>

        <Card className="border-sand-300">
          <CardHeader className="bg-sand-50/70 py-3">
            <div>
              <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-gray-800">
                Online vs Offline POS Split
              </h2>
              <p className="text-[11px] text-gray-500">
                Channel share of net collected sales
              </p>
            </div>
          </CardHeader>
          <CardBody className="p-4 space-y-4">
            <div className="w-full h-5 rounded-full bg-sand-200 overflow-hidden flex">
              <div
                className="h-full bg-pine-700"
                style={{ width: `${posPct}%` }}
                title={`POS: ${posPct}%`}
              />
              <div
                className="h-full bg-brand-500"
                style={{ width: `${onlinePct}%` }}
                title={`Online: ${onlinePct}%`}
              />
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded bg-sand-50 border border-sand-200">
                <span className="flex items-center gap-2 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-pine-700" />
                  Offline POS Counter
                </span>
                <span className="font-mono font-bold">
                  ₹{salesSummary.offlineSales.toLocaleString('en-IN')} ({posPct}%)
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded bg-sand-50 border border-sand-200">
                <span className="flex items-center gap-2 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-brand-500" />
                  Online Marketplace
                </span>
                <span className="font-mono font-bold">
                  ₹{salesSummary.onlineSales.toLocaleString('en-IN')} ({onlinePct}%)
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-gray-600 pt-1">
                <span>Average Order Value:</span>
                <strong>₹{salesSummary.averageOrderValue.toLocaleString('en-IN')}</strong>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Row 2 Charts: Order Status Distribution + Inventory Status & Valuation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Order Status Distribution */}
        <Card className="border-sand-300">
          <CardHeader className="bg-sand-50/70 py-3">
            <div>
              <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-gray-800">
                Order Status Distribution
              </h2>
              <p className="text-[11px] text-gray-500">
                Fulfillment pipeline across online orders and completed counter receipts
              </p>
            </div>
          </CardHeader>
          <CardBody className="p-4 space-y-2.5">
            {Object.entries(ordersByStatus)
              .filter(([, count]) => count > 0)
              .map(([status, count]) => {
                const maxOrderStatus = Math.max(1, ...Object.values(ordersByStatus));
                const pct = Math.round((count / maxOrderStatus) * 100);
                const isCancel = status === 'CANCELLED' || status === 'REJECTED';
                return (
                  <div key={status} className="space-y-1 text-xs">
                    <div className="flex justify-between font-mono">
                      <span className="font-semibold text-gray-800">
                        {status.replace(/_/g, ' ')}
                      </span>
                      <span className={isCancel ? 'text-red-700 font-bold' : 'font-bold'}>
                        {count}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-sand-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isCancel ? 'bg-red-500' : 'bg-pine-700'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
          </CardBody>
        </Card>

        {/* Inventory Valuation & Status */}
        <Card className="border-sand-300">
          <CardHeader className="bg-sand-50/70 py-3">
            <div>
              <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-gray-800">
                Inventory Valuation & Stock Status
              </h2>
              <p className="text-[11px] text-gray-500">
                {inventorySummary.totalSkus} SKUs ({inventorySummary.totalUnits} total units)
              </p>
            </div>
            <div className="text-right font-mono">
              <div className="text-xs font-bold text-pine-800">
                ₹{inventorySummary.totalInventoryValue.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-gray-500">Retail Value</div>
            </div>
          </CardHeader>
          <CardBody className="p-4 space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200">
                <div className="font-mono text-lg font-bold text-emerald-800">
                  {invDist.IN_STOCK}
                </div>
                <div className="text-[10px] font-mono text-emerald-700 uppercase">In Stock</div>
              </div>
              <div className="p-2.5 rounded bg-amber-50 border border-amber-200">
                <div className="font-mono text-lg font-bold text-amber-800">
                  {invDist.LOW_STOCK}
                </div>
                <div className="text-[10px] font-mono text-amber-700 uppercase">Low Stock</div>
              </div>
              <div className="p-2.5 rounded bg-red-50 border border-red-200">
                <div className="font-mono text-lg font-bold text-red-800">
                  {invDist.OUT_OF_STOCK}
                </div>
                <div className="text-[10px] font-mono text-red-700 uppercase">Out of Stock</div>
              </div>
            </div>

            <div className="w-full h-3 rounded-full bg-sand-200 overflow-hidden flex">
              <div
                className="bg-emerald-600 h-full"
                style={{ width: `${Math.round((invDist.IN_STOCK / invTotalCount) * 100)}%` }}
              />
              <div
                className="bg-amber-500 h-full"
                style={{ width: `${Math.round((invDist.LOW_STOCK / invTotalCount) * 100)}%` }}
              />
              <div
                className="bg-red-500 h-full"
                style={{ width: `${Math.round((invDist.OUT_OF_STOCK / invTotalCount) * 100)}%` }}
              />
            </div>

            <div className="flex justify-between text-[11px] font-mono text-gray-600">
              <span>Low-Stock Alerts: {report.lowStockCount}</span>
              <span>Expiring Batches (&lt;90d): {report.expiringBatchesCount}</span>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Branch-Wise Performance */}
      {report.branchPerformance.length > 0 && (
        <Card className="border-sand-300">
          <CardHeader className="bg-sand-50/70 py-3">
            <div>
              <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-gray-800">
                Branch-Wise Performance
              </h2>
              <p className="text-[11px] text-gray-500">
                Scoped strictly to authorized branches within your pharmacy organization
              </p>
            </div>
          </CardHeader>
          <CardBody className="p-4 space-y-3">
            {report.branchPerformance.map((b) => {
              const maxBranchSales = Math.max(
                1,
                ...report.branchPerformance.map((x) => x.totalSales)
              );
              const pct = Math.round((b.totalSales / maxBranchSales) * 100);
              return (
                <div key={b.branchId} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-900">
                      {b.branchName}{' '}
                      <span className="font-normal text-gray-500">({b.city})</span>
                    </span>
                    <span className="font-mono font-bold text-pine-800">
                      ₹{b.totalSales.toLocaleString('en-IN')} • {b.orderCount} orders
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-sand-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-pine-700 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-gray-500">
                    <span>
                      POS: ₹{b.offlineSales.toLocaleString('en-IN')} | Online: ₹
                      {b.onlineSales.toLocaleString('en-IN')}
                    </span>
                    <span>
                      Completed: {b.completedOrders} | Cancelled: {b.cancelledOrders} | Inv Value:
                      ₹{b.inventoryValue.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              );
            })}
          </CardBody>
        </Card>
      )}

      {/* Top Selling Medicines Table */}
      <Card className="border-sand-300">
        <CardHeader className="bg-sand-50/80 border-sand-200">
          <div>
            <h3 className="font-bold text-xs text-gray-800 uppercase tracking-wider font-mono">
              Top-Selling Medicines (Online + Offline POS)
            </h3>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Ranked by realized sales revenue with estimated gross margin where batch cost exists
            </p>
          </div>
          <span className="font-mono text-[11px] text-gray-500">
            {report.topSellingMedicines.length} Medicines
          </span>
        </CardHeader>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-sand-50">
              <TableRow>
                <TableHead className="text-[11px] font-mono">Medicine</TableHead>
                <TableHead className="text-[11px] font-mono text-right">POS Units</TableHead>
                <TableHead className="text-[11px] font-mono text-right">Online Units</TableHead>
                <TableHead className="text-[11px] font-mono text-right">Total Units</TableHead>
                <TableHead className="text-[11px] font-mono text-right">Revenue</TableHead>
                <TableHead className="text-[11px] font-mono text-right">
                  Est. Gross Profit
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.topSellingMedicines.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <span className="font-bold text-xs text-gray-900 block">{m.name}</span>
                    <span className="text-[10px] font-mono text-gray-500">{m.category}</span>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">{m.posUnits}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{m.onlineUnits}</TableCell>
                  <TableCell className="text-right font-mono text-xs font-bold">
                    {m.unitsSold}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-bold text-pine-800">
                    ₹{m.revenue.toLocaleString('en-IN')}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-brand-700">
                    {m.estimatedGrossProfit !== null
                      ? `~₹${m.estimatedGrossProfit.toLocaleString('en-IN')}`
                      : 'N/A'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
};

const RevenueTrendChart: React.FC<{
  series: PharmacyAnalyticsReport['revenueTrend'];
}> = ({ series }) => {
  if (!series || series.length === 0) {
    return <p className="text-xs text-gray-500 py-8 text-center">No trend data for selected range.</p>;
  }
  const maxVal = Math.max(1, ...series.map((s) => s.totalSales));
  const width = 600;
  const height = 180;
  const padX = 20;
  const padBottom = 22;
  const plotH = height - padBottom - 14;

  const xFor = (i: number) =>
    series.length <= 1 ? padX : padX + (i / (series.length - 1)) * (width - padX * 2);
  const yFor = (val: number) => 14 + plotH - (val / maxVal) * plotH;

  const totalPath = series
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i)} ${yFor(pt.totalSales)}`)
    .join(' ');
  const areaPath = `${totalPath} L ${xFor(series.length - 1)} ${height - padBottom} L ${padX} ${
    height - padBottom
  } Z`;

  return (
    <div className="space-y-2">
      <div className="w-full h-44">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
          <line
            x1={padX}
            y1={height - padBottom}
            x2={width - padX}
            y2={height - padBottom}
            stroke="var(--mb-border)"
            strokeWidth="1"
          />
          <path d={areaPath} fill="var(--mb-chart-sales-fill)" />
          <path
            d={totalPath}
            fill="none"
            stroke="var(--mb-chart-sales)"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {series.map((pt, i) => (
            <circle
              key={pt.date}
              cx={xFor(i)}
              cy={yFor(pt.totalSales)}
              r="3"
              fill="var(--mb-surface)"
              stroke="var(--mb-chart-sales)"
              strokeWidth="1.7"
            >
              <title>{`${pt.date}: ₹${pt.totalSales} (${pt.orderCount} orders)`}</title>
            </circle>
          ))}
        </svg>
      </div>
      <div className="flex justify-between text-[10px] font-mono text-gray-500 px-2">
        <span>{series[0]?.label}</span>
        <span>{series[Math.floor(series.length / 2)]?.label}</span>
        <span>{series[series.length - 1]?.label}</span>
      </div>
    </div>
  );
};
