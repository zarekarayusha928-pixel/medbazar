import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { clsx } from 'clsx';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';
import { useTranslation } from 'react-i18next';
import { Medicine, Category, Inventory } from '@/types';
import { medicineService } from '@/services/api/medicineService';
import { inventoryApi } from '@/services/api/inventoryApi';
import { ProductCard } from '@/components/ui/ProductCard';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonProductCard } from '@/components/ui/Skeleton';

export const CustomerDashboardPage: React.FC = () => {
  const { t } = useTranslation(['customer', 'common']);
  const { addToCart, selectedBranch } = useCart();
  const { showToast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [branchInventory, setBranchInventory] = useState<Inventory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      medicineService.getCategories(),
      medicineService.getAllMedicines(),
    ])
      .then(([cats, meds]) => {
        setCategories(cats || []);
        setMedicines(meds || []);
      })
      .catch((err: any) => {
        setError(err?.message || 'Failed to load medicine catalogue.');
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadData();
    const onMode = () => loadData();
    window.addEventListener('medbazar:mock-mode-changed', onMode);
    return () => window.removeEventListener('medbazar:mock-mode-changed', onMode);
  }, [loadData]);

  useEffect(() => {
    if (!selectedBranch.id) return;
    inventoryApi
      .getBranchInventory(selectedBranch.id)
      .then((inv) => setBranchInventory(inv || []))
      .catch(() => setBranchInventory([]));
  }, [selectedBranch.id]);

  const inventoryMap = useMemo(() => {
    const map = new Map<string, Inventory>();
    branchInventory.forEach((inv) => map.set(inv.medicineId, inv));
    return map;
  }, [branchInventory]);

  const filteredMedicines = useMemo(() => {
    const list =
      selectedCategoryId === 'ALL'
        ? medicines
        : medicines.filter((m) => m.categoryId === selectedCategoryId);
    return list.slice(0, 12);
  }, [medicines, selectedCategoryId]);

  const handleQuickAdd = (medicine: Medicine, price: number) => {
    addToCart(medicine, 1, selectedBranch, price);
    showToast(
      t('common:messages.success', 'Added'),
      `${medicine.name} ${t('customer:marketplace.addedToCart', 'added to cart')}`,
      'success'
    );
  };

  if (error) {
    return (
      <div className="py-12 max-w-xl mx-auto">
        <ErrorState message={error} onRetry={loadData} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Mobile Lime Promo Banner matching Dark-07 (dark #0B2E2A ink for >=12:1 contrast!) */}
      <section className="md:hidden bg-accent text-accent-ink rounded-card p-5 space-y-2.5">
        <h1 className="text-xl font-semibold tracking-tight leading-snug text-accent-ink">
          Upload your prescription
        </h1>
        <p className="text-label-md text-accent-ink/85">
          {selectedBranch.city
            ? `Verified pharmacies in ${selectedBranch.city} deliver in 60 minutes.`
            : 'Verified local pharmacies deliver in 60 minutes.'}
        </p>
        <div className="pt-1">
          <Link to="/customer/prescriptions">
            <button
              type="button"
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-hero text-white text-label-md font-semibold hover:opacity-95 transition-opacity"
            >
              Upload now
            </button>
          </Link>
        </div>
      </section>

      {/* Desktop Dark Green Hero Banner matching MedBazar-3 & Dark-03 */}
      <section className="hidden md:block bg-hero text-white rounded-card px-8 py-10 lg:px-10 lg:py-11">
        <div className="max-w-2xl space-y-3">
          <h1 className="text-2xl sm:text-[32px] font-semibold tracking-tight leading-tight text-white">
            {t('customer:dashboard.heroTitle', 'Genuine medicines, delivered by pharmacies near you')}
          </h1>
          <p className="text-body text-white/80">
            {selectedBranch.city
              ? `Order from verified local pharmacies in ${selectedBranch.city}.`
              : t('customer:dashboard.heroSubtitle', 'Order from verified local pharmacies near you.')}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-3">
            <Link to="/customer/medicines">
              <Button size="md">Shop medicines</Button>
            </Link>
            <Link to="/customer/prescriptions">
              <button
                type="button"
                className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-white/10 border border-white/25 text-white hover:bg-white/20 text-body font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Upload prescription
              </button>
            </Link>
          </div>
        </div>
      </section>

      {/* Category Chips Row (lime active in dark mode, dark green in light mode) */}
      <section aria-label="Filter by category">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategoryId('ALL')}
            className={clsx(
              'px-4 py-1.5 rounded-full text-label-md font-medium whitespace-nowrap border transition-colors',
              selectedCategoryId === 'ALL'
                ? 'bg-hero text-white border-hero dark:bg-accent dark:text-accent-ink dark:border-accent dark:font-semibold'
                : 'bg-surface text-ink border-line hover:border-line-strong'
            )}
          >
            All
          </button>
          {categories.map((cat) => {
            const active = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={clsx(
                  'px-4 py-1.5 rounded-full text-label-md font-medium whitespace-nowrap border transition-colors',
                  active
                    ? 'bg-hero text-white border-hero dark:bg-accent dark:text-accent-ink dark:border-accent dark:font-semibold'
                    : 'bg-surface text-ink border-line hover:border-line-strong'
                )}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Popular Products 4-Column Grid */}
      <section className="space-y-4" aria-labelledby="popular-products-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="popular-products-heading" className="text-[17px] font-semibold text-ink">
            Popular products
          </h2>
          <Link
            to="/customer/medicines"
            className="text-label-md text-ink-muted hover:text-ink transition-colors"
          >
            View all products
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <SkeletonProductCard key={i} />
            ))}
          </div>
        ) : filteredMedicines.length === 0 ? (
          <EmptyState
            title="No products in this category"
            description="Select another category chip or browse the full medicine catalog."
            actionLabel="Show all products"
            onAction={() => setSelectedCategoryId('ALL')}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredMedicines.map((med) => {
              const inv = inventoryMap.get(med.id);
              const price = inv?.sellingPrice ?? 0;
              const outOfStock = inv ? inv.quantity <= 0 : false;
              const subtitle = [med.strength, med.dosageForm?.toLowerCase()]
                .filter(Boolean)
                .join(' • ') || med.brand;

              return (
                <ProductCard
                  key={med.id}
                  id={med.id}
                  title={med.name}
                  subtitle={subtitle}
                  price={price}
                  mrp={inv?.mrp}
                  imageUrl={med.imageUrl}
                  href={`/customer/medicines/${med.id}`}
                  rxRequired={med.prescriptionRequired}
                  outOfStock={outOfStock}
                  onAdd={() => handleQuickAdd(med, price || 99)}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
