import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Medicine, Branch } from '@/types';
import { pharmacyApi } from '@/services/api/pharmacyApi';

const FALLBACK_PLACEHOLDER_BRANCH: Branch = {
  id: '',
  organizationId: '',
  name: 'Select Pharmacy Branch',
  address: '',
  city: '',
  state: '',
  pincode: '',
  phone: '',
  status: 'ACTIVE',
  createdAt: '',
};

export interface CartItem {
  medicine: Medicine;
  branch: Branch;
  quantity: number;
  unitPrice: number;
}

interface CartContextType {
  items: CartItem[];
  cartCount: number;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  hasRxItems: boolean;
  branches: Branch[];
  branchesLoading: boolean;
  branchesError: string | null;
  refreshBranches: () => Promise<void>;
  selectedBranch: Branch;
  setSelectedBranch: (branch: Branch) => void;
  addToCart: (medicine: Medicine, quantity?: number, branch?: Branch, unitPrice?: number) => void;
  updateQuantity: (medicineId: string, quantity: number) => void;
  removeFromCart: (medicineId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = 'medbazar_cart_v1';
const BRANCH_STORAGE_KEY = 'medbazar_branch_v1';

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchesLoading, setBranchesLoading] = useState<boolean>(true);
  const [branchesError, setBranchesError] = useState<string | null>(null);

  const [selectedBranch, setSelectedBranchState] = useState<Branch>(() => {
    try {
      const saved = localStorage.getItem(BRANCH_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.id) return parsed as Branch;
      }
    } catch {
      // ignore
    }
    return FALLBACK_PLACEHOLDER_BRANCH;
  });

  const refreshBranches = useCallback(async () => {
    setBranchesLoading(true);
    setBranchesError(null);
    try {
      const list = await pharmacyApi.getBranches();
      setBranches(list);
      if (list.length > 0) {
        let queryBranchId: string | null = null;
        try {
          queryBranchId = new URLSearchParams(window.location.search).get('branch');
        } catch {
          queryBranchId = null;
        }
        setSelectedBranchState((prev) => {
          const queryMatch = queryBranchId ? list.find((b) => b.id === queryBranchId) : undefined;
          const match = queryMatch || list.find((b) => b.id === prev.id);
          const next = match || list[0];
          try {
            localStorage.setItem(BRANCH_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }
    } catch (err: any) {
      setBranchesError(err?.message || 'Unable to load dispensing branches.');
    } finally {
      setBranchesLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBranches();
    const handleModeChange = () => {
      refreshBranches();
    };
    window.addEventListener('medbazar:mock-mode-changed', handleModeChange);
    return () => window.removeEventListener('medbazar:mock-mode-changed', handleModeChange);
  }, [refreshBranches]);

  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  const setSelectedBranch = (branch: Branch) => {
    setSelectedBranchState(branch);
    try {
      localStorage.setItem(BRANCH_STORAGE_KEY, JSON.stringify(branch));
    } catch {
      // ignore
    }
  };

  const addToCart = (medicine: Medicine, quantity = 1, branch?: Branch, unitPrice?: number) => {
    const targetBranch = branch || selectedBranch;
    const finalPrice = unitPrice !== undefined ? unitPrice : 32.50;

    setItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.medicine.id === medicine.id);
      if (existingIdx > -1) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: next[existingIdx].quantity + quantity,
        };
        return next;
      }
      return [
        ...prev,
        {
          medicine,
          branch: targetBranch,
          quantity,
          unitPrice: finalPrice,
        },
      ];
    });
  };

  const updateQuantity = (medicineId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(medicineId);
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.medicine.id === medicineId ? { ...i, quantity } : i))
    );
  };

  const removeFromCart = (medicineId: string) => {
    setItems((prev) => prev.filter((i) => i.medicine.id !== medicineId));
  };

  const clearCart = () => {
    setItems([]);
  };

  const cartCount = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotal = items.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0);
  const discount = subtotal > 150 ? 15 : 0;
  const deliveryFee = subtotal > 500 || subtotal === 0 ? 0 : 40;
  const total = Math.max(0, subtotal - discount + deliveryFee);
  const hasRxItems = items.some((i) => i.medicine.prescriptionRequired);

  return (
    <CartContext.Provider
      value={{
        items,
        cartCount,
        subtotal,
        discount,
        deliveryFee,
        total,
        hasRxItems,
        branches,
        branchesLoading,
        branchesError,
        refreshBranches,
        selectedBranch,
        setSelectedBranch,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
