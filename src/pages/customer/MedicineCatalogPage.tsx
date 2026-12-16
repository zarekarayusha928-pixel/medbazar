import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Pill,
  SlidersHorizontal,
  Plus,
  Check,
  ArrowRight,
  MapPin,
  AlertCircle,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Filter,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Layers,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { LoadingState } from '@/components/ui/LoadingState';
import { EmptyState } from '@/components/ui/EmptyState';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';
import { useTranslation } from 'react-i18next';
import { Medicine } from '@/types';
import { searchApi, SearchMedicineItem, SearchResultPayload, SubstituteResult } from '@/services/api/searchApi';
import { MOCK_BRANCHES } from '@/services/api/mockData';
import { SmartSearchBar } from '@/components/search/SmartSearchBar';

export const MedicineCatalogPage: React.FC = () => {
  const { t } = useTranslation(['customer', 'common']);
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToCart, selectedBranch, setSelectedBranch } = useCart();
  const { showToast } = useToast();

  const initialQuery = searchParams.get('query') || '';
  const initialCategory = searchParams.get('category') || '';
  const initialPage = Number(searchParams.get('page')) || 1;

  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedBrand, setSelectedBrand] = useState<string>('');
  const [selectedDosageForm, setSelectedDosageForm] = useState<string>('ALL');
  const [rxFilter, setRxFilter] = useState<'ALL' | 'RX' | 'OTC'>('ALL');
  const [stockOnly, setStockOnly] = useState(false);
  const [minPrice, setMinPrice] = useState<number | undefined>(undefined);
  const [maxPrice, setMaxPrice] = useState<number | undefined>(undefined);
  const [sortBy, setSortBy] = useState<'relevance' | 'price_asc' | 'price_desc' | 'name'>('relevance');
  const [activeBranchId, setActiveBranchId] = useState(selectedBranch.id);
  const [currentPage, setCurrentPage] = useState(initialPage);

  // Results State
  const [searchResult, setSearchResult] = useState<SearchResultPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Substitutes Modal State
  const [selectedSubstitute, setSelectedSubstitute] = useState<SubstituteResult | null>(null);
  const [substituteLoading, setSubstituteLoading] = useState(false);

  // Sync category or query when URL params change
  useEffect(() => {
    if (searchParams.get('category')) {
      setSelectedCategory(searchParams.get('category') || '');
    }
    if (searchParams.get('query') !== null) {
      setQuery(searchParams.get('query') || '');
    }
    if (searchParams.get('page')) {
      setCurrentPage(Number(searchParams.get('page')) || 1);
    }
  }, [searchParams]);

  // Execute Smart Search
  const fetchSearchResults = () => {
    setLoading(true);
    setError(null);

    const rxParam = rxFilter === 'RX' ? true : rxFilter === 'OTC' ? false : undefined;

    searchApi
      .searchMedicines({
        query,
        branchId: activeBranchId,
        categoryId: selectedCategory || undefined,
        brand: selectedBrand || undefined,
        dosageForm: selectedDosageForm !== 'ALL' ? selectedDosageForm : undefined,
        rx: rxParam,
        inStockOnly: stockOnly,
        minPrice,
        maxPrice,
        sortBy,
        page: currentPage,
        limit: 12,
      })
      .then((data) => {
        setSearchResult(data);
        setLoading(false);
      })
      .catch(() => {
        setError('Unable to load medications from dispensary network. Please try again.');
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchSearchResults();
  }, [
    query,
    selectedCategory,
    selectedBrand,
    selectedDosageForm,
    rxFilter,
    stockOnly,
    minPrice,
    maxPrice,
    sortBy,
    activeBranchId,
    currentPage,
  ]);

  const handleSearchSubmit = (newQuery: string) => {
    setQuery(newQuery);
    setCurrentPage(1);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      if (newQuery) p.set('query', newQuery);
      else p.delete('query');
      p.set('page', '1');
      return p;
    });
  };

  const handleCategoryClick = (catId: string) => {
    const next = selectedCategory === catId ? '' : catId;
    setSelectedCategory(next);
    setCurrentPage(1);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      if (next) p.set('category', next);
      else p.delete('category');
      p.set('page', '1');
      return p;
    });
  };

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('page', String(newPage));
      return p;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetFilters = () => {
    setQuery('');
    setSelectedCategory('');
    setSelectedBrand('');
    setSelectedDosageForm('ALL');
    setRxFilter('ALL');
    setStockOnly(false);
    setMinPrice(undefined);
    setMaxPrice(undefined);
    setSortBy('relevance');
    setCurrentPage(1);
    setSearchParams({});
  };

  const handleAddToCart = (medicine: SearchMedicineItem) => {
    const curBranch = MOCK_BRANCHES.find((b) => b.id === activeBranchId) || selectedBranch;
    // Map to base Medicine domain interface
    const baseMed: Medicine = {
      id: medicine.id,
      name: medicine.name,
      genericName: medicine.genericName,
      brand: medicine.brand,
      composition: medicine.composition,
      dosageForm: medicine.dosageForm as any,
      strength: medicine.strength,
      categoryId: medicine.categoryId,
      categoryName: medicine.categoryName,
      prescriptionRequired: medicine.prescriptionRequired,
      barcode: medicine.barcode || undefined,
      manufacturer: medicine.manufacturer,
      status: medicine.status as any,
    };

    addToCart(baseMed, 1, curBranch, medicine.price);
    showToast(
      'Added to Cart',
      `${medicine.name} added from ${curBranch.name.split('-')[1] || curBranch.name}`,
      'success'
    );
  };

  const handleViewSubstitutes = async (medicineId: string) => {
    setSubstituteLoading(true);
    try {
      const res = await searchApi.getSubstitutes(medicineId, activeBranchId);
      setSelectedSubstitute(res);
    } catch {
      showToast('No Alternatives', 'No generic alternatives found for this medication.', 'info');
    } finally {
      setSubstituteLoading(false);
    }
  };

  const currentBranchObj = MOCK_BRANCHES.find((b) => b.id === activeBranchId) || selectedBranch;
  const medicines = searchResult?.items || [];
  const pagination = searchResult?.pagination;
  const filters = searchResult?.filters;
  const queryAnalysis = searchResult?.queryAnalysis;

  return (
    <div className="space-y-8 pb-16">
      <Breadcrumbs
        items={[{ label: t('common:nav.home'), href: '/customer' }, { label: t('common:nav.marketplace') }]}
      />

      {/* Header & Context Title */}
      <div className="border-b border-sand-300 pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-pine-800">
            {t('customer:marketplace.title', 'MED BAZAR MARKETPLACE')}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-1">
            {t('customer:marketplace.subtitle', 'Smart Medicine Search & Catalogue')}
          </h1>
          <p className="text-xs text-gray-500 mt-1 max-w-xl">
            {t('customer:dashboard.heroSubtitle', 'Search across brands, active compositions, salts, and verify actual physical dispensary branch stock in real time.')}
          </p>
        </div>

        {/* Selected Branch Indicator */}
        <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl border border-sand-300 text-xs font-mono shadow-2xs">
          <MapPin className="w-4 h-4 text-pine-700 shrink-0" aria-hidden="true" />
          <div>
            <span className="text-[10px] text-gray-400 block uppercase font-medium">
              {t('customer:dashboard.branchPicker', 'Selected Branch')}
            </span>
            <label htmlFor="catalog-branch-select" className="sr-only">
              Select fulfillment branch
            </label>
            <select
              id="catalog-branch-select"
              value={activeBranchId}
              aria-label="Select fulfillment branch"
              onChange={(e) => {
                setActiveBranchId(e.target.value);
                const b = MOCK_BRANCHES.find((br) => br.id === e.target.value);
                if (b) setSelectedBranch(b);
              }}
              className="font-semibold text-gray-800 bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 cursor-pointer"
            >
              {MOCK_BRANCHES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.city} — {b.name.split('-')[1] || b.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Smart Search Bar with Autocomplete & Suggestions */}
      <div className="space-y-3">
        <SmartSearchBar
          initialQuery={query}
          branchId={activeBranchId}
          onSearchSubmit={handleSearchSubmit}
          size="md"
        />

        {/* "Did you mean?" Typo Suggestion Banner */}
        {queryAnalysis?.suggestedCorrection && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs animate-in fade-in-50">
            <div className="flex items-center gap-2 text-emerald-900 font-medium">
              <Sparkles className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                Showing results for &ldquo;<strong>{query}</strong>&rdquo;. Did you mean:{' '}
                <button
                  type="button"
                  onClick={() => handleSearchSubmit(queryAnalysis.suggestedCorrection!.split('(')[0].trim())}
                  className="font-bold underline decoration-emerald-600 underline-offset-2 hover:text-emerald-800 focus:outline-none"
                >
                  {queryAnalysis.suggestedCorrection}
                </button>
                ?
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleSearchSubmit(queryAnalysis.suggestedCorrection!.split('(')[0].trim())}
              className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-[11px] font-semibold transition-colors"
            >
              Search &ldquo;{queryAnalysis.suggestedCorrection.split('(')[0].trim()}&rdquo;
            </button>
          </div>
        )}

        {/* Categories Horizontal Pills Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none pt-1">
          <button
            onClick={() => handleCategoryClick('')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
              selectedCategory === ''
                ? 'bg-pine-700 text-white font-semibold shadow-sm'
                : 'bg-white border border-sand-300 text-gray-700 hover:border-sand-400 hover:bg-sand-50'
            }`}
          >
            {t('customer:marketplace.allCategories', 'All Categories')}
          </button>
          {filters?.categories?.map((c) => (
            <button
              key={c.id || c.name}
              onClick={() => handleCategoryClick(c.id || '')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors duration-150 flex items-center gap-1.5 ${
                selectedCategory === c.id
                  ? 'bg-pine-700 text-white font-semibold shadow-sm'
                  : 'bg-white border border-sand-300 text-gray-700 hover:border-sand-400 hover:bg-sand-50'
              }`}
            >
              <span>{c.name}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  selectedCategory === c.id ? 'bg-pine-800 text-pine-100' : 'bg-sand-200 text-gray-600'
                }`}
              >
                {c.count}
              </span>
            </button>
          ))}
        </div>

        {/* Refined Secondary Filters Row */}
        <div className="bg-sand-100 p-3 sm:p-4 rounded-xl border border-sand-300 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            {/* Rx Filter Toggle */}
            <div className="flex items-center gap-1.5 font-sans">
              <span className="text-gray-500 font-medium">{t('customer:marketplace.filterBy', 'Filter')}:</span>
              <div className="inline-flex rounded-lg border border-sand-300 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setRxFilter('ALL');
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    rxFilter === 'ALL' ? 'bg-pine-700 text-white' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRxFilter('OTC');
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    rxFilter === 'OTC' ? 'bg-pine-700 text-white' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {t('customer:marketplace.otcBadge', 'OTC Only')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRxFilter('RX');
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    rxFilter === 'RX' ? 'bg-pine-700 text-white' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {t('customer:marketplace.prescriptionRequiredBadge', 'Rx Required')}
                </button>
              </div>
            </div>

            {/* In-Stock at Selected Branch Only Filter */}
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={stockOnly}
                onChange={(e) => {
                  setStockOnly(e.target.checked);
                  setCurrentPage(1);
                }}
                className="rounded border-sand-300 text-pine-700 focus:ring-pine-600 w-3.5 h-3.5"
              />
              <span className="font-medium text-gray-700">
                {t('customer:marketplace.inStockOnly', 'In-Stock Only')} (Branch-verified)
              </span>
            </label>

            {/* Brand Dropdown (if brands exist) */}
            {filters?.brands && filters.brands.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-medium">Brand:</span>
                <select
                  value={selectedBrand}
                  onChange={(e) => {
                    setSelectedBrand(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="px-2 py-1 rounded-lg border border-sand-300 bg-white text-xs font-sans text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <option value="">All Brands</option>
                  {filters.brands.map((b) => (
                    <option key={b.name} value={b.name}>
                      {b.name} ({b.count})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Dosage Form Filter */}
            {filters?.dosageForms && filters.dosageForms.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-medium">Form:</span>
                <select
                  value={selectedDosageForm}
                  onChange={(e) => {
                    setSelectedDosageForm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="px-2 py-1 rounded-lg border border-sand-300 bg-white text-xs font-sans text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <option value="ALL">All Forms</option>
                  {filters.dosageForms.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name} ({d.count})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Sort By & Results Count */}
          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-gray-500">
              {pagination?.total ?? 0} {pagination?.total === 1 ? 'medicine' : 'medicines'}
            </span>
            <label htmlFor="catalog-sort-select" className="sr-only">
              Sort medicines
            </label>
            <select
              id="catalog-sort-select"
              value={sortBy}
              aria-label="Sort medicines"
              onChange={(e) => {
                setSortBy(e.target.value as any);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-sand-300 bg-white text-xs font-sans text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 font-medium"
            >
              <option value="relevance">Most Relevant</option>
              <option value="price_asc">{t('customer:marketplace.sortPriceLow', 'Price: Low to High')}</option>
              <option value="price_desc">{t('customer:marketplace.sortPriceHigh', 'Price: High to Low')}</option>
              <option value="name">{t('customer:marketplace.sortName', 'Name: A-Z')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Content */}
      {loading ? (
        <LoadingState message={t('common:messages.loading', 'Loading verified medicines...')} />
      ) : error ? (
        <EmptyState
          icon={<AlertCircle className="w-8 h-8 text-red-600" />}
          title={t('common:messages.error', 'Error Loading Medications')}
          description={error}
          actionLabel={t('common:actions.retry', 'Retry')}
          onAction={fetchSearchResults}
        />
      ) : medicines.length === 0 ? (
        <EmptyState
          icon={<Pill className="w-8 h-8 text-pine-700" />}
          title={t('customer:marketplace.noMedicinesFound', 'No medicines found')}
          description="Try adjusting your spelling, clearing brand filters, or switching your selected branch."
          actionLabel="Reset All Filters"
          onAction={handleResetFilters}
        />
      ) : (
        <div className="space-y-8">
          {/* Medicine Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {medicines.map((med) => {
              return (
                <div
                  key={med.id}
                  className="bg-white rounded-xl border border-sand-300 hover:border-sand-400 p-4 sm:p-5 flex flex-col justify-between transition-all duration-150 hover:shadow-md group relative"
                >
                  <div className="space-y-3.5">
                    {/* Top Badges */}
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={med.prescriptionRequired ? 'warning' : 'success'} size="sm">
                        {med.prescriptionRequired ? 'Rx Required' : 'Over The Counter'}
                      </Badge>
                      <span className="font-mono text-[10px] text-gray-500 uppercase tracking-wider font-semibold">
                        {med.dosageForm} • {med.strength}
                      </span>
                    </div>

                    {/* Medicine Name & Composition */}
                    <div>
                      <Link
                        to={`/customer/medicines/${med.id}`}
                        className="font-bold text-gray-900 text-base group-hover:text-pine-700 transition-colors line-clamp-1 block"
                      >
                        {med.name}
                      </Link>
                      <div className="text-xs text-gray-500 mt-1 font-sans space-y-0.5">
                        <p className="line-clamp-1">
                          <span className="text-gray-400">{t('customer:medicineDetail.composition', 'Composition')}:</span>{' '}
                          <span className="text-gray-800 font-medium">{med.composition || med.genericName}</span>
                        </p>
                        <p className="text-[11px] text-gray-400">
                          {t('customer:marketplace.manufacturer', 'Mfg')}:{' '}
                          <span className="text-gray-600 font-medium">{med.manufacturer}</span>
                        </p>
                      </div>
                    </div>

                    {/* Branch & Availability Information (Strict Single Branch Inventory Rule) */}
                    <div className="pt-2 border-t border-sand-200 space-y-1.5 text-[11px] font-mono">
                      <div className="flex items-center justify-between">
                        <span
                          className="text-gray-600 truncate max-w-[170px] inline-flex items-center gap-1"
                          title={currentBranchObj.name}
                        >
                          <MapPin className="w-3 h-3 text-pine-700 shrink-0" />
                          <span>{currentBranchObj.name.split('-')[1] || currentBranchObj.name}</span>
                        </span>

                        <span className={med.inStock ? 'text-emerald-700 font-semibold flex items-center gap-1' : 'text-red-600 font-semibold flex items-center gap-1'}>
                          {med.inStock ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>In Stock ({med.stockQuantity} units)</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3 h-3 text-red-500" />
                              <span>Out of Stock</span>
                            </>
                          )}
                        </span>
                      </div>

                      {/* Multi-Pharmacy Network Stock Information */}
                      <div className="flex items-center justify-between text-[10px] text-gray-400">
                        <span>Available in:</span>
                        <span className="text-gray-600 font-medium">
                          {med.availablePharmaciesCount} {med.availablePharmaciesCount === 1 ? 'branch' : 'branches'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Price, Alternatives & Add to Cart */}
                  <div className="mt-5 pt-4 border-t border-sand-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        {med.mrp > med.price && (
                          <span className="font-mono text-xs text-gray-400 line-through mr-1.5">
                            ₹{med.mrp.toFixed(2)}
                          </span>
                        )}
                        <span className="text-lg font-bold text-gray-900 font-sans">
                          ₹{med.price.toFixed(2)}
                        </span>
                        {med.discountPercent > 0 && (
                          <span className="ml-1.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                            {med.discountPercent}% OFF
                          </span>
                        )}
                      </div>

                      {/* Substitutes Button */}
                      <button
                        type="button"
                        onClick={() => handleViewSubstitutes(med.id)}
                        className="text-[11px] text-pine-700 hover:text-pine-900 font-semibold inline-flex items-center gap-1 hover:underline focus:outline-none"
                        title="Find lower-cost generic substitutes"
                      >
                        <Layers className="w-3 h-3" />
                        <span>Substitutes</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/customer/medicines/${med.id}`}
                        className="flex-1 text-center text-xs font-semibold text-gray-700 hover:text-gray-900 py-2 rounded-lg border border-sand-300 hover:bg-sand-50 transition-colors"
                      >
                        {t('common:actions.viewDetails', 'View Details')}
                      </Link>

                      <button
                        onClick={() => handleAddToCart(med)}
                        disabled={!med.inStock}
                        aria-label={`Add ${med.name} to cart`}
                        className="bg-pine-700 hover:bg-pine-800 disabled:bg-sand-200 disabled:text-gray-400 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors flex items-center justify-center gap-1 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 shrink-0"
                        title={t('common:actions.addToCart', 'Add to Cart')}
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('common:actions.add', 'Add')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-sand-200">
              <span className="text-xs text-gray-500 font-mono">
                Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
                {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} medicines
              </span>

              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => handlePageChange(pagination.page - 1)}
                  className="p-2 rounded-lg border border-sand-300 bg-white text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-sand-50 transition-colors"
                  aria-label="Previous Page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => handlePageChange(pageNum)}
                    className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors ${
                      pagination.page === pageNum
                        ? 'bg-pine-700 text-white shadow-2xs'
                        : 'border border-sand-300 bg-white text-gray-700 hover:bg-sand-50'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={!pagination.hasNextPage}
                  onClick={() => handlePageChange(pagination.page + 1)}
                  className="p-2 rounded-lg border border-sand-300 bg-white text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-sand-50 transition-colors"
                  aria-label="Next Page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Generic Substitutes Modal */}
      {selectedSubstitute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in-50">
          <div className="bg-white rounded-2xl border border-sand-300 shadow-2xl max-w-xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <span className="font-mono text-[10px] text-pine-700 font-semibold uppercase tracking-wider">
                  Generic Substitute Matcher
                </span>
                <h3 className="text-lg font-bold text-gray-900 mt-0.5">
                  Alternatives for {selectedSubstitute.targetMedicine.name}
                </h3>
                <p className="text-xs text-gray-500">
                  Active Molecule:{' '}
                  <span className="font-semibold text-gray-800">
                    {selectedSubstitute.targetMedicine.genericName}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSubstitute(null)}
                className="p-1 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-sand-100"
              >
                ✕
              </button>
            </div>

            {selectedSubstitute.substitutes.length === 0 ? (
              <div className="py-8 text-center text-xs text-gray-500">
                No alternative brands currently registered with identical active composition.
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-gray-600">
                  The following medications contain the same active pharmaceutical compound. Consult your doctor or dispensing pharmacist before switching.
                </p>

                <div className="divide-y divide-sand-200 border border-sand-200 rounded-xl overflow-hidden">
                  {selectedSubstitute.substitutes.map((sub) => (
                    <div
                      key={sub.id}
                      className="p-3.5 bg-white hover:bg-sand-50 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-gray-900">{sub.name}</span>
                          {sub.savingsPercent > 0 && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              Save {sub.savingsPercent}%
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500">
                          {sub.brand} • {sub.manufacturer}
                        </p>
                        <p className="text-[10px] text-emerald-700 font-medium">
                          {sub.inStock ? `In Stock (${sub.stockQuantity} units)` : 'Out of Stock'}
                        </p>
                      </div>

                      <div className="text-right shrink-0 flex items-center gap-3">
                        <div>
                          <div className="font-bold text-gray-900 font-sans text-sm">
                            ₹{sub.price.toFixed(2)}
                          </div>
                          {sub.priceDifference > 0 && (
                            <div className="text-[10px] text-emerald-700 font-mono">
                              -₹{sub.priceDifference.toFixed(2)} less
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            handleAddToCart(sub);
                            setSelectedSubstitute(null);
                          }}
                          disabled={!sub.inStock}
                          className="px-3 py-1.5 bg-pine-700 hover:bg-pine-800 disabled:bg-sand-200 disabled:text-gray-400 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedSubstitute(null)}
                className="px-4 py-2 border border-sand-300 rounded-xl text-xs font-semibold text-gray-700 hover:bg-sand-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
