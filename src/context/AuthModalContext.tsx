import React, { createContext, useContext, useState, useCallback } from 'react';

export type AuthModalTab = 'login' | 'signup';

interface AuthModalContextType {
  isOpen: boolean;
  defaultTab: AuthModalTab;
  redirectAfterAuth: string | null;
  openLogin: (redirect?: string) => void;
  openSignup: (redirect?: string) => void;
  close: () => void;
}

const AuthModalContext = createContext<AuthModalContextType | undefined>(undefined);

export const AuthModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [defaultTab, setDefaultTab] = useState<AuthModalTab>('login');
  const [redirectAfterAuth, setRedirectAfterAuth] = useState<string | null>(null);

  const openLogin = useCallback((redirect?: string) => {
    setDefaultTab('login');
    setRedirectAfterAuth(redirect ?? null);
    setIsOpen(true);
  }, []);

  const openSignup = useCallback((redirect?: string) => {
    setDefaultTab('signup');
    setRedirectAfterAuth(redirect ?? null);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <AuthModalContext.Provider value={{ isOpen, defaultTab, redirectAfterAuth, openLogin, openSignup, close }}>
      {children}
    </AuthModalContext.Provider>
  );
};

export const useAuthModal = (): AuthModalContextType => {
  const ctx = useContext(AuthModalContext);
  if (!ctx) throw new Error('useAuthModal must be used within AuthModalProvider');
  return ctx;
};

