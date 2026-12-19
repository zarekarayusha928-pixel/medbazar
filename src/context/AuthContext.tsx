import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, UserRole } from '@/types';
import { authApi } from '@/services/api/authApi';
import { getAuthToken, clearAuthToken, isMockMode } from '@/services/api/client';
import { switchLanguage } from '@/i18n';

export const DEMO_USERS: Record<UserRole, User> = {
  CUSTOMER: {
    id: 'usr_cust_1',
    name: 'Rajesh Sharma',
    email: 'rajesh.sharma@example.com',
    phone: '+91 98765 43210',
    role: 'CUSTOMER',
    status: 'ACTIVE',
    createdAt: '2025-05-10',
  },
  PHARMACIST: {
    id: 'usr_pharm_1',
    name: 'Amit Deshmukh (Reg. Pharmacist)',
    email: 'amit.d@apothecary.com',
    phone: '+91 98230 44556',
    role: 'PHARMACIST',
    status: 'ACTIVE',
    createdAt: '2025-02-01',
  },
  PHARMACY_OWNER: {
    id: 'usr_owner_1',
    name: 'Dr. Suresh Mehta',
    email: 'suresh.mehta@apothecary.com',
    phone: '+91 98230 11223',
    role: 'PHARMACY_OWNER',
    status: 'ACTIVE',
    createdAt: '2025-01-15',
  },
  BRANCH_MANAGER: {
    id: 'usr_mgr_1',
    name: 'Vikram Singhania',
    email: 'vikram.s@apothecary.com',
    phone: '+91 98230 77665',
    role: 'BRANCH_MANAGER',
    status: 'ACTIVE',
    createdAt: '2025-03-01',
  },
  CASHIER: {
    id: 'usr_cash_1',
    name: 'Kiran Kulkarni',
    email: 'kiran.k@apothecary.com',
    phone: '+91 98230 99887',
    role: 'CASHIER',
    status: 'ACTIVE',
    createdAt: '2025-03-15',
  },
  DELIVERY_STAFF: {
    id: 'usr_deliv_1',
    name: 'Ramesh Pawar',
    email: 'ramesh.p@apothecary.com',
    phone: '+91 98230 33221',
    role: 'DELIVERY_STAFF',
    status: 'ACTIVE',
    createdAt: '2025-04-10',
  },
  PLATFORM_ADMIN: {
    id: 'usr_admin_1',
    name: 'Neha Kapoor (Platform Admin)',
    email: 'admin@medbazar.com',
    phone: '+91 99999 00001',
    role: 'PLATFORM_ADMIN',
    status: 'ACTIVE',
    createdAt: '2024-12-01',
  },
};

