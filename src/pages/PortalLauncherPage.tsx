import React from 'react';
import { Link } from 'react-router-dom';
import { LogIn, UserPlus } from 'lucide-react';
import { MockModeToggle } from '@/components/ui/MockModeToggle';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useAuthModal } from '@/context/AuthModalContext';
import { useAuth } from '@/context/AuthContext';
import { useTranslation } from 'react-i18next';
import { LandingHero } from '@/components/landing/LandingHero';
import { PortalCards } from '@/components/landing/PortalCards';

export const PortalLauncherPage: React.FC = () => {
  const { t } = useTranslation(['common', 'landing', 'auth']);
  const { openLogin, openSignup } = useAuthModal();
  const { isAuthenticated, user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Header matching MedBazar-FrontPage-Map-Enhanced */}
      <header className="w-full border-b border-line bg-surface sticky top-0 z-40">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <BrandLogo variant="auto" />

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
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-line bg-surface text-ink hover:bg-surface-hover text-label-md font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <LogIn className="w-3.5 h-3.5" strokeWidth={1.7} />
                  <span>{t('common:nav.signIn', 'Sign In')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openSignup()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent text-accent-ink hover:bg-accent-hover text-label-md font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <UserPlus className="w-3.5 h-3.5" strokeWidth={1.7} />
                  <span>{t('common:nav.signUp', 'Register')}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1200px] mx-auto w-full px-4 sm:px-6 py-6 sm:py-7 space-y-5 flex-1">
        <LandingHero />
        <PortalCards />

        {/* Data source row */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 pb-16 sm:pb-6">
          <span className="text-label-md text-ink-muted">Data source:</span>
          <MockModeToggle showApiUrl />
        </div>
      </main>
    </div>
  );
};
