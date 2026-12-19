import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  ShoppingCart,
  FileText,
  Box,
  Download,
  RefreshCw,
  Info,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { KpiCard } from '@/components/ui/KpiCard';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ChartCard, BarChart, ProgressBarList } from '@/components/ui/ChartCard';
import { DataTable, DataTableColumn } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonKpiCard, Skeleton } from '@/components/ui/Skeleton';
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

const formatINR = (amount: number): string =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);

type TopMedRow = PharmacyAnalyticsReport['topSellingMedicines'][number];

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

      setBranches(branchList || []);
      setReport(rep);
    } catch (err: any) {
      setError(err.message || 'Failed to generate pharmacy business analytics.');
    } finally {
      setLoading(false);
    }
  }, [orgId, branchId, period, startDate, endDate, canPickBranch, user?.branchId]);

  useEffect(() => {
    loadReports();
    const onMode = () => loadReports();
    window.addEventListener('medbazar:mock-mode-changed', onMode);
    return () => window.removeEventListener('medbazar:mock-mode-changed', onMode);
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
      showToast('Report Exported', `Exported as ${format.toUpperCase()}.`, 'success');
    } catch (err: any) {
      showToast('Export Failed', err.message || `Could not export ${format.toUpperCase()}.`, 'error');
    } finally {
      setIsExporting(null);
    }
  };

  const barData = useMemo(() => {
    const trend = report?.revenueTrend || [];
    return trend.slice(-12).map((pt) => ({
      label: pt.label || pt.date.slice(5),
      value: pt.totalSales || 0,
    }));
  }, [report]);

  const categoryBars = useMemo(() => {
    const meds = report?.topSellingMedicines || [];
    const totals = new Map<string, number>();
    meds.forEach((m) => {
      const cat = m.category || 'Other';
      totals.set(cat, (totals.get(cat) || 0) + (m.revenue || 0));
    });
    const grand = Array.from(totals.values()).reduce((s, v) => s + v, 0);
    if (grand <= 0) return [];
    return Array.from(totals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, val]) => ({
        label,
        percentage: Math.round((val / grand) * 100),
      }));
  }, [report]);

  const topMedColumns: DataTableColumn<TopMedRow>[] = [
    {
      key: 'name',
      header: 'Medicine',
      sortable: true,
      render: (m) => (
        <div>
          <span className="font-medium text-ink block">{m.name}</span>
          <span className="text-label text-ink-muted">{m.category || 'General'}</span>
        </div>
      ),
    },
    {
      key: 'unitsSold',
      header: 'Units sold',
      sortable: true,
      sortValue: (m) => m.unitsSold,
      render: (m) => <span className="tabular-nums text-ink-muted">{m.unitsSold.toLocaleString('en-IN')}</span>,
    },
    {
      key: 'revenue',
      header: 'Revenue',
      sortable: true,
      sortValue: (m) => m.revenue,
      render: (m) => <span className="font-medium text-ink tabular-nums">{formatINR(m.revenue)}</span>,
    },
    {
      key: 'margin',
      header: 'Est. margin',
      align: 'right',
      render: (m) => {
        if (m.estimatedGrossProfit === null || m.revenue <= 0) {
          return <Badge variant="neutral" size="sm">—</Badge>;
        }
        const pct = Math.round((m.estimatedGrossProfit / m.revenue) * 100);
        return (
          <Badge variant={pct >= 20 ? 'lime' : pct >= 10 ? 'warning' : 'danger'} size="sm">
            {pct}%
          </Badge>
        );
      },
    },
  ];

  if (error && !report) {
    return (
      <div className="py-12 max-w-xl mx-auto">
        <ErrorState message={error} onRetry={loadReports} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header matching Dark-08 */}
      <PageHeader
        title={t('pharmacy:reports.title', 'Reports')}
        subtitle="Sales, purchases and stock performance."
        actions={
          <>
            {canPickBranch && branches.length > 0 && (
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                aria-label="Filter report by branch"
                className="px-3 py-2 rounded-lg border border-line bg-surface text-label-md text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              >
                <option value="ALL">All branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
            <SegmentedControl<ReportPeriodFilter>
              ariaLabel="Report period"
              value={period === '7d' || period === '30d' || period === 'ytd' || period === 'custom' ? period : '30d'}
              onChange={setPeriod}
              size="sm"
              options={[
                { value: '7d', label: '7 days' },
                { value: '30d', label: '30 days' },
                { value: 'ytd', label: '12 months' },
                { value: 'custom', label: 'Custom' },
              ]}
            />
            <Button
              variant="secondary"
              size="sm"
              isLoading={isExporting === 'csv'}
              onClick={() => handleExport('csv')}
              leftIcon={<Download className="w-4 h-4" strokeWidth={1.7} />}
            >
              CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              isLoading={isExporting === 'pdf'}
              onClick={() => handleExport('pdf')}
              leftIcon={<Download className="w-4 h-4" strokeWidth={1.7} />}
            >
              Export PDF
            </Button>
            <Button variant="ghost" size="sm" onClick={loadReports} aria-label="Refresh reports">
              <RefreshCw className="w-4 h-4" strokeWidth={1.7} />
            </Button>
          </>
        }
      />

      {period === 'custom' && (
        <div className="bg-surface border border-line rounded-card p-4 flex flex-wrap items-end gap-4">
          <div className="space-y-1">
            <label htmlFor="report-start" className="block text-label-md text-ink-muted">Start date</label>
            <input
              id="report-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-line bg-surface-subtle text-body text-ink"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="report-end" className="block text-label-md text-ink-muted">End date</label>
            <input
              id="report-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-line bg-surface-subtle text-body text-ink"
            />
          </div>
        </div>
      )}

      {/* 4 KPI Cards matching Dark-08 */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {loading && !report ? (
          Array.from({ length: 4 }).map((_, i) => <SkeletonKpiCard key={i} />)
        ) : (
          <>
            <KpiCard
              label="Revenue"
              value={formatINR(report?.financialSummary.netRevenue ?? 0)}
              delta={`Gross ${formatINR(report?.financialSummary.grossSales ?? 0)}`}
              deltaTone="positive"
              tint="lime"
              icon={<BarChart3 className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Est. gross profit"
              value={
                report?.financialSummary.estimatedGrossProfit !== null &&
                report?.financialSummary.estimatedGrossProfit !== undefined
                  ? formatINR(report.financialSummary.estimatedGrossProfit)
                  : 'N/A'
              }
              delta={
                report?.financialSummary.estimatedGrossMarginPct !== null &&
                report?.financialSummary.estimatedGrossMarginPct !== undefined
                  ? `${report.financialSummary.estimatedGrossMarginPct.toFixed(1)}% margin`
                  : `${report?.financialSummary.costDataCoveragePct ?? 0}% cost coverage`
              }
              deltaTone="neutral"
              tint="lime"
              icon={<ShoppingCart className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Orders"
              value={(report?.salesSummary.totalOrders ?? 0).toLocaleString('en-IN')}
              delta={`${report?.salesSummary.completedOrders ?? 0} completed`}
              deltaTone="positive"
              tint="lime"
              icon={<FileText className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Avg. order value"
              value={formatINR(report?.salesSummary.averageOrderValue ?? 0)}
              delta={`${report?.salesSummary.cancelledOrders ?? 0} cancelled`}
              deltaTone="neutral"
              tint="lime"
              icon={<Box className="w-4 h-4" strokeWidth={1.7} />}
            />
          </>
        )}
      </section>

      {/* Row: Monthly Revenue Bar Chart (2/3) + Revenue by Category Progress Bars (1/3) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 min-w-0">
          <ChartCard
            title="Revenue trend"
            subtitle={`Sales performance (${period})`}
          >
            {loading && !report ? (
              <Skeleton className="h-[220px] w-full rounded-lg" />
            ) : (
              <BarChart
                data={barData}
                formatValue={formatINR}
                height={220}
                emptyMessage="No sales recorded for this time period."
              />
            )}
          </ChartCard>
        </div>

        <div className="min-w-0">
          <ChartCard
            title="Revenue by category"
            subtitle="Share of total sales"
          >
            {loading && !report ? (
              <div className="space-y-4 py-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-5 w-full" />
                ))}
              </div>
            ) : (
              <ProgressBarList items={categoryBars} />
            )}
          </ChartCard>
        </div>
      </section>

      {/* Top Selling Medicines Table */}
      <section className="bg-surface rounded-card border border-line overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between">
          <h2 className="text-card-title text-ink">Top selling medicines</h2>
          <span className="text-label text-ink-muted tabular-nums">
            {(report?.topSellingMedicines || []).length} items
          </span>
        </div>
        <DataTable
          columns={topMedColumns}
          data={report?.topSellingMedicines || []}
          rowKey={(m) => m.id}
          loading={loading && !report}
          emptyTitle="No sales breakdown available"
          emptyDescription="Completed orders and POS sales will populate top selling medicines here."
          className="border-0 rounded-none"
        />
      </section>

      {/* Transparent Finance Note */}
      {report?.financialSummary.actualProfitUnavailableReason && (
        <div className="rounded-card border border-line bg-surface-subtle px-4 py-3 flex items-start gap-2.5 text-label-md text-ink-muted">
          <Info className="w-4 h-4 text-ink-subtle shrink-0 mt-0.5" strokeWidth={1.7} />
          <span>{report.financialSummary.actualProfitUnavailableReason}</span>
        </div>
      )}
    </div>
  );
};
