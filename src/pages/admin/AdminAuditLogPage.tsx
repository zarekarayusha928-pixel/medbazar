import React, { useEffect, useState, useCallback } from 'react';
import { adminService } from '@/services/api/adminService';
import { PharmacyActivity } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchInput } from '@/components/ui/SearchInput';
import { DataTable, DataTableColumn } from '@/components/ui/DataTable';
import { StatusPill } from '@/components/ui/StatusPill';
import { Button } from '@/components/ui/Button';
import { RefreshCw } from 'lucide-react';

export const AdminAuditLogPage: React.FC = () => {
  const [activities, setActivities] = useState<PharmacyActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const loadLog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const pharmacies = await adminService.getPharmacies();
      const results = await Promise.all(
        (pharmacies || []).slice(0, 10).map((p) =>
          adminService.getPharmacyActivities(p.id).catch(() => [])
        )
      );
      const merged = results
        .flat()
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setActivities(merged);
    } catch (err: any) {
      setError(err?.message || 'Unable to load platform audit log.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLog();
    const onMode = () => loadLog();
    window.addEventListener('medbazar:mock-mode-changed', onMode);
    return () => window.removeEventListener('medbazar:mock-mode-changed', onMode);
  }, [loadLog]);

  const filtered = activities.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      a.title.toLowerCase().includes(q) ||
      a.description.toLowerCase().includes(q) ||
      a.actor.toLowerCase().includes(q) ||
      a.type.toLowerCase().includes(q)
    );
  });

  const columns: DataTableColumn<PharmacyActivity>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      sortable: true,
      sortValue: (a) => new Date(a.timestamp),
      render: (a) => (
        <span className="text-label-md text-ink-muted tabular-nums whitespace-nowrap">
          {new Date(a.timestamp).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Event',
      sortable: true,
      render: (a) => <StatusPill variant="neutral" label={a.type.replace(/_/g, ' ')} />,
    },
    {
      key: 'title',
      header: 'Action',
      sortable: true,
      render: (a) => (
        <div>
          <p className="font-medium text-ink">{a.title}</p>
          <p className="text-label text-ink-muted mt-0.5">{a.description}</p>
        </div>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      sortable: true,
      align: 'right',
      render: (a) => <span className="text-label-md text-ink-muted">{a.actor}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit log"
        subtitle="Platform verification, onboarding, status changes, and operational activity."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={loadLog}
            isLoading={loading}
            leftIcon={<RefreshCw className="w-4 h-4" strokeWidth={1.7} />}
          >
            Refresh
          </Button>
        }
      />

      <div className="bg-surface rounded-card border border-line shadow-card p-4">
        <div className="max-w-sm">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Filter by action, event type, or actor..."
            aria-label="Filter audit log"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        rowKey={(a) => a.id}
        loading={loading}
        error={error}
        onRetry={loadLog}
        emptyTitle="No audit events found"
        emptyDescription="No platform activity events are recorded for this mode or filter yet."
      />
    </div>
  );
};
