import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { MockModeToggle } from '@/components/ui/MockModeToggle';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { useTranslation } from 'react-i18next';
import { UserRole } from '@/types';

type PortalTab = 'PHARMACY' | 'CUSTOMER' | 'ADMIN';

const TAB_TO_ROLE: Record<PortalTab, UserRole> = {
  PHARMACY: 'PHARMACY_OWNER',
  CUSTOMER: 'CUSTOMER',
  ADMIN: 'PLATFORM_ADMIN',
};

const TAB_PLACEHOLDER: Record<PortalTab, string> = {
  PHARMACY: 'you@pharmacy.com',
  CUSTOMER: 'you@example.com',
  ADMIN: 'admin@medbazar.com',
};

const TAB_COPY: Record<PortalTab, { headline: string; sub: string }> = {
  PHARMACY: {
    headline: 'Run your pharmacy with confidence.',
    sub: 'Inventory, billing and online orders in one place.',
  },
  CUSTOMER: {
    headline: 'Genuine medicines, delivered locally.',
    sub: 'Order from verified pharmacies near you with live stock.',
  },
  ADMIN: {
    headline: 'Oversee the Med Bazar network.',
    sub: 'Manage onboarding, license approvals, and platform analytics.',
  },
};

function getRoleRedirect(role: UserRole): string {
  switch (role) {
    case 'PLATFORM_ADMIN':
      return '/admin';
    case 'PHARMACY_OWNER':
    case 'BRANCH_MANAGER':
    case 'PHARMACIST':
    case 'CASHIER':
      return '/pharmacy';
    case 'DELIVERY_STAFF':
      return '/pharmacy/deliveries';
    default:
      return '/customer';
  }
}

