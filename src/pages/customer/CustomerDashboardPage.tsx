import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Upload,
  ShieldCheck,
  Clock,
  Store,
  MapPin,
  Pill,
  ArrowRight,
  CheckCircle,
  Plus,
  AlertCircle
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { LoadingState } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';
import { useTranslation } from 'react-i18next';
import { Medicine, Category } from '@/types';
import { medicineService } from '@/services/api/medicineService';
import { MOCK_BRANCHES, MOCK_INVENTORY, MOCK_PHARMACIES } from '@/services/api/mockData';
import { SmartSearchBar } from '@/components/search/SmartSearchBar';

export const CustomerDashboardPage: React.FC = () => {
  const { t } = useTranslation(['customer', 'common', 'landing']);
  const navigate = useNavigate();
  const { addToCart, selectedBranch, setSelectedBranch } = useCart();
  const { showToast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [featuredMedicines, setFeaturedMedicines] = useState<Medicine[]>([]);
  const [heroSearch, setHeroSearch] = useState('');
  const [heroBranchId, setHeroBranchId] = useState(selectedBranch.id);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = () => {
    setLoading(true);
    setError(null);
    Promise.all([
      medicineService.getCategories(),
      medicineService.getAllMedicines()
    ])
      .then(([cats, meds]) => {
        setCategories(cats);
        setFeaturedMedicines(meds.slice(0, 6));
        setLoading(false);
      })
      .catch(() => {
        setError('Failed to load medicine catalogue. Please verify connection.');
        setLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const branchMatch = MOCK_BRANCHES.find(b => b.id === heroBranchId);
    if (branchMatch && branchMatch.id !== selectedBranch.id) {
      setSelectedBranch(branchMatch);
    }
    const queryParam = heroSearch.trim() ? `?query=${encodeURIComponent(heroSearch.trim())}` : '';
    navigate(`/customer/medicines${queryParam}`);
  };

  const handleQuickAdd = (medicine: Medicine, price: number) => {
    addToCart(medicine, 1, selectedBranch, price);
    showToast(t('common:messages.success'), `${medicine.name} ${t('customer:marketplace.addedToCart')}`, 'success');
  };

  if (loading) {
    return (
      <div className="py-16 text-center">
        <LoadingState message={t('common:messages.loading')} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-12 max-w-xl mx-auto">
        <ErrorState message={error} onRetry={loadData} />
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {/* Editorial Hero Section */}
      <section className="bg-sand-100 rounded-lg border border-sand-300 p-4 sm:p-8 lg:p-12 relative overflow-hidden">
        <div className="max-w-3xl space-y-5 sm:space-y-6 relative z-10">
          {/* Small Mono Metadata */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sand-200 border border-sand-300 text-pine-800 text-[11px] font-mono tracking-wider uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-pine-700 animate-pulse" aria-hidden="true" />
            {t('customer:dashboard.networkBadge')}
          </div>

          {/* Pharmacy-focused Headline */}
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold text-gray-900 tracking-tight leading-[1.15]">
            {t('customer:dashboard.heroTitle')}
          </h1>

          <p className="text-xs sm:text-base text-gray-600 leading-relaxed max-w-2xl">
            {t('customer:dashboard.heroSubtitle')}
          </p>

          {/* Integrated Search & Location Bar */}
          <div className="bg-white p-2.5 sm:p-3 rounded-xl border border-sand-300 shadow-md flex flex-col md:flex-row items-center gap-3">
            <div className="flex-1 w-full">
              <SmartSearchBar
                branchId={heroBranchId}
                size="md"
                onSearchSubmit={(q) => {
                  const branchMatch = MOCK_BRANCHES.find(b => b.id === heroBranchId);
                  if (branchMatch && branchMatch.id !== selectedBranch.id) {
                    setSelectedBranch(branchMatch);
                  }
                  navigate(`/customer/medicines?query=${encodeURIComponent(q)}`);
                }}
              />
            </div>

            <div className="h-px md:h-8 md:w-px bg-sand-200 my-auto hidden md:block" />

            {/* Location / Branch Selector */}
            <div className="relative flex items-center w-full md:w-auto md:min-w-[210px] bg-sand-50 rounded-xl px-3 py-2.5 border border-sand-200">
              <MapPin className="w-4 h-4 text-pine-700 mr-2 shrink-0" aria-hidden="true" />
              <label htmlFor="hero-branch-selector" className="sr-only">Select fulfillment branch</label>
              <select
                id="hero-branch-selector"
                value={heroBranchId}
                onChange={(e) => {
                  setHeroBranchId(e.target.value);
                  const matched = MOCK_BRANCHES.find(b => b.id === e.target.value);
                  if (matched) setSelectedBranch(matched);
                }}
                aria-label="Select fulfillment branch"
                className="w-full text-xs sm:text-sm font-semibold text-gray-800 bg-transparent focus:outline-none appearance-none cursor-pointer font-sans truncate"
              >
                {MOCK_BRANCHES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.city} — {b.name.split('-')[1] || b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Shortcuts & Metadata Counters */}
          <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-gray-500 font-sans">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-pine-700" />
              <span>{t('customer:dashboard.genuineBadge')}</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-pine-700" />
              <span>{t('customer:dashboard.fastBadge')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Link to="/customer/prescriptions" className="text-pine-700 font-semibold hover:underline flex items-center gap-1">
                <Upload className="w-3.5 h-3.5" />
                <span>{t('customer:dashboard.uploadRx')}</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Subtle Watermark Art */}
        <div className="absolute -right-8 -bottom-8 opacity-5 pointer-events-none hidden lg:block">
          <Pill className="w-96 h-96 text-pine-900" />
        </div>
      </section>

      {/* Categories Section */}
      <section className="space-y-5">
        <div className="flex items-end justify-between border-b border-sand-300 pb-3">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-gray-500 block">{t('customer:dashboard.categoriesTitle')}</span>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mt-0.5">{t('customer:dashboard.categoriesSubtitle')}</h2>
          </div>
          <Link
            to="/customer/medicines"
            className="text-xs font-semibold text-pine-700 hover:text-pine-900 flex items-center gap-1"
          >
            <span>{t('common:actions.view')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {categories.slice(0, 6).map((cat) => (
            <Link
              key={cat.id}
              to={`/customer/medicines?category=${cat.id}`}
              className="p-3.5 sm:p-4 rounded-lg bg-white border border-sand-300 hover:border-pine-600 hover:shadow-sm transition-all duration-150 group flex flex-col justify-between"
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-sand-100 group-hover:bg-pine-50 text-pine-700 flex items-center justify-center transition-colors">
                <Pill className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="mt-3 sm:mt-4">
                <h3 className="font-semibold text-gray-900 text-xs sm:text-sm group-hover:text-pine-800 transition-colors">
                  {cat.name}
                </h3>
                <span className="font-mono text-[10px] sm:text-[11px] text-gray-500 mt-1 block">
                  {cat.medicineCount} products
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Medicines (Discovery Grid) */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-sand-300 pb-3">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-gray-500 block">{t('customer:dashboard.featuredTitle')}</span>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mt-0.5">{t('customer:dashboard.featuredSubtitle')}</h2>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-600 font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>{t('customer:dashboard.branchPicker')} <strong>{selectedBranch.name}</strong></span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {featuredMedicines.map((med) => {
            const inventory = MOCK_INVENTORY.find(
              (i) => i.medicineId === med.id && i.branchId === selectedBranch.id
            ) || MOCK_INVENTORY.find((i) => i.medicineId === med.id);

            const price = inventory?.sellingPrice || 32.50;
            const inStock = (inventory?.quantity ?? 0) > 0;

            return (
              <div
                key={med.id}
                className="bg-white rounded-lg border border-sand-300 hover:border-sand-400 p-4 sm:p-5 flex flex-col justify-between transition-all duration-150 hover:shadow-sm group"
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={med.prescriptionRequired ? 'warning' : 'success'}
                      size="sm"
                    >
                      {med.prescriptionRequired ? t('customer:marketplace.prescriptionRequiredBadge') : t('customer:marketplace.otcBadge')}
                    </Badge>
                    <span className="font-mono text-[10px] text-gray-500 uppercase tracking-wider">
                      {med.dosageForm} • {med.strength}
                    </span>
                  </div>

                  {/* Title & Generic Composition */}
                  <div>
                    <Link
                      to={`/customer/medicines/${med.id}`}
                      className="font-bold text-gray-900 text-sm sm:text-base group-hover:text-pine-700 transition-colors line-clamp-1"
                    >
                      {med.name}
                    </Link>
                    <p className="text-xs text-gray-500 mt-1 line-clamp-1 font-sans">
                      {t('customer:marketplace.genericSalt')}: <span className="text-gray-700 font-medium">{med.genericName}</span>
                    </p>
                  </div>

                  {/* Branch & Availability Tag */}
                  <div className="pt-1 flex items-center justify-between text-[11px] font-mono text-gray-500 border-t border-sand-200">
                    <span className="truncate max-w-[170px] inline-flex items-center gap-1" title={selectedBranch.name}>
                      <MapPin className="w-3 h-3 text-pine-700 shrink-0" />
                      <span>{selectedBranch.name.split('-')[1] || selectedBranch.name}</span>
                    </span>
                    <span className={inStock ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                      {inStock ? `${t('common:status.inStock')} (${inventory?.quantity} ${t('common:labels.qty')})` : t('common:status.outOfStock')}
                    </span>
                  </div>
                </div>

                {/* Price and Action */}
                <div className="mt-5 pt-4 border-t border-sand-200 flex items-center justify-between">
                  <div>
                    <span className="font-mono text-xs text-gray-400 line-through mr-1.5">
                      ₹{(price * 1.15).toFixed(2)}
                    </span>
                    <span className="text-lg font-bold text-gray-900 font-sans">
                      ₹{price.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      to={`/customer/medicines/${med.id}`}
                      className="text-xs font-semibold text-gray-600 hover:text-gray-900 px-3 py-1.5 rounded-lg border border-sand-300 hover:bg-sand-50 transition-colors"
                    >
                      {t('common:actions.viewDetails')}
                    </Link>
                    <button
                      onClick={() => handleQuickAdd(med, price)}
                      disabled={!inStock}
                      aria-label={`Add ${med.name} to shopping cart`}
                      className="bg-pine-700 hover:bg-pine-800 disabled:bg-sand-200 disabled:text-gray-400 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      title={t('common:actions.addToCart')}
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('common:actions.add')}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Restrained Pharmacy Network Preview */}
      <section className="bg-white rounded-lg border border-sand-300 p-5 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-sand-200 pb-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-pine-800 block">{t('customer:dashboard.networkBadge')}</span>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mt-0.5">{t('customer:pharmacies.title')}</h2>
            <p className="text-xs text-gray-500 mt-1">
              {t('customer:pharmacies.subtitle')}
            </p>
          </div>
          <Link
            to="/customer/pharmacies"
            className="text-xs font-semibold text-pine-700 hover:text-pine-900 flex items-center gap-1 self-start sm:self-auto"
          >
            <span>{t('customer:dashboard.viewPharmacies')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {MOCK_PHARMACIES.map((pharm) => (
            <div
              key={pharm.id}
              className="p-4 sm:p-5 rounded-lg bg-sand-50 border border-sand-300 space-y-3 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-gray-500 uppercase">
                    Reg #{pharm.licenseNumber}
                  </span>
                  <Badge variant="success" size="sm" dot>{t('common:status.verified')}</Badge>
                </div>
                <h3 className="font-bold text-gray-900 text-sm mt-2">{pharm.name}</h3>
                <p className="text-xs text-gray-500 mt-1">{pharm.legalName}</p>
              </div>

              <div className="pt-3 border-t border-sand-200 flex items-center justify-between text-xs font-mono text-gray-600">
                <span>{pharm.branchCount} {t('common:nav.branches')}</span>
                <Link
                  to="/customer/pharmacies"
                  className="text-pine-700 font-semibold hover:underline"
                >
                  {t('customer:pharmacies.viewCatalog')} →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Trust & Quality Assurance */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 sm:p-6 rounded-lg bg-white border border-sand-300 space-y-2">
          <div className="w-9 h-9 rounded-lg bg-sand-100 text-pine-700 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <h4 className="font-bold text-gray-900 text-sm">{t('landing:features.genuine.title')}</h4>
          <p className="text-xs text-gray-500 leading-relaxed">
            {t('landing:features.genuine.desc')}
          </p>
        </div>

        <div className="p-5 sm:p-6 rounded-lg bg-white border border-sand-300 space-y-2">
          <div className="w-9 h-9 rounded-lg bg-sand-100 text-pine-700 flex items-center justify-center">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
          <h4 className="font-bold text-gray-900 text-sm">{t('landing:features.pharmacistCare.title')}</h4>
          <p className="text-xs text-gray-500 leading-relaxed">
            {t('landing:features.pharmacistCare.desc')}
          </p>
        </div>

        <div className="p-5 sm:p-6 rounded-lg bg-white border border-sand-300 space-y-2">
          <div className="w-9 h-9 rounded-lg bg-sand-100 text-pine-700 flex items-center justify-center">
            <Store className="w-5 h-5" aria-hidden="true" />
          </div>
          <h4 className="font-bold text-gray-900 text-sm">{t('landing:features.fastDelivery.title')}</h4>
          <p className="text-xs text-gray-500 leading-relaxed">
            {t('landing:features.fastDelivery.desc')}
          </p>
        </div>
      </section>
    </div>
  );
};
