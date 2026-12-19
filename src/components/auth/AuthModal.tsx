import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Pill,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  User,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useAuthModal, AuthModalTab } from '@/context/AuthModalContext';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { authApi } from '@/services/api/authApi';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { useTranslation } from 'react-i18next';

// ────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function getRoleRedirect(role: string): string {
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
    case 'CUSTOMER':
    default:
      return '/customer';
  }
}

// ────────────────────────────────────────────────────────────
// Field component for reuse
// ────────────────────────────────────────────────────────────
interface FieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}

const Field: React.FC<FieldProps> = ({ id, label, required, error, children }) => (
  <div className="space-y-1.5">
    <label htmlFor={id} className="block text-xs font-semibold text-ink-muted tracking-wide select-none">
      {label}
      {required && <span className="text-red-500 ml-0.5" aria-hidden="true">*</span>}
    </label>
    {children}
    {error && (
      <p id={`${id}-error`} role="alert" className="text-xs text-status-danger font-medium flex items-center gap-1">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{error}</span>
      </p>
    )}
  </div>
);

// Input with optional left/right icons
interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  describedBy?: string;
}

const TextInput: React.FC<TextInputProps> = ({ hasError, leftIcon, rightSlot, describedBy, className, ...rest }) => (
  <div className="relative">
    {leftIcon && (
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-ink-subtle" aria-hidden="true">
        {leftIcon}
      </div>
    )}
    <input
      {...rest}
      aria-invalid={hasError}
      aria-describedby={describedBy}
      className={[
        'block w-full rounded-lg border text-sm font-sans py-2.5 transition-all duration-150',
        leftIcon ? 'pl-10' : 'pl-3.5',
        rightSlot ? 'pr-10' : 'pr-3.5',
        hasError
          ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100 bg-status-danger-bg text-red-950'
          : 'border-sand-300 hover:border-sand-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 bg-surface text-ink',
        'disabled:bg-surface-subtle disabled:text-ink-subtle disabled:cursor-not-allowed',
        'focus:outline-none',
        className ?? '',
      ].join(' ')}
    />
    {rightSlot && (
      <div className="absolute inset-y-0 right-0 pr-3 flex items-center">{rightSlot}</div>
    )}
  </div>
);

// ────────────────────────────────────────────────────────────
// OR Separator
// ────────────────────────────────────────────────────────────
const OrSeparator: React.FC = () => (
  <div className="relative my-1">
    <div className="absolute inset-0 flex items-center" aria-hidden="true">
      <div className="w-full border-t border-sand-200" />
    </div>
    <div className="relative flex justify-center">
      <span className="bg-surface px-3 text-xs text-ink-subtle font-medium">OR</span>
    </div>
  </div>
);

// ────────────────────────────────────────────────────────────
// Google Button
// ────────────────────────────────────────────────────────────
interface GoogleButtonProps {
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}

const GoogleButton: React.FC<GoogleButtonProps> = ({ onClick, disabled, loading }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled || loading}
    className="w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg border border-sand-300 bg-surface hover:bg-sand-50 text-sm font-medium text-ink-muted shadow-sm transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-60 disabled:cursor-not-allowed"
    aria-label="Continue with Google"
  >
    {loading ? (
      <Loader2 className="w-4 h-4 animate-spin text-ink-muted" aria-hidden="true" />
    ) : (
      /* Google "G" SVG icon */
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true" focusable="false">
        <path
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          fill="#4285F4"
        />
        <path
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          fill="#34A853"
        />
        <path
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          fill="#FBBC05"
        />
        <path
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          fill="#EA4335"
        />
      </svg>
    )}
    <span>Continue with Google</span>
  </button>
);

// ────────────────────────────────────────────────────────────
// Login Form
// ────────────────────────────────────────────────────────────
interface LoginFormProps {
  onSuccess: (role?: string) => void;
  onSwitchToSignup: () => void;
}

