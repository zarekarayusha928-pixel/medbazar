import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  ShoppingCart,
  FileText,
  Download,
  Plus,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { adminService, AdminDashboardMetrics } from '@/services/api/adminService';
import { Pharmacy } from '@/types';
import { useToast } from '@/components/ui/Toast';
import { PageHeader } from '@/components/ui/PageHeader';
import { KpiCard } from '@/components/ui/KpiCard';
import { Button } from '@/components/ui/Button';
import { DataTable, DataTableColumn } from '@/components/ui/DataTable';
import { StatusPill } from '@/components/ui/StatusPill';
import { SkeletonKpiCard, Skeleton } from '@/components/ui/Skeleton';

export const AdminOverviewPage: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<AdminDashboardMetrics>({
    totalPharmacies: 0,
    activePharmacies: 0,
    branches: 0,
    customers: 0,
    orders: 0,
    platformSales: 0,
    pendingVerifications: 0,
  });
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [m, pharms] = await Promise.all([
        adminService.getDashboardMetrics(),
        adminService.getPharmacies(),
      ]);
      setMetrics(m);
      setPharmacies(pharms || []);
    } catch (err: any) {
      const msg = err?.message || 'Failed to load platform overview metrics';
      setError(msg);
      showToast('Data Error', msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
    const onMode = () => loadData();
    window.addEventListener('medbazar:mock-mode-changed', onMode);
    return () => window.removeEventListener('medbazar:mock-mode-changed', onMode);
  }, [loadData]);

  const handleExportCsv = () => {
    const header = ['Pharmacy', 'City', 'Status', 'Branches', 'License Number', 'Email'];
    const rows = pharmacies.map((p) => [
      `"${(p.name || '').replace(/"/g, '""')}"`,
      `"${(p.city || '').replace(/"/g, '""')}"`,
      p.status,
      p.branchCount ?? 0,
      `"${(p.licenseNumber || '').replace(/"/g, '""')}"`,
      `"${(p.email || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `medbazar-pharmacies-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported', 'Pharmacy directory CSV downloaded.', 'success');
  };

  const pendingApprovals = pharmacies.filter((p) => p.status === 'PENDING');

  const pharmacyColumns: DataTableColumn<Pharmacy>[] = [
    {
      key: 'name',
      header: 'Pharmacy',
      sortable: true,
      render: (p) => (
        <Link
          to={`/admin/pharmacies/${p.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-medium text-ink hover:underline"
        >
          {p.name}
        </Link>
      ),
    },
    {
      key: 'city',
      header: 'City',
      sortable: true,
      render: (p) => <span className="text-ink-muted">{p.city || '—'}</span>,
    },
    {
      key: 'branchCount',
      header: 'Branches',
      sortable: true,
      sortValue: (p) => p.branchCount ?? 0,
      render: (p) => <span className="tabular-nums">{p.branchCount ?? 0}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      align: 'right',
      sortable: true,
      render: (p) => (
        <StatusPill
          status={p.status === 'PENDING' ? 'IN_REVIEW' : p.status}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header matching MedBazar-2 */}
      <PageHeader
        title={t('admin:overview.title', 'Platform overview')}
        subtitle={t('admin:overview.subtitle', 'Pharmacies, orders and approvals across Med Bazar.')}
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={handleExportCsv}
              disabled={pharmacies.length === 0}
              leftIcon={<Download className="w-4 h-4" strokeWidth={1.7} />}
            >
              Export
            </Button>
            <Link to="/admin/pharmacies">
              <Button size="md" leftIcon={<Plus className="w-4 h-4" strokeWidth={1.7} />}>
                Add pharmacy
              </Button>
            </Link>
          </>
        }
      />

      {/* 4 KPI Cards Row (soft lime icon tiles matching MedBazar-2) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5" aria-label="Platform metrics">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <SkeletonKpiCard key={i} />)
        ) : (
          <>
            <KpiCard
              label="Pharmacies"
              value={metrics.totalPharmacies.toLocaleString('en-IN')}
              delta={`${metrics.activePharmacies} active`}
              deltaTone="positive"
              tint="lime"
              icon={<ShieldCheck className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Active customers"
              value={metrics.customers.toLocaleString('en-IN')}
              delta={`${metrics.branches} branches live`}
              deltaTone="positive"
              tint="lime"
              icon={<Users className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Orders"
              value={metrics.orders.toLocaleString('en-IN')}
              delta={`GMV ₹${Math.round(metrics.platformSales).toLocaleString('en-IN')}`}
              deltaTone="positive"
              tint="lime"
              icon={<ShoppingCart className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Pending approvals"
              value={(metrics.pendingVerifications || pendingApprovals.length).toLocaleString('en-IN')}
              delta={pendingApprovals.length > 0 ? 'Needs review' : 'All caught up'}
              deltaTone={pendingApprovals.length > 0 ? 'negative' : 'positive'}
              tint="lime"
              icon={<FileText className="w-4 h-4" strokeWidth={1.7} />}
            />
          </>
        )}
      </section>

      {/* Main 2-Column Grid: Pharmacies table (2/3) + Pending approvals queue (1/3) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 bg-surface rounded-card border border-line shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <h2 className="text-card-title text-ink">Pharmacies</h2>
            <Link
              to="/admin/pharmacies"
              className="text-label-md font-medium text-ink-muted hover:text-ink transition-colors"
            >
              View all
            </Link>
          </div>
          <DataTable
            columns={pharmacyColumns}
            data={pharmacies.slice(0, 8)}
            rowKey={(p) => p.id}
            loading={loading}
            error={error}
            onRetry={loadData}
            onRowClick={(p) => navigate(`/admin/pharmacies/${p.id}`)}
            emptyTitle="No pharmacies registered"
            emptyDescription="Onboard your first pharmacy to populate the network."
            className="border-0 rounded-none"
          />
        </div>

        {/* Pending Approvals Card */}
        <div className="bg-surface rounded-card border border-line shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-line">
            <h2 className="text-card-title text-ink">Pending approvals</h2>
            <p className="text-label-md text-ink-muted mt-0.5">License verification</p>
          </div>

          {loading ? (
            <div className="p-5 space-y-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : pendingApprovals.length === 0 ? (
            <div className="px-5 py-10 text-center text-label-md text-ink-muted">
              No pharmacies awaiting license review.
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {pendingApprovals.slice(0, 6).map((p) => (
                <li key={p.id} className="px-5 py-4 flex items-center justify-between gap-3 hover:bg-surface-subtle transition-colors">
                  <div className="min-w-0">
                    <p className="text-body font-medium text-ink truncate">{p.name}</p>
                    <p className="text-label text-ink-muted truncate mt-0.5">
                      Drug license{p.city ? ` • ${p.city}` : ''}
                    </p>
                  </div>
                  <Link to="/admin/verifications" className="shrink-0">
                    <Button variant="secondary" size="sm">
                      Review
                    </Button>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};
