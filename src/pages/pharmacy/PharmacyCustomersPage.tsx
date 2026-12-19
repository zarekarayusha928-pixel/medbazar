import React, { useState, useEffect, useCallback } from 'react';
import { usePharmacyScope } from '@/layouts/PharmacyDashboardLayout';
import { userApi } from '@/services/api/userApi';
import { orderApi } from '@/services/api/orderApi';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchInput } from '@/components/ui/SearchInput';
import { DataTable, DataTableColumn } from '@/components/ui/DataTable';
import { StatusPill } from '@/components/ui/StatusPill';
import { Badge } from '@/components/ui/Badge';

interface CustomerRow {
  id: string;
  name: string;
  phone: string;
  ordersCount: number;
  lastOrder: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export const PharmacyCustomersPage: React.FC = () => {
  const { t } = useTranslation(['pharmacy', 'common']);
  const { selectedPharmacyId } = usePharmacyScope();
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [customerList, setCustomerList] = useState<CustomerRow[]>([]);

  const loadCustomers = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      userApi.getUsers({ role: 'CUSTOMER' }),
      orderApi.getOrders({ organizationId: selectedPharmacyId || undefined }).catch(() => []),
    ])
      .then(([users, orders]) => {
        const mapped = (users || []).map((u) => {
          const customerOrders = (orders || []).filter((o) => o.customerId === u.id);
          const latest = customerOrders[0];
          return {
            id: u.id,
            name: u.name,
            phone: u.phone || '—',
            ordersCount: customerOrders.length,
            lastOrder: latest
              ? `${new Date(latest.createdAt).toLocaleDateString('en-IN')} (#${latest.orderNumber})`
              : 'No orders yet',
            status: (u.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE') as 'ACTIVE' | 'INACTIVE',
          };
        });
        setCustomerList(mapped);
      })
      .catch((err: any) => {
        setError(err?.message || 'Unable to load customer directory.');
      })
      .finally(() => setLoading(false));
  }, [selectedPharmacyId]);

  useEffect(() => {
    loadCustomers();
    const onMode = () => loadCustomers();
    window.addEventListener('medbazar:mock-mode-changed', onMode);
    return () => window.removeEventListener('medbazar:mock-mode-changed', onMode);
  }, [loadCustomers]);

  const filtered = customerList.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search)
  );

  const columns: DataTableColumn<CustomerRow>[] = [
    {
      key: 'name',
      header: t('pharmacy:customers.colCustomer', 'Customer'),
      sortable: true,
      render: (c) => (
        <div>
          <span className="font-medium text-ink block">{c.name}</span>
          <span className="text-label text-ink-subtle tabular-nums">ID #{c.id}</span>
        </div>
      ),
    },
    {
      key: 'phone',
      header: t('pharmacy:customers.colPhone', 'Phone'),
      render: (c) => <span className="text-ink-muted tabular-nums">{c.phone}</span>,
    },
    {
      key: 'ordersCount',
      header: t('pharmacy:customers.colOrders', 'Orders'),
      sortable: true,
      sortValue: (c) => c.ordersCount,
      render: (c) => (
        <span className="font-medium text-ink tabular-nums">
          {c.ordersCount}
        </span>
      ),
    },
    {
      key: 'lastOrder',
      header: t('pharmacy:customers.colLastOrder', 'Last order'),
      render: (c) => <span className="text-ink-muted text-label-md">{c.lastOrder}</span>,
    },
    {
      key: 'status',
      header: t('pharmacy:customers.colStatus', 'Status'),
      align: 'right',
      sortable: true,
      render: (c) => <StatusPill status={c.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('pharmacy:customers.title', 'Customers')}
        subtitle={t('pharmacy:customers.subtitle', 'Registered patients, order history, and contact records')}
        badge={<Badge variant="neutral" size="sm">{filtered.length} patients</Badge>}
      />

      <div className="bg-surface rounded-card border border-line shadow-card p-4">
        <div className="max-w-sm">
          <SearchInput
            id="customers-search"
            value={search}
            onChange={setSearch}
            placeholder={t('pharmacy:customers.searchPlaceholder', 'Search patient name or phone...')}
            aria-label={t('pharmacy:customers.searchPlaceholder', 'Search patient name or phone...')}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        rowKey={(c) => c.id}
        loading={loading}
        error={error}
        onRetry={loadCustomers}
        emptyTitle="No customers found"
        emptyDescription="No registered customers match your search criteria."
      />
    </div>
  );
};