const LoginForm: React.FC<LoginFormProps> = ({ onSuccess, onSwitchToSignup }) => {
  const { t } = useTranslation(['auth', 'common']);
  const { login, loginWithGoogle } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; general?: string }>({});
  const submitting = useRef(false);

  const validate = (): boolean => {
    const e: typeof errors = {};
    if (!email.trim()) {
      e.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      e.email = 'Please enter a valid email address.';
    }
    if (!password) {
      e.password = 'Password is required.';
    } else if (password.length < 6) {
      e.password = 'Password must be at least 6 characters.';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current || isLoading) return;
    if (!validate()) return;

    submitting.current = true;
    setIsLoading(true);
    setErrors({});

    try {
      const loggedInUser = await login(email.trim(), password);
      if (rememberMe) localStorage.setItem('medbazar_remember', email.trim());
      else localStorage.removeItem('medbazar_remember');
      showToast('Welcome back!', 'Login successful.', 'success');
      onSuccess(loggedInUser.role);
    } catch (err: any) {
      setErrors({
        general: err?.message || 'Login failed. Please check your credentials and try again.',
      });
    } finally {
      setIsLoading(false);
      submitting.current = false;
    }
  };

  const handleGoogleLogin = async () => {
    if (!GOOGLE_CLIENT_ID) {
      showToast(
        'Google Sign-In not configured',
        'Set VITE_GOOGLE_CLIENT_ID in your .env file to enable Google authentication.',
        'error'
      );
      return;
    }

    if (isGoogleLoading) return;
    setIsGoogleLoading(true);
    setErrors({});

    try {
      const signedInRole = await new Promise<string | undefined>((resolve, reject) => {
        if (!(window as any).google?.accounts?.id) {
          reject(new Error('Google Identity Services script not loaded.'));
          return;
        }
        (window as any).google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: async (response: { credential: string }) => {
            try {
              const googleUser = await loginWithGoogle(response.credential);
              showToast('Signed in with Google', 'Welcome to Med Bazar!', 'success');
              resolve(googleUser.role);
            } catch (err: any) {
              reject(err);
            }
          },
        });
        (window as any).google.accounts.id.prompt();
      });
      onSuccess(signedInRole);
    } catch (err: any) {
      const msg = err?.message || 'Google authentication failed. Please try again.';
      setErrors({ general: msg });
    } finally {
      setIsGoogleLoading(false);
    }
  };

  // Pre-fill saved email
  useEffect(() => {
    const saved = localStorage.getItem('medbazar_remember');
    if (saved) {
      setEmail(saved);
      setRememberMe(true);
    }
  }, []);

  return (
    <div className="space-y-4">
      {/* General Error */}
      {errors.general && (
        <div role="alert" className="p-3 rounded-lg bg-status-danger-bg border border-status-danger-border text-status-danger text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errors.general}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Email */}
        <Field id="modal-email" label={t('auth:signIn.emailLabel', 'Email Address')} required error={errors.email}>
          <TextInput
            id="modal-email"
            type="email"
            autoComplete="email"
            placeholder={t('auth:signIn.emailPlaceholder', 'you@example.com')}
            value={email}
            onChange={(e) => { setEmail(e.target.value); if (errors.email) setErrors((p) => ({ ...p, email: undefined })); }}
            disabled={isLoading}
            hasError={!!errors.email}
            describedBy={errors.email ? 'modal-email-error' : undefined}
            leftIcon={<Mail className="w-4 h-4" />}
          />
        </Field>

        {/* Password */}
        <Field id="modal-password" label={t('auth:signIn.passwordLabel', 'Password')} required error={errors.password}>
          <div className="flex items-center justify-end mb-0.5">
            <a
              href="/forgot-password"
              tabIndex={0}
              className="text-[11px] font-semibold text-brand-700 hover:text-brand-800 hover:underline focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-500 rounded"
              onClick={(e) => { e.preventDefault(); window.location.href = '/forgot-password'; }}
            >
              {t('auth:signIn.forgotPassword', 'Forgot password?')}
            </a>
          </div>
          <TextInput
            id="modal-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => { setPassword(e.target.value); if (errors.password) setErrors((p) => ({ ...p, password: undefined })); }}
            disabled={isLoading}
            hasError={!!errors.password}
            describedBy={errors.password ? 'modal-password-error' : undefined}
            leftIcon={<Lock className="w-4 h-4" />}
            rightSlot={
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="text-ink-subtle hover:text-ink-muted transition-colors focus:outline-none"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />
        </Field>

        {/* Remember me */}
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            disabled={isLoading}
            className="w-4 h-4 rounded border-sand-300 text-brand-600 focus:ring-2 focus:ring-brand-500 focus:ring-offset-0"
          />
          <span className="text-xs text-ink-muted font-medium">{t('auth:signIn.rememberMe', 'Remember me on this device')}</span>
        </label>

        {/* Submit */}
        <Button
          type="submit"
          disabled={isLoading || isGoogleLoading}
          isLoading={isLoading}
          className="w-full py-2.5 text-sm"
          rightIcon={!isLoading ? <ArrowRight className="w-4 h-4" /> : undefined}
        >
          {t('auth:signIn.submitBtn', 'Sign In to Med Bazar')}
        </Button>
      </form>

      <OrSeparator />

      {/* Google */}
      <GoogleButton onClick={handleGoogleLogin} disabled={isLoading} loading={isGoogleLoading} />

      {/* Switch to Signup */}
      <p className="text-center text-xs text-ink-muted">
        {t('auth:signIn.noAccount', 'New to Med Bazar?')}{' '}
        <button
          type="button"
          onClick={onSwitchToSignup}
          className="font-semibold text-brand-700 hover:text-brand-800 hover:underline focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-500 rounded"
        >
          {t('auth:signIn.signUpLink', 'Create an account')}
        </button>
      </p>
    </div>
  );
};

// ────────────────────────────────────────────────────────────
// Signup Form
// ────────────────────────────────────────────────────────────
interface SignupFormProps {
  onSuccess: (role?: string) => void;
  onSwitchToLogin: () => void;
}

const SignupForm: React.FC<SignupFormProps> = ({ onSuccess, onSwitchToLogin }) => {
  const { t } = useTranslation(['auth', 'common']);
  const { register, loginWithGoogle: googleAuth } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errors, setErrors] = useState<{
    name?: string; email?: string; phone?: string;
    password?: string; confirmPassword?: string; terms?: string; general?: string;
  }>({});
  const submitting = useRef(false);

  const hasMinLength = password.length >= 8;
  const hasNumber = /\d/.test(password);
  const hasLetter = /[a-zA-Z]/.test(password);

  const validate = (): boolean => {
    const e: typeof errors = {};
    if (!name.trim() || name.trim().length < 2) e.name = 'Full name must be at least 2 characters.';
    if (!email.trim()) e.email = 'Email address is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = 'Please enter a valid email address.';
    if (!phone.trim()) e.phone = 'Mobile number is required.';
    else if (!/^[0-9+\s-]{10,15}$/.test(phone.trim())) e.phone = 'Please enter a valid 10-digit mobile number.';
    if (!password) e.password = 'Password is required.';
    else if (password.length < 8) e.password = 'Password must be at least 8 characters.';
    if (!confirmPassword) e.confirmPassword = 'Please confirm your password.';
    else if (password !== confirmPassword) e.confirmPassword = 'Passwords do not match.';
    if (!termsAccepted) e.terms = 'You must accept the Terms of Service to register.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current || isLoading) return;
    if (!validate()) return;

    submitting.current = true;
    setIsLoading(true);
    setErrors({});

    try {
      const registeredUser = await register(name.trim(), email.trim(), phone.trim(), password, 'CUSTOMER');
      showToast('Account Created!', 'Welcome to Med Bazar!', 'success');
      onSuccess(registeredUser.role);
    } catch (err: any) {
      setErrors({
        general: err?.message || 'Registration failed. Please check the details and try again.',
      });
    } finally {
      setIsLoading(false);
      submitting.current = false;
    }
  };

  const handleGoogleSignup = async () => {
    if (!GOOGLE_CLIENT_ID) {
      showToast(
        'Google Sign-In not configured',
        'Set VITE_GOOGLE_CLIENT_ID in your .env file to enable Google authentication.',
        'error'
      );
      return;
    }

    if (isGoogleLoading) return;
    setIsGoogleLoading(true);
    setErrors({});

    try {
      const signedUpRole = await new Promise<string | undefined>((resolve, reject) => {
        if (!(window as any).google?.accounts?.id) {
          reject(new Error('Google Identity Services script not loaded.'));
          return;
        }
        (window as any).google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: async (response: { credential: string }) => {
            try {
              const googleUser = await googleAuth(response.credential);
              showToast('Signed up with Google', 'Welcome to Med Bazar!', 'success');
              resolve(googleUser.role);
            } catch (err: any) {
              reject(err);
            }
          },
        });
        (window as any).google.accounts.id.prompt();
      });
      onSuccess(signedUpRole);
    } catch (err: any) {
      setErrors({ general: err?.message || 'Google sign-up failed. Please try again.' });
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {errors.general && (
        <div role="alert" className="p-3 rounded-lg bg-status-danger-bg border border-status-danger-border text-status-danger text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errors.general}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        {/* Full Name */}
        <Field id="modal-reg-name" label={t('auth:signUp.nameLabel', 'Full Name')} required error={errors.name}>
          <TextInput
            id="modal-reg-name"
            type="text"
            autoComplete="name"
            placeholder={t('auth:signUp.namePlaceholder', 'e.g. Rajesh Sharma')}
            value={name}
            onChange={(e) => { setName(e.target.value); if (errors.name) setErrors((p) => ({ ...p, name: undefined })); }}
            disabled={isLoading}
            hasError={!!errors.name}
            leftIcon={<User className="w-4 h-4" />}
          />
        </Field>

        {/* Email */}
        <Field id="modal-reg-email" label={t('auth:signUp.emailLabel', 'Email Address')} required error={errors.email}>
          <TextInput
            id="modal-reg-email"
            type="email"
            autoComplete="email"
            placeholder={t('auth:signUp.emailPlaceholder', 'you@example.com')}
            value={email}
            onChange={(e) => { setEmail(e.target.value); if (errors.email) setErrors((p) => ({ ...p, email: undefined })); }}
            disabled={isLoading}
            hasError={!!errors.email}
            leftIcon={<Mail className="w-4 h-4" />}
          />
        </Field>

        {/* Phone */}
        <Field id="modal-reg-phone" label={t('auth:signUp.phoneLabel', 'Mobile Number')} required error={errors.phone}>
          <TextInput
            id="modal-reg-phone"
            type="tel"
            autoComplete="tel"
            placeholder={t('auth:signUp.phonePlaceholder', '+91 98765 43210')}
            value={phone}
            onChange={(e) => { setPhone(e.target.value); if (errors.phone) setErrors((p) => ({ ...p, phone: undefined })); }}
            disabled={isLoading}
            hasError={!!errors.phone}
            leftIcon={<Phone className="w-4 h-4" />}
          />
        </Field>

        {/* Password */}
        <Field id="modal-reg-password" label={t('auth:signUp.passwordLabel', 'Password')} required error={errors.password}>
          <TextInput
            id="modal-reg-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder={t('auth:signUp.passwordPlaceholder', 'At least 8 characters')}
            value={password}
            onChange={(e) => { setPassword(e.target.value); if (errors.password) setErrors((p) => ({ ...p, password: undefined })); }}
            disabled={isLoading}
            hasError={!!errors.password}
            leftIcon={<Lock className="w-4 h-4" />}
            rightSlot={
              <button type="button" onClick={() => setShowPassword((s) => !s)} aria-label={showPassword ? 'Hide' : 'Show'} className="text-ink-subtle hover:text-ink-muted focus:outline-none">
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />
          {password.length > 0 && (
            <div className="flex items-center gap-3 pt-1 text-[11px] font-mono">
              <span className={hasMinLength ? 'text-status-success font-bold' : 'text-ink-subtle'}>✓ 8+ chars</span>
              <span className={hasLetter ? 'text-status-success font-bold' : 'text-ink-subtle'}>✓ Letters</span>
              <span className={hasNumber ? 'text-status-success font-bold' : 'text-ink-subtle'}>✓ Numbers</span>
            </div>
          )}
        </Field>

        {/* Confirm Password */}
        <Field id="modal-reg-confirm" label={t('auth:resetPassword.confirmPasswordLabel', 'Confirm Password')} required error={errors.confirmPassword}>
          <TextInput
            id="modal-reg-confirm"
            type={showConfirm ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder={t('auth:resetPassword.confirmPasswordPlaceholder', 'Re-enter your password')}
            value={confirmPassword}
            onChange={(e) => { setConfirmPassword(e.target.value); if (errors.confirmPassword) setErrors((p) => ({ ...p, confirmPassword: undefined })); }}
            disabled={isLoading}
            hasError={!!errors.confirmPassword}
            leftIcon={<Lock className="w-4 h-4" />}
            rightSlot={
              <button type="button" onClick={() => setShowConfirm((s) => !s)} aria-label={showConfirm ? 'Hide' : 'Show'} className="text-ink-subtle hover:text-ink-muted focus:outline-none">
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />
        </Field>

        {/* Terms */}
        <div className="pt-0.5">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              id="modal-reg-terms"
              checked={termsAccepted}
              disabled={isLoading}
              onChange={(e) => { setTermsAccepted(e.target.checked); if (errors.terms) setErrors((p) => ({ ...p, terms: undefined })); }}
              className="w-4 h-4 mt-0.5 rounded border-sand-300 text-brand-600 focus:ring-2 focus:ring-brand-500 focus:ring-offset-0"
            />
            <span className="text-xs text-ink-muted leading-relaxed">
              {t('auth:signUp.agreeTerms', "I agree to Med Bazar's Terms of Service and Privacy Policy.")}
            </span>
          </label>
          {errors.terms && (
            <p role="alert" className="text-xs text-status-danger font-medium flex items-center gap-1 mt-1 pl-6">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.terms}</span>
            </p>
          )}
        </div>

        {/* Submit */}
        <Button
          type="submit"
          disabled={isLoading || isGoogleLoading}
          isLoading={isLoading}
          className="w-full py-2.5 text-sm"
          rightIcon={!isLoading ? <ArrowRight className="w-4 h-4" /> : undefined}
        >
          {t('auth:signUp.submitBtn', 'Create Account')}
        </Button>
      </form>

      <OrSeparator />

      <GoogleButton onClick={handleGoogleSignup} disabled={isLoading} loading={isGoogleLoading} />

      <p className="text-center text-xs text-ink-muted">
        {t('auth:signUp.hasAccount', 'Already have an account?')}{' '}
        <button
          type="button"
          onClick={onSwitchToLogin}
          className="font-semibold text-brand-700 hover:text-brand-800 hover:underline focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-500 rounded"
        >
          {t('auth:signUp.signInLink', 'Sign In')}
        </button>
      </p>
    </div>
  );
};

// ────────────────────────────────────────────────────────────
// Main AuthModal
// ────────────────────────────────────────────────────────────
export const AuthModal: React.FC = () => {
  const { t } = useTranslation(['common', 'auth']);
  const { isOpen, defaultTab, redirectAfterAuth, close } = useAuthModal();
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<AuthModalTab>(defaultTab);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Sync tab whenever the modal opens
  useEffect(() => {
    if (isOpen) setActiveTab(defaultTab);
  }, [isOpen, defaultTab]);

  // Body scroll lock + Escape key
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, close]);

  // Focus trap: focus first focusable element on open
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      const el = dialogRef.current?.querySelector<HTMLElement>(
        'button, input, a, [tabindex]:not([tabindex="-1"])'
      );
      el?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [isOpen, activeTab]);

  const handleSuccess = useCallback((authenticatedRole?: string) => {
    close();
    // Determine redirect
    const destination = redirectAfterAuth ?? getRoleRedirect(authenticatedRole ?? user?.role ?? 'CUSTOMER');
    // Small delay so modal closes first
    setTimeout(() => navigate(destination), 100);
  }, [close, navigate, redirectAfterAuth, user]);

  // Load Google Identity Services script on demand
  useEffect(() => {
    if (!isOpen || !GOOGLE_CLIENT_ID) return;
    if ((window as any).google?.accounts?.id) return;
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }, [isOpen]);

  if (!isOpen) return null;

  const tabs: { id: AuthModalTab; label: string }[] = [
    { id: 'login', label: t('common:nav.signIn') },
    { id: 'signup', label: t('common:nav.signUp') },
  ];

  return (
    <div
      className="fixed inset-0 z-[60] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Authentication"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm"
        onClick={close}
        aria-hidden="true"
      />

      {/* Dialog content */}
      <div className="flex min-h-full items-center justify-center p-4 sm:p-6">
        <div
          ref={dialogRef}
          className="relative w-full max-w-md bg-surface rounded-xl shadow-xl border border-sand-200 overflow-hidden z-10"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            type="button"
            onClick={close}
            aria-label="Close authentication dialog"
            className="absolute top-3.5 right-3.5 z-20 p-1.5 rounded-lg text-ink-subtle hover:text-ink-muted hover:bg-sand-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <X className="w-4.5 h-4.5" aria-hidden="true" />
          </button>

          {/* Header / Brand with Language Selector */}
          <div className="bg-surface-subtle border-b border-line px-6 pt-5 pb-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-accent text-accent-ink flex items-center justify-center">
                  <Pill className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                </div>
                <span className="text-[16px] font-semibold text-ink tracking-tight">
                  Med Bazar
                </span>
              </div>
              <div className="mr-8">
                <LanguageSelector />
              </div>
            </div>
            <p className="text-label-md text-ink-muted text-center max-w-xs mx-auto">
              {activeTab === 'login'
                ? t('auth:signIn.subtitle')
                : t('auth:signUp.subtitle')}
            </p>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-line bg-surface" role="tablist" aria-label="Authentication mode">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`auth-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={[
                  'flex-1 py-3 text-label font-semibold tracking-wider transition-colors duration-150 focus:outline-none focus-visible:ring-inset focus-visible:ring-2 focus-visible:ring-sidebar',
                  activeTab === tab.id
                    ? 'border-b-2 border-sidebar dark:border-accent text-ink bg-surface'
                    : 'text-ink-muted hover:text-ink hover:bg-surface-subtle',
                ].join(' ')}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Form panel */}
          <div
            id={`auth-panel-${activeTab}`}
            role="tabpanel"
            aria-label={activeTab === 'login' ? 'Login form' : 'Sign up form'}
            className="px-6 py-5 max-h-[calc(100vh-18rem)] overflow-y-auto"
          >
            {activeTab === 'login' ? (
              <LoginForm
                onSuccess={handleSuccess}
                onSwitchToSignup={() => setActiveTab('signup')}
              />
            ) : (
              <SignupForm
                onSuccess={handleSuccess}
                onSwitchToLogin={() => setActiveTab('login')}
              />
            )}
          </div>

          {/* Footer security note */}
          <div className="bg-sand-50 border-t border-sand-200 px-6 py-3 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-status-success shrink-0" aria-hidden="true" />
            <span className="text-[11px] text-ink-muted">
              Secure session · Verified Pharmacy Marketplace · Patient data protected
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthModal;
