import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { FileText, BarChart3, ShieldAlert, PackageCheck, Plus, RefreshCw, Truck } from 'lucide-react';
import { clsx } from 'clsx';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { PageHeader } from '@/components/ui/PageHeader';
import { KpiCard } from '@/components/ui/KpiCard';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { DataTable, DataTableColumn } from '@/components/ui/DataTable';
import { StatusPill } from '@/components/ui/StatusPill';
import { SearchInput } from '@/components/ui/SearchInput';
import { ErrorState } from '@/components/ui/ErrorState';
import { SkeletonKpiCard } from '@/components/ui/Skeleton';
import { purchaseApi } from '@/services/api/purchaseApi';
import { supplierApi } from '@/services/api/supplierApi';
import { medicineApi } from '@/services/api/medicineApi';
import { usePharmacyScope } from '@/layouts/PharmacyDashboardLayout';
import { PurchaseOrder, Supplier, Medicine } from '@/types';
import { useTranslation } from 'react-i18next';

type PoFilter = 'ALL' | 'PENDING' | 'RECEIVED' | 'CANCELLED';

const formatINR = (amount: number): string =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);

export const PharmacyPurchasesPage: React.FC = () => {
  const { t } = useTranslation(['pharmacy', 'common']);
  const { showToast } = useToast();
  const { activeBranch, selectedPharmacyId } = usePharmacyScope();

  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PoFilter>('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSuppliersOpen, setIsSuppliersOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receivingId, setReceivingId] = useState<string | null>(null);

  // New PO form
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  const [supplierName, setSupplierName] = useState('');
  const [itemsSummary, setItemsSummary] = useState('');
  const [itemsCount, setItemsCount] = useState(10);
  const [total, setTotal] = useState(0);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [poData, supData, medData] = await Promise.all([
        purchaseApi.getPurchases({ organizationId: selectedPharmacyId || undefined }),
        supplierApi.getSuppliers().catch(() => []),
        medicineApi.getMedicines().catch(() => []),
      ]);
      setPurchases(poData || []);
      setSuppliers(supData || []);
      setMedicines(medData || []);
      if (supData && supData.length > 0 && !selectedSupplierId) {
        setSelectedSupplierId(supData[0].id);
        setSupplierName(supData[0].name);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to fetch purchase orders.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedPharmacyId, selectedSupplierId]);

  useEffect(() => {
    loadData();
    const onMode = () => loadData();
    window.addEventListener('medbazar:mock-mode-changed', onMode);
    return () => window.removeEventListener('medbazar:mock-mode-changed', onMode);
  }, [loadData]);

  const metrics = useMemo(() => {
    const open = purchases.filter((p) => p.status === 'PENDING').length;
    const received = purchases.filter((p) => p.status === 'RECEIVED').length;
    const cancelled = purchases.filter((p) => p.status === 'CANCELLED').length;
    const totalSpend = purchases.reduce((sum, p) => sum + (p.total || 0), 0);
    return { open, received, cancelled, totalSpend };
  }, [purchases]);

  const filtered = useMemo(() => {
    return purchases.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.supplierName.toLowerCase().includes(q) ||
          p.purchaseNumber.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [purchases, statusFilter, search]);

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierName.trim()) {
      showToast('Validation Error', 'Please select or enter a supplier name.', 'error');
      return;
    }
    try {
      setIsSubmitting(true);
      const newPO = await purchaseApi.createPurchase({
        supplierName: supplierName.trim(),
        organizationId: selectedPharmacyId || activeBranch.organizationId,
        branchId: activeBranch.id,
        branchName: activeBranch.name,
        itemsCount: Number(itemsCount),
        itemsSummary: itemsSummary.trim() || 'Standard wholesale order',
        total: Number(total),
        items: [
          {
            medicineId: medicines[0]?.id || 'med_1',
            batchNumber: `BAT-${Date.now().toString().slice(-4)}`,
            expiryDate: new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0],
            quantity: Number(itemsCount),
            unitPrice: Number(total) / (Number(itemsCount) || 1),
          },
        ],
      });
      setPurchases((prev) => [newPO, ...prev]);
      showToast('Purchase Order Created', `Generated ${newPO.purchaseNumber} for ${supplierName}.`, 'success');
      setIsModalOpen(false);
    } catch (err: any) {
      showToast('Error', err.message || 'Failed to create purchase order.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReceiveStock = async (id: string) => {
    try {
      setReceivingId(id);
      const updated = await purchaseApi.receivePurchase(id);
      setPurchases((prev) => prev.map((p) => (p.id === id ? updated : p)));
      showToast('Stock Received', 'Purchase order items booked into branch inventory.', 'success');
    } catch (err: any) {
      showToast('Receive Failed', err.message || 'Failed to receive stock.', 'error');
    } finally {
      setReceivingId(null);
    }
  };

  const columns: DataTableColumn<PurchaseOrder>[] = [
    {
      key: 'purchaseNumber',
      header: 'PO number',
      sortable: true,
      render: (po) => <span className="font-medium text-ink tabular-nums">{po.purchaseNumber}</span>,
    },
    {
      key: 'supplierName',
      header: 'Supplier',
      sortable: true,
      render: (po) => (
        <div className="min-w-0">
          <span className="font-medium text-ink block truncate">{po.supplierName}</span>
          {po.itemsSummary && (
            <span className="text-label text-ink-muted block truncate max-w-xs">{po.itemsSummary}</span>
          )}
        </div>
      ),
    },
    {
      key: 'itemsCount',
      header: 'Items',
      sortable: true,
      sortValue: (po) => po.itemsCount,
      render: (po) => <span className="tabular-nums text-ink-muted">{po.itemsCount}</span>,
    },
    {
      key: 'total',
      header: 'Total',
      sortable: true,
      sortValue: (po) => po.total,
      render: (po) => <span className="font-medium text-ink tabular-nums">{formatINR(po.total)}</span>,
    },
    {
      key: 'purchaseDate',
      header: 'Date',
      sortable: true,
      sortValue: (po) => new Date(po.purchaseDate),
      render: (po) => (
        <span className="text-label-md text-ink-muted tabular-nums">
          {po.purchaseDate ? new Date(po.purchaseDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (po) => <StatusPill status={po.status} />,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (po) =>
        po.status === 'PENDING' ? (
          <Button
            variant="secondary"
            size="sm"
            isLoading={receivingId === po.id}
            onClick={(e) => {
              e.stopPropagation();
              handleReceiveStock(po.id);
            }}
          >
            Receive stock
          </Button>
        ) : (
          <span className="text-label text-ink-subtle">—</span>
        ),
    },
  ];

  if (error && purchases.length === 0) {
    return (
      <div className="py-12 max-w-xl mx-auto">
        <ErrorState title="Procurement service unavailable" message={error} onRetry={loadData} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('pharmacy:purchases.title', 'Purchase orders')}
        subtitle="Track orders placed with your suppliers."
        actions={
          <>
            <Button variant="secondary" size="md" onClick={() => setIsSuppliersOpen(true)} leftIcon={<Truck className="w-4 h-4" strokeWidth={1.7} />}>
              Suppliers
            </Button>
            <Button variant="ghost" size="md" onClick={loadData} aria-label="Refresh purchase orders">
              <RefreshCw className="w-4 h-4" strokeWidth={1.7} />
            </Button>
            <Button size="md" onClick={() => setIsModalOpen(true)} leftIcon={<Plus className="w-4 h-4" strokeWidth={1.7} />}>
              Create PO
            </Button>
          </>
        }
      />

      {/* 4 KPI Cards matching Dark-09 */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {isLoading && purchases.length === 0 ? (
          Array.from({ length: 4 }).map((_, i) => <SkeletonKpiCard key={i} />)
        ) : (
          <>
            <KpiCard
              label="Open POs"
              value={metrics.open}
              delta={metrics.open > 0 ? 'Awaiting delivery' : 'No open POs'}
              deltaTone="neutral"
              tint="lime"
              icon={<FileText className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Total value"
              value={formatINR(metrics.totalSpend)}
              delta={`${purchases.length} orders logged`}
              deltaTone="positive"
              tint="lime"
              icon={<BarChart3 className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Cancelled"
              value={metrics.cancelled}
              delta={metrics.cancelled > 0 ? 'Needs follow-up' : 'None cancelled'}
              deltaTone={metrics.cancelled > 0 ? 'negative' : 'neutral'}
              tint="lime"
              icon={<ShieldAlert className="w-4 h-4" strokeWidth={1.7} />}
            />
            <KpiCard
              label="Received"
              value={metrics.received}
              delta="Booked to stock"
              deltaTone="positive"
              tint="lime"
              icon={<PackageCheck className="w-4 h-4" strokeWidth={1.7} />}
            />
          </>
        )}
      </section>

      {/* Filter Pills + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {([
            { id: 'ALL', label: 'All' },
            { id: 'PENDING', label: 'Pending' },
            { id: 'RECEIVED', label: 'Received' },
            { id: 'CANCELLED', label: 'Cancelled' },
          ] as const).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={clsx(
                  'px-4 py-1.5 rounded-full text-label-md font-medium whitespace-nowrap border transition-colors',
                  active
                    ? 'bg-accent text-accent-ink border-accent font-semibold'
                    : 'bg-surface text-ink-muted border-line hover:text-ink hover:border-line-strong'
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="w-full sm:w-72">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search PO number or supplier..."
            aria-label="Search purchase orders"
          />
        </div>
      </div>

      {/* PO DataTable */}
      <DataTable
        columns={columns}
        data={filtered}
        rowKey={(po) => po.id}
        loading={isLoading && purchases.length === 0}
        error={error}
        onRetry={loadData}
        emptyTitle="No purchase orders found"
        emptyDescription="Create a new purchase order to restock branch inventory from suppliers."
        emptyActionLabel="Create PO"
        onEmptyAction={() => setIsModalOpen(true)}
      />

      {/* Create PO Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create purchase order"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" form="create-po-form" isLoading={isSubmitting}>
              Create PO
            </Button>
          </>
        }
      >
        <form id="create-po-form" onSubmit={handleCreatePO} className="space-y-4">
          {suppliers.length > 0 && (
            <Select
              label="Registered supplier"
              value={selectedSupplierId}
              onChange={(e) => {
                setSelectedSupplierId(e.target.value);
                const match = suppliers.find((s) => s.id === e.target.value);
                if (match) setSupplierName(match.name);
              }}
              options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
            />
          )}
          <Input
            label="Supplier name"
            required
            value={supplierName}
            onChange={(e) => setSupplierName(e.target.value)}
            placeholder="Enter distributor / supplier name"
          />
          <Textarea
            label="Items summary"
            value={itemsSummary}
            onChange={(e) => setItemsSummary(e.target.value)}
            placeholder="e.g. Paracetamol 500mg (100 strips), Azithromycin 500mg (50 strips)"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Total units"
              type="number"
              min={1}
              required
              value={itemsCount}
              onChange={(e) => setItemsCount(Number(e.target.value))}
            />
            <Input
              label="Order total (₹)"
              type="number"
              min={0}
              step="0.01"
              required
              value={total}
              onChange={(e) => setTotal(Number(e.target.value))}
            />
          </div>
        </form>
      </Modal>

      {/* Suppliers Directory Modal */}
      <Modal
        isOpen={isSuppliersOpen}
        onClose={() => setIsSuppliersOpen(false)}
        title="Suppliers directory"
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => setIsSuppliersOpen(false)}>
            Close
          </Button>
        }
      >
        {suppliers.length === 0 ? (
          <p className="text-body text-ink-muted py-6 text-center">No registered suppliers found.</p>
        ) : (
          <div className="divide-y divide-line border border-line rounded-card overflow-hidden">
            {suppliers.map((s) => (
              <div key={s.id} className="px-4 py-3.5 bg-surface flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-body font-medium text-ink truncate">{s.name}</p>
                  <p className="text-label text-ink-muted truncate">{s.contactPerson || s.email || '—'}</p>
                </div>
                <span className="text-label-md text-ink-muted tabular-nums shrink-0">{s.phone}</span>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};