export const LoginPage: React.FC = () => {
  const { t } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectParam = searchParams.get('redirect');
  const { login } = useAuth();
  const { showToast } = useToast();

  const [portalTab, setPortalTab] = useState<PortalTab>(() => {
    const p = searchParams.get('portal')?.toUpperCase();
    if (p === 'ADMIN') return 'ADMIN';
    if (p === 'CUSTOMER') return 'CUSTOMER';
    return 'PHARMACY';
  });
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ identifier?: string; password?: string; general?: string }>({});

  useEffect(() => {
    const saved = localStorage.getItem('medbazar_remember');
    if (saved) {
      setIdentifier(saved);
      setRememberMe(true);
    }
  }, []);

  const validate = (): boolean => {
    const next: typeof errors = {};
    if (!identifier.trim()) {
      next.identifier = t('auth:validation.emailRequired', 'Email address is required.');
    } else {
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim());
      const isPhone = /^[0-9+\s-]{10,15}$/.test(identifier.trim());
      if (!isEmail && !isPhone) {
        next.identifier = t('auth:validation.emailInvalid', 'Please enter a valid email address or mobile number.');
      }
    }
    if (!password) {
      next.password = t('auth:validation.passwordRequired', 'Password is required.');
    } else if (password.length < 6) {
      next.password = 'Password must be at least 6 characters.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || isLoading) return;

    setIsLoading(true);
    setErrors({});
    try {
      const authenticated = await login(identifier.trim(), password, TAB_TO_ROLE[portalTab]);
      if (rememberMe) {
        localStorage.setItem('medbazar_remember', identifier.trim());
      } else {
        localStorage.removeItem('medbazar_remember');
      }
      showToast(t('auth:messages.loginSuccess', 'Signed in'), 'Welcome back to Med Bazar.', 'success');
      navigate(redirectParam || getRoleRedirect(authenticated.role));
    } catch (err: any) {
      setErrors({
        general: err?.message || 'Invalid email or password. Please verify your credentials.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const copy = TAB_COPY[portalTab];

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-canvas text-ink font-sans antialiased">
      {/* Left Brand Panel (#0B3B36) matching MedBazar-Dark-12-login */}
      <aside className="hidden lg:flex flex-col justify-between bg-hero text-white p-10 xl:p-14">
        <Link to="/" className="w-fit focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg">
          <BrandLogo variant="dark" />
        </Link>

        <div className="max-w-md space-y-4">
          <h1 className="text-4xl font-semibold tracking-tight leading-[1.15] text-white">
            {copy.headline}
          </h1>
          <p className="text-base text-white/75 leading-relaxed">
            {copy.sub}
          </p>
        </div>

        <p className="text-label text-white/55">© {new Date().getFullYear()} Med Bazar</p>
      </aside>

      {/* Right Form Panel */}
      <main className="flex flex-col min-h-screen">
        {/* Top utility row */}
        <div className="flex items-center justify-between px-6 py-4 lg:justify-end gap-2">
          <Link to="/" className="lg:hidden">
            <BrandLogo variant="auto" size="sm" />
          </Link>
          <div className="flex items-center gap-2">
            <MockModeToggle className="hidden sm:inline-flex" />
            <LanguageSelector />
            <ThemeToggle />
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center px-6 py-10">
          <div className="w-full max-w-sm space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-ink tracking-tight">
                {t('auth:signIn.title', 'Welcome back')}
              </h2>
              <p className="text-body text-ink-muted mt-1">
                {t('auth:signIn.subtitle', 'Sign in to your account')}
              </p>
            </div>

            {/* Pharmacy | Customer | Admin Segmented Tabs */}
            <SegmentedControl<PortalTab>
              ariaLabel="Select account portal"
              value={portalTab}
              onChange={(tab) => {
                setPortalTab(tab);
                setErrors({});
              }}
              size="md"
              className="w-full grid grid-cols-3"
              options={[
                { value: 'PHARMACY', label: 'Pharmacy' },
                { value: 'CUSTOMER', label: 'Customer' },
                { value: 'ADMIN', label: 'Admin' },
              ]}
            />

            {errors.general && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-status-danger-bg border border-status-danger-border text-status-danger text-label-md flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.7} />
                <span>{errors.general}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-label-md text-ink">
                  {t('auth:fields.email', 'Email')}
                </label>
                <input
                  id="login-email"
                  name="identifier"
                  type="text"
                  autoComplete="username"
                  disabled={isLoading}
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    if (errors.identifier) setErrors((p) => ({ ...p, identifier: undefined }));
                  }}
                  placeholder={TAB_PLACEHOLDER[portalTab]}
                  aria-invalid={Boolean(errors.identifier)}
                  className="block w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-body text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent disabled:opacity-60"
                />
                {errors.identifier && (
                  <p role="alert" className="text-label text-status-danger">{errors.identifier}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="block text-label-md text-ink">
                  {t('auth:fields.password', 'Password')}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    disabled={isLoading}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
                    }}
                    placeholder="••••••••"
                    aria-invalid={Boolean(errors.password)}
                    className="block w-full rounded-lg border border-line bg-surface pl-3.5 pr-10 py-2.5 text-body text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-ink-muted hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.7} /> : <Eye className="w-4 h-4" strokeWidth={1.7} />}
                  </button>
                </div>
                {errors.password && (
                  <p role="alert" className="text-label text-status-danger">{errors.password}</p>
                )}
              </div>

              <div className="flex items-center justify-between text-label-md pt-0.5">
                <label className="inline-flex items-center gap-2 cursor-pointer text-ink-muted select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={isLoading}
                    className="w-4 h-4 rounded border-line bg-surface accent-accent"
                  />
                  <span>Remember me</span>
                </label>
                <Link
                  to="/forgot-password"
                  className="text-ink-muted hover:text-accent transition-colors underline underline-offset-2"
                >
                  {t('auth:signIn.forgotPassword', 'Forgot password?')}
                </Link>
              </div>

              <Button type="submit" size="lg" isLoading={isLoading} className="w-full">
                {t('auth:signIn.submit', 'Sign in')}
              </Button>
            </form>

            <div className="text-center text-label-md text-ink-muted pt-1">
              {t('auth:signIn.noAccount', "Don't have an account?")}{' '}
              <Link
                to="/register"
                className="font-semibold text-ink hover:text-accent underline underline-offset-2"
              >
                {t('common:nav.signUp', 'Create account')}
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
