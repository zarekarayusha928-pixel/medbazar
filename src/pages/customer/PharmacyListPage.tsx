import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Store,
  MapPin,
  Clock,
  Phone,
  Mail,
  CheckCircle,
  Building2,
  ArrowRight,
  ShieldCheck,
  Search
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { LoadingState } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';
import { pharmacyApi } from '@/services/api/pharmacyApi';
import { Branch, Pharmacy } from '@/types';

export const PharmacyListPage: React.FC = () => {
  const { t } = useTranslation(['customer', 'common', 'pharmacy']);
  const navigate = useNavigate();
  const { branches, selectedBranch, setSelectedBranch } = useCart();
  const { showToast } = useToast();

  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [branchList, setBranchList] = useState<Branch[]>(branches);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cityFilter, setCityFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const loadDirectory = async () => {
    setLoading(true);
    setError(null);
    try {
      const [pharms, brs] = await Promise.all([
        pharmacyApi.getPharmacies(),
        pharmacyApi.getBranches(),
      ]);
      setPharmacies(pharms);
      setBranchList(brs);
    } catch (err: any) {
      setError(err?.message || 'Unable to load pharmacy network directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDirectory();
  }, []);

  const branchesWithPharmacy = branchList.map(branch => {
    const pharm = pharmacies.find(p => p.id === branch.organizationId);
    return {
      ...branch,
      pharmacy: pharm
    };
  });

  const filteredBranches = branchesWithPharmacy.filter(b => {
    if (cityFilter !== 'ALL' && b.city.toLowerCase() !== cityFilter.toLowerCase()) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        b.name.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.address.toLowerCase().includes(q) ||
        (b.pharmacy?.name.toLowerCase().includes(q) ?? false)
      );
    }
    return true;
  });

  const handleSelectBranch = (branch: Branch) => {
    setSelectedBranch(branch);
    showToast(t('customer:dashboard.branchPicker', 'Active Branch Selected'), `${branch.name}`, 'success');
  };

  if (loading) {
    return (
      <div className="py-16">
        <LoadingState message="Loading verified pharmacy network..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-12 max-w-xl mx-auto">
        <ErrorState message={error} onRetry={loadDirectory} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <Breadcrumbs items={[{ label: t('common:navigation.home', 'Home'), href: '/customer' }, { label: t('customer:pharmacies.title', 'Participating Pharmacies') }]} />

      {/* Header */}
      <div className="border-b border-sand-300 pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-pine-800">{t('customer:dashboard.viewPharmacies', 'Verified Dispensaries')}</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mt-1">{t('customer:pharmacies.title', 'Participating Pharmacy Network')}</h1>
          <p className="text-xs text-ink-muted mt-1 max-w-xl">
            {t('customer:pharmacies.subtitle', 'Compare licensed partner pharmacies and physical branches. Select your dispensing chemist for transparent pricing and stock verification.')}
          </p>
        </div>

        {/* Selected Branch Status */}
        <div className="bg-sand-100 border border-sand-300 px-4 py-2.5 rounded-lg flex items-center gap-3 text-xs font-mono">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <div>
            <span className="text-[10px] text-ink-subtle block uppercase">{t('customer:dashboard.branchPicker', 'Currently Dispensing From')}:</span>
            <span className="font-bold text-ink">{selectedBranch.name}</span>
          </div>
        </div>
      </div>

      {/* Controls & Filter Bar */}
      <div className="bg-surface p-3 sm:p-4 rounded-lg border border-sand-300 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-3" aria-hidden="true" />
          <label htmlFor="pharmacy-search" className="sr-only">Search pharmacies</label>
          <input
            id="pharmacy-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('customer:pharmacies.searchPlaceholder', 'Search by pharmacy name, area, or branch street...')}
            aria-label="Search by pharmacy name, area, or branch street"
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-sand-300 text-xs text-ink focus:outline-none focus:border-pine-600 focus-visible:ring-2 focus-visible:ring-brand-500 font-sans"
          />
        </div>

        {/* City Filter Pills */}
        <div className="flex items-center gap-1.5 font-sans" role="group" aria-label="City filter">
          <span className="text-ink-muted font-medium">{t('customer:checkout.city', 'City')}:</span>
          {['ALL', 'Pune', 'Mumbai'].map(c => (
            <button
              key={c}
              onClick={() => setCityFilter(c)}
              aria-pressed={cityFilter === c}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                cityFilter === c ? 'bg-pine-700 text-white' : 'bg-sand-100 text-ink-muted hover:bg-sand-200'
              }`}
            >
              {c === 'ALL' ? t('customer:marketplace.allCategories', 'All Cities') : c}
            </button>
          ))}
        </div>
      </div>

      {filteredBranches.length === 0 ? (
        <div className="bg-surface rounded-lg border border-sand-300 p-8 text-center">
          <Store className="w-10 h-10 text-ink-subtle mx-auto mb-2" aria-hidden="true" />
          <h3 className="text-base font-bold text-ink">{t('customer:pharmacies.title', 'No pharmacies found')}</h3>
          <p className="text-xs text-ink-muted mt-1">Try adjusting your search query or city filter.</p>
        </div>
      ) : (
        /* Clean Comparison / List Structure */
        <div className="bg-surface rounded-lg border border-sand-300 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-sand-100 text-ink-muted font-mono text-[11px] uppercase tracking-wider border-b border-sand-300">
                <th className="py-3.5 px-5 font-bold">{t('customer:pharmacies.title', 'Pharmacy & Enterprise')}</th>
                <th className="py-3.5 px-5 font-bold">{t('customer:pharmacies.address', 'Branch & Location')}</th>
                <th className="py-3.5 px-5 font-bold">{t('customer:pharmacies.operatingHours', 'Operating Hours')}</th>
                <th className="py-3.5 px-5 font-bold">{t('customer:cart.deliveryFee', 'Fulfillment & Pricing')}</th>
                <th className="py-3.5 px-5 font-bold text-right">{t('common:actions.filter', 'Selection')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-200">
              {filteredBranches.map((item) => {
                const isSelected = item.id === selectedBranch.id;

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors ${
                      isSelected ? 'bg-sand-50/90 font-medium' : 'hover:bg-sand-50/40'
                    }`}
                  >
                    {/* Pharmacy Info */}
                    <td className="py-4 px-5 align-top">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-ink text-sm font-sans">{item.pharmacy?.name}</span>
                          <Badge variant="success" size="sm" dot>{t('common:status.verified', 'Verified')}</Badge>
                        </div>
                        <p className="text-[11px] text-ink-muted font-sans">{item.pharmacy?.legalName}</p>
                        <p className="font-mono text-[10px] text-ink-subtle">
                          License: {item.pharmacy?.licenseNumber}
                        </p>
                      </div>
                    </td>

                    {/* Branch Location */}
                    <td className="py-4 px-5 align-top">
                      <div className="space-y-1">
                        <p className="font-bold text-ink font-sans">{item.name}</p>
                        <p className="text-ink-muted flex items-start gap-1 font-sans">
                          <MapPin className="w-3.5 h-3.5 text-pine-700 shrink-0 mt-0.5" />
                          <span>{item.address}, {item.city} - {item.pincode}</span>
                        </p>
                        <p className="font-mono text-[11px] text-ink-subtle">Tel: {item.phone}</p>
                      </div>
                    </td>

                    {/* Availability / Operating Hours */}
                    <td className="py-4 px-5 align-top">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-status-success font-semibold font-mono">
                          <Clock className="w-3.5 h-3.5 text-status-success" />
                          <span>{item.operatingHours || '08:00 AM - 11:00 PM'}</span>
                        </div>
                        <span className="inline-block px-2 py-0.5 rounded bg-status-success-bg text-status-success font-mono text-[10px] font-bold">
                          {t('customer:pharmacies.openNow', 'Ready for Online Dispatch')}
                        </span>
                      </div>
                    </td>

                    {/* Pricing & Fulfillment */}
                    <td className="py-4 px-5 align-top">
                      <div className="space-y-1">
                        <p className="font-bold text-ink font-sans">Delivery: ₹40.00</p>
                        <p className="text-status-success font-mono text-[11px] font-semibold">
                          {t('customer:cart.freeDelivery', 'Free for orders over ₹500')}
                        </p>
                        <p className="text-[11px] text-ink-muted font-sans">Store Pickup: Free (0 min wait)</p>
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-4 px-5 align-top text-right">
                      <div className="flex flex-col items-end gap-2">
                        {isSelected ? (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pine-700 text-white font-mono text-[11px] font-bold shadow-sm">
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>{t('customer:dashboard.branchPicker', 'Active Dispenser')}</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSelectBranch(item)}
                            className="px-3.5 py-1.5 rounded-xl border border-sand-300 hover:border-pine-700 bg-surface hover:bg-pine-50 text-pine-800 font-semibold text-xs transition-colors shadow-sm"
                          >
                            {t('customer:dashboard.branchPicker', 'Select Branch')}
                          </button>
                        )}

                        <Link
                          to={`/customer/medicines`}
                          className="text-[11px] text-ink-muted hover:text-pine-800 font-semibold flex items-center gap-1 mt-0.5"
                        >
                          <span>{t('customer:pharmacies.viewCatalog', 'Browse Stock')}</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Trust Guarantee Footnote */}
      <div className="bg-sand-100 rounded-2xl border border-sand-300 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-6 h-6 text-pine-700 shrink-0" />
          <div>
            <h4 className="font-bold text-ink">{t('customer:dashboard.genuineBadge', 'Guaranteed Compliance & Retail Pharmacy Security')}</h4>
            <p className="text-ink-muted mt-0.5">
              All listed branches are registered retail premises with on-duty licensed pharmacists maintaining real-time digital batch ledgers.
            </p>
          </div>
        </div>

        <Link
          to="/customer/medicines"
          className="bg-pine-700 hover:bg-pine-800 text-white font-semibold text-xs px-4 py-2 rounded-xl transition-colors shrink-0 shadow-sm"
        >
          {t('customer:dashboard.exploreCatalog', 'View All Medicines')}
        </Link>
      </div>
    </div>
  );
};
