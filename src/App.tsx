import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from '@/components/ui/Toast';
import { CartProvider } from '@/context/CartContext';
import { AuthProvider } from '@/context/AuthContext';
import { AuthModalProvider } from '@/context/AuthModalContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { CursorGlow } from '@/components/ui/CursorGlow';
import { AuthModal } from '@/components/auth/AuthModal';
import { MedBazarChatbot } from '@/components/chat/MedBazarChatbot';

// Layouts
import { CustomerLayout } from '@/layouts/CustomerLayout';
import { PharmacyDashboardLayout } from '@/layouts/PharmacyDashboardLayout';
import { AdminLayout } from '@/layouts/AdminLayout';

// Launcher & Auth Pages
import { PortalLauncherPage } from '@/pages/PortalLauncherPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';

// Customer Pages
import { CustomerDashboardPage } from '@/pages/customer/CustomerDashboardPage';
import { MedicineCatalogPage } from '@/pages/customer/MedicineCatalogPage';
import { MedicineDetailPage } from '@/pages/customer/MedicineDetailPage';
import { PharmacyListPage } from '@/pages/customer/PharmacyListPage';
import { CartPage } from '@/pages/customer/CartPage';
import { CheckoutPage } from '@/pages/customer/CheckoutPage';
import { PrescriptionsPage } from '@/pages/customer/PrescriptionsPage';
import { OrderListPage } from '@/pages/customer/OrderListPage';
import { OrderDetailPage } from '@/pages/customer/OrderDetailPage';
import { CustomerWalletPage } from '@/pages/customer/CustomerWalletPage';
import { ProfilePage } from '@/pages/customer/ProfilePage';

// Pharmacy Pages
import { PharmacyDashboardPage } from '@/pages/pharmacy/PharmacyDashboardPage';
import { PharmacyOrdersPage } from '@/pages/pharmacy/PharmacyOrdersPage';
import { PharmacyPosPage } from '@/pages/pharmacy/PharmacyPosPage';
import { PharmacyInventoryPage } from '@/pages/pharmacy/PharmacyInventoryPage';
import { PharmacyInventoryAiPage } from '@/pages/pharmacy/PharmacyInventoryAiPage';
import { PharmacyPrescriptionsPage } from '@/pages/pharmacy/PharmacyPrescriptionsPage';
import { PharmacyCustomersPage } from '@/pages/pharmacy/PharmacyCustomersPage';
import { PharmacyPurchasesPage } from '@/pages/pharmacy/PharmacyPurchasesPage';
import { PharmacyDeliveriesPage } from '@/pages/pharmacy/PharmacyDeliveriesPage';
import { PharmacyReportsPage } from '@/pages/pharmacy/PharmacyReportsPage';
import { PharmacyStaffPage } from '@/pages/pharmacy/PharmacyStaffPage';
import { PharmacySettingsPage } from '@/pages/pharmacy/PharmacySettingsPage';
import { PharmacyOnboardingPage } from '@/pages/pharmacy/PharmacyOnboardingPage';

import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { AdminPharmaciesPage } from '@/pages/admin/AdminPharmaciesPage';
import { PharmacyDetailsPage } from '@/pages/admin/PharmacyDetailsPage';
import { AdminVerificationPage } from '@/pages/admin/AdminVerificationPage';
import { AdminBranchesPage } from '@/pages/admin/AdminBranchesPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { AdminMedicinesPage } from '@/pages/admin/AdminMedicinesPage';
import { AdminReportsPage } from '@/pages/admin/AdminReportsPage';
import { AdminLoyaltyPage } from '@/pages/admin/AdminLoyaltyPage';
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage';
import { AdminAuditLogPage } from '@/pages/admin/AdminAuditLogPage';

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <CursorGlow />
      <ToastProvider>
      <AuthProvider>
        <AuthModalProvider>
          <CartProvider>
            <BrowserRouter>
              {/* Global Auth Modal — rendered inside BrowserRouter so it can navigate */}
              <AuthModal />

              {/* Med Bazar Multilingual AI Assistant */}
              <MedBazarChatbot />

              <Routes>
                {/* Launcher Entrypoint */}
                <Route path="/" element={<PortalLauncherPage />} />

                {/* Customer Authentication Routes (standalone pages kept for direct URL access) */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/register-pharmacy" element={<PharmacyOnboardingPage standalone />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                {/* Customer Routes */}
                <Route path="/customer" element={<CustomerLayout />}>
                  <Route index element={<CustomerDashboardPage />} />
                  <Route path="medicines" element={<MedicineCatalogPage />} />
                  <Route path="medicines/:id" element={<MedicineDetailPage />} />
                  <Route path="pharmacies" element={<PharmacyListPage />} />
                  <Route path="cart" element={<CartPage />} />
                  <Route path="checkout" element={<CheckoutPage />} />
                  <Route path="prescriptions" element={<PrescriptionsPage />} />
                  <Route path="orders" element={<OrderListPage />} />
                  <Route path="orders/:id" element={<OrderDetailPage />} />
                  <Route path="wallet" element={<CustomerWalletPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                </Route>

                {/* Pharmacy Operational Routes */}
                <Route path="/pharmacy" element={<PharmacyDashboardLayout />}>
                  <Route index element={<PharmacyDashboardPage />} />
                  <Route path="orders" element={<PharmacyOrdersPage />} />
                  <Route path="pos" element={<PharmacyPosPage />} />
                  <Route path="inventory" element={<PharmacyInventoryPage />} />
                  <Route path="ai-inventory" element={<PharmacyInventoryAiPage />} />
                  <Route path="prescriptions" element={<PharmacyPrescriptionsPage />} />
                  <Route path="customers" element={<PharmacyCustomersPage />} />
                  <Route path="purchases" element={<PharmacyPurchasesPage />} />
                  <Route path="deliveries" element={<PharmacyDeliveriesPage />} />
                  <Route path="reports" element={<PharmacyReportsPage />} />
                  <Route path="staff" element={<PharmacyStaffPage />} />
                  <Route path="settings" element={<PharmacySettingsPage />} />
                  <Route path="onboarding" element={<PharmacyOnboardingPage />} />
                </Route>

                {/* Admin Platform Control Routes */}
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminOverviewPage />} />
                  <Route path="pharmacies" element={<AdminPharmaciesPage />} />
                  <Route path="verifications" element={<AdminVerificationPage />} />
                  <Route path="pharmacies/:id" element={<PharmacyDetailsPage />} />
                  <Route path="branches" element={<AdminBranchesPage />} />
                  <Route path="users" element={<AdminUsersPage />} />
                  <Route path="medicines" element={<AdminMedicinesPage />} />
                  <Route path="reports" element={<AdminReportsPage />} />
                  <Route path="audit-log" element={<AdminAuditLogPage />} />
                  <Route path="loyalty" element={<AdminLoyaltyPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                </Route>

                {/* Catch-all Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </CartProvider>
        </AuthModalProvider>
      </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
};

export default App;
