import React, { useState, useEffect, useCallback, createContext, useContext } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Calculator,
  FileText,
  Users,
  Truck,
  BarChart3,
  UserCog,
  Settings,
  Building2,
  Bell,
  LogOut,
  ShoppingBasket,
  ShoppingBag,
  Store,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { pharmacyApi } from '@/services/api/pharmacyApi';
import { orderApi } from '@/services/api/orderApi';
import { prescriptionApi } from '@/services/api/prescriptionApi';
import { useAuth } from '@/context/AuthContext';
import { Branch, Pharmacy } from '@/types';
import { AppShell, SidebarNavGroup } from '@/components/ui/AppShell';
import { MockModeToggle } from '@/components/ui/MockModeToggle';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { useTranslation } from 'react-i18next';

export interface PharmacyScopeContextType {
  pharmacies: Pharmacy[];
  branches: Branch[];
  availableBranches: Branch[];
  activePharmacy: Pharmacy | null;
  activeBranch: Branch;
  selectedPharmacyId: string;
  selectedBranchId: string;
  setSelectedPharmacyId: (id: string) => void;
  setSelectedBranchId: (id: string) => void;
  scopeLoading: boolean;
  scopeError: string | null;
}

const EMPTY_BRANCH_PLACEHOLDER: Branch = {
  id: '',
  organizationId: '',
  name: 'Loading branch...',
  address: '',
  city: '',
  state: '',
  pincode: '',
  phone: '',
  status: 'ACTIVE',
  createdAt: '',
};

const PharmacyScopeContext = createContext<PharmacyScopeContextType | undefined>(undefined);

export const usePharmacyScope = (): PharmacyScopeContextType => {
  const ctx = useContext(PharmacyScopeContext);
  if (!ctx) {
    throw new Error('usePharmacyScope must be used within PharmacyDashboardLayout');
  }
  return ctx;
};

