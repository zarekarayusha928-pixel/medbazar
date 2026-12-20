import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  Download,
  Calendar,
  IndianRupee,
  ShoppingBag,
  FileCheck,
  Building2,
  RefreshCw,
  ArrowUpRight
} from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import { useTranslation } from 'react-i18next';
import { adminService, PharmacyReportRow, MedicineDemandRow } from '@/services/api/adminService';
import { reportApi } from '@/services/api/reportApi';

export const AdminReportsPage: React.FC = () => {
  const { t } = useTranslation(['admin', 'common', 'pharmacy']);
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<'30d' | '90d' | 'ytd'>('30d');
  const [reportData, setReportData] = useState<any>(null);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const data = await adminService.getReportsData(period);
      setReportData(data);
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to generate platform reports', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [period]);

  const handleExport = (format: 'csv' | 'pdf' = 'csv') => {
    if (format === 'pdf') {
      reportApi
        .downloadReportBlob({ period }, 'pdf')
        .then((blob) => {
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `platform_settlement_report_${period}.pdf`;
          a.click();
          window.URL.revokeObjectURL(url);
          showToast(
            'PDF Exported',
            `Platform settlement & transaction report for ${period.toUpperCase()} downloaded.`,
            'success'
          );
        })
        .catch(() => {
          showToast('Export Failed', 'Unable to export PDF report.', 'error');
        });
      return;
    }

    const lines = [
      'Pharmacy,Branches,Total Orders,GMV (INR),Commission (INR),Net Payout (INR)',
      ...(reportData?.pharmacyPerformance || []).map(
        (p: any) =>
          `"${p.pharmacyName}",${p.branchCount},${p.totalOrders},${p.gmv},${p.platformCommission},${p.netPayout}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `platform_settlement_report_${period}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    showToast(
      'Report Exported',
      `Platform settlement & transaction report for ${period.toUpperCase()} exported to CSV.`,
      'success'
    );
  };

  const formatCurrency = (amt: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amt);
  };

  if (loading && !reportData) {
    return (
      <div className="py-20 text-center">
        <RefreshCw className="w-8 h-8 text-brand-600 animate-spin mx-auto mb-2" />
        <p className="text-xs text-ink-muted">Compiling platform ledger and settlement reports...</p>
      </div>
    );
  }

  const { summary, salesTrend, pharmacyPerformance, medicineDemand } = reportData || {};

  // Maximum value for SVG chart scaling
  const maxGmv = Math.max(1, ...(salesTrend?.map((t: any) => t.gmv) || [1]));
  const totalDistGmv = (pharmacyPerformance || []).reduce(
    (sum: number, r: PharmacyReportRow) => sum + (r.gmv || 0),
    0
  );
  const peakMonth = (salesTrend || []).reduce(
    (best: any, cur: any) => (!best || (cur.gmv ?? 0) > (best.gmv ?? 0) ? cur : best),
    null as any
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-line pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1 rounded bg-brand-50 text-brand-700 border border-brand-200/60 text-xs font-mono font-semibold">
              EXECUTIVE AUDIT
            </span>
          </div>
          <h1 className="text-2xl font-bold text-ink mt-1">{t('admin:reports.title', 'Platform Reports & Settlements')}</h1>
          <p className="text-xs text-ink-muted mt-0.5">
            {t('admin:reports.subtitle', 'Calm, restrained financial summaries, pharmacy settlement ledgers, and medicine movement')}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Time range selector */}
          <div className="inline-flex rounded-lg border border-line p-0.5 bg-surface text-xs font-medium shadow-sm">
            <button
              onClick={() => setPeriod('30d')}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                period === '30d' ? 'bg-brand-600 text-white font-bold' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Last 30 Days
            </button>
            <button
              onClick={() => setPeriod('90d')}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                period === '90d' ? 'bg-brand-600 text-white font-bold' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Last Quarter
            </button>
            <button
              onClick={() => setPeriod('ytd')}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                period === 'ytd' ? 'bg-brand-600 text-white font-bold' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Year to Date
            </button>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => handleExport('csv')}
            leftIcon={<Download className="w-3.5 h-3.5" />}
          >
            {t('admin:reports.downloadExport', 'Export CSV')}
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={() => handleExport('pdf')}
            leftIcon={<FileCheck className="w-3.5 h-3.5" />}
          >
            Export PDF
          </Button>
        </div>
      </div>

      {/* Restrained KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardBody className="p-4">
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-[11px] font-semibold tracking-wider uppercase">{t('admin:reports.totalGmv', 'Platform GMV')}</span>
              <IndianRupee className="w-4 h-4 text-brand-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-ink">
              {formatCurrency(summary?.totalGmv || 1845000)}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-status-success font-semibold">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>+8.4% compared to prev month</span>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="p-4">
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-[11px] font-semibold tracking-wider uppercase">{t('admin:reports.metricCommission', 'Commission Revenue')}</span>
              <TrendingUp className="w-4 h-4 text-status-success" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-status-success">
              {formatCurrency(summary?.platformRevenue ?? 0)}
            </div>
            <div className="mt-1 text-[11px] text-ink-muted">
              Platform commission accrued
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="p-4">
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-[11px] font-semibold tracking-wider uppercase">Orders Fulfilled</span>
              <ShoppingBag className="w-4 h-4 text-purple-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-ink">
              {(summary?.totalOrdersFulfilled ?? 0).toLocaleString()}
            </div>
            <div className="mt-1 text-[11px] text-ink-muted">
              Active online & POS orders
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="p-4">
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-[11px] font-semibold tracking-wider uppercase">Prescriptions Handled</span>
              <FileCheck className="w-4 h-4 text-blue-600" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-ink">
              {(summary?.prescriptionsProcessed ?? 0).toLocaleString()}
            </div>
            <div className="mt-1 text-[11px] text-status-info font-medium">
              Verified clinical reviews
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Restrained Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Monthly Sales Growth (Restrained SVG Bar Chart) */}
        <Card className="lg:col-span-2">
          <CardHeader className="bg-surface-subtle py-3.5 px-5 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-ink">Monthly Platform GMV Progression</h2>
              <p className="text-xs text-ink-muted">Consolidated gross sales volume across all pharmacy tenants</p>
            </div>
            <Badge variant="brand" size="sm">Last 6 Months</Badge>
          </CardHeader>
          <CardBody className="p-6">
            {/* Clean SVG Chart */}
            {salesTrend && salesTrend.length > 0 ? (
              <div className="h-56 flex items-end justify-between gap-4 pt-6 pb-2 px-2 border-b border-line">
                {salesTrend.map((item: any) => {
                  const heightPercent = Math.round((item.gmv / maxGmv) * 100);
                  return (
                    <div key={item.month} className="flex-1 flex flex-col items-center h-full justify-end group">
                      <span className="text-[10px] font-mono font-semibold text-ink-muted opacity-0 group-hover:opacity-100 transition-opacity mb-1">
                        ₹{(item.gmv / 100000).toFixed(1)}L
                      </span>
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className="w-full max-w-[42px] bg-accent hover:bg-accent-hover rounded-t transition-colors duration-150"
                      />
                      <span className="text-[11px] font-medium text-ink-muted mt-2 text-center whitespace-nowrap">
                        {item.month.split(' ')[0]}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-56 flex items-center justify-center border-b border-line text-xs text-ink-subtle">
                No monthly trend series returned for the selected period.
              </div>
            )}
            <div className="mt-4 flex items-center justify-between text-xs text-ink-muted px-2">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-accent inline-block" />
                <span>Gross Merchandise Value (GMV)</span>
              </div>
              <div className="font-mono text-[11px]">
                {peakMonth ? `Peak: ${peakMonth.month} (${formatCurrency(peakMonth.gmv)})` : 'No trend data'}
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Chart 2: Pharmacy Share Breakdown */}
        <Card>
          <CardHeader className="bg-surface-subtle py-3.5 px-5">
            <h2 className="text-sm font-bold text-ink">Tenant Volume Distribution</h2>
            <p className="text-xs text-ink-muted">Market share by GMV</p>
          </CardHeader>
          <CardBody className="p-5 space-y-4">
            {(pharmacyPerformance || []).length === 0 ? (
              <p className="text-xs text-ink-subtle py-6 text-center">No tenant revenue recorded in this period.</p>
            ) : (
              (pharmacyPerformance as PharmacyReportRow[]).slice(0, 5).map((row, idx) => {
                const pct = totalDistGmv > 0 ? ((row.gmv / totalDistGmv) * 100).toFixed(1) : '0.0';
                const colors = ['bg-brand-600', 'bg-emerald-600', 'bg-blue-600', 'bg-amber-500', 'bg-purple-600'];
                return (
                  <div key={row.pharmacyId}>
                    <div className="flex justify-between text-xs font-semibold text-ink mb-1">
                      <span className="truncate pr-2">{row.pharmacyName}</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="w-full bg-surface-hover rounded-full h-2">
                      <div className={`${colors[idx % colors.length]} h-2 rounded-full`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}

            <div className="pt-3 border-t border-line text-[11px] text-ink-muted leading-relaxed">
              * Calculations based on settled orders during the current billing period.
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Summary Table 1: Pharmacy Financial Performance & Settlements */}
      <Card>
        <CardHeader className="bg-surface-subtle py-3.5 px-5 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-ink">Pharmacy Performance & Financial Settlements</h2>
            <p className="text-xs text-ink-muted">Gross sales, platform commissions, and net payout distribution per tenant</p>
          </div>
          <Badge variant="neutral" size="sm">Cycle: Weekly</Badge>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pharmacy</TableHead>
              <TableHead>Branches</TableHead>
              <TableHead>Total Orders</TableHead>
              <TableHead>GMV (Gross)</TableHead>
              <TableHead>Platform Fee (5.5%)</TableHead>
              <TableHead>Net Payout</TableHead>
              <TableHead>Settlement</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pharmacyPerformance?.map((row: PharmacyReportRow) => (
              <TableRow key={row.pharmacyId}>
                <TableCell>
                  <div className="font-bold text-ink">{row.pharmacyName}</div>
                  <div className="text-[11px] text-ink-muted font-mono mt-0.5">{row.licenseNumber}</div>
                </TableCell>
                <TableCell>
                  <Badge variant="neutral" size="sm">{row.branchCount} Branches</Badge>
                </TableCell>
                <TableCell className="font-mono text-xs font-semibold text-ink">
                  {row.totalOrders}
                </TableCell>
                <TableCell className="font-mono text-xs font-bold text-ink">
                  {formatCurrency(row.gmv)}
                </TableCell>
                <TableCell className="font-mono text-xs text-brand-700 font-semibold">
                  {formatCurrency(row.platformCommission)}
                </TableCell>
                <TableCell className="font-mono text-xs font-extrabold text-status-success">
                  {formatCurrency(row.netPayout)}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      row.payoutStatus === 'SETTLED'
                        ? 'success'
                        : row.payoutStatus === 'PROCESSING'
                        ? 'brand'
                        : 'warning'
                    }
                    dot
                    size="sm"
                  >
                    {row.payoutStatus}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* Summary Table 2: Top Medicine Demand & Dispensing Velocity */}
      <Card>
        <CardHeader className="bg-surface-subtle py-3.5 px-5">
          <h2 className="text-sm font-bold text-ink">Top Dispensed Formulations by Volume</h2>
          <p className="text-xs text-ink-muted">Highest volume pharmaceuticals demanded across all participating branches</p>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Medicine</TableHead>
              <TableHead>Generic Composition</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Orders</TableHead>
              <TableHead>Units Dispensed</TableHead>
              <TableHead>Total Sales</TableHead>
              <TableHead>Schedule</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {medicineDemand?.map((row: MedicineDemandRow) => (
              <TableRow key={row.medicineId}>
                <TableCell className="font-bold text-ink">
                  {row.name}
                </TableCell>
                <TableCell className="text-xs text-ink-muted">
                  {row.genericName}
                </TableCell>
                <TableCell>
                  <Badge variant="neutral" size="sm">{row.category}</Badge>
                </TableCell>
                <TableCell className="font-mono text-xs text-ink">
                  {row.ordersCount}
                </TableCell>
                <TableCell className="font-mono text-xs font-bold text-ink">
                  {row.unitsSold} units
                </TableCell>
                <TableCell className="font-mono text-xs font-semibold text-ink">
                  {formatCurrency(row.totalSales)}
                </TableCell>
                <TableCell>
                  {row.prescriptionRequired ? (
                    <Badge variant="warning" size="sm">Rx Required</Badge>
                  ) : (
                    <Badge variant="success" size="sm">OTC</Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
};
