import React, { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Pill,
  ShoppingBag,
  FileText,
  Package,
  User as UserIcon,
  MapPin,
  Menu,
  X,
  ChevronDown,
  Store,
  Home as HomeIcon,
  Check,
  LogIn,
  UserPlus,
  LogOut,
  Coins,
  Upload,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useAuthModal } from '@/context/AuthModalContext';
import { clsx } from 'clsx';
import { MockModeToggle } from '@/components/ui/MockModeToggle';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { SmartSearchBar } from '@/components/search/SmartSearchBar';
import { useTranslation } from 'react-i18next';

export const CustomerLayout: React.FC = () => {
  const { t } = useTranslation(['common', 'customer', 'landing']);
  const location = useLocation();
  const navigate = useNavigate();
  const { cartCount, branches, selectedBranch, setSelectedBranch } = useCart();
  const { isAuthenticated, user, logout } = useAuth();
  const { openLogin, openSignup } = useAuthModal();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [locationDropdownOpen, setLocationDropdownOpen] = useState(false);

  const navLinks = [
    { label: t('common:nav.home', 'Home'), path: '/customer', icon: HomeIcon, exact: true },
    { label: t('common:nav.marketplace', 'Medicines'), path: '/customer/medicines', icon: Pill },
    { label: t('common:nav.pharmacies', 'Pharmacies'), path: '/customer/pharmacies', icon: Store },
    { label: t('common:nav.orders', 'Orders'), path: '/customer/orders', icon: Package },
    { label: t('common:nav.prescriptions', 'Prescriptions'), path: '/customer/prescriptions', icon: FileText },
    { label: t('common:nav.wallet', 'Rewards'), path: '/customer/wallet', icon: Coins },
    { label: t('common:nav.profile', 'Profile'), path: '/customer/profile', icon: UserIcon },
  ];

  const isLinkActive = (path: string, exact?: boolean) =>
    exact ? location.pathname === path : location.pathname.startsWith(path);

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink font-sans antialiased">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-accent focus:text-accent-ink focus:rounded-lg focus:font-semibold focus:text-label-md"
      >
        Skip to main content
      </a>

      {/* Clean Top-Nav Header matching MedBazar-3 */}
      <header className="bg-surface border-b border-line sticky top-0 z-40">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-5">
          {/* Logo */}
          <Link
            to="/customer"
            className="flex items-center gap-2.5 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar rounded-lg"
          >
            <div className="w-9 h-9 rounded-xl bg-accent text-accent-ink flex items-center justify-center">
              <Pill className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
            </div>
            <span className="text-[17px] font-semibold text-ink tracking-tight whitespace-nowrap">
              Med Bazar
            </span>
          </Link>

          {/* Search Bar */}
          <div className="hidden md:block flex-1 max-w-xl">
            <SmartSearchBar
              branchId={selectedBranch.id}
              size="sm"
              placeholder={t('landing:hero.searchPlaceholder', 'Search medicines, health products...')}
            />
          </div>

          {/* Right Actions: Upload Prescription + Lime Cart (n) + Mobile Menu */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <Link
              to="/customer/prescriptions"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line bg-surface hover:bg-surface-hover text-label-md font-medium text-ink transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.7} />
              <span>Upload prescription</span>
            </Link>

            <Link
              to="/customer/cart"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-ink text-label-md font-semibold transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" strokeWidth={1.7} />
              <span>{t('common:nav.cart', 'Cart')} ({cartCount})</span>
            </Link>

            <ThemeToggle className="hidden sm:inline-flex" />

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg border border-line text-ink-muted hover:text-ink hover:bg-surface-hover"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" strokeWidth={1.7} /> : <Menu className="w-5 h-5" strokeWidth={1.7} />}
            </button>
          </div>
        </div>

        {/* Subtle Secondary Utility Navigation Bar (desktop) */}
        <nav className="border-t border-line bg-surface hidden md:block" aria-label="Marketplace navigation">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-11 flex items-center justify-between gap-4">
            <div className="flex items-center gap-5 overflow-x-auto">
              {/* Branch Selector */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setLocationDropdownOpen((v) => !v)}
                  aria-expanded={locationDropdownOpen}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-label-md text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5 text-sidebar dark:text-accent shrink-0" strokeWidth={1.7} />
                  <span className="font-medium text-ink max-w-[150px] truncate">
                    {selectedBranch.city || selectedBranch.name || 'Select branch'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-ink-subtle" strokeWidth={1.7} />
                </button>

                {locationDropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-20" onClick={() => setLocationDropdownOpen(false)} aria-hidden="true" />
                    <div className="absolute left-0 mt-1.5 w-72 rounded-card bg-surface border border-line shadow-popover py-2 z-30">
                      <div className="px-3.5 py-1.5 border-b border-line text-label font-medium text-ink-muted">
                        Select dispensing branch
                      </div>
                      <div className="max-h-64 overflow-y-auto divide-y divide-line">
                        {branches.length === 0 ? (
                          <div className="px-3.5 py-4 text-center text-label-md text-ink-muted">
                            No dispensing branches available.
                          </div>
                        ) : (
                          branches.map((b) => {
                            const isSelected = b.id === selectedBranch.id;
                            return (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => {
                                  setSelectedBranch(b);
                                  setLocationDropdownOpen(false);
                                }}
                                className={clsx(
                                  'w-full text-left px-3.5 py-2.5 hover:bg-surface-subtle flex items-start justify-between gap-2 transition-colors',
                                  isSelected && 'bg-tint-lime-bg/40'
                                )}
                              >
                                <div className="min-w-0">
                                  <p className="text-label-md font-medium text-ink truncate">{b.name}</p>
                                  <p className="text-label text-ink-muted truncate">{b.address}, {b.city}</p>
                                </div>
                                {isSelected && <Check className="w-4 h-4 text-tint-lime-fg shrink-0 mt-0.5" strokeWidth={1.7} />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <span className="h-4 w-px bg-line shrink-0" aria-hidden="true" />

              {navLinks.map((link) => {
                const active = isLinkActive(link.path, link.exact);
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={clsx(
                      'py-2.5 text-label-md font-medium border-b-2 whitespace-nowrap transition-colors',
                      active
                        ? 'border-sidebar dark:border-accent text-ink font-semibold'
                        : 'border-transparent text-ink-muted hover:text-ink'
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <MockModeToggle />
              <LanguageSelector />
              {isAuthenticated ? (
                <Link
                  to="/customer/profile"
                  className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full border border-line hover:bg-surface-subtle text-label font-medium text-ink"
                >
                  <span className="w-5 h-5 rounded-full bg-sidebar text-white flex items-center justify-center text-[10px] font-semibold">
                    {user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
                  </span>
                  <span className="truncate max-w-[90px]">{user.name.split(' ')[0]}</span>
                </Link>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openLogin()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line text-label font-medium text-ink hover:bg-surface-hover"
                  >
                    <LogIn className="w-3.5 h-3.5" strokeWidth={1.7} />
                    <span>{t('common:nav.signIn', 'Sign in')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openSignup()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sidebar text-white hover:bg-sidebar-hover text-label font-medium"
                  >
                    <UserPlus className="w-3.5 h-3.5" strokeWidth={1.7} />
                    <span>{t('common:nav.signUp', 'Sign up')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </nav>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-line bg-surface px-4 py-4 space-y-4">
            <SmartSearchBar
              branchId={selectedBranch.id}
              size="sm"
              onSearchSubmit={(q) => {
                setMobileMenuOpen(false);
                navigate(`/customer/medicines?query=${encodeURIComponent(q)}`);
              }}
              placeholder="Search medicines..."
            />

            <div className="grid grid-cols-2 gap-1.5">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const active = isLinkActive(link.path, link.exact);
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={clsx(
                      'flex items-center gap-2 px-3 py-2 rounded-lg text-label-md font-medium',
                      active ? 'bg-tint-lime-bg text-tint-lime-fg font-semibold' : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                    )}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.7} />
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ThemeToggle />
                <LanguageSelector />
              </div>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 text-label-md font-medium text-status-danger"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.7} />
                  <span>{t('common:nav.logout', 'Sign out')}</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      openLogin();
                      setMobileMenuOpen(false);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-line text-label-md font-medium text-ink"
                  >
                    {t('common:nav.signIn', 'Sign in')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openSignup();
                      setMobileMenuOpen(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-accent text-accent-ink text-label-md font-semibold"
                  >
                    {t('common:nav.signUp', 'Sign up')}
                  </button>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-line flex items-center justify-between text-label text-ink-muted">
              <MockModeToggle />
              <Link to="/pharmacy" onClick={() => setMobileMenuOpen(false)} className="hover:text-ink font-medium">
                Pharmacy portal →
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 mb-16 md:mb-6 focus:outline-none"
      >
        <Outlet />
      </main>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 bg-surface border-t border-line z-30 px-2 py-1.5"
      >
        <div className="grid grid-cols-5 gap-1 text-center">
          {[
            { label: 'Home', path: '/customer', icon: HomeIcon, exact: true },
            { label: 'Catalog', path: '/customer/medicines', icon: Pill },
            { label: 'Orders', path: '/customer/orders', icon: Package },
            { label: 'Cart', path: '/customer/cart', icon: ShoppingBag, badge: cartCount },
            { label: 'Account', path: '/customer/profile', icon: UserIcon },
          ].map((item) => {
            const Icon = item.icon;
            const active = isLinkActive(item.path, item.exact);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={clsx(
                  'relative flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium rounded-lg',
                  active ? 'text-sidebar dark:text-accent font-semibold' : 'text-ink-muted'
                )}
              >
                <Icon className="w-4 h-4" strokeWidth={1.7} />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute top-0 right-3 min-w-[16px] h-4 px-1 bg-accent text-accent-ink rounded-full text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                )}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Clean Footer */}
      <footer className="bg-sidebar text-sidebar-text border-t border-sidebar-border text-label-md py-10 mt-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2.5 text-white font-semibold text-[16px] mb-3">
              <div className="w-8 h-8 rounded-lg bg-accent text-accent-ink flex items-center justify-center">
                <Pill className="w-4 h-4" strokeWidth={1.9} />
              </div>
              <span>Med Bazar</span>
            </div>
            <p className="text-sidebar-muted leading-relaxed text-label-md">
              Multi-pharmacy marketplace connecting verified local chemists directly with patients.
            </p>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-3 text-label uppercase tracking-wider">Customer</h4>
            <ul className="space-y-2 text-sidebar-muted">
              <li><Link to="/customer/medicines" className="hover:text-white transition-colors">Search medicines</Link></li>
              <li><Link to="/customer/prescriptions" className="hover:text-white transition-colors">Upload prescription</Link></li>
              <li><Link to="/customer/orders" className="hover:text-white transition-colors">Track orders</Link></li>
              <li><Link to="/customer/pharmacies" className="hover:text-white transition-colors">Local pharmacies</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-3 text-label uppercase tracking-wider">Portals</h4>
            <ul className="space-y-2 text-sidebar-muted">
              <li><Link to="/pharmacy" className="hover:text-white transition-colors">Pharmacy console</Link></li>
              <li><Link to="/pharmacy/pos" className="hover:text-white transition-colors">POS terminal</Link></li>
              <li><Link to="/pharmacy/inventory" className="hover:text-white transition-colors">Branch inventory</Link></li>
              <li><Link to="/admin" className="hover:text-white transition-colors">Platform admin</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-3 text-label uppercase tracking-wider">Compliance</h4>
            <p className="text-sidebar-muted leading-relaxed text-label-md">
              Licensed pharmacist verification is required for Schedule H &amp; H1 prescription medications.
            </p>
          </div>
        </div>

        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 mt-8 border-t border-sidebar-border text-center text-label text-sidebar-muted">
          © {new Date().getFullYear()} Med Bazar Platform.
        </div>
      </footer>
    </div>
  );
};
