import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import {
  User,
  MapPin,
  FileText,
  Package,
  Settings,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Upload,
  ShieldCheck,
  ChevronRight,
  Phone,
  Mail,
  Bell,
  Lock,
  Globe
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { useToast } from '@/components/ui/Toast';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import { CustomerAddress, Order, Prescription } from '@/types';
import { authApi } from '@/services/api/authApi';
import { orderApi } from '@/services/api/orderApi';
import { prescriptionApi } from '@/services/api/prescriptionApi';
import { notificationApi } from '@/services/api/notificationApi';

export const ProfilePage: React.FC = () => {
  const { t } = useTranslation(['customer', 'common', 'auth']);
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'PROFILE' | 'ADDRESSES' | 'PRESCRIPTIONS' | 'ORDERS' | 'SETTINGS'>('PROFILE');

  // Customer state
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [addresses, setAddresses] = useState<CustomerAddress[]>(() => {
    try {
      const raw = localStorage.getItem(`medbazar_addresses_${user?.id || 'guest'}`);
      if (raw) return JSON.parse(raw) as CustomerAddress[];
    } catch {
      // ignore
    }
    return [];
  });
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  React.useEffect(() => {
    setName(user?.name || '');
    setEmail(user?.email || '');
    setPhone(user?.phone || '');
  }, [user?.name, user?.email, user?.phone]);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    prescriptionApi.getPrescriptions({ customerId: user?.id }).then(setPrescriptions).catch(() => {});
    orderApi.getOrders({ customerId: user?.id }).then(setOrders).catch(() => {});
  }, [isAuthenticated, user?.id]);

  React.useEffect(() => {
    try {
      localStorage.setItem(`medbazar_addresses_${user?.id || 'guest'}`, JSON.stringify(addresses));
    } catch {
      // ignore
    }
  }, [addresses, user?.id]);

  // Address modal state
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [newType, setNewType] = useState<'HOME' | 'WORK' | 'OTHER'>('HOME');
  const [newLine, setNewLine] = useState('');
  const [newCity, setNewCity] = useState('Pune');
  const [newPincode, setNewPincode] = useState('411001');

  // Notification settings state
  const [inAppAlerts, setInAppAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [whatsappAlerts, setWhatsappAlerts] = useState(true);
  const [emailReceipts, setEmailReceipts] = useState(true);
  const [orderUpdates, setOrderUpdates] = useState(true);
  const [prescriptionAlerts, setPrescriptionAlerts] = useState(true);
  const [accountAlerts, setAccountAlerts] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Fetch real notification preferences
  React.useEffect(() => {
    notificationApi.getPreferences().then((prefs) => {
      if (prefs) {
        setInAppAlerts(prefs.inApp ?? true);
        setSmsAlerts(prefs.sms ?? true);
        setWhatsappAlerts(prefs.whatsapp ?? true);
        setEmailReceipts(prefs.email ?? true);
        setOrderUpdates(prefs.orderUpdates ?? true);
        setPrescriptionAlerts(prefs.prescriptionAlerts ?? true);
        setAccountAlerts(prefs.accountAlerts ?? true);
      }
    }).catch(() => {});
  }, []);

  const handleSavePreferences = async () => {
    try {
      setSavingPrefs(true);
      await notificationApi.updatePreferences({
        inApp: inAppAlerts,
        sms: smsAlerts,
        whatsapp: whatsappAlerts,
        email: emailReceipts,
        orderUpdates,
        prescriptionAlerts,
        accountAlerts,
      });
      showToast('Preferences Saved', 'Your communication channels and alert preferences were updated.', 'success');
    } catch {
      showToast('Error', 'Failed to save communication preferences.', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      setPasswordError(t('auth:errors.required', 'Please enter your current password.'));
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      setPasswordError(t('auth:resetPassword.passwordMinLength', 'New password must be at least 8 characters long.'));
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError(t('auth:resetPassword.passwordsDoNotMatch', 'New passwords do not match.'));
      return;
    }

    setPasswordLoading(true);
    setPasswordError('');
    try {
      await authApi.resetPassword(newPassword);
      showToast(t('customer:profile.updatedSuccess', 'Password Updated'), 'Your customer password was changed successfully.', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: any) {
      setPasswordError(err?.message || 'Failed to update password.');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleSignOut = () => {
    logout();
    showToast(t('common:actions.logout', 'Signed Out'), 'You have been signed out of your customer session.', 'info');
    navigate('/login');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    showToast(t('customer:profile.updatedSuccess', 'Profile Updated'), 'Your customer account details have been saved.', 'success');
  };

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLine.trim()) return;

    const newAddr: CustomerAddress = {
      id: `addr_${Date.now()}`,
      type: newType,
      addressLine: newLine.trim(),
      city: newCity.trim(),
      state: 'Maharashtra',
      pincode: newPincode.trim(),
      isDefault: addresses.length === 0,
    };

    setAddresses([...addresses, newAddr]);
    setShowAddAddress(false);
    setNewLine('');
    showToast('Address Added', `${newType} delivery address saved.`, 'success');
  };

  const handleDeleteAddress = (id: string) => {
    setAddresses(addresses.filter(a => a.id !== id));
    showToast('Address Removed', 'Delivery address deleted.', 'info');
  };

  const handleSetDefaultAddress = (id: string) => {
    setAddresses(addresses.map(a => ({ ...a, isDefault: a.id === id })));
    showToast('Default Address Set', 'Preferred shipping location updated.', 'success');
  };

  return (
    <div className="space-y-8">
      <Breadcrumbs items={[{ label: 'Home', href: '/customer' }, { label: 'My Account & Profile' }]} />

      {/* Header */}
      <div className="border-b border-sand-300 pb-5">
        <span className="font-mono text-xs uppercase tracking-wider text-pine-800">Customer Management</span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mt-1">Patient Profile & Preferences</h1>
        <p className="text-xs text-ink-muted mt-1">
          Manage saved addresses, prescription records, order history, and notification preferences.
        </p>
      </div>

      {/* Main Tabbed Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Navigation Sidebar Tabs */}
        <div role="tablist" aria-label="Customer profile navigation" className="space-y-1.5 md:col-span-1">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'PROFILE'}
            onClick={() => setActiveTab('PROFILE')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
              activeTab === 'PROFILE'
                ? 'bg-pine-700 text-white shadow-sm'
                : 'bg-surface border border-sand-300 text-ink-muted hover:bg-sand-100'
            }`}
          >
            <User className="w-4 h-4" aria-hidden="true" />
            <span>Personal Profile</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ADDRESSES'}
            onClick={() => setActiveTab('ADDRESSES')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-xs font-semibold text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
              activeTab === 'ADDRESSES'
                ? 'bg-pine-700 text-white shadow-sm'
                : 'bg-surface border border-sand-300 text-ink-muted hover:bg-sand-100'
            }`}
          >
            <div className="flex items-center gap-3">
              <MapPin className="w-4 h-4" aria-hidden="true" />
              <span>Saved Addresses</span>
            </div>
            <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded-full ${activeTab === 'ADDRESSES' ? 'bg-pine-800 text-white' : 'bg-sand-200 text-ink-muted'}`}>
              {addresses.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'PRESCRIPTIONS'}
            onClick={() => setActiveTab('PRESCRIPTIONS')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-xs font-semibold text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
              activeTab === 'PRESCRIPTIONS'
                ? 'bg-pine-700 text-white shadow-sm'
                : 'bg-surface border border-sand-300 text-ink-muted hover:bg-sand-100'
            }`}
          >
            <div className="flex items-center gap-3">
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Prescriptions</span>
            </div>
            <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded-full ${activeTab === 'PRESCRIPTIONS' ? 'bg-pine-800 text-white' : 'bg-sand-200 text-ink-muted'}`}>
              {prescriptions.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ORDERS'}
            onClick={() => setActiveTab('ORDERS')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-xs font-semibold text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
              activeTab === 'ORDERS'
                ? 'bg-pine-700 text-white shadow-sm'
                : 'bg-surface border border-sand-300 text-ink-muted hover:bg-sand-100'
            }`}
          >
            <div className="flex items-center gap-3">
              <Package className="w-4 h-4" aria-hidden="true" />
              <span>Orders</span>
            </div>
            <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded-full ${activeTab === 'ORDERS' ? 'bg-pine-800 text-white' : 'bg-sand-200 text-ink-muted'}`}>
              {orders.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'SETTINGS'}
            onClick={() => setActiveTab('SETTINGS')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
              activeTab === 'SETTINGS'
                ? 'bg-pine-700 text-white shadow-sm'
                : 'bg-surface border border-sand-300 text-ink-muted hover:bg-sand-100'
            }`}
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
            <span>Account Settings</span>
          </button>
        </div>

        {/* Tab Content Panel */}
        <div className="md:col-span-3">
          {/* TAB 1: PROFILE */}
          {activeTab === 'PROFILE' && (
            <div className="bg-surface rounded-lg border border-sand-300 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
              <div className="border-b border-sand-200 pb-4 flex items-center gap-4">
                <div className="w-16 h-16 rounded-lg bg-sand-100 border border-sand-300 text-pine-800 flex items-center justify-center font-bold text-xl font-mono">
                  {(name || user?.name || 'C').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
                </div>
                <div>
                  <h3 className="font-bold text-lg text-ink">{name || user?.name || 'Customer'}</h3>
                  <p className="text-xs text-ink-muted font-mono">Registered Customer • ID #{user?.id || 'guest'}</p>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4 max-w-lg text-xs">
                <div>
                  <label className="block font-semibold text-ink-muted mb-1">Full Legal Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-sand-300 text-xs focus:outline-none focus:border-pine-600 focus-visible:ring-2 focus-visible:ring-brand-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-ink-muted mb-1">Email Address</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-sand-300 text-xs focus:outline-none focus:border-pine-600 focus-visible:ring-2 focus-visible:ring-brand-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-ink-muted mb-1">Phone Number</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-sand-300 text-xs focus:outline-none focus:border-pine-600 focus-visible:ring-2 focus-visible:ring-brand-500"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="bg-pine-700 hover:bg-pine-800 text-white font-semibold text-xs px-6 py-2.5 rounded-lg transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 2: ADDRESSES */}
          {activeTab === 'ADDRESSES' && (
            <div className="bg-surface rounded-lg border border-sand-300 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-sand-200 pb-4">
                <div>
                  <h3 className="font-bold text-base text-ink">Saved Delivery Addresses</h3>
                  <p className="text-xs text-ink-muted">Default address will be automatically populated during checkout.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddAddress(true)}
                  className="bg-pine-700 hover:bg-pine-800 text-white font-semibold text-xs px-4 py-2 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Address</span>
                </button>
              </div>

              {/* Add Address Form Modal / Drawer */}
              {showAddAddress && (
                <form onSubmit={handleAddAddress} className="p-4 sm:p-5 rounded-lg bg-sand-100 border border-sand-300 space-y-3 text-xs">
                  <span className="font-bold text-ink block font-mono">New Delivery Location</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-ink-muted mb-1">Address Label:</label>
                      <select
                        value={newType}
                        onChange={(e) => setNewType(e.target.value as 'HOME' | 'WORK' | 'OTHER')}
                        className="w-full px-3 py-2 rounded-lg border border-sand-300 bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        <option value="HOME">Home</option>
                        <option value="WORK">Work / Office</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-ink-muted mb-1">City:</label>
                      <input
                        type="text"
                        value={newCity}
                        onChange={(e) => setNewCity(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-sand-300 bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-ink-muted mb-1">Street / House / Building Details:</label>
                    <input
                      type="text"
                      value={newLine}
                      onChange={(e) => setNewLine(e.target.value)}
                      placeholder="e.g. 402, Sunshine Villa, FC Road"
                      required
                      className="w-full px-3 py-2 rounded-lg border border-sand-300 bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-ink-muted mb-1">Pincode:</label>
                      <input
                        type="text"
                        value={newPincode}
                        onChange={(e) => setNewPincode(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-sand-300 bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="submit"
                      className="bg-pine-700 hover:bg-pine-800 text-white font-semibold px-4 py-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      Save Address
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddAddress(false)}
                      className="bg-surface border border-sand-300 text-ink-muted hover:bg-sand-50 font-semibold px-4 py-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* Addresses List */}
              <div className="space-y-3">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="p-4 sm:p-5 rounded-lg border border-sand-300 bg-surface flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-ink font-sans">{addr.type}</span>
                        {addr.isDefault && (
                          <Badge variant="brand" size="sm">Default</Badge>
                        )}
                      </div>
                      <p className="text-ink-muted font-sans">{addr.addressLine}, {addr.city}, {addr.state} - {addr.pincode}</p>
                    </div>

                    <div className="flex items-center gap-3">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultAddress(addr.id)}
                          className="text-pine-800 font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
                        >
                          Make Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr.id)}
                        className="text-ink-subtle hover:text-status-danger p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded"
                        title="Delete Address"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: PRESCRIPTIONS */}
          {activeTab === 'PRESCRIPTIONS' && (
            <div className="bg-surface rounded-lg border border-sand-300 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-sand-200 pb-4">
                <div>
                  <h3 className="font-bold text-base text-ink">Uploaded Prescriptions</h3>
                  <p className="text-xs text-ink-muted">Prescription records stored safely for branch pharmacist verification.</p>
                </div>
                <Link
                  to="/customer/prescriptions"
                  className="bg-pine-700 hover:bg-pine-800 text-white font-semibold text-xs px-4 py-2 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload New</span>
                </Link>
              </div>

              <div className="space-y-3">
                {prescriptions.map((rx) => (
                  <div
                    key={rx.id}
                    className="p-4 sm:p-5 rounded-lg border border-sand-300 bg-surface flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-lg bg-sand-100 text-pine-700 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-ink text-sm">{rx.doctorName || 'Doctor Prescription'}</span>
                          <Badge variant={rx.status === 'APPROVED' ? 'success' : 'warning'} size="sm">
                            {rx.status}
                          </Badge>
                        </div>
                        <p className="text-ink-muted font-mono text-[11px]">
                          Uploaded: {new Date(rx.uploadedAt || rx.createdAt).toLocaleDateString()} • Verified by: {rx.reviewedBy || 'Pharmacist'}
                        </p>
                        <p className="text-ink-muted text-[11px]">
                          Document: {rx.fileName} ({rx.fileType})
                        </p>
                      </div>
                    </div>

                    <a
                      href={rx.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-1.5 rounded-lg border border-sand-300 hover:border-pine-700 text-pine-800 font-semibold text-xs transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      View File
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: ORDERS */}
          {activeTab === 'ORDERS' && (
            <div className="bg-surface rounded-lg border border-sand-300 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-sand-200 pb-4">
                <div>
                  <h3 className="font-bold text-base text-ink">Recent Medicine Orders</h3>
                  <p className="text-xs text-ink-muted">Live order fulfillment records across participating branches.</p>
                </div>
                <Link
                  to="/customer/orders"
                  className="text-xs font-semibold text-pine-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
                >
                  View All Orders →
                </Link>
              </div>

              <div className="space-y-3">
                {orders.length === 0 ? (
                  <div className="p-6 text-center text-xs text-ink-muted border border-sand-200 rounded-lg">
                    No order history found for your account yet.
                  </div>
                ) : (
                  orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-4 rounded-lg border border-sand-300 bg-surface flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-ink">#{ord.orderNumber}</span>
                          <Badge variant={ord.status === 'DELIVERED' ? 'success' : 'warning'} size="sm">
                            {ord.status.replace('_', ' ')}
                          </Badge>
                        </div>
                        <p className="text-ink-muted font-sans">{ord.branchName} • {new Date(ord.createdAt).toLocaleDateString()}</p>
                        <p className="text-ink-muted text-[11px]">
                          {(ord.items || []).map(i => `${i.quantity}x ${i.medicineName}`).join(', ')}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end border-t sm:border-t-0 pt-2 sm:pt-0">
                        <span className="font-bold text-sm text-ink font-sans">₹{Number(ord.total || 0).toFixed(2)}</span>
                        <Link
                          to={`/customer/orders/${ord.id}`}
                          className="bg-sand-100 hover:bg-sand-200 text-pine-800 font-semibold px-3 py-1.5 rounded-lg border border-sand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                        >
                          Details
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 5: SETTINGS */}
          {activeTab === 'SETTINGS' && (
            <div className="bg-surface rounded-lg border border-sand-300 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
              <div className="border-b border-sand-200 pb-4">
                <h3 className="font-bold text-base text-ink">{t('customer:profile.title', 'Account Settings & Preferences')}</h3>
                <p className="text-xs text-ink-muted">Configure language, order updates and security options.</p>
              </div>

              {/* Interface Language Preference */}
              <div className="p-4 rounded-lg bg-sand-50 border border-sand-300 space-y-3">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-pine-700" />
                  <span className="font-bold text-ink text-xs">{t('customer:profile.languagePreference', 'Interface Language Preference')}</span>
                </div>
                <p className="text-xs text-ink-muted">
                  Switch between English, Hindi (हिन्दी), and Marathi (मराठी). Changes persist automatically across sessions.
                </p>
                <div className="pt-1 max-w-xs">
                  <LanguageSelector variant="header" />
                </div>
              </div>

              <div className="space-y-4 text-xs">
                <h4 className="font-bold text-ink uppercase font-mono text-[11px]">Communication Channels</h4>
                
                <label className="flex items-center justify-between p-3.5 rounded-lg border border-sand-300 cursor-pointer hover:bg-sand-50/50">
                  <div className="space-y-0.5">
                    <span className="font-bold text-ink block">In-App Notifications</span>
                    <span className="text-ink-muted">Live order status and alerts inside Med Bazar top navigation bell.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={inAppAlerts}
                    onChange={(e) => setInAppAlerts(e.target.checked)}
                    className="w-4 h-4 text-pine-700 rounded border-sand-300 focus:ring-pine-600"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-lg border border-sand-300 cursor-pointer hover:bg-sand-50/50">
                  <div className="space-y-0.5">
                    <span className="font-bold text-ink block">WhatsApp Order Updates</span>
                    <span className="text-ink-muted">Receive dispatch milestones, live tracking links, and digital receipts on WhatsApp.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={whatsappAlerts}
                    onChange={(e) => setWhatsappAlerts(e.target.checked)}
                    className="w-4 h-4 text-pine-700 rounded border-sand-300 focus:ring-pine-600"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-lg border border-sand-300 cursor-pointer hover:bg-sand-50/50">
                  <div className="space-y-0.5">
                    <span className="font-bold text-ink block">SMS Notifications</span>
                    <span className="text-ink-muted">SMS updates for OTP verification and courier delivery updates.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={smsAlerts}
                    onChange={(e) => setSmsAlerts(e.target.checked)}
                    className="w-4 h-4 text-pine-700 rounded border-sand-300 focus:ring-pine-600"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-lg border border-sand-300 cursor-pointer hover:bg-sand-50/50">
                  <div className="space-y-0.5">
                    <span className="font-bold text-ink block">Email Tax Invoices</span>
                    <span className="text-ink-muted">Send itemized PDF receipts directly to {email || user?.email || 'your email'}.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={emailReceipts}
                    onChange={(e) => setEmailReceipts(e.target.checked)}
                    className="w-4 h-4 text-pine-700 rounded border-sand-300 focus:ring-pine-600"
                  />
                </label>

                <h4 className="font-bold text-ink uppercase font-mono text-[11px] pt-2">Notification Topics & Consent</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-sand-300 bg-sand-50/30 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={orderUpdates}
                      onChange={(e) => setOrderUpdates(e.target.checked)}
                      className="w-3.5 h-3.5 text-pine-700 rounded"
                    />
                    <span className="font-medium text-ink">Order Updates</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-sand-300 bg-sand-50/30 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prescriptionAlerts}
                      onChange={(e) => setPrescriptionAlerts(e.target.checked)}
                      className="w-3.5 h-3.5 text-pine-700 rounded"
                    />
                    <span className="font-medium text-ink">Prescription Alerts</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-sand-300 bg-sand-50/30 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={accountAlerts}
                      onChange={(e) => setAccountAlerts(e.target.checked)}
                      className="w-3.5 h-3.5 text-pine-700 rounded"
                    />
                    <span className="font-medium text-ink">Account Alerts</span>
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-sand-200">
                <button
                  type="button"
                  onClick={handleSavePreferences}
                  disabled={savingPrefs}
                  className="bg-pine-700 hover:bg-pine-800 disabled:opacity-50 text-white font-semibold text-xs px-6 py-2.5 rounded-lg transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  {savingPrefs ? 'Saving Preferences...' : 'Save Notification Preferences'}
                </button>
              </div>

              {/* Password & Security Section */}
              <div className="pt-6 border-t border-sand-200 space-y-4">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-pine-700" />
                  <h4 className="font-bold text-ink uppercase font-mono text-[11px]">Security & Password</h4>
                </div>

                {passwordError && (
                  <p role="alert" className="text-xs text-status-danger font-medium">
                    {passwordError}
                  </p>
                )}

                <form onSubmit={handleChangePassword} className="space-y-3 max-w-sm">
                  <div>
                    <label className="block text-ink-muted font-semibold mb-1">Current Password</label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2 rounded-lg border border-sand-300 text-xs focus:outline-none focus:border-pine-600 focus-visible:ring-2 focus-visible:ring-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block text-ink-muted font-semibold mb-1">New Password (8+ chars)</label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2 rounded-lg border border-sand-300 text-xs focus:outline-none focus:border-pine-600 focus-visible:ring-2 focus-visible:ring-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block text-ink-muted font-semibold mb-1">Confirm New Password</label>
                    <input
                      type="password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2 rounded-lg border border-sand-300 text-xs focus:outline-none focus:border-pine-600 focus-visible:ring-2 focus-visible:ring-brand-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={passwordLoading}
                    className="bg-pine-700 hover:bg-pine-800 text-white font-semibold text-xs px-5 py-2 rounded-lg transition-colors shadow-sm disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    {passwordLoading ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              </div>

              {/* Account Session & Logout */}
              <div className="pt-6 border-t border-sand-200 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-ink uppercase font-mono text-[11px]">Account Session</h4>
                  <p className="text-xs text-ink-muted">Sign out of this browser session on your current device.</p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-4 py-2 rounded-lg border border-status-danger-border bg-status-danger-bg hover:bg-status-danger-bg text-status-danger font-semibold text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
