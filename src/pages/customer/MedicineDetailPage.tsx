import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Pill,
  ShieldAlert,
  CheckCircle2,
  Store,
  ArrowLeft,
  Plus,
  Minus,
  MapPin,
  Clock,
  Building2,
  FileText
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { LoadingState } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { useCart } from '@/context/CartContext';
import { Medicine, Branch, Inventory } from '@/types';
import { medicineService } from '@/services/api/medicineService';
import { inventoryApi } from '@/services/api/inventoryApi';

export const MedicineDetailPage: React.FC = () => {
  const { t } = useTranslation(['customer', 'common']);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addToCart, branches, selectedBranch, setSelectedBranch } = useCart();
  const { showToast } = useToast();

  const [medicine, setMedicine] = useState<Medicine | null>(null);
  const [inventoriesForMedicine, setInventoriesForMedicine] = useState<Inventory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [activeBranch, setActiveBranch] = useState<Branch>(selectedBranch);

  const loadMedicine = () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    Promise.all([
      medicineService.getMedicineById(id),
      inventoryApi.getInventory({ search: undefined }).catch(() => []),
    ])
      .then(([med, allInv]) => {
        setMedicine(med || null);
        setInventoriesForMedicine(allInv.filter((inv) => inv.medicineId === id));
        setLoading(false);
      })
      .catch((err: any) => {
        setError(err?.message || 'Unable to load medicine details from server.');
        setLoading(false);
      });
  };

  useEffect(() => {
    loadMedicine();
  }, [id]);

  useEffect(() => {
    setActiveBranch(selectedBranch);
  }, [selectedBranch]);

  if (loading) return <LoadingState message={t('common:status.loading', 'Retrieving medicine monograph & pharmacy stock...')} />;
  if (error) return <ErrorState message={error} onRetry={loadMedicine} />;
  if (!medicine) return <ErrorState message={t('customer:marketplace.noMedicinesFound', 'Medicine product not found')} onRetry={() => navigate('/customer/medicines')} />;

  // Current active branch stock
  const currentBranchStock = inventoriesForMedicine.find(inv => inv.branchId === activeBranch.id)
    || inventoriesForMedicine[0];

  const currentPrice = currentBranchStock?.sellingPrice || 0;
  const inStock = (currentBranchStock?.quantity ?? 0) > 0;

  const handleAddToCart = () => {
    const targetBranch = branches.find((b) => b.id === (currentBranchStock?.branchId || activeBranch.id)) || activeBranch;
    addToCart(medicine, qty, targetBranch, currentPrice);
    showToast(
      t('customer:marketplace.addedToCart', 'Added to Cart'),
      `${qty}x ${medicine.name} (${targetBranch.name.split('-')[1] || targetBranch.name})`,
      'success'
    );
  };

  const handleSelectBranch = (branchId: string) => {
    const b = branches.find(br => br.id === branchId);
    if (b) {
      setActiveBranch(b);
      setSelectedBranch(b);
      showToast(t('customer:dashboard.branchPicker', 'Branch Switched'), `${b.name}`, 'info');
    }
  };

  return (
    <div className="space-y-8">
      <Breadcrumbs
        items={[
          { label: t('common:navigation.home', 'Home'), href: '/customer' },
          { label: t('customer:marketplace.title', 'Medicines'), href: '/customer/medicines' },
          { label: medicine.name }
        ]}
      />

      <Link
        to="/customer/medicines"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-pine-800 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>{t('customer:medicineDetail.backToMarketplace', 'Back to pharmaceutical catalogue')}</span>
      </Link>

      {/* Main Two-Column Editorial Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Monograph, Composition, Available Pharmacies */}
        <div className="lg:col-span-2 space-y-6">
          {/* Primary Monograph Card */}
          <div className="bg-surface rounded-lg border border-sand-300 p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant={medicine.prescriptionRequired ? 'warning' : 'success'}>
                    {medicine.prescriptionRequired ? t('customer:marketplace.prescriptionRequiredBadge', 'Prescription (Rx) Required') : t('customer:marketplace.otcBadge', 'Over The Counter (OTC)')}
                  </Badge>
                  <span className="font-mono text-xs text-ink-muted uppercase tracking-wider">
                    {medicine.dosageForm} • {medicine.strength}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-ink leading-tight">
                  {medicine.name}
                </h1>
                <p className="text-xs sm:text-sm text-ink-muted">
                  {t('customer:medicineDetail.composition', 'Active Salt / Composition')}: <span className="font-semibold text-ink">{medicine.genericName}</span>
                </p>
              </div>

              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg bg-sand-100 text-pine-700 flex items-center justify-center shrink-0">
                <Pill className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true" />
              </div>
            </div>

            {/* Prescription Requirement Box */}
            {medicine.prescriptionRequired ? (
              <div className="p-4 sm:p-5 rounded-lg bg-status-warning-bg border border-status-warning-border text-status-warning flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-status-warning shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs leading-relaxed space-y-1">
                  <p className="font-bold">{t('customer:medicineDetail.warnings', 'Prescription Review Required Before Dispensing')}</p>
                  <p className="text-status-warning">
                    {t('customer:medicineDetail.prescriptionWarning', 'This medication is governed by Schedule H drug regulations. You will be prompted to upload a valid doctor prescription at checkout. A registered pharmacist at your selected branch will verify the dosage before preparation.')}
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-lg bg-status-success-bg border border-status-success-border text-emerald-900 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-status-success shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs leading-relaxed">
                  <p className="font-bold">{t('customer:marketplace.otcBadge', 'Over-The-Counter Medicine (OTC)')}</p>
                  <p className="text-status-success mt-0.5">
                    {t('customer:checkout.noPrescriptionNeeded', 'No doctor prescription is required. Genuine sealed pack dispensed directly from licensed store stock.')}
                  </p>
                </div>
              </div>
            )}

            {/* Technical Specifications / Composition Breakdown */}
            <div className="border border-sand-300 rounded-lg overflow-hidden text-xs">
              <div className="bg-sand-100 px-4 py-2.5 font-bold text-ink border-b border-sand-300 font-mono uppercase tracking-wider text-[11px]">
                {t('customer:medicineDetail.composition', 'Technical & Composition Specifications')}
              </div>
              <div className="divide-y divide-sand-200 bg-surface">
                <div className="grid grid-cols-3 px-4 py-3">
                  <span className="text-ink-muted font-medium">{t('customer:medicineDetail.composition', 'Composition')}</span>
                  <span className="col-span-2 font-semibold text-ink">{medicine.composition || medicine.genericName}</span>
                </div>
                <div className="grid grid-cols-3 px-4 py-3">
                  <span className="text-ink-muted font-medium">{t('customer:marketplace.dosageForm', 'Dosage Form')}</span>
                  <span className="col-span-2 font-semibold text-ink">{medicine.dosageForm}</span>
                </div>
                <div className="grid grid-cols-3 px-4 py-3">
                  <span className="text-ink-muted font-medium">{t('customer:marketplace.strength', 'Strength')}</span>
                  <span className="col-span-2 font-semibold text-ink">{medicine.strength}</span>
                </div>
                <div className="grid grid-cols-3 px-4 py-3">
                  <span className="text-ink-muted font-medium">Brand / Marketer</span>
                  <span className="col-span-2 font-semibold text-ink">{medicine.brand}</span>
                </div>
                <div className="grid grid-cols-3 px-4 py-3">
                  <span className="text-ink-muted font-medium">{t('customer:medicineDetail.manufacturer', 'Manufacturer')}</span>
                  <span className="col-span-2 font-semibold text-ink">{medicine.manufacturer}</span>
                </div>
                <div className="grid grid-cols-3 px-4 py-3">
                  <span className="text-ink-muted font-medium">{t('common:labels.category', 'Category')}</span>
                  <span className="col-span-2 font-semibold text-ink">{medicine.categoryName}</span>
                </div>
                <div className="grid grid-cols-3 px-4 py-3">
                  <span className="text-ink-muted font-medium">Batch Barcode</span>
                  <span className="col-span-2 font-mono text-ink-muted">{medicine.barcode || '8901234567890'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Available Pharmacies / Clean Comparison List */}
          <div className="bg-surface rounded-lg border border-sand-300 p-5 sm:p-8 space-y-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-wider text-pine-800 block">{t('customer:dashboard.viewPharmacies', 'Branch Stock Comparison')}</span>
              <h3 className="text-lg font-bold text-ink mt-0.5">{t('customer:medicineDetail.availableAt', 'Available Participating Pharmacies')}</h3>
              <p className="text-xs text-ink-muted">
                {t('customer:pharmacies.subtitle', 'Compare prices and real-time inventory at registered pharmacy locations stocking this item.')}
              </p>
            </div>

            <div className="border border-sand-300 rounded-lg overflow-hidden divide-y divide-sand-200">
              {inventoriesForMedicine.length === 0 ? (
                <div className="p-4 text-xs text-ink-muted text-center">
                  {t('customer:medicineDetail.outOfStock', 'Currently out of stock at registered branches.')}
                </div>
              ) : (
                inventoriesForMedicine.map((inv) => {
                  const branch = branches.find(b => b.id === inv.branchId);
                  const isCurrent = activeBranch.id === inv.branchId;

                  return (
                    <div
                      key={inv.id}
                      className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition-colors ${
                        isCurrent ? 'bg-sand-50/80' : 'bg-surface hover:bg-surface-subtle'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-ink">{inv.branchName}</span>
                          {isCurrent && (
                            <Badge variant="brand" size="sm">{t('common:status.active', 'Selected')}</Badge>
                          )}
                        </div>
                        <p className="text-ink-muted flex items-center gap-1 font-mono text-[11px]">
                          <MapPin className="w-3.5 h-3.5 text-ink-subtle" />
                          <span>{branch?.city} • {branch?.address}</span>
                        </p>
                        <p className="text-status-success font-semibold font-mono text-[11px]">
                          ✓ {inv.quantity} {t('customer:medicineDetail.inStock', 'units ready in store')}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 border-t sm:border-t-0 pt-2 sm:pt-0">
                        <div className="text-left sm:text-right">
                          <span className="font-bold text-sm text-ink block font-sans">
                            ₹{inv.sellingPrice.toFixed(2)}
                          </span>
                          <span className="font-mono text-[10px] text-ink-subtle">
                            MRP: ₹{inv.mrp.toFixed(2)}
                          </span>
                        </div>

                        {isCurrent ? (
                          <span className="px-3 py-1.5 rounded-lg bg-pine-100 text-pine-800 font-semibold text-[11px] font-mono">
                            {t('customer:dashboard.branchPicker', 'Current Branch')}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSelectBranch(inv.branchId)}
                            className="px-3 py-1.5 rounded-lg border border-sand-300 hover:border-pine-700 text-ink-muted hover:text-pine-800 text-[11px] font-semibold transition-colors"
                          >
                            {t('common:actions.switch', 'Switch to this branch')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Sticky Sidebar: Price, Quantity, Cart & Branch Actions */}
        <div className="space-y-6">
          <div className="bg-surface rounded-lg border border-sand-300 p-5 sm:p-6 space-y-6 lg:sticky lg:top-24 shadow-sm">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-subtle block">{t('customer:medicineDetail.price', 'Dispensing Price')}</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-extrabold text-ink font-sans">
                  ₹{currentPrice.toFixed(2)}
                </span>
                <span className="font-mono text-sm text-ink-subtle line-through">
                  ₹{(currentPrice * 1.15).toFixed(2)}
                </span>
              </div>
              <span className="font-mono text-[11px] text-status-success font-medium block mt-1">
                {t('pharmacy:pos.taxGst', 'Inclusive of all taxes & verified batch tracking')}
              </span>
            </div>

            {/* Selected Branch Fulfillment Box */}
            <div className="p-3.5 rounded-lg bg-sand-100 border border-sand-300 text-xs space-y-2">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="text-ink-muted uppercase">{t('customer:dashboard.branchPicker', 'Dispensing Branch')}:</span>
                <span className="text-status-success font-bold">
                  {inStock ? t('customer:medicineDetail.inStock', 'Available Now') : t('customer:medicineDetail.outOfStock', 'Out of Stock')}
                </span>
              </div>
              <p className="font-bold text-ink">{activeBranch.name}</p>
              <p className="text-ink-muted font-mono text-[11px]">{activeBranch.address}, {activeBranch.city}</p>
              <div className="pt-1 flex items-center gap-1.5 text-ink-muted text-[11px]">
                <Clock className="w-3.5 h-3.5 text-ink-subtle" />
                <span>{t('customer:pharmacies.operatingHours', 'Operating hours')}: {activeBranch.operatingHours || '08:00 AM - 11:00 PM'}</span>
              </div>
            </div>

            {/* Quantity Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-ink-muted">{t('customer:medicineDetail.quantity', 'Select Quantity')}:</label>
              <div className="flex items-center border border-sand-300 rounded-lg bg-surface p-1 w-full justify-between">
                <button
                  type="button"
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  className="w-10 h-10 rounded hover:bg-sand-100 flex items-center justify-center text-ink-muted transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="font-bold text-sm text-ink font-mono" aria-live="polite">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty(qty + 1)}
                  className="w-10 h-10 rounded hover:bg-sand-100 flex items-center justify-center text-ink-muted transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Primary Action Buttons */}
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!inStock}
                className="w-full bg-pine-700 hover:bg-pine-800 disabled:bg-sand-200 disabled:text-ink-subtle text-white font-semibold text-sm py-3 px-4 rounded-lg transition-colors duration-150 flex items-center justify-center gap-2 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <span>{t('customer:medicineDetail.addToCart', 'ADD TO CART')}</span>
                <span className="font-mono text-xs opacity-80">(₹{(currentPrice * qty).toFixed(2)})</span>
              </button>

              <Link
                to="/customer/pharmacies"
                className="w-full block text-center border border-sand-300 hover:border-sand-400 hover:bg-sand-50 text-ink-muted font-semibold text-xs py-2.5 px-4 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                {t('customer:dashboard.viewPharmacies', 'VIEW PHARMACY DETAILS')}
              </Link>
            </div>

            {/* Regulatory & Safety Assurance */}
            <div className="pt-4 border-t border-sand-200 text-[11px] text-ink-muted space-y-2 font-sans">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-pine-700 shrink-0" />
                <span>{t('customer:dashboard.genuineBadge', 'Original manufacturer tamper-proof seal')}</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-pine-700 shrink-0" />
                <span>{t('customer:dashboard.fastBadge', 'Stored in regulated temperature conditions')}</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-pine-700 shrink-0" />
                <span>{t('customer:dashboard.pharmacistBadge', 'Complies with Central & State Drug Rules')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