function getInitials(name?: string): string {
  if (!name) return 'MB';
  return name
    .replace(/^Dr\.\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

function formatRoleLabel(role?: string): string {
  if (!role) return 'Owner';
  return role
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const PharmacyDashboardLayout: React.FC = () => {
  const { t } = useTranslation(['common', 'pharmacy']);
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState<string>(user?.pharmacyId || '');
  const [selectedBranchId, setSelectedBranchId] = useState<string>(user?.branchId || '');
  const [scopeLoading, setScopeLoading] = useState<boolean>(true);
  const [scopeError, setScopeError] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [pendingOrdersCount, setPendingOrdersCount] = useState<number>(0);
  const [pendingRxCount, setPendingRxCount] = useState<number>(0);
  const [globalSearch, setGlobalSearch] = useState('');

  const loadScope = useCallback(async () => {
    setScopeLoading(true);
    setScopeError(null);
    try {
      const [pharms, brs] = await Promise.all([
        pharmacyApi.getPharmacies(),
        pharmacyApi.getBranches(),
      ]);
      setPharmacies(pharms);
      setBranches(brs);

      const resolvedOrgId =
        (user?.pharmacyId && pharms.some((p) => p.id === user.pharmacyId) ? user.pharmacyId : '') ||
        (selectedPharmacyId && pharms.some((p) => p.id === selectedPharmacyId) ? selectedPharmacyId : '') ||
        pharms[0]?.id ||
        '';
      setSelectedPharmacyId(resolvedOrgId);

      const orgBranches = brs.filter((b) => b.organizationId === resolvedOrgId);
      const resolvedBranchId =
        (user?.branchId && orgBranches.some((b) => b.id === user.branchId) ? user.branchId : '') ||
        (selectedBranchId && orgBranches.some((b) => b.id === selectedBranchId) ? selectedBranchId : '') ||
        orgBranches[0]?.id ||
        brs[0]?.id ||
        '';
      setSelectedBranchId(resolvedBranchId);
    } catch (err: any) {
      setScopeError(err?.message || 'Unable to load pharmacy and branch scope.');
    } finally {
      setScopeLoading(false);
    }
  }, [user?.pharmacyId, user?.branchId]);

  useEffect(() => {
    loadScope();
    const handleModeChanged = () => {
      loadScope();
    };
    window.addEventListener('medbazar:mock-mode-changed', handleModeChanged);
    return () => window.removeEventListener('medbazar:mock-mode-changed', handleModeChanged);
  }, [loadScope]);

  // Live badge counts (no hard-coded numbers)
  useEffect(() => {
    if (!selectedPharmacyId && !selectedBranchId) return;
    orderApi
      .getOrders({
        organizationId: selectedPharmacyId || undefined,
        branchId: selectedBranchId || undefined,
      })
      .then((list) => {
        const pending = (list || []).filter((o) => o.status === 'PENDING' || o.status === 'PRESCRIPTION_REVIEW').length;
        setPendingOrdersCount(pending);
      })
      .catch(() => setPendingOrdersCount(0));

    prescriptionApi
      .getPrescriptions({
        organizationId: selectedPharmacyId || undefined,
        status: 'PENDING_REVIEW',
      })
      .then((list) => setPendingRxCount((list || []).length))
      .catch(() => setPendingRxCount(0));
  }, [selectedPharmacyId, selectedBranchId]);

  const availableBranches = branches.filter(
    (b) => !selectedPharmacyId || b.organizationId === selectedPharmacyId
  );

  const activePharmacy = pharmacies.find((p) => p.id === selectedPharmacyId) || pharmacies[0] || null;
  const activeBranch =
    availableBranches.find((b) => b.id === selectedBranchId) ||
    availableBranches[0] ||
    branches[0] ||
    EMPTY_BRANCH_PLACEHOLDER;

  const groups: SidebarNavGroup[] = [
    {
      title: 'Overview',
      items: [
        { label: t('common:nav.dashboard', 'Dashboard'), path: '/pharmacy', icon: LayoutDashboard, exact: true },
        {
          label: t('pharmacy:dashboard.quickInventory', 'Inventory'),
          icon: Package,
          children: [
            { label: 'Medicines', path: '/pharmacy/inventory?view=medicines' },
            { label: 'Categories', path: '/pharmacy/inventory?view=categories' },
            { label: 'Brands', path: '/pharmacy/inventory?view=brands' },
            { label: 'Batches', path: '/pharmacy/inventory?view=batches' },
            { label: 'Stock Levels', path: '/pharmacy/inventory?view=levels' },
            { label: 'Expiry Management', path: '/pharmacy/inventory?view=expiry' },
            { label: 'Barcode', path: '/pharmacy/inventory?view=barcode' },
          ],
        },
        { label: t('common:nav.pos', 'Sales / POS'), path: '/pharmacy/pos', icon: Calculator },
        {
          label: t('pharmacy:purchases.title', 'Purchases'),
          path: '/pharmacy/purchases',
          icon: ShoppingBasket,
        },
        { label: t('common:nav.customers', 'Customers'), path: '/pharmacy/customers', icon: Users },
        {
          label: t('common:nav.prescriptions', 'Prescriptions'),
          path: '/pharmacy/prescriptions',
          icon: FileText,
          badge: pendingRxCount > 0 ? pendingRxCount : undefined,
        },
        {
          label: t('common:nav.orders', 'Orders'),
          path: '/pharmacy/orders',
          icon: ShoppingBag,
          badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
        },
        { label: t('common:nav.deliveries', 'Deliveries'), path: '/pharmacy/deliveries', icon: Truck },
      ],
    },
    {
      title: 'Insights',
      items: [
        { label: t('common:nav.reports', 'Reports'), path: '/pharmacy/reports', icon: BarChart3 },
        { label: t('pharmacy:aiInventory.navLabel', 'AI Inventory'), path: '/pharmacy/ai-inventory', icon: Sparkles },
        { label: t('common:nav.staff', 'Staff'), path: '/pharmacy/staff', icon: UserCog },
        { label: t('common:nav.onboarding', 'Onboarding'), path: '/pharmacy/onboarding', icon: ShieldCheck },
        { label: t('common:nav.settings', 'Settings'), path: '/pharmacy/settings', icon: Settings },
      ],
    },
  ];

  const handleGlobalSearch = (q: string) => {
    const trimmed = q.trim();
    if (trimmed) {
      navigate(`/pharmacy/inventory?q=${encodeURIComponent(trimmed)}`);
    }
  };

  const handleLogout = () => {
    setProfileMenuOpen(false);
    logout();
    navigate('/login');
  };

  const displayName = user?.name || 'Pharmacy User';
  const displayRole = formatRoleLabel(user?.role);

  return (
    <AppShell
      portalLabel="Pharmacy"
      brandHref="/pharmacy"
      groups={groups}
      searchPlaceholder="Search medicines, sales..."
      searchValue={globalSearch}
      onSearchChange={setGlobalSearch}
      onSearchSubmit={handleGlobalSearch}
      skipHref="#pharmacy-main-content"
      skipLabel="Skip to pharmacy workspace"
      topbarLeft={
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-surface-subtle border border-line rounded-lg px-2.5 py-1.5 text-label">
            <Store className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.7} />
            <label htmlFor="topbar-pharmacy-selector" className="sr-only">
              {t('common:labels.pharmacy')}
            </label>
            <select
              id="topbar-pharmacy-selector"
              value={selectedPharmacyId}
              onChange={(e) => {
                setSelectedPharmacyId(e.target.value);
                const firstBranch = branches.find((b) => b.organizationId === e.target.value);
                if (firstBranch) setSelectedBranchId(firstBranch.id);
              }}
              className="bg-transparent font-medium text-ink focus:outline-none cursor-pointer max-w-[150px] truncate"
            >
              {pharmacies.length === 0 ? (
                <option value="">Loading...</option>
              ) : (
                pharmacies.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-surface-subtle border border-line rounded-lg px-2.5 py-1.5 text-label">
            <Building2 className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.7} />
            <label htmlFor="topbar-branch-selector" className="sr-only">
              {t('common:labels.branch')}
            </label>
            <select
              id="topbar-branch-selector"
              value={activeBranch.id}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="bg-transparent font-medium text-ink focus:outline-none cursor-pointer max-w-[150px] truncate"
            >
              {availableBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name.split('-')[1]?.trim() || b.name} ({b.city})
                </option>
              ))}
            </select>
          </div>
        </div>
      }
      topbarRight={
        <>
          <MockModeToggle className="hidden lg:inline-flex" />
          <LanguageSelector className="hidden sm:inline-block" />

          {/* Notifications Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotificationsOpen((v) => !v)}
              aria-label="View notifications"
              className="relative p-2 rounded-lg border border-line bg-surface text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors"
            >
              <Bell className="w-4 h-4" strokeWidth={1.7} />
              {pendingOrdersCount + pendingRxCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-status-danger rounded-full" />
              )}
            </button>

            {notificationsOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setNotificationsOpen(false)} aria-hidden="true" />
                <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-80 rounded-card bg-surface border border-line shadow-popover py-2 z-30">
                  <div className="px-4 py-2 border-b border-line flex items-center justify-between">
                    <span className="text-label-md font-semibold text-ink">Notifications</span>
                    <span className="text-label text-ink-muted tabular-nums">
                      {pendingOrdersCount + pendingRxCount} active
                    </span>
                  </div>
                  <div className="divide-y divide-line">
                    {pendingOrdersCount === 0 && pendingRxCount === 0 ? (
                      <div className="px-4 py-6 text-center text-label-md text-ink-muted">
                        You are all caught up.
                      </div>
                    ) : (
                      <>
                        {pendingRxCount > 0 && (
                          <Link
                            to="/pharmacy/prescriptions"
                            onClick={() => setNotificationsOpen(false)}
                            className="p-3.5 hover:bg-surface-subtle flex items-start gap-2.5 transition-colors"
                          >
                            <AlertCircle className="w-4 h-4 text-status-warning shrink-0 mt-0.5" strokeWidth={1.7} />
                            <div>
                              <p className="text-label-md font-medium text-ink">
                                {pendingRxCount} prescription{pendingRxCount > 1 ? 's' : ''} awaiting review
                              </p>
                              <p className="text-label text-ink-muted mt-0.5">Open pharmacist verification queue</p>
                            </div>
                          </Link>
                        )}
                        {pendingOrdersCount > 0 && (
                          <Link
                            to="/pharmacy/orders"
                            onClick={() => setNotificationsOpen(false)}
                            className="p-3.5 hover:bg-surface-subtle flex items-start gap-2.5 transition-colors"
                          >
                            <CheckCircle2 className="w-4 h-4 text-status-success shrink-0 mt-0.5" strokeWidth={1.7} />
                            <div>
                              <p className="text-label-md font-medium text-ink">
                                {pendingOrdersCount} order{pendingOrdersCount > 1 ? 's' : ''} pending action
                              </p>
                              <p className="text-label text-ink-muted mt-0.5">Process in online orders queue</p>
                            </div>
                          </Link>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* User Menu */}
          <div className="relative pl-1">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              aria-expanded={profileMenuOpen}
              className="flex items-center gap-2.5 rounded-lg p-1 hover:bg-surface-hover transition-colors text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar"
            >
              <div className="hidden md:block leading-tight text-right">
                <p className="text-label-md font-semibold text-ink truncate max-w-[140px]">{displayName}</p>
                <p className="text-label text-ink-muted truncate">{displayRole}</p>
              </div>
              <div className="w-9 h-9 rounded-full bg-surface-subtle border border-line text-ink flex items-center justify-center font-semibold text-label shrink-0">
                {getInitials(displayName)}
              </div>
            </button>

            {profileMenuOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setProfileMenuOpen(false)} aria-hidden="true" />
                <div className="absolute right-0 mt-2 w-52 rounded-card bg-surface border border-line shadow-popover py-1.5 z-30">
                  <div className="px-3.5 py-2 border-b border-line">
                    <p className="text-label-md font-semibold text-ink truncate">{displayName}</p>
                    <p className="text-label text-ink-muted truncate">
                      {activePharmacy?.name || displayRole}
                    </p>
                  </div>
                  <Link
                    to="/pharmacy/settings"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-3.5 py-2 text-label-md text-ink hover:bg-surface-subtle"
                  >
                    Store settings
                  </Link>
                  <Link
                    to="/customer"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-3.5 py-2 text-label-md text-ink hover:bg-surface-subtle"
                  >
                    Customer marketplace
                  </Link>
                  <Link
                    to="/admin"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-3.5 py-2 text-label-md text-ink hover:bg-surface-subtle"
                  >
                    Platform admin
                  </Link>
                  <div className="border-t border-line mt-1 pt-1">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left flex items-center gap-2 px-3.5 py-2 text-label-md text-status-danger hover:bg-status-danger-bg"
                    >
                      <LogOut className="w-3.5 h-3.5" strokeWidth={1.7} />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      }
      sidebarFooter={
        <Link
          to="/customer"
          className="flex items-center justify-center lg:justify-start gap-2.5 px-2.5 py-2 rounded-lg text-label-md text-sidebar-muted hover:text-white hover:bg-sidebar-hover transition-colors"
          title="Switch to Customer Marketplace"
        >
          <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.7} />
          <span className="hidden lg:inline truncate">Switch to Storefront</span>
        </Link>
      }
    >
      <div id="pharmacy-main-content" className="min-w-0">
        <PharmacyScopeContext.Provider
          value={{
            pharmacies,
            branches,
            availableBranches,
            activePharmacy,
            activeBranch,
            selectedPharmacyId,
            selectedBranchId,
            setSelectedPharmacyId,
            setSelectedBranchId,
            scopeLoading,
            scopeError,
          }}
        >
          <Outlet />
        </PharmacyScopeContext.Provider>
      </div>
    </AppShell>
  );
};
