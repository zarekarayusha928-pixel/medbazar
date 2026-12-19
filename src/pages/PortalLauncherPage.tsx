import React from 'react';
import { Link } from 'react-router-dom';
import { Pill, ShieldCheck, ShoppingBag, Calculator, ArrowRight, LogIn, UserPlus } from 'lucide-react';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { MockModeToggle } from '@/components/ui/MockModeToggle';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuthModal } from '@/context/AuthModalContext';
import { useAuth } from '@/context/AuthContext';
import { useTranslation } from 'react-i18next';

export const PortalLauncherPage: React.FC = () => {
  const { t } = useTranslation(['common', 'landing', 'auth']);
  const { openLogin, openSignup } = useAuthModal();
  const { isAuthenticated, user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col justify-between">
      {/* Top Header Bar */}
      <header className="w-full border-b border-line bg-surface sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-accent text-accent-ink flex items-center justify-center">
              <Pill className="w-5 h-5" strokeWidth={1.9} />
            </div>
            <span className="text-[17px] font-semibold tracking-tight text-ink">
              Med Bazar
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageSelector className="hidden sm:inline-block" />
            {isAuthenticated ? (
              <>
                <span className="text-label-md text-ink-muted hidden sm:block">
                  Hi, {user.name.split(' ')[0]}
                </span>
                <Link
                  to={
                    user.role === 'PLATFORM_ADMIN'
                      ? '/admin'
                      : user.role === 'CUSTOMER'
                      ? '/customer'
                      : '/pharmacy'
                  }
                  className="px-3.5 py-2 bg-accent text-accent-ink hover:bg-accent-hover rounded-lg text-label-md font-semibold transition-colors"
                >
                  {t('common:nav.dashboard', 'Dashboard')} →
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="px-3 py-2 rounded-lg border border-line bg-surface text-ink-muted hover:text-ink hover:bg-surface-hover text-label-md font-medium transition-colors"
                >
                  {t('common:nav.logout', 'Sign out')}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openLogin()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-line bg-surface text-ink hover:bg-surface-hover text-label-md font-medium transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" strokeWidth={1.7} />
                  <span>{t('common:nav.signIn', 'Sign in')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openSignup()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent text-accent-ink hover:bg-accent-hover text-label-md font-semibold transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5" strokeWidth={1.7} />
                  <span>{t('common:nav.signUp', 'Sign up')}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-14 space-y-8 my-auto">
        <div className="bg-sidebar text-white rounded-card px-6 py-10 sm:px-12 sm:py-14 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-accent text-accent-ink flex items-center justify-center mx-auto">
            <Pill className="w-6 h-6" strokeWidth={1.9} />
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Med Bazar Platform
          </h1>
          <p className="text-body sm:text-base text-sidebar-text/90 max-w-xl mx-auto">
            Multi-tenant pharmacy management, point-of-sale operations, and customer medicine marketplace.
          </p>
        </div>

        {/* 3 Portals Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Link to="/customer" className="group block">
            <Card hoverable className="h-full">
              <CardBody className="p-6 space-y-4 flex flex-col justify-between h-full">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-tint-lime-bg text-tint-lime-fg flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5" strokeWidth={1.7} />
                  </div>
                  <Badge variant="lime" size="sm">Marketplace</Badge>
                  <h2 className="text-card-title text-ink text-[17px]">Customer Marketplace</h2>
                  <p className="text-body text-ink-muted">
                    Search medicines, select nearby branches, upload prescriptions, and track orders.
                  </p>
                </div>
                <div className="pt-4 border-t border-line flex items-center justify-between text-label-md font-semibold text-ink">
                  <span>Open marketplace</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" strokeWidth={1.7} />
                </div>
              </CardBody>
            </Card>
          </Link>

          <Link to="/pharmacy" className="group block">
            <Card hoverable className="h-full">
              <CardBody className="p-6 space-y-4 flex flex-col justify-between h-full">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-tint-green-bg text-tint-green-fg flex items-center justify-center">
                    <Calculator className="w-5 h-5" strokeWidth={1.7} />
                  </div>
                  <Badge variant="success" size="sm">Operations</Badge>
                  <h2 className="text-card-title text-ink text-[17px]">Pharmacy &amp; POS</h2>
                  <p className="text-body text-ink-muted">
                    Manage inventory, batches, expiry alerts, counter POS billing, purchases, and reports.
                  </p>
                </div>
                <div className="pt-4 border-t border-line flex items-center justify-between text-label-md font-semibold text-ink">
                  <span>Open pharmacy console</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" strokeWidth={1.7} />
                </div>
              </CardBody>
            </Card>
          </Link>

          <Link to="/admin" className="group block">
            <Card hoverable className="h-full">
              <CardBody className="p-6 space-y-4 flex flex-col justify-between h-full">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-tint-blue-bg text-tint-blue-fg flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" strokeWidth={1.7} />
                  </div>
                  <Badge variant="info" size="sm">Administration</Badge>
                  <h2 className="text-card-title text-ink text-[17px]">Platform Admin</h2>
                  <p className="text-body text-ink-muted">
                    Oversee pharmacies, license verification approvals, users, analytics, and audit logs.
                  </p>
                </div>
                <div className="pt-4 border-t border-line flex items-center justify-between text-label-md font-semibold text-ink">
                  <span>Open admin console</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" strokeWidth={1.7} />
                </div>
              </CardBody>
            </Card>
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <span className="text-label-md text-ink-muted">Data source:</span>
          <MockModeToggle showApiUrl />
        </div>
      </main>

      <footer className="text-center text-ink-muted text-label pb-8 px-6">
        Med Bazar Healthcare Platform — Multi-Tenant Pharmacy Infrastructure
      </footer>
    </div>
  );
};
