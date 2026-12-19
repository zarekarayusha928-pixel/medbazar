import React, { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Trash2,
  Printer,
  CheckCircle2,
  CreditCard,
  Banknote,
  QrCode,
  AlertTriangle,
  History,
  ShoppingCart,
  User,
  UserPlus,
  X,
  RotateCcw,
  Barcode
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { LoadingState } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { usePharmacyScope } from '@/layouts/PharmacyDashboardLayout';
import { Inventory, PosSaleItem, Category, User as CustomerUser } from '@/types';
import { posApi } from '@/services/api/posApi';
import { inventoryApi } from '@/services/api/inventoryApi';
import { medicineApi } from '@/services/api/medicineApi';
import { userApi } from '@/services/api/userApi';
import { useTranslation } from 'react-i18next';

interface SalesHistoryRecord {
  receipt: string;
  date: string;
  customer: string;
  items: string;
  itemsCount: number;
  amount: number;
  payment: 'CASH' | 'UPI' | 'CARD';
  cashier: string;
  itemsDetail: PosSaleItem[];
  subtotal: number;
  discount: number;
}

export const PharmacyPosPage: React.FC = () => {
  const { t } = useTranslation(['pharmacy', 'common']);
  const { showToast } = useToast();
  const { activeBranch, selectedPharmacyId } = usePharmacyScope();

  // Active view: 'POS' or 'HISTORY'
  const [activeTab, setActiveTab] = useState<'POS' | 'HISTORY'>('POS');

  // Inventory & Reference State (Single Source of Truth)
  const [inventoryList, setInventoryList] = useState<Inventory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customers, setCustomers] = useState<CustomerUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // SEARCH STATES (Left Column)
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // CART STATES (Center Column)
  const [cartItems, setCartItems] = useState<PosSaleItem[]>([]);

  // CHECKOUT & CUSTOMER STATES (Right Column)
  const [customerMode, setCustomerMode] = useState<'WALK_IN' | 'EXISTING' | 'NEW'>('WALK_IN');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customCustomerName, setCustomCustomerName] = useState('');
  const [customCustomerPhone, setCustomCustomerPhone] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD'>('CASH');
  const [discount, setDiscount] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);

  // Receipt & Print Modal
  const [completedReceipt, setCompletedReceipt] = useState<SalesHistoryRecord | null>(null);

  // SALES HISTORY
  const [salesHistory, setSalesHistory] = useState<SalesHistoryRecord[]>([]);

  const loadPosData = async () => {
    const branchId = activeBranch.id;
    if (!branchId) return;
    setLoading(true);
    setError(null);
    try {
      const [invData, salesData, catData, custData] = await Promise.all([
        inventoryApi.getBranchInventory(branchId),
        posApi.getSalesHistory({ branchId }).catch(() => []),
        medicineApi.getCategories().catch(() => []),
        userApi.getUsers({ role: 'CUSTOMER' }).catch(() => []),
      ]);
      setInventoryList(invData || []);
      setCategories(catData || []);
      setCustomers(custData || []);
      const mapped: SalesHistoryRecord[] = (salesData || []).map((s) => ({
        receipt: s.receiptNumber,
        date: s.createdAt.replace('T', ' ').substring(0, 16),
        customer: s.customerName || 'Walk-in Customer',
        items:
          s.items?.map((i) => `${i.medicineName.split(' ')[0]} (${i.quantity}x)`).join(', ') ||
          'Medication items',
        itemsCount: s.items?.reduce((acc, i) => acc + i.quantity, 0) || 1,
        amount: Number(s.total),
        payment: s.paymentMethod as any,
        cashier: (s as any).createdBy?.name || 'POS Counter',
        subtotal: Number(s.subtotal),
        discount: Number(s.discount),
        itemsDetail: s.items || [],
      }));
      setSalesHistory(mapped);
    } catch (err: any) {
      setError(err?.message || 'Unable to load POS inventory and sales register.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosData();
  }, [activeBranch.id]);

  // Filter Search Results (by medicine name, barcode, generic name, category)
  const searchResults = inventoryList.filter((inv) => {
    // Category filter
    if (categoryFilter !== 'ALL' && inv.medicine?.categoryId !== categoryFilter) {
      return false;
    }

    if (!searchQuery.trim()) return true;

    const q = searchQuery.toLowerCase();
    const nameMatch = inv.medicine?.name.toLowerCase().includes(q) || false;
    const genericMatch = inv.medicine?.genericName.toLowerCase().includes(q) || false;
    const barcodeMatch = (inv.medicine?.barcode || '').includes(q);
    const brandMatch = inv.medicine?.brand.toLowerCase().includes(q) || false;

    return nameMatch || genericMatch || barcodeMatch || brandMatch;
  });

  // CART OPERATIONS
  const addToCart = (inv: Inventory) => {
    if (inv.quantity <= 0) {
      showToast('Out of Stock', `${inv.medicine?.name} is currently out of stock`, 'error');
      return;
    }

    const existingIdx = cartItems.findIndex(i => i.medicineId === inv.medicineId);
    if (existingIdx > -1) {
      const currentQty = cartItems[existingIdx].quantity;
      if (currentQty >= inv.quantity) {
        showToast('Stock Limit', `Cannot exceed ${inv.quantity} units available in branch inventory`, 'warning');
        return;
      }
      const updated = [...cartItems];
      updated[existingIdx].quantity += 1;
      updated[existingIdx].total = updated[existingIdx].quantity * updated[existingIdx].unitPrice;
      setCartItems(updated);
    } else {
      const newItem: PosSaleItem = {
        id: `cart_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        medicineId: inv.medicineId,
        medicineName: inv.medicine?.name || 'Unknown',
        quantity: 1,
        unitPrice: inv.sellingPrice,
        total: inv.sellingPrice,
        batchNumber: inv.batches?.[0]?.batchNumber || 'BCH-2025-091'
      };
      setCartItems([...cartItems, newItem]);
    }
  };

  const updateQuantity = (idx: number, newQty: number) => {
    if (newQty < 1) return;
    const item = cartItems[idx];
    const inv = inventoryList.find(i => i.medicineId === item.medicineId);
    if (inv && newQty > inv.quantity) {
      showToast('Exceeds Stock', `Only ${inv.quantity} units in branch inventory`, 'warning');
      return;
    }
    const updated = [...cartItems];
    updated[idx].quantity = newQty;
    updated[idx].total = newQty * updated[idx].unitPrice;
    setCartItems(updated);
  };

  const removeFromCart = (idx: number) => {
    setCartItems(cartItems.filter((_, i) => i !== idx));
  };

  const clearCart = () => {
    setCartItems([]);
    setDiscount(0);
  };

  // CHECKOUT TOTALS
  const subtotal = cartItems.reduce((acc, item) => acc + item.total, 0);
  const total = Math.max(0, subtotal - discount);

  // CUSTOMER RESOLUTION
  const getResolvedCustomer = (): { name: string; phone: string } => {
    if (customerMode === 'WALK_IN') {
      return { name: 'Walk-in Customer', phone: 'Counter Direct' };
    }
    if (customerMode === 'EXISTING') {
      const found = customers.find(c => c.id === selectedCustomerId);
      return {
        name: found ? found.name : 'Walk-in Customer',
        phone: found ? (found.phone || 'Counter Direct') : 'Counter Direct'
      };
    }
    return {
      name: customCustomerName.trim() || 'Walk-in Customer',
      phone: customCustomerPhone.trim() || 'Counter Direct'
    };
  };

  // COMPLETE SALE
  const handleCompleteSale = async () => {
    if (cartItems.length === 0) {
      showToast('Cart is Empty', 'Please select at least one item to complete sale', 'warning');
      return;
    }

    try {
      setIsProcessing(true);
      const customer = getResolvedCustomer();
      const idempotencyKey = `pos_req_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const paymentRef = paymentMethod !== 'CASH' ? `POS-TXN-${Date.now().toString().slice(-6)}` : undefined;

      const sale = await posApi.processSale({
        organizationId: selectedPharmacyId || activeBranch.organizationId,
        branchId: activeBranch.id,
        items: cartItems,
        paymentMethod,
        paymentRef,
        customerName: customer.name,
        customerPhone: customer.phone,
        discount,
        idempotencyKey,
      });

      // 1. Deduct quantity from branch inventoryList
      const nextInv = inventoryList.map((inv) => {
        const cartMatch = cartItems.find((c) => c.medicineId === inv.medicineId);
        if (cartMatch) {
          const nextQty = Math.max(0, inv.quantity - cartMatch.quantity);
          return {
            ...inv,
            quantity: nextQty,
            status: (nextQty === 0 ? 'OUT_OF_STOCK' : nextQty <= inv.reorderLevel ? 'LOW_STOCK' : 'IN_STOCK') as any,
          };
        }
        return inv;
      });
      setInventoryList(nextInv);

      // 2. Build receipt record
      const itemsSummary =
        sale.items?.map((i) => `${i.medicineName.split(' ')[0]} (${i.quantity}x)`).join(', ') ||
        cartItems.map((i) => `${i.medicineName.split(' ')[0]} (${i.quantity}x)`).join(', ');

      const record: SalesHistoryRecord = {
        receipt: sale.receiptNumber,
        date: sale.createdAt.replace('T', ' ').substring(0, 16),
        customer: sale.customerName || customer.name,
        items: itemsSummary,
        itemsCount: sale.items?.reduce((s, i) => s + i.quantity, 0) || cartItems.reduce((s, i) => s + i.quantity, 0),
        amount: Number(sale.total),
        payment: sale.paymentMethod as any,
        cashier: (sale as any).createdBy?.name || 'Kiran Kulkarni (Cashier)',
        itemsDetail: sale.items || [...cartItems],
        subtotal: Number(sale.subtotal),
        discount: Number(sale.discount),
      };

      setSalesHistory((prev) => [record, ...prev]);
      setCompletedReceipt(record);
      clearCart();
      showToast('Sale Completed', `Receipt ${sale.receiptNumber} generated. Stock deducted.`, 'success');
    } catch (err: any) {
      showToast('Sale Failed', err.message || 'Could not complete POS sale.', 'error');
    } finally {
      setIsProcessing(false);
    }
  };


  if (loading) {
    return (
      <div className="py-16">
        <LoadingState message="Loading branch POS inventory & register..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-12 max-w-xl mx-auto">
        <ErrorState message={error} onRetry={loadPosData} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top POS Utility Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-page-title text-ink">
            {t('pharmacy:pos.title', 'Sales / POS')}
          </h1>
          <Badge variant="lime" size="sm" dot>
            {activeBranch.name}
          </Badge>
        </div>

        {/* Tab switcher: Active POS vs Sales History */}
        <div className="inline-flex rounded-lg border border-line bg-canvas p-0.5 w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('POS')}
            className={`px-3.5 py-1.5 rounded-md text-label-md font-medium transition-colors flex items-center gap-1.5 ${
              activeTab === 'POS'
                ? 'bg-surface text-ink font-semibold shadow-card'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <ShoppingCart className="w-4 h-4" strokeWidth={1.7} />
            <span>{t('pharmacy:pos.billingTerminal', 'Billing Terminal')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('HISTORY')}
            className={`px-3.5 py-1.5 rounded-md text-label-md font-medium transition-colors flex items-center gap-1.5 ${
              activeTab === 'HISTORY'
                ? 'bg-surface text-ink font-semibold shadow-card'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <History className="w-4 h-4" strokeWidth={1.7} />
            <span>{t('pharmacy:pos.salesHistory', 'Sales History')} ({salesHistory.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'POS' ? (
        /* Fast 2-Column POS Layout: Product Grid Left / Cart & Totals Right */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Search/Barcode + Category Chips + Product Grid (7 cols) */}
          <div className="lg:col-span-7 bg-surface border border-line rounded-card p-4 sm:p-5 space-y-4 shadow-card flex flex-col lg:h-[calc(100vh-160px)]">
            <div className="space-y-3">
              {/* Focused barcode / medicine search */}
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle" strokeWidth={1.7} aria-hidden="true" />
                <label htmlFor="pos-search-input" className="sr-only">{t('pharmacy:pos.scanOrSearch', 'Scan barcode or search medicines')}</label>
                <input
                  id="pos-search-input"
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('pharmacy:pos.scanOrSearch', 'Scan barcode or search medicine name, salt...')}
                  aria-label={t('pharmacy:pos.scanOrSearch', 'Search medicines by name, barcode, or generic composition')}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-line text-body bg-surface-subtle text-ink placeholder:text-ink-subtle focus:bg-surface focus:outline-none focus:ring-2 focus:ring-sidebar/15 focus:border-sidebar"
                />
              </div>

              {/* Category filter chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('ALL')}
                  className={`px-3 py-1.5 rounded-full text-label-md font-medium whitespace-nowrap border transition-colors ${
                    categoryFilter === 'ALL'
                      ? 'bg-accent text-accent-ink border-accent font-semibold'
                      : 'bg-surface text-ink-muted border-line hover:text-ink'
                  }`}
                >
                  All ({categories.length})
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategoryFilter(c.id)}
                    className={`px-3 py-1.5 rounded-full text-label-md font-medium whitespace-nowrap border transition-colors ${
                      categoryFilter === c.id
                        ? 'bg-accent text-accent-ink border-accent font-semibold'
                        : 'bg-surface text-ink-muted border-line hover:text-ink'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Product Grid */}
            <div className="flex-1 overflow-y-auto pr-1">
              {searchResults.length === 0 ? (
                <div className="py-16 text-center text-body text-ink-muted">
                  No matching medicines found in branch stock.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {searchResults.map((inv) => {
                    const isOut = inv.quantity === 0;
                    const isLow = inv.quantity > 0 && inv.quantity <= inv.reorderLevel;

                    return (
                      <button
                        key={inv.id}
                        type="button"
                        disabled={isOut}
                        onClick={() => !isOut && addToCart(inv)}
                        className={`text-left p-3.5 rounded-card border transition-colors flex flex-col gap-2.5 ${
                          isOut
                            ? 'bg-surface-subtle border-line opacity-55 cursor-not-allowed'
                            : 'bg-surface border-line hover:border-sidebar hover:bg-surface-subtle cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-body text-ink block truncate" title={inv.medicine?.name}>
                            {inv.medicine?.name}
                          </span>
                          <span className="text-label text-ink-muted block truncate mt-0.5">
                            {inv.medicine?.strength || inv.medicine?.genericName || inv.medicine?.brand || 'Standard'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1 mt-auto">
                          <span className="text-[15px] font-semibold text-ink tabular-nums">
                            ₹{inv.sellingPrice.toFixed(2)}
                          </span>
                          {isOut ? (
                            <span className="px-2 py-0.5 rounded-full bg-status-danger-bg text-status-danger text-[11px] font-medium">
                              Out
                            </span>
                          ) : isLow ? (
                            <span className="px-2 py-0.5 rounded-full bg-status-warning-bg text-status-warning text-[11px] font-medium tabular-nums">
                              {inv.quantity} left
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-tint-lime-bg text-tint-lime-fg text-[11px] font-medium tabular-nums">
                              {inv.quantity} in stock
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Cart + Customer + Payment + Totals + Large Lime CTA (5 cols) */}
          <div className="lg:col-span-5 bg-surface border border-line rounded-card p-4 sm:p-5 shadow-card flex flex-col gap-4 lg:h-[calc(100vh-160px)]">
            <div className="flex items-center justify-between pb-3 border-b border-line shrink-0">
              <div className="flex items-center gap-2">
                <h2 className="text-card-title text-ink">{t('pharmacy:pos.cart', 'Current sale')}</h2>
                <Badge variant="neutral" size="sm">
                  {cartItems.length} item{cartItems.length === 1 ? '' : 's'}
                </Badge>
              </div>
              {cartItems.length > 0 && (
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-label-md text-status-danger hover:underline font-medium"
                >
                  {t('pharmacy:pos.clearCart', 'Clear cart')}
                </button>
              )}
            </div>

            {/* Cart Lines */}
            <div className="flex-1 overflow-y-auto min-h-[160px] divide-y divide-line pr-1">
              {cartItems.length === 0 ? (
                <div className="py-12 text-center space-y-1.5">
                  <ShoppingCart className="w-8 h-8 mx-auto text-ink-subtle" strokeWidth={1.5} />
                  <p className="text-body font-medium text-ink-muted">{t('pharmacy:pos.emptyCart', 'Cart is empty')}</p>
                  <p className="text-label text-ink-subtle">Tap a medicine on the left or scan a barcode</p>
                </div>
              ) : (
                cartItems.map((item, idx) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-body font-medium text-ink truncate">{item.medicineName}</p>
                      <p className="text-label text-ink-muted tabular-nums">
                        ₹{item.unitPrice.toFixed(2)} • Batch {item.batchNumber}
                      </p>
                    </div>

                    <div className="inline-flex items-center border border-line rounded-lg bg-surface-subtle shrink-0">
                      <button
                        type="button"
                        onClick={() => updateQuantity(idx, item.quantity - 1)}
                        aria-label={`Decrease quantity of ${item.medicineName}`}
                        className="px-2.5 py-1 text-ink-muted hover:text-ink font-medium"
                      >
                        −
                      </button>
                      <span className="px-2 text-label-md font-semibold text-ink tabular-nums" aria-live="polite">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(idx, item.quantity + 1)}
                        aria-label={`Increase quantity of ${item.medicineName}`}
                        className="px-2.5 py-1 text-ink-muted hover:text-ink font-medium"
                      >
                        +
                      </button>
                    </div>

                    <span className="text-body font-semibold text-ink tabular-nums w-20 text-right shrink-0">
                      ₹{item.total.toFixed(2)}
                    </span>

                    <button
                      type="button"
                      onClick={() => removeFromCart(idx)}
                      aria-label={`Remove ${item.medicineName}`}
                      className="text-ink-subtle hover:text-status-danger p-1 rounded shrink-0"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.7} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Customer + Payment + Totals + Complete Sale CTA */}
            <div className="space-y-3.5 pt-3 border-t border-line shrink-0">
              {/* Customer mode */}
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1 bg-canvas p-0.5 rounded-lg border border-line">
                  {([
                    { id: 'WALK_IN', label: t('pharmacy:pos.walkIn', 'Walk-in') },
                    { id: 'EXISTING', label: t('pharmacy:pos.existing', 'Existing') },
                    { id: 'NEW', label: t('pharmacy:pos.newCustomer', 'New +') },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setCustomerMode(m.id)}
                      className={`py-1.5 rounded-md text-label font-medium transition-colors ${
                        customerMode === m.id
                          ? 'bg-surface text-ink font-semibold shadow-card'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {customerMode === 'EXISTING' && (
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-line text-label-md bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-sidebar/15 focus:border-sidebar"
                  >
                    <option value="">{t('pharmacy:pos.selectRegistered', 'Select registered patient...')}</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.phone || 'No phone'})</option>
                    ))}
                  </select>
                )}

                {customerMode === 'NEW' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Patient full name"
                      value={customCustomerName}
                      onChange={(e) => setCustomCustomerName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-line text-label-md bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-sidebar/15 focus:border-sidebar"
                    />
                    <input
                      type="tel"
                      placeholder="Mobile (+91)"
                      value={customCustomerPhone}
                      onChange={(e) => setCustomCustomerPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-line text-label-md bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-sidebar/15 focus:border-sidebar tabular-nums"
                    />
                  </div>
                )}
              </div>

              {/* Payment Options */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'CASH', label: t('pharmacy:pos.cash', 'Cash'), icon: Banknote },
                  { id: 'UPI', label: t('pharmacy:pos.upi', 'UPI QR'), icon: QrCode },
                  { id: 'CARD', label: t('pharmacy:pos.card', 'Card'), icon: CreditCard },
                ].map((p) => {
                  const Icon = p.icon;
                  const isActive = paymentMethod === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPaymentMethod(p.id as any)}
                      className={`py-2 px-2 rounded-lg text-label-md font-medium flex items-center justify-center gap-1.5 border transition-colors ${
                        isActive
                          ? 'bg-sidebar text-white border-sidebar'
                          : 'bg-surface hover:bg-surface-subtle text-ink border-line'
                      }`}
                    >
                      <Icon className="w-4 h-4" strokeWidth={1.7} />
                      <span>{p.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Totals */}
              <div className="space-y-1.5 text-body pt-1">
                <div className="flex justify-between text-ink-muted">
                  <span>{t('pharmacy:pos.subtotal', 'Subtotal')}</span>
                  <span className="font-medium text-ink tabular-nums">₹{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-ink-muted">
                  <span>{t('pharmacy:pos.discount', 'Discount')} (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={discount || ''}
                    onChange={(e) => setDiscount(Number(e.target.value))}
                    placeholder="0"
                    aria-label="Discount amount in rupees"
                    className="w-20 px-2.5 py-1 border border-line rounded-lg text-right font-medium text-label-md bg-surface-subtle text-ink tabular-nums focus:bg-surface focus:outline-none focus:ring-2 focus:ring-sidebar/15 focus:border-sidebar"
                  />
                </div>
                <div className="flex justify-between items-baseline pt-2 border-t border-line">
                  <span className="font-semibold text-ink">{t('pharmacy:pos.grandTotal', 'Total payable')}</span>
                  <span className="text-kpi text-ink tabular-nums">₹{total.toFixed(2)}</span>
                </div>
              </div>

              {/* Large Lime Primary CTA matching Dark-04 */}
              <button
                type="button"
                onClick={handleCompleteSale}
                disabled={isProcessing || cartItems.length === 0}
                className="w-full py-3.5 px-5 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-[15px] transition-colors disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent tabular-nums"
              >
                {isProcessing
                  ? t('pharmacy:pos.completingSale', 'Completing sale...')
                  : `${t('pharmacy:pos.completeSale', 'Complete sale')}${cartItems.length > 0 ? ` · ₹${total.toFixed(2)}` : ''}`}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* SALES HISTORY VIEW: Receipt, Date, Customer, Items, Amount, Payment, Cashier */
        /* ========================================================================= */
        <div className="bg-surface border border-sand-300 rounded-lg overflow-hidden shadow-sm">
          <div className="p-3 border-b border-sand-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold uppercase font-mono text-ink">
                {t('pharmacy:pos.auditLog', 'Terminal Sales Audit Log')}
              </h2>
              <p className="text-xs text-ink-muted">
                {t('pharmacy:pos.auditSubtitle', 'Completed counter receipts recorded in the branch ledger')}
              </p>
            </div>
            <span className="font-mono text-xs text-ink-muted font-bold">
              {t('pharmacy:reports.netRevenue', 'Total Revenue')}: ₹{salesHistory.reduce((s, r) => s + r.amount, 0).toFixed(2)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-sand-200 text-[10px] font-mono uppercase tracking-wider text-ink-muted bg-sand-50/80">
                  <th className="py-2.5 px-3">{t('pharmacy:purchases.invoiceNo', 'Receipt')}</th>
                  <th className="py-2.5 px-3">{t('customer:orderList.orderDate', 'Date')}</th>
                  <th className="py-2.5 px-3">{t('pharmacy:customers.colCustomer', 'Customer')}</th>
                  <th className="py-2.5 px-3">{t('customer:orderDetail.itemsTitle', 'Items')}</th>
                  <th className="py-2.5 px-3">{t('customer:cart.total', 'Amount')}</th>
                  <th className="py-2.5 px-3">{t('pharmacy:pos.paymentMethod', 'Payment')}</th>
                  <th className="py-2.5 px-3">{t('pharmacy:staff.name', 'Cashier')}</th>
                  <th className="py-2.5 px-3 text-right">{t('pharmacy:pos.printInvoice', 'Reprint')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200 font-sans">
                {salesHistory.map((s) => (
                  <tr key={s.receipt} className="hover:bg-sand-50/50 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-bold text-ink">
                      {s.receipt}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-ink-muted">
                      {s.date}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-ink">
                      {s.customer}
                    </td>
                    <td className="py-2.5 px-3 text-ink-muted max-w-[200px] truncate" title={s.items}>
                      {s.items}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-ink">
                      ₹{s.amount.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-sand-100 border border-sand-300 text-ink font-bold">
                        {s.payment}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-ink-muted text-[11px]">
                      {s.cashier}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setCompletedReceipt(s)}
                        className="px-2 py-1 rounded bg-sand-100 hover:bg-sand-200 border border-sand-300 text-pine-800 font-mono text-[11px] font-semibold"
                      >
                        {t('pharmacy:pos.printInvoice', 'Receipt')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CLEAN PRINTABLE RECEIPT MODAL */}
      {/* ========================================================================= */}
      {completedReceipt && (
        <Modal
          isOpen={true}
          onClose={() => setCompletedReceipt(null)}
          title={`${t('pharmacy:pos.receiptTitle', 'Counter Sale Slip')} — ${completedReceipt.receipt}`}
          size="sm"
          footer={
            <div className="flex items-center justify-between w-full">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1.5 rounded bg-pine-700 hover:bg-pine-800 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('pharmacy:pos.printInvoice', 'Print Slip')}</span>
              </button>
              <button
                type="button"
                onClick={() => setCompletedReceipt(null)}
                className="px-3 py-1.5 rounded border border-sand-300 bg-surface text-xs font-semibold text-ink-muted hover:bg-sand-100"
              >
                {t('common:actions.done', 'Done')}
              </button>
            </div>
          }
        >
          {/* Printable Receipt Container */}
          <div className="p-4 bg-surface border border-sand-300 rounded font-mono text-xs space-y-3 print:border-none print:p-0">
            {/* Header */}
            <div className="text-center border-b border-dashed border-line-strong pb-2.5 space-y-0.5">
              <h2 className="font-extrabold text-sm text-ink uppercase">
                Apothecary Healthcare
              </h2>
              <p className="text-[10px] text-ink-muted">
                Pune Station Branch • Shop 12-14, Central Plaza, Pune
              </p>
              <p className="text-[10px] text-ink-muted">
                Drug Lic: 20B/MH-PUN-104928 • GSTIN: 27AABCA1234F1Z5
              </p>
              <div className="pt-1.5 flex justify-between text-[10px] text-ink-muted">
                <span>Receipt: <strong className="text-ink">{completedReceipt.receipt}</strong></span>
                <span>Date: {completedReceipt.date}</span>
              </div>
              <div className="flex justify-between text-[10px] text-ink-muted">
                <span>Customer: {completedReceipt.customer}</span>
                <span>Cashier: {completedReceipt.cashier.split(' ')[0]}</span>
              </div>
            </div>

            {/* Line items */}
            <div className="space-y-1 border-b border-dashed border-line-strong pb-2 text-[11px]">
              <div className="flex justify-between text-[10px] font-bold text-ink-muted uppercase">
                <span>Item</span>
                <span className="text-right">Qty × Price = Amount</span>
              </div>
              {completedReceipt.itemsDetail.map((item) => (
                <div key={item.id} className="flex justify-between items-baseline">
                  <div className="truncate max-w-[170px]">
                    <span className="font-bold text-ink">{item.medicineName}</span>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    {item.quantity} × ₹{item.unitPrice.toFixed(2)} = <strong className="text-ink">₹{item.total.toFixed(2)}</strong>
                  </div>
                </div>
              ))}
            </div>

            {/* Subtotal, Discount & Total */}
            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between text-ink-muted">
                <span>Subtotal:</span>
                <span>₹{completedReceipt.subtotal.toFixed(2)}</span>
              </div>
              {completedReceipt.discount > 0 && (
                <div className="flex justify-between text-ink-muted">
                  <span>Discount:</span>
                  <span>-₹{completedReceipt.discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-xs pt-1 border-t border-dashed border-line-strong text-ink">
                <span>Net Total Paid ({completedReceipt.payment}):</span>
                <span>₹{completedReceipt.amount.toFixed(2)}</span>
              </div>
            </div>

            {/* Footer */}
            <div className="text-center pt-2 border-t border-dashed border-line-strong text-[10px] text-ink-muted space-y-0.5">
              <p>Verified by Registered Pharmacist</p>
              <p>Keep this receipt for medicine returns within 7 days</p>
              <p className="font-sans font-semibold text-status-success pt-0.5">
                ✓ Branch stock updated in Med Bazar single stock engine
              </p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
