import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Package, Search, Plus, RefreshCw, ArrowRightLeft, Sparkles, Barcode, Layers, Tag, ShieldAlert, Box, Loader2, Download } from 'lucide-react';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { StatusPill } from '@/components/ui/StatusPill';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { inventoryApi } from '@/services/api/inventoryApi';
import { medicineApi } from '@/services/api/medicineApi';
import { pharmacyApi } from '@/services/api/pharmacyApi';
import { usePharmacyScope } from '@/layouts/PharmacyDashboardLayout';
import { Inventory, Category, Branch } from '@/types';
import { LoadingState } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { useTranslation } from 'react-i18next';

type InventoryView = 'levels' | 'medicines' | 'categories' | 'brands' | 'units' | 'batches' | 'expiry' | 'barcode' | 'add';

export const PharmacyInventoryPage: React.FC = () => {
  const { t } = useTranslation(['pharmacy', 'common', 'customer']);
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawView = (searchParams.get('view') || 'levels') as InventoryView;
  const validViews: InventoryView[] = ['levels', 'medicines', 'categories', 'brands', 'units', 'batches', 'expiry', 'barcode', 'add'];
  const activeView: InventoryView = validViews.includes(rawView) ? rawView : 'levels';

  const { activeBranch, selectedPharmacyId } = usePharmacyScope();
  const [inventory, setInventory] = useState<Inventory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState('ALL'); // ALL, IN_STOCK, LOW_STOCK, OUT_OF_STOCK
  const [expiryFilter, setExpiryFilter] = useState(rawView === 'expiry' ? 'EXPIRING' : 'ALL'); // ALL, EXPIRING, VALID

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) setSearch(qParam);
    if (searchParams.get('view') === 'expiry') setExpiryFilter('EXPIRING');
    else if (expiryFilter === 'EXPIRING' && searchParams.get('view') !== 'expiry') setExpiryFilter('ALL');
  }, [searchParams]);

  const setView = (v: InventoryView) => {
    const next = new URLSearchParams(searchParams);
    next.set('view', v);
    setSearchParams(next, { replace: true });
  };

  // Stock Adjustment modal
  const [editingItem, setEditingItem] = useState<Inventory | null>(null);
  const [adjustQty, setAdjustQty] = useState<number>(0);
  const [adjustReason, setAdjustReason] = useState('Audit Correction');
  const [isAdjusting, setIsAdjusting] = useState(false);

  // Add Medicine form state (Dark-06-add-medicine-form layout)
  const [medRxRequired, setMedRxRequired] = useState(false);
  const [medGenericName, setMedGenericName] = useState('');
  const [medBarcode, setMedBarcode] = useState('');
  const [medUnit, setMedUnit] = useState('Strip');
  const [medManufacturer, setMedManufacturer] = useState('');
  const [medPurchasePrice, setMedPurchasePrice] = useState(0);
  const [medGst, setMedGst] = useState('5%');
  const [medReorder, setMedReorder] = useState(20);

  const handleExportInventoryCsv = () => {
    const header = ['Medicine', 'Category', 'Batch', 'Stock', 'Price', 'Expiry', 'Status'];
    const rows = filtered.map((i) => [
      `"${(i.medicine?.name || '').replace(/"/g, '""')}"`,
      `"${(i.medicine?.categoryName || '').replace(/"/g, '""')}"`,
      `"${(i.batches?.[0]?.batchNumber || '').replace(/"/g, '""')}"`,
      i.quantity,
      i.sellingPrice,
      i.batches?.[0]?.expiryDate?.split('T')[0] || '',
      getComputedState(i),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medbazar-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported', 'Inventory CSV downloaded.', 'success');
  };

  // Add batch modal
  const [isAddBatchOpen, setIsAddBatchOpen] = useState(false);
  const [newMedicineName, setNewMedicineName] = useState('Paracetamol 650mg');
  const [newBatchNo, setNewBatchNo] = useState('BCH-2026-108');
  const [newExpiry, setNewExpiry] = useState('2028-06-30');
  const [newQuantity, setNewQuantity] = useState(100);
  const [newPrice, setNewPrice] = useState(30.00);
  const [isAddingBatch, setIsAddingBatch] = useState(false);

  // Transfer stock modal
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [transferItem, setTransferItem] = useState<Inventory | null>(null);
  const [destBranchId, setDestBranchId] = useState('');
  const [transferQuantity, setTransferQuantity] = useState(10);
  const [transferNotes, setTransferNotes] = useState('Inter-branch stock rebalancing');
  const [isTransferring, setIsTransferring] = useState(false);

  // Load Inventory data from API
  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [invData, catData, branchData] = await Promise.all([
        inventoryApi.getInventory({ organizationId: selectedPharmacyId || undefined }),
        medicineApi.getCategories().catch(() => []),
        pharmacyApi.getBranches(selectedPharmacyId || undefined).catch(() => []),
      ]);
      setInventory(invData);
      setCategories(catData);
      setBranches(branchData);
    } catch (err: any) {
      setError(err.message || 'Failed to load branch inventory. Please verify your connection.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Helper to check if expiring soon (<= 90 days) using ONLY real batch expiry dates
  const isExpiringSoon = (item: Inventory) => {
    const expStr = item.batches?.[0]?.expiryDate;
    if (!expStr) return false;
    const expDate = new Date(expStr).getTime();
    if (Number.isNaN(expDate)) return false;
    const diffDays = (expDate - Date.now()) / (1000 * 3600 * 24);
    return diffDays <= 90;
  };

  const brandSummary = useMemo(() => {
    const map = new Map<string, { brand: string; items: number; units: number }>();
    inventory.forEach((item) => {
      const brand = item.medicine?.brand?.trim() || 'Unspecified';
      const cur = map.get(brand) || { brand, items: 0, units: 0 };
      cur.items += 1;
      cur.units += item.quantity || 0;
      map.set(brand, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.units - a.units);
  }, [inventory]);

  const categorySummary = useMemo(() => {
    return categories.map((cat) => {
      const matched = inventory.filter((i) => i.medicine?.categoryId === cat.id);
      return {
        id: cat.id,
        name: cat.name,
        description: cat.description || '—',
        skus: matched.length,
        units: matched.reduce((s, i) => s + (i.quantity || 0), 0),
      };
    });
  }, [categories, inventory]);

  const getComputedState = (item: Inventory): 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'EXPIRING' => {
    if (isExpiringSoon(item)) return 'EXPIRING';
    if (item.quantity === 0) return 'OUT_OF_STOCK';
    if (item.quantity <= item.reorderLevel) return 'LOW_STOCK';
    return 'IN_STOCK';
  };

  const filtered = inventory.filter((item) => {
    // Search
    if (search.trim()) {
      const q = search.toLowerCase();
      const mName = item.medicine?.name.toLowerCase() || '';
      const bBrand = item.medicine?.brand.toLowerCase() || '';
      const batchNo = (item.batches?.[0]?.batchNumber || '').toLowerCase();
      if (!mName.includes(q) && !bBrand.includes(q) && !batchNo.includes(q)) {
        return false;
      }
    }

    // Branch filter
    if (branchFilter !== 'ALL' && item.branchId !== branchFilter) {
      return false;
    }

    // Category filter
    if (categoryFilter !== 'ALL' && item.medicine?.categoryId !== categoryFilter) {
      return false;
    }

    // Stock filter
    if (stockFilter !== 'ALL') {
      if (stockFilter === 'OUT_OF_STOCK' && item.quantity !== 0) return false;
      if (stockFilter === 'LOW_STOCK' && (item.quantity === 0 || item.quantity > item.reorderLevel)) return false;
      if (stockFilter === 'IN_STOCK' && item.quantity <= item.reorderLevel) return false;
    }

    // Expiry filter
    if (expiryFilter === 'EXPIRING') {
      if (!isExpiringSoon(item)) return false;
    } else if (expiryFilter === 'VALID') {
      if (isExpiringSoon(item)) return false;
    }

    return true;
  });

  const handleSaveAdjustment = async () => {
    if (!editingItem) return;
    const q = Number(adjustQty);
    if (q < 0) {
      showToast('Validation Error', 'Stock quantity cannot be negative.', 'error');
      return;
    }

    try {
      setIsAdjusting(true);
      const updatedItem = await inventoryApi.adjustStock(editingItem.id, q, adjustReason);

      setInventory((prev) =>
        prev.map((item) => (item.id === editingItem.id ? { ...item, ...updatedItem } : item))
      );
      showToast(
        'Inventory Updated',
        `Adjusted ${editingItem.medicine?.name} stock to ${q} units (${adjustReason}). Logged in stock movements.`,
        'success'
      );
      setEditingItem(null);
    } catch (err: any) {
      showToast('Adjustment Failed', err.message || 'Could not adjust stock.', 'error');
    } finally {
      setIsAdjusting(false);
    }
  };

  const handleAddBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsAddingBatch(true);
      // If there's an existing item for this medicine, add batch to it
      const targetItem = inventory.find(
        (i) =>
          i.medicine?.name.toLowerCase() === newMedicineName.toLowerCase() ||
          (branchFilter !== 'ALL' && i.branchId === branchFilter)
      ) || inventory[0];

      if (targetItem) {
        const updated = await inventoryApi.addBatch(targetItem.id, {
          batchNumber: newBatchNo,
          expiryDate: newExpiry,
          quantity: Number(newQuantity),
          purchasePrice: Number(newPrice) * 0.75,
        });
        setInventory((prev) =>
          prev.map((item) => (item.id === targetItem.id ? { ...item, ...updated } : item))
        );
      } else {
        const meds = await medicineApi.getMedicines({ search: newMedicineName });
        const matchedMed = meds[0];
        if (!matchedMed) {
          showToast('Medicine Not Found', `No catalog medicine matching "${newMedicineName}".`, 'error');
          return;
        }
        const targetBranchId = branchFilter !== 'ALL' ? branchFilter : (activeBranch.id || branches[0]?.id);
        const created = await inventoryApi.createInventory({
          medicineId: matchedMed.id,
          organizationId: selectedPharmacyId || activeBranch.organizationId,
          branchId: targetBranchId,
          sellingPrice: Number(newPrice),
          mrp: Number((Number(newPrice) * 1.15).toFixed(2)),
          reorderLevel: 20,
          initialQuantity: Number(newQuantity),
        });
        setInventory((prev) => [created, ...prev]);
      }

      showToast('Batch Registered', `Batch ${newBatchNo} added to branch stock.`, 'success');
      setIsAddBatchOpen(false);
    } catch (err: any) {
      showToast('Error', err.message || 'Failed to add batch.', 'error');
    } finally {
      setIsAddingBatch(false);
    }
  };

  const handleExecuteTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferItem || !destBranchId) return;

    if (transferItem.branchId === destBranchId) {
      showToast('Validation Error', 'Source and destination branches must be different.', 'error');
      return;
    }

    try {
      setIsTransferring(true);
      await inventoryApi.transferStock({
        sourceBranchId: transferItem.branchId,
        destinationBranchId: destBranchId,
        medicineId: transferItem.medicineId,
        quantity: Number(transferQuantity),
        notes: transferNotes,
      });

      showToast(
        'Stock Transferred',
        `Successfully transferred ${transferQuantity} units of ${transferItem.medicine?.name}.`,
        'success'
      );
      setIsTransferOpen(false);
      setTransferItem(null);
      await loadData();
    } catch (err: any) {
      showToast('Transfer Failed', err.message || 'Failed to execute transfer.', 'error');
    } finally {
      setIsTransferring(false);
    }
  };

  const renderStateBadge = (state: ReturnType<typeof getComputedState>) => {
    return <StatusPill status={state} />;
  };

  if (isLoading) {
    return (
      <div className="py-12">
        <LoadingState message={t('common:status.loading', 'Loading branch stock and inventory...')} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-12">
        <ErrorState
          title={t('common:status.error', 'Inventory Sync Error')}
          message={error}
          onRetry={loadData}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <PageHeader
        title={t('pharmacy:inventory.title', 'Inventory')}
        subtitle="Real-time branch stock shared across POS counter and online marketplace."
        badge={<Badge variant="neutral" size="sm">{filtered.length} SKUs</Badge>}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleExportInventoryCsv}
              leftIcon={<Download className="w-4 h-4" strokeWidth={1.7} />}
            >
              Export
            </Button>
            <Link to="/pharmacy/ai-inventory">
              <Button variant="secondary" size="sm" leftIcon={<Sparkles className="w-4 h-4" strokeWidth={1.7} />}>
                {t('pharmacy:aiInventory.navLabel', 'AI Inventory')}
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={loadData}
              aria-label="Refresh inventory"
            >
              <RefreshCw className="w-4 h-4" strokeWidth={1.7} />
            </Button>
            <Button
              size="sm"
              onClick={() => setView('add')}
              leftIcon={<Plus className="w-4 h-4" strokeWidth={1.7} />}
            >
              Add medicine
            </Button>
          </>
        }
      />

      {/* Inventory Sub-View Tabs */}
      <Tabs
        activeTab={activeView}
        onChange={(id) => setView(id as InventoryView)}
        tabs={[
          { id: 'levels', label: 'Stock levels', count: inventory.length, icon: <Box className="w-4 h-4" strokeWidth={1.7} /> },
          { id: 'medicines', label: 'Medicines', icon: <Package className="w-4 h-4" strokeWidth={1.7} /> },
          { id: 'categories', label: 'Categories', count: categories.length, icon: <Layers className="w-4 h-4" strokeWidth={1.7} /> },
          { id: 'brands', label: 'Brands', count: brandSummary.length, icon: <Tag className="w-4 h-4" strokeWidth={1.7} /> },
          { id: 'units', label: 'Units' },
          { id: 'batches', label: 'Batches' },
          { id: 'expiry', label: 'Expiry management', icon: <ShieldAlert className="w-4 h-4" strokeWidth={1.7} /> },
          { id: 'barcode', label: 'Barcode', icon: <Barcode className="w-4 h-4" strokeWidth={1.7} /> },
          { id: 'add', label: 'Add medicine', icon: <Plus className="w-4 h-4" strokeWidth={1.7} /> },
        ]}
      />

      {activeView === 'add' ? (
        <form
          onSubmit={async (e) => {
            await handleAddBatchSubmit(e);
            setView('levels');
          }}
          className="space-y-5 max-w-4xl"
        >
          {/* Card 1: Basic information (Dark-06) */}
          <div className="mb-card-glow bg-surface rounded-card border border-line p-5 sm:p-6 space-y-4">
            <h2 className="text-card-title text-ink">Basic information</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <Input
                  label="Medicine name"
                  required
                  value={newMedicineName}
                  onChange={(e) => setNewMedicineName(e.target.value)}
                  placeholder="e.g. Amoxicillin 500mg"
                />
              </div>
              <Input
                label="Barcode"
                value={medBarcode}
                onChange={(e) => setMedBarcode(e.target.value)}
                placeholder="8901234567890"
              />
              <Input
                label="Generic name"
                value={medGenericName}
                onChange={(e) => setMedGenericName(e.target.value)}
                placeholder="Amoxicillin"
              />
              <div className="space-y-1.5">
                <label htmlFor="add-med-cat" className="block text-label-md text-ink">Category</label>
                <select
                  id="add-med-cat"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-body text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                >
                  <option value="ALL">Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="add-med-unit" className="block text-label-md text-ink">Unit</label>
                <select
                  id="add-med-unit"
                  value={medUnit}
                  onChange={(e) => setMedUnit(e.target.value)}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-body text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                >
                  <option value="Strip">Strip</option>
                  <option value="Bottle">Bottle</option>
                  <option value="Box">Box</option>
                  <option value="Vial">Vial</option>
                  <option value="Tube">Tube</option>
                  <option value="Unit">Unit</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <Input
                  label="Manufacturer"
                  value={medManufacturer}
                  onChange={(e) => setMedManufacturer(e.target.value)}
                  placeholder="Enter manufacturer"
                />
              </div>
            </div>
          </div>

          {/* Card 2: Pricing & stock */}
          <div className="mb-card-glow bg-surface rounded-card border border-line p-5 sm:p-6 space-y-4">
            <h2 className="text-card-title text-ink">Pricing &amp; stock</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input
                label="Purchase price (₹)"
                type="number"
                min={0}
                step="0.01"
                value={medPurchasePrice}
                onChange={(e) => setMedPurchasePrice(Number(e.target.value))}
              />
              <Input
                label="Selling price / MRP (₹)"
                type="number"
                min={0}
                step="0.01"
                required
                value={newPrice}
                onChange={(e) => setNewPrice(Number(e.target.value))}
              />
              <div className="space-y-1.5">
                <label htmlFor="add-med-gst" className="block text-label-md text-ink">Tax (GST)</label>
                <select
                  id="add-med-gst"
                  value={medGst}
                  onChange={(e) => setMedGst(e.target.value)}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-body text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                >
                  <option value="0%">0%</option>
                  <option value="5%">5%</option>
                  <option value="12%">12%</option>
                  <option value="18%">18%</option>
                </select>
              </div>
              <Input
                label="Opening stock"
                type="number"
                min={0}
                required
                value={newQuantity}
                onChange={(e) => setNewQuantity(Number(e.target.value))}
              />
              <Input
                label="Reorder level"
                type="number"
                min={0}
                value={medReorder}
                onChange={(e) => setMedReorder(Number(e.target.value))}
              />
              <Input
                label="Expiry date"
                type="date"
                required
                value={newExpiry}
                onChange={(e) => setNewExpiry(e.target.value)}
              />
              <Input
                label="Batch number"
                required
                value={newBatchNo}
                onChange={(e) => setNewBatchNo(e.target.value)}
              />
            </div>
          </div>

          {/* Card 3: Prescription required toggle */}
          <div className="mb-card-glow bg-surface rounded-card border border-line p-5 sm:p-6">
            <ToggleSwitch
              id="add-med-rx-toggle"
              checked={medRxRequired}
              onChange={setMedRxRequired}
              label="Prescription required"
              description="Sales of this medicine will require a valid prescription."
            />
          </div>

          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" onClick={() => setView('levels')} disabled={isAddingBatch}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isAddingBatch}>
              Save medicine
            </Button>
          </div>
        </form>
      ) : activeView === 'units' ? (
        <div className="bg-surface border border-line rounded-card overflow-hidden">
          <div className="px-5 py-4 border-b border-line">
            <h2 className="text-card-title text-ink">Dispensing units</h2>
            <p className="text-label-md text-ink-muted mt-0.5">Derived from stocked medicine dosage forms.</p>
          </div>
          <div className="divide-y divide-line">
            {Array.from(new Set(inventory.map((i) => i.medicine?.dosageForm || 'UNIT'))).map((unit) => {
              const count = inventory.filter((i) => (i.medicine?.dosageForm || 'UNIT') === unit).length;
              return (
                <div key={unit} className="px-5 py-3.5 flex items-center justify-between text-body">
                  <span className="font-medium text-ink capitalize">{unit.toLowerCase()}</span>
                  <span className="text-ink-muted tabular-nums">{count} SKU{count === 1 ? '' : 's'}</span>
                </div>
              );
            })}
            {inventory.length === 0 && (
              <div className="p-6">
                <EmptyState title="No units found" description="Dispensing units appear once inventory records load." />
              </div>
            )}
          </div>
        </div>
      ) : activeView === 'categories' ? (
        <div className="bg-surface border border-line rounded-card overflow-hidden shadow-card">
          {categorySummary.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No categories found" description="Medicine categories will appear once catalog data loads." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-subtle border-b border-line">
                  <tr>
                    <th className="px-5 py-3 text-label-md font-medium text-ink-muted">Category</th>
                    <th className="px-5 py-3 text-label-md font-medium text-ink-muted">Description</th>
                    <th className="px-5 py-3 text-label-md font-medium text-ink-muted">SKUs</th>
                    <th className="px-5 py-3 text-label-md font-medium text-ink-muted text-right">Total units</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {categorySummary.map((c) => (
                    <tr key={c.id} className="hover:bg-surface-subtle transition-colors">
                      <td className="px-5 py-3.5 text-body font-medium text-ink">{c.name}</td>
                      <td className="px-5 py-3.5 text-label-md text-ink-muted">{c.description}</td>
                      <td className="px-5 py-3.5 text-body tabular-nums">{c.skus}</td>
                      <td className="px-5 py-3.5 text-body font-medium text-right tabular-nums">{c.units}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : activeView === 'brands' ? (
        <div className="bg-surface border border-line rounded-card overflow-hidden shadow-card">
          {brandSummary.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No brands found" description="Brands are derived from stocked medicines in this pharmacy." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-subtle border-b border-line">
                  <tr>
                    <th className="px-5 py-3 text-label-md font-medium text-ink-muted">Brand / Manufacturer</th>
                    <th className="px-5 py-3 text-label-md font-medium text-ink-muted">SKUs</th>
                    <th className="px-5 py-3 text-label-md font-medium text-ink-muted text-right">Total units</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {brandSummary.map((b) => (
                    <tr key={b.brand} className="hover:bg-surface-subtle transition-colors">
                      <td className="px-5 py-3.5 text-body font-medium text-ink">{b.brand}</td>
                      <td className="px-5 py-3.5 text-body tabular-nums">{b.items}</td>
                      <td className="px-5 py-3.5 text-body font-medium text-right tabular-nums">{b.units}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : activeView === 'barcode' ? (
        <div className="bg-surface border border-line rounded-card shadow-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Barcode className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.7} />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Scan or enter barcode / batch / medicine name..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-line bg-surface-subtle text-body text-ink focus:bg-surface focus:outline-none focus:ring-2 focus:ring-sidebar/15 focus:border-sidebar"
              />
            </div>
            <span className="text-label-md text-ink-muted">
              Matches active inventory barcodes & batch numbers
            </span>
          </div>
          {filtered.length === 0 ? (
            <EmptyState title="No barcode matches" description="Scan a medicine barcode or type a medicine name or batch number." />
          ) : (
            <div className="overflow-x-auto border border-line rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-subtle border-b border-line">
                  <tr>
                    <th className="px-4 py-2.5 text-label font-medium text-ink-muted">Medicine</th>
                    <th className="px-4 py-2.5 text-label font-medium text-ink-muted">Barcode</th>
                    <th className="px-4 py-2.5 text-label font-medium text-ink-muted">Batch</th>
                    <th className="px-4 py-2.5 text-label font-medium text-ink-muted text-right">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.slice(0, 20).map((item) => (
                    <tr key={item.id} className="hover:bg-surface-subtle">
                      <td className="px-4 py-3 text-body font-medium text-ink">{item.medicine?.name || '—'}</td>
                      <td className="px-4 py-3 text-label-md text-ink-muted font-mono">{item.medicine?.barcode || '—'}</td>
                      <td className="px-4 py-3 text-label-md text-ink-muted tabular-nums">{item.batches?.[0]?.batchNumber || '—'}</td>
                      <td className="px-4 py-3 text-body font-medium text-right tabular-nums">{item.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
      <>
      {/* Filter Bar: branch, category, stock, expiry, search */}
      <div className="bg-surface border border-line rounded-card p-4 shadow-card">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search */}
          <div className="relative lg:col-span-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" strokeWidth={1.7} aria-hidden="true" />
            <label htmlFor="inventory-search" className="sr-only">{t('pharmacy:inventory.search', 'Search inventory')}</label>
            <input
              id="inventory-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('pharmacy:inventory.search', 'Search medicine, batch...')}
              aria-label="Search medicine name, brand, or batch number"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-line text-label-md bg-surface-subtle text-ink placeholder:text-ink-subtle focus:bg-surface focus:outline-none focus:ring-2 focus:ring-sidebar/15 focus:border-sidebar"
            />
          </div>

          {/* Branch Filter */}
          <div>
            <label htmlFor="inventory-branch-filter" className="sr-only">{t('common:labels.branch', 'Filter by branch')}</label>
            <select
              id="inventory-branch-filter"
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              aria-label="Filter inventory by branch"
              className="w-full px-3 py-2 rounded-lg border border-line text-label-md bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-sidebar/15 focus:border-sidebar"
            >
              <option value="ALL">{t('common:labels.all', 'All Branches')}</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name.split('-')[1]?.trim() || b.name}</option>
              ))}
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <label htmlFor="inventory-category-filter" className="sr-only">{t('common:actions.filter', 'Filter by category')}</label>
            <select
              id="inventory-category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter inventory by category"
              className="w-full px-3 py-2 rounded-lg border border-line text-label-md bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-sidebar/15 focus:border-sidebar"
            >
              <option value="ALL">{t('common:labels.all', 'All Categories')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          {/* Stock Filter (In Stock, Low Stock, Out of Stock) */}
          <div>
            <label htmlFor="inventory-stock-filter" className="sr-only">{t('pharmacy:inventory.status', 'Filter by stock level')}</label>
            <select
              id="inventory-stock-filter"
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              aria-label="Filter inventory by stock level"
              className="w-full px-3 py-2 rounded-lg border border-line text-label-md bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-sidebar/15 focus:border-sidebar"
            >
              <option value="ALL">{t('common:labels.all', 'All Stock Levels')}</option>
              <option value="IN_STOCK">{t('customer:medicineDetail.inStock', 'In Stock')}</option>
              <option value="LOW_STOCK">{t('pharmacy:inventory.lowStockFilter', 'Low Stock')}</option>
              <option value="OUT_OF_STOCK">{t('customer:medicineDetail.outOfStock', 'Out of Stock')}</option>
            </select>
          </div>

          {/* Expiry Filter (Expiring, Valid) */}
          <div>
            <label htmlFor="inventory-expiry-filter" className="sr-only">{t('pharmacy:pos.expiry', 'Filter by expiry date')}</label>
            <select
              id="inventory-expiry-filter"
              value={expiryFilter}
              onChange={(e) => setExpiryFilter(e.target.value)}
              aria-label="Filter inventory by expiry date"
              className="w-full px-3 py-2 rounded-lg border border-line text-label-md bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-sidebar/15 focus:border-sidebar"
            >
              <option value="ALL">{t('common:labels.all', 'All Expiry Dates')}</option>
              <option value="EXPIRING">{t('pharmacy:inventory.expiringFilter', 'Expiring < 90 Days')}</option>
              <option value="VALID">{t('common:status.active', 'Valid Shelf Life')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table: Medicine, Batch, Branch, Stock, Reorder Level, Expiry, Price, Status */}
      <div className="bg-surface border border-line rounded-card overflow-hidden shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-subtle sticky top-0 border-b border-line">
              <tr>
                <th className="py-3 px-4 text-label-md font-medium text-ink-muted whitespace-nowrap">{t('pharmacy:inventory.medicine', 'Medicine')}</th>
                <th className="py-3 px-4 text-label-md font-medium text-ink-muted whitespace-nowrap">{t('pharmacy:pos.batch', 'Batch')}</th>
                <th className="py-3 px-4 text-label-md font-medium text-ink-muted whitespace-nowrap">{t('common:labels.branch', 'Branch')}</th>
                <th className="py-3 px-4 text-label-md font-medium text-ink-muted whitespace-nowrap">{t('pharmacy:inventory.currentStock', 'Stock')}</th>
                <th className="py-3 px-4 text-label-md font-medium text-ink-muted whitespace-nowrap">{t('pharmacy:inventory.reorderLevel', 'Reorder')}</th>
                <th className="py-3 px-4 text-label-md font-medium text-ink-muted whitespace-nowrap">{t('pharmacy:pos.expiry', 'Expiry')}</th>
                <th className="py-3 px-4 text-label-md font-medium text-ink-muted whitespace-nowrap">{t('pharmacy:pos.price', 'Price')}</th>
                <th className="py-3 px-4 text-label-md font-medium text-ink-muted whitespace-nowrap">{t('pharmacy:inventory.status', 'Status')}</th>
                <th className="py-3 px-4 text-label-md font-medium text-ink-muted whitespace-nowrap text-right">{t('common:actions.actions', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-ink-muted text-body">
                    No medicine inventory matches the selected criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const state = getComputedState(item);
                  return (
                    <tr key={item.id} className="hover:bg-surface-subtle transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-medium text-ink">{item.medicine?.name || '—'}</div>
                        <div className="text-label text-ink-muted">{item.medicine?.brand || '—'} • {item.medicine?.composition || '—'}</div>
                      </td>

                      <td className="py-3 px-4 text-label-md text-ink-muted tabular-nums">
                        {item.batches?.[0]?.batchNumber || '—'}
                      </td>

                      <td className="py-3 px-4 text-label-md text-ink-muted">
                        {item.branchName?.split('-')[1]?.trim() || item.branchName || '—'}
                      </td>

                      <td className="py-3 px-4 font-semibold text-ink tabular-nums">
                        {item.quantity}
                      </td>

                      <td className="py-3 px-4 text-ink-muted tabular-nums">
                        {item.reorderLevel}
                      </td>

                      <td className="py-3 px-4 text-label-md text-ink-muted tabular-nums">
                        {item.batches?.[0]?.expiryDate?.split('T')[0] || '—'}
                      </td>

                      <td className="py-3 px-4 font-medium text-ink tabular-nums">
                        ₹{Number(item.sellingPrice).toFixed(2)}
                      </td>

                      <td className="py-3 px-4">
                        {renderStateBadge(state)}
                      </td>

                      {/* Action */}
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setTransferItem(item);
                              const other = branches.find((b) => b.id !== item.branchId);
                              setDestBranchId(other?.id || '');
                              setTransferQuantity(Math.min(10, item.quantity));
                              setIsTransferOpen(true);
                            }}
                            title={t('pharmacy:inventory.transferStock', 'Transfer stock to another branch')}
                            className="px-2 py-1 rounded bg-sand-50 hover:bg-sand-200 border border-sand-300 text-ink-muted font-semibold text-xs transition-colors inline-flex items-center gap-1"
                          >
                            <ArrowRightLeft className="w-3 h-3 text-pine-700" />
                            <span>{t('pharmacy:inventory.transferStock', 'Transfer')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem(item);
                              setAdjustQty(item.quantity);
                            }}
                            className="px-2.5 py-1 rounded bg-sand-100 hover:bg-sand-200 border border-sand-300 text-pine-800 font-semibold text-xs transition-colors"
                          >
                            {t('pharmacy:inventory.adjustStock', 'Adjust')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}

      {/* Adjust Stock Modal */}
      {editingItem && (
        <Modal
          isOpen={true}
          onClose={() => setEditingItem(null)}
          title={`Stock Adjustment: ${editingItem.medicine?.name}`}
          size="sm"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-3 py-1.5 rounded border border-sand-300 text-xs text-ink-muted bg-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAdjustment}
                disabled={isAdjusting}
                className="px-3 py-1.5 rounded bg-pine-700 hover:bg-pine-800 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
              >
                {isAdjusting && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>Save Adjustment</span>
              </button>
            </div>
          }
        >
          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-ink-muted font-semibold mb-1">New Verified Count (units)</label>
              <input
                type="number"
                value={adjustQty}
                onChange={(e) => setAdjustQty(Number(e.target.value))}
                min={0}
                className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink font-mono focus:outline-none focus:border-pine-700"
              />
              <span className="text-[10px] text-ink-muted font-mono">Current system count: {editingItem.quantity} units</span>
            </div>

            <div>
              <label className="block text-ink-muted font-semibold mb-1">Audit Reason</label>
              <select
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink focus:outline-none focus:border-pine-700"
              >
                <option value="Physical Shelf Count Correction">Physical Shelf Count Correction</option>
                <option value="Damaged / Broken Packaging">Damaged / Broken Packaging</option>
                <option value="Expired Stock Removal">Expired Stock Removal</option>
                <option value="Supplier Replacement Adjustment">Supplier Replacement Adjustment</option>
              </select>
            </div>
          </div>
        </Modal>
      )}

      {/* Add Stock Batch Modal */}
      {isAddBatchOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsAddBatchOpen(false)}
          title="Add New Stock Batch to Branch"
          size="md"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <button
                type="button"
                onClick={() => setIsAddBatchOpen(false)}
                className="px-3 py-1.5 rounded border border-sand-300 text-xs text-ink-muted bg-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddBatchSubmit}
                disabled={isAddingBatch}
                className="px-3 py-1.5 rounded bg-pine-700 hover:bg-pine-800 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
              >
                {isAddingBatch && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>Register Batch</span>
              </button>
            </div>
          }
        >
          <form onSubmit={handleAddBatchSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block text-ink-muted font-semibold mb-1">Medicine Product Name</label>
              <input
                type="text"
                value={newMedicineName}
                onChange={(e) => setNewMedicineName(e.target.value)}
                className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink focus:outline-none focus:border-pine-700"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-ink-muted font-semibold mb-1">Batch Number</label>
                <input
                  type="text"
                  value={newBatchNo}
                  onChange={(e) => setNewBatchNo(e.target.value)}
                  className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink font-mono focus:outline-none focus:border-pine-700"
                  required
                />
              </div>
              <div>
                <label className="block text-ink-muted font-semibold mb-1">Expiry Date (YYYY-MM-DD)</label>
                <input
                  type="date"
                  value={newExpiry}
                  onChange={(e) => setNewExpiry(e.target.value)}
                  className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink font-mono focus:outline-none focus:border-pine-700"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-ink-muted font-semibold mb-1">Quantity (units)</label>
                <input
                  type="number"
                  value={newQuantity}
                  onChange={(e) => setNewQuantity(Number(e.target.value))}
                  min={1}
                  className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink font-mono focus:outline-none focus:border-pine-700"
                  required
                />
              </div>
              <div>
                <label className="block text-ink-muted font-semibold mb-1">Selling Price (₹)</label>
                <input
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(Number(e.target.value))}
                  min={0.01}
                  step="0.01"
                  className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink font-mono focus:outline-none focus:border-pine-700"
                  required
                />
              </div>
            </div>
          </form>
        </Modal>
      )}

      {/* Transfer Stock Modal */}
      {isTransferOpen && transferItem && (
        <Modal
          isOpen={true}
          onClose={() => setIsTransferOpen(false)}
          title={`Inter-Branch Transfer: ${transferItem.medicine?.name}`}
          size="md"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <button
                type="button"
                onClick={() => setIsTransferOpen(false)}
                className="px-3 py-1.5 rounded border border-sand-300 text-xs text-ink-muted bg-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteTransfer}
                disabled={isTransferring}
                className="px-3 py-1.5 rounded bg-pine-700 hover:bg-pine-800 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
              >
                {isTransferring && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>Execute Transfer</span>
              </button>
            </div>
          }
        >
          <form onSubmit={handleExecuteTransfer} className="space-y-3 text-xs">
            <div className="p-2.5 bg-sand-50 rounded border border-sand-200">
              <div className="font-semibold text-ink">Source Stock Available: {transferItem.quantity} units</div>
              <div className="text-[11px] text-ink-muted">Source Branch: {transferItem.branchName || transferItem.branchId}</div>
            </div>

            <div>
              <label className="block text-ink-muted font-semibold mb-1">Destination Branch</label>
              <select
                value={destBranchId}
                onChange={(e) => setDestBranchId(e.target.value)}
                className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink focus:outline-none focus:border-pine-700"
                required
              >
                <option value="">Select receiving branch...</option>
                {branches
                  .filter((b) => b.id !== transferItem.branchId)
                  .map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-ink-muted font-semibold mb-1">Transfer Quantity (units)</label>
              <input
                type="number"
                value={transferQuantity}
                onChange={(e) => setTransferQuantity(Number(e.target.value))}
                min={1}
                max={transferItem.quantity}
                className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink font-mono focus:outline-none focus:border-pine-700"
                required
              />
            </div>

            <div>
              <label className="block text-ink-muted font-semibold mb-1">Transfer Reason / Audit Notes</label>
              <input
                type="text"
                value={transferNotes}
                onChange={(e) => setTransferNotes(e.target.value)}
                className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink focus:outline-none focus:border-pine-700"
                required
              />
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