interface AuthContextType {
  user: User;
  role: UserRole;
  isAuthenticated: boolean;
  isHydrating: boolean;
  login: (email: string, password?: string, role?: UserRole) => Promise<User>;
  loginWithGoogle: (credential: string) => Promise<User>;
  register: (name: string, email: string, phone: string, password?: string, role?: UserRole) => Promise<User>;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  demoLogin: (role: UserRole) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const USER_STORAGE_KEY = 'medbazar_user';

const readStoredUser = (fallbackRole: UserRole): User => {
  if (!isMockMode()) {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw) as User;
      } catch {
        localStorage.removeItem(USER_STORAGE_KEY);
      }
    }
    const token = getAuthToken();
    if (!token) {
      return {
        id: 'guest',
        name: 'Guest User',
        email: '',
        phone: '',
        role: 'CUSTOMER',
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
      };
    }
  }
  return DEMO_USERS[fallbackRole] || DEMO_USERS.CUSTOMER;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [role, setRole] = useState<UserRole>(() => {
    if (!isMockMode()) {
      const raw = localStorage.getItem(USER_STORAGE_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as User;
          if (parsed?.role) return parsed.role;
        } catch {
          // ignore invalid JSON
        }
      }
    }
    const saved = localStorage.getItem('medbazar_role');
    return (saved as UserRole) || 'CUSTOMER';
  });

  const [user, setUser] = useState<User>(() => readStoredUser(role));

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (isMockMode()) {
      return localStorage.getItem('medbazar_auth') === 'true';
    }
    return Boolean(getAuthToken()) && localStorage.getItem('medbazar_auth') === 'true';
  });

  const [isHydrating, setIsHydrating] = useState<boolean>(() => !isMockMode() && Boolean(getAuthToken()));

  useEffect(() => {
    localStorage.setItem('medbazar_role', role);
  }, [role]);

  const applyAuthenticatedUser = useCallback((authenticatedUser: User) => {
    setUser(authenticatedUser);
    setRole(authenticatedUser.role);
    setIsAuthenticated(true);
    localStorage.setItem('medbazar_auth', 'true');
    localStorage.setItem('medbazar_role', authenticatedUser.role);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(authenticatedUser));
    if (authenticatedUser.preferredLanguage) {
      switchLanguage(authenticatedUser.preferredLanguage as any).catch(() => {});
    }
  }, []);

  const clearAuthenticatedSession = useCallback(() => {
    clearAuthToken();
    setIsAuthenticated(false);
    localStorage.removeItem('medbazar_auth');
    localStorage.removeItem(USER_STORAGE_KEY);
    if (isMockMode()) {
      setUser(DEMO_USERS[role] || DEMO_USERS.CUSTOMER);
    } else {
      setRole('CUSTOMER');
      setUser({
        id: 'guest',
        name: 'Guest User',
        email: '',
        phone: '',
        role: 'CUSTOMER',
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
      });
    }
  }, [role]);

  // Hydrate real API session from /auth/me on mount or when mode changes
  useEffect(() => {
    let active = true;

    const syncSession = async () => {
      if (isMockMode()) {
        setIsHydrating(false);
        const savedRole = (localStorage.getItem('medbazar_role') as UserRole) || 'CUSTOMER';
        setRole(savedRole);
        setUser(DEMO_USERS[savedRole] || DEMO_USERS.CUSTOMER);
        setIsAuthenticated(localStorage.getItem('medbazar_auth') === 'true');
        return;
      }

      const token = getAuthToken();
      if (!token) {
        setIsHydrating(false);
        clearAuthenticatedSession();
        return;
      }

      setIsHydrating(true);
      try {
        const currentUser = await authApi.getCurrentUser();
        if (active && currentUser?.id) {
          applyAuthenticatedUser(currentUser);
        }
      } catch (err: any) {
        if (active && err?.statusCode === 401) {
          clearAuthenticatedSession();
        }
      } finally {
        if (active) setIsHydrating(false);
      }
    };

    syncSession();

    const handleModeChanged = () => {
      syncSession();
    };
    window.addEventListener('medbazar:mock-mode-changed', handleModeChanged);
    return () => {
      active = false;
      window.removeEventListener('medbazar:mock-mode-changed', handleModeChanged);
    };
  }, [applyAuthenticatedUser, clearAuthenticatedSession]);

  // Global centralized listener for 401 Unauthorized responses dispatched by HttpClient
  useEffect(() => {
    const handleUnauthorized = () => {
      clearAuthenticatedSession();
    };
    window.addEventListener('medbazar:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('medbazar:unauthorized', handleUnauthorized);
  }, [clearAuthenticatedSession]);

  const login = async (email: string, password?: string, preferredRole?: UserRole): Promise<User> => {
    const res = await authApi.login({ email, password, role: preferredRole });
    applyAuthenticatedUser(res.user);
    return res.user;
  };

  const loginWithGoogle = async (credential: string): Promise<User> => {
    const res = await authApi.googleLogin(credential);
    applyAuthenticatedUser(res.user);
    return res.user;
  };

  const register = async (
    name: string,
    email: string,
    phone: string,
    password?: string,
    preferredRole?: UserRole
  ): Promise<User> => {
    const targetRole = preferredRole || 'CUSTOMER';
    const res = await authApi.register({ name, email, phone, password, role: targetRole });
    applyAuthenticatedUser(res.user);
    return res.user;
  };

  const logout = () => {
    authApi.logout().catch(() => {});
    clearAuthenticatedSession();
  };

  const switchRole = (newRole: UserRole) => {
    if (!isMockMode()) {
      return;
    }
    setRole(newRole);
    setUser(DEMO_USERS[newRole]);
    setIsAuthenticated(true);
    localStorage.setItem('medbazar_auth', 'true');
    localStorage.setItem('medbazar_role', newRole);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(DEMO_USERS[newRole]));
  };

  const demoLogin = (targetRole: UserRole) => {
    switchRole(targetRole);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isAuthenticated,
        isHydrating,
        login,
        loginWithGoogle,
        register,
        logout,
        switchRole,
        demoLogin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
