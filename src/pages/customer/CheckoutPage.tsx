import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  MapPin,
  Truck,
  Store,
  Upload,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  Banknote,
  QrCode,
  FileText,
  AlertCircle,
  ArrowLeft,
  Plus,
  Coins,
  Tag
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { useToast } from '@/components/ui/Toast';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { orderApi } from '@/services/api/orderApi';
import { prescriptionApi } from '@/services/api/prescriptionApi';
import { CustomerAddress, Prescription } from '@/types';
import {
  CheckoutRewardEvaluation,
  loyaltyApi,
  LoyaltyWalletSummary,
} from '@/services/api/loyaltyApi';

const DEFAULT_FALLBACK_ADDRESS: CustomerAddress = {
  id: 'addr_default',
  type: 'HOME',
  addressLine: 'Flat 402, Sunshine Heights, MG Road',
  city: 'Pune',
  state: 'Maharashtra',
  pincode: '411001',
  isDefault: true,
};

export const CheckoutPage: React.FC = () => {
  const { t } = useTranslation(['customer', 'common', 'pharmacy']);
  const navigate = useNavigate();
  const { items, selectedBranch, subtotal, discount, deliveryFee, total, hasRxItems, clearCart } = useCart();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [savedAddresses] = useState<CustomerAddress[]>(() => {
    try {
      const raw = localStorage.getItem(`medbazar_addresses_${user?.id || 'guest'}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        ...DEFAULT_FALLBACK_ADDRESS,
        city: selectedBranch.city || 'Pune',
      },
    ];
  });
  const [selectedAddressId, setSelectedAddressId] = useState(savedAddresses[0]?.id || 'addr_default');
  const [isAddingNewAddress, setIsAddingNewAddress] = useState(false);
  const [newAddressLine, setNewAddressLine] = useState('');
  const [newCity, setNewCity] = useState(selectedBranch.city);
  const [newPincode, setNewPincode] = useState('411001');

  const [fulfillmentType, setFulfillmentType] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [paymentOption, setPaymentOption] = useState<'ONLINE_UPI' | 'COD' | 'CARD'>('ONLINE_UPI');
  
  // Prescription requirement state loaded from API
  const [existingPrescriptions, setExistingPrescriptions] = useState<Prescription[]>([]);
  const [prescriptionChoice, setPrescriptionChoice] = useState<'EXISTING' | 'UPLOAD_NEW'>('UPLOAD_NEW');
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState('');
  const [newPrescriptionFile, setNewPrescriptionFile] = useState<File | null>(null);
  const [newDoctorName, setNewDoctorName] = useState('Dr. S. K. Joshi (MD Medicine)');

  // Loyalty & coupon state
  const [wallet, setWallet] = useState<LoyaltyWalletSummary | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | undefined>(undefined);
  const [redeemPointsInput, setRedeemPointsInput] = useState<number>(0);
  const [rewardPreview, setRewardPreview] = useState<CheckoutRewardEvaluation | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    prescriptionApi
      .getPrescriptions({ customerId: user.id })
      .then((list) => {
        setExistingPrescriptions(list);
        if (list.length > 0) {
          setPrescriptionChoice('EXISTING');
          setSelectedPrescriptionId(list[0].id);
        }
      })
      .catch(() => {});
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    loyaltyApi.getMyWallet().then(setWallet).catch(() => {});
  }, []);

  useEffect(() => {
    if (items.length === 0) return;
    loyaltyApi
      .previewRewards({
        items: items.map((i) => ({
          medicineId: i.medicine.id,
          total: i.quantity * i.unitPrice,
          prescriptionRequired: Boolean(i.medicine.prescriptionRequired),
        })),
        couponCode: appliedCoupon,
        redeemPoints: redeemPointsInput,
      })
      .then(setRewardPreview)
      .catch(() => {});
  }, [items, appliedCoupon, redeemPointsInput]);

  // If cart is empty, redirect back
  if (items.length === 0) {
    return (
      <div className="text-center py-16 sm:py-20 bg-surface rounded-lg border border-sand-300 max-w-lg mx-auto p-6 sm:p-8 space-y-4">
        <h3 className="text-lg sm:text-xl font-bold text-ink">{t('customer:cart.empty', 'Your cart is empty')}</h3>
        <p className="text-xs text-ink-muted">{t('customer:cart.startShopping', 'Please add items to your cart before proceeding to checkout.')}</p>
        <Link
          to="/customer/medicines"
          className="inline-block bg-pine-700 hover:bg-pine-800 text-white font-semibold text-xs px-6 py-3 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {t('customer:cart.startShopping', 'Browse Medicines')}
        </Link>
      </div>
    );
  }

  const effectiveDiscount = rewardPreview ? rewardPreview.totalDiscountInr : discount;
  const effectiveDeliveryFee = fulfillmentType === 'PICKUP' ? 0 : deliveryFee;
  const grandPayable = Math.max(0, subtotal - effectiveDiscount + effectiveDeliveryFee);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCoupon(undefined);
      return;
    }
    try {
      const evalRes = await loyaltyApi.previewRewards({
        items: items.map((i) => ({
          medicineId: i.medicine.id,
          total: i.quantity * i.unitPrice,
          prescriptionRequired: Boolean(i.medicine.prescriptionRequired),
        })),
        couponCode: code,
        redeemPoints: redeemPointsInput,
      });
      setAppliedCoupon(code);
      setRewardPreview(evalRes);
      showToast('Coupon Applied', `${code} saved INR ${evalRes.couponDiscountInr.toFixed(2)} on eligible OTC items.`, 'success');
    } catch (err: any) {
      showToast('Coupon Rejected', err?.message || 'Coupon is not eligible for this cart.', 'error');
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();

    if (hasRxItems && prescriptionChoice === 'UPLOAD_NEW' && !newPrescriptionFile && !newDoctorName) {
      showToast(
        t('customer:checkout.attachPrescription', 'Prescription Required'),
        'Please attach a valid doctor prescription file for Schedule H items.',
        'error'
      );
      return;
    }

    setIsSubmitting(true);

    try {
      let finalRxId = hasRxItems ? selectedPrescriptionId : undefined;

      if (hasRxItems && prescriptionChoice === 'UPLOAD_NEW') {
        const uploaded = await prescriptionApi.uploadPrescription({
          organizationId: selectedBranch.organizationId || 'pharm_1',
          doctorName: newDoctorName.trim() || 'Consulting Physician',
          fileName: newPrescriptionFile ? newPrescriptionFile.name : 'prescription_upload.pdf',
          fileType: newPrescriptionFile?.type.includes('image') ? 'IMAGE' : 'PDF',
        });
        finalRxId = uploaded.id;
      }

      const selectedAddr = savedAddresses.find(a => a.id === selectedAddressId) || savedAddresses[0];
      const deliveryAddress = fulfillmentType === 'DELIVERY'
        ? (isAddingNewAddress
            ? `${newAddressLine}, ${newCity} - ${newPincode}`
            : `${selectedAddr.addressLine}, ${selectedAddr.city}, ${selectedAddr.state} - ${selectedAddr.pincode}`)
        : undefined;

      const orderPayload = {
        branchId: selectedBranch.id,
        organizationId: selectedBranch.organizationId,
        items: items.map(i => ({ medicineId: i.medicine.id, quantity: i.quantity })),
        orderType: fulfillmentType,
        paymentMethod: paymentOption === 'ONLINE_UPI' ? 'UPI' : (paymentOption === 'COD' ? 'COD' : 'CARD'),
        paymentRef: paymentOption === 'COD' ? undefined : `PAY-${Date.now()}`,
        deliveryAddress,
        prescriptionId: finalRxId,
        customerName: user?.name || 'Customer',
        customerPhone: user?.phone || '',
        ...(appliedCoupon ? { couponCode: appliedCoupon } : {}),
        ...(redeemPointsInput > 0 ? { redeemPoints: redeemPointsInput } : {}),
        idempotencyKey: `idemp_order_${Date.now()}`,
      };

      const created = await orderApi.createOrder(orderPayload);
      clearCart();
      showToast(
        t('customer:checkout.successTitle', 'Order Placed Successfully'),
        `${t('customer:orders.orderNumber', 'Order #')}${created.orderNumber}`,
        'success'
      );
      navigate(`/customer/orders/${created.id}`);
    } catch (err: any) {
      showToast(t('common:messages.error', 'Order Failed'), err?.message || 'Could not place order. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <Breadcrumbs
        items={[
          { label: t('common:navigation.home', 'Home'), href: '/customer' },
          { label: t('customer:cart.title', 'Cart'), href: '/customer/cart' },
          { label: t('customer:checkout.title', 'Order Checkout') }
        ]}
      />

      <div className="space-y-4 pb-2">
        <div>
          <h1 className="text-page-title text-ink">{t('customer:checkout.title', 'Checkout')}</h1>
          <p className="text-label-md text-ink-muted mt-0.5">
            {t('customer:dashboard.branchPicker', 'Dispensing branch')}: <strong className="text-ink">{selectedBranch.name}</strong>
          </p>
        </div>

        {/* 3-Step Indicator matching MedBazar-Dark-11-customer-checkout */}
        <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-label-md">
          <span className="inline-flex items-center gap-2 font-semibold text-ink">
            <span className="w-6 h-6 rounded-full bg-accent text-accent-ink flex items-center justify-center text-label font-bold">1</span>
            <span>Delivery</span>
          </span>
          <span className="inline-flex items-center gap-2 text-ink-muted">
            <span className="w-6 h-6 rounded-full bg-surface-subtle border border-line text-ink-muted flex items-center justify-center text-label font-medium">2</span>
            <span>Payment</span>
          </span>
          <span className="inline-flex items-center gap-2 text-ink-muted">
            <span className="w-6 h-6 rounded-full bg-surface-subtle border border-line text-ink-muted flex items-center justify-center text-label font-medium">3</span>
            <span>Confirm</span>
          </span>
        </div>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Two Columns: Options */}
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Fulfillment Method (Delivery vs Pickup) */}
          <div className="bg-surface rounded-lg border border-sand-300 p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-sand-200 pb-3">
              <h3 className="font-bold text-sm text-ink uppercase tracking-wider font-mono">
                1. {t('pharmacy:orders.orderType', 'Select Fulfillment Method')}
              </h3>
              <span className="font-mono text-[11px] text-ink-muted">Step 1 of 4</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setFulfillmentType('DELIVERY')}
                className={`p-4 rounded-lg border text-left transition-all flex items-start gap-3 ${
                  fulfillmentType === 'DELIVERY'
                    ? 'border-pine-700 bg-sand-100 ring-2 ring-pine-600/30'
                    : 'border-sand-300 bg-surface hover:border-sand-400'
                }`}
              >
                <div className={`p-2 rounded-lg shrink-0 ${fulfillmentType === 'DELIVERY' ? 'bg-pine-700 text-white' : 'bg-sand-100 text-ink-muted'}`}>
                  <Truck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-bold text-ink text-sm block">{t('customer:dashboard.fastBadge', 'Doorstep Delivery')}</span>
                  <span className="text-xs text-ink-muted mt-0.5 block">
                    Delivered safely to your registered address from {selectedBranch.city}.
                  </span>
                  <span className="font-mono text-[11px] text-pine-800 font-semibold mt-1 block">
                    {deliveryFee === 0 ? t('customer:cart.freeDelivery', 'Free Delivery') : `Standard fee: ₹${deliveryFee.toFixed(2)}`}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFulfillmentType('PICKUP')}
                className={`p-4 rounded-lg border text-left transition-all flex items-start gap-3 ${
                  fulfillmentType === 'PICKUP'
                    ? 'border-pine-700 bg-sand-100 ring-2 ring-pine-600/30'
                    : 'border-sand-300 bg-surface hover:border-sand-400'
                }`}
              >
                <div className={`p-2 rounded-lg shrink-0 ${fulfillmentType === 'PICKUP' ? 'bg-pine-700 text-white' : 'bg-sand-100 text-ink-muted'}`}>
                  <Store className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-bold text-ink text-sm block">Pharmacy Counter Pickup</span>
                  <span className="text-xs text-ink-muted mt-0.5 block">
                    Collect directly from {selectedBranch.name.split('-')[1] || selectedBranch.name}.
                  </span>
                  <span className="font-mono text-[11px] text-status-success font-semibold mt-1 block">
                    Free (Ready within 30 mins)
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* 2. Address (If Delivery chosen) */}
          {fulfillmentType === 'DELIVERY' && (
            <div className="bg-surface rounded-lg border border-sand-300 p-4 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-sand-200 pb-3">
                <h3 className="font-bold text-sm text-ink uppercase tracking-wider font-mono">
                  2. {t('customer:checkout.deliveryAddress', 'Delivery Address')}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsAddingNewAddress(!isAddingNewAddress)}
                  className="text-xs font-semibold text-pine-800 hover:underline flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAddingNewAddress ? t('common:actions.cancel', 'Cancel') : t('customer:checkout.addNewAddress', 'Add New Address')}</span>
                </button>
              </div>

              {/* Saved Addresses List */}
              <div className="space-y-3">
                {savedAddresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`p-3.5 sm:p-4 rounded-lg border flex items-start justify-between cursor-pointer transition-colors ${
                      selectedAddressId === addr.id && !isAddingNewAddress
                        ? 'border-pine-700 bg-sand-100 ring-1 ring-pine-700'
                        : 'border-sand-300 bg-surface hover:border-sand-400'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="delivery_address"
                        value={addr.id}
                        checked={selectedAddressId === addr.id && !isAddingNewAddress}
                        onChange={() => {
                          setSelectedAddressId(addr.id);
                          setIsAddingNewAddress(false);
                        }}
                        className="mt-1 text-pine-700 focus:ring-pine-600"
                      />
                      <div className="text-xs space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-ink">{addr.type}</span>
                          {addr.isDefault && (
                            <Badge variant="brand" size="sm">{t('common:status.active', 'Default')}</Badge>
                          )}
                        </div>
                        <p className="text-ink-muted">{addr.addressLine}, {addr.city}, {addr.state} - {addr.pincode}</p>
                        <p className="text-ink-muted font-mono text-[11px]">Recipient: {user?.name || 'Customer'} ({user?.phone || 'N/A'})</p>
                      </div>
                    </div>
                  </label>
                ))}

                {/* Inline New Address Form */}
                {isAddingNewAddress && (
                  <div className="p-4 rounded-lg border border-pine-600 bg-sand-50 space-y-3 text-xs">
                    <span className="font-bold text-ink block font-mono">{t('customer:checkout.addNewAddress', 'Enter Delivery Address')}</span>
                    <div>
                      <label className="block text-ink-muted mb-1">{t('customer:checkout.street', 'Street Address / Apartment / Flat')}:</label>
                      <input
                        type="text"
                        value={newAddressLine}
                        onChange={(e) => setNewAddressLine(e.target.value)}
                        placeholder="e.g. Flat 402, Sunshine Heights, MG Road"
                        className="w-full px-3 py-2 rounded-lg border border-sand-300 bg-surface text-xs focus:outline-none focus:border-pine-600"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-ink-muted mb-1">{t('customer:checkout.city', 'City')}:</label>
                        <input
                          type="text"
                          value={newCity}
                          onChange={(e) => setNewCity(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-sand-300 bg-surface text-xs focus:outline-none focus:border-pine-600"
                        />
                      </div>
                      <div>
                        <label className="block text-ink-muted mb-1">{t('customer:checkout.pincode', 'Pincode')}:</label>
                        <input
                          type="text"
                          value={newPincode}
                          onChange={(e) => setNewPincode(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-sand-300 bg-surface text-xs focus:outline-none focus:border-pine-600"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. Prescription Requirement Section */}
          <div className="bg-surface rounded-lg border border-sand-300 p-4 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-sand-200 pb-3">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-ink uppercase tracking-wider font-mono">
                  3. {t('customer:checkout.attachPrescription', 'Doctor Prescription Requirement')}
                </h3>
                {hasRxItems ? (
                  <Badge variant="warning" size="sm">{t('customer:marketplace.prescriptionRequiredBadge', 'Mandatory')}</Badge>
                ) : (
                  <Badge variant="neutral" size="sm">{t('customer:checkout.noPrescriptionNeeded', 'Optional')}</Badge>
                )}
              </div>
              <span className="font-mono text-[11px] text-ink-muted">Step 3 of 4</span>
            </div>

            {hasRxItems && (
              <div className="p-3.5 rounded-lg bg-status-warning-bg border border-status-warning-border text-status-warning text-xs flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-status-warning shrink-0 mt-0.5" />
                <p>
                  {t('customer:cart.rxWarning', 'Your order includes regulated medications. Please attach an approved prescription. Your dispensing pharmacist will verify the doctor’s details before packing.')}
                </p>
              </div>
            )}

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPrescriptionChoice('EXISTING')}
                  className={`p-3.5 rounded-lg border text-left text-xs transition-colors ${
                    prescriptionChoice === 'EXISTING'
                      ? 'border-pine-700 bg-sand-100 font-bold text-pine-900 ring-1 ring-pine-700'
                      : 'border-sand-300 bg-surface text-ink-muted hover:border-sand-400'
                  }`}
                >
                  <span className="block font-bold">{t('customer:checkout.selectPrescription', 'Select Saved Prescription')}</span>
                  <span className="text-[11px] text-ink-muted block mt-0.5">Use existing verified document on file</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPrescriptionChoice('UPLOAD_NEW')}
                  className={`p-3.5 rounded-lg border text-left text-xs transition-colors ${
                    prescriptionChoice === 'UPLOAD_NEW'
                      ? 'border-pine-700 bg-sand-100 font-bold text-pine-900 ring-1 ring-pine-700'
                      : 'border-sand-300 bg-surface text-ink-muted hover:border-sand-400'
                  }`}
                >
                  <span className="block font-bold">{t('customer:checkout.uploadNewPrescription', 'Upload New Prescription')}</span>
                  <span className="text-[11px] text-ink-muted block mt-0.5">Upload doctor note (JPG/PDF)</span>
                </button>
              </div>

              {prescriptionChoice === 'EXISTING' ? (
                <div className="space-y-2 pt-2">
                  <label className="block text-xs font-semibold text-ink-muted">{t('customer:checkout.selectPrescription', 'Choose from profile prescriptions')}:</label>
                  <div className="space-y-2">
                    {existingPrescriptions.length === 0 ? (
                      <div className="p-3 rounded-lg border border-sand-300 bg-sand-50 text-xs text-ink-muted">
                        No previously uploaded prescriptions found. Please choose Upload New Prescription above.
                      </div>
                    ) : (
                      existingPrescriptions.map((rx) => (
                        <label
                          key={rx.id}
                          className={`p-3 rounded-lg border flex items-center justify-between text-xs cursor-pointer transition-colors ${
                            selectedPrescriptionId === rx.id ? 'border-pine-700 bg-sand-50' : 'border-sand-300 bg-surface hover:border-sand-400'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="radio"
                              name="rx_choice"
                              value={rx.id}
                              checked={selectedPrescriptionId === rx.id}
                              onChange={() => setSelectedPrescriptionId(rx.id)}
                              className="text-pine-700 focus:ring-pine-600"
                            />
                            <div>
                              <span className="font-bold text-ink block">{rx.doctorName || 'Doctor Prescription'}</span>
                              <span className="text-ink-muted font-mono text-[11px]">
                                Uploaded on {new Date(rx.uploadedAt || rx.createdAt).toLocaleDateString()} • Verified format: {rx.fileType}
                              </span>
                            </div>
                          </div>
                          <Badge variant={rx.status === 'APPROVED' ? 'success' : 'warning'} size="sm">
                            {rx.status}
                          </Badge>
                        </label>
                      ))
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-lg border-2 border-dashed border-sand-300 bg-sand-50 text-center space-y-3">
                  <Upload className="w-8 h-8 text-pine-700 mx-auto" />
                  <div className="text-xs text-ink-muted space-y-1">
                    <p className="font-bold text-ink">{t('customer:prescriptions.uploadPrompt', 'Upload Doctor Prescription File')}</p>
                    <p className="text-[11px] text-ink-muted">Supports Clear Photos, Scans, PNG, JPG or PDF up to 10MB</p>
                  </div>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        setNewPrescriptionFile(e.target.files[0]);
                        showToast(t('customer:prescriptions.uploadSuccess', 'Document Attached'), `${e.target.files[0].name}`, 'info');
                      }
                    }}
                    className="text-xs text-ink-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-pine-700 file:text-white hover:file:bg-pine-800 cursor-pointer"
                  />
                  {newPrescriptionFile && (
                    <div className="text-xs text-status-success font-mono font-medium flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-status-success" />
                      <span>Attached: {newPrescriptionFile.name} ({(newPrescriptionFile.size / 1024).toFixed(1)} KB)</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 4. Payment Method */}
          <div className="bg-surface rounded-lg border border-sand-300 p-4 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-sand-200 pb-3">
              <h3 className="font-bold text-sm text-ink uppercase tracking-wider font-mono">
                4. {t('customer:checkout.paymentMethod', 'Payment Method')}
              </h3>
              <span className="font-mono text-[11px] text-ink-muted">Step 4 of 4</span>
            </div>

            <div className="space-y-3">
              <label
                className={`p-3.5 sm:p-4 rounded-lg border flex items-center justify-between cursor-pointer transition-colors ${
                  paymentOption === 'ONLINE_UPI' ? 'border-pine-700 bg-sand-100 ring-1 ring-pine-700' : 'border-sand-300 bg-surface hover:border-sand-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payment"
                    value="ONLINE_UPI"
                    checked={paymentOption === 'ONLINE_UPI'}
                    onChange={() => setPaymentOption('ONLINE_UPI')}
                    className="text-pine-700 focus:ring-pine-600"
                  />
                  <div>
                    <span className="font-bold text-ink text-xs block">{t('customer:checkout.upi', 'UPI / Instant Online Payment')}</span>
                    <span className="text-[11px] text-ink-muted font-mono">Google Pay, PhonePe, Paytm, or UPI ID</span>
                  </div>
                </div>
                <QrCode className="w-5 h-5 text-pine-700" />
              </label>

              <label
                className={`p-3.5 sm:p-4 rounded-lg border flex items-center justify-between cursor-pointer transition-colors ${
                  paymentOption === 'CARD' ? 'border-pine-700 bg-sand-100 ring-1 ring-pine-700' : 'border-sand-300 bg-surface hover:border-sand-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payment"
                    value="CARD"
                    checked={paymentOption === 'CARD'}
                    onChange={() => setPaymentOption('CARD')}
                    className="text-pine-700 focus:ring-pine-600"
                  />
                  <div>
                    <span className="font-bold text-ink text-xs block">{t('customer:checkout.netBanking', 'Credit / Debit Cards')}</span>
                    <span className="text-[11px] text-ink-muted font-mono">Visa, MasterCard, RuPay</span>
                  </div>
                </div>
                <CreditCard className="w-5 h-5 text-ink-muted" />
              </label>

              <label
                className={`p-3.5 sm:p-4 rounded-lg border flex items-center justify-between cursor-pointer transition-colors ${
                  paymentOption === 'COD' ? 'border-pine-700 bg-sand-100 ring-1 ring-pine-700' : 'border-sand-300 bg-surface hover:border-sand-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payment"
                    value="COD"
                    checked={paymentOption === 'COD'}
                    onChange={() => setPaymentOption('COD')}
                    className="text-pine-700 focus:ring-pine-600"
                  />
                  <div>
                    <span className="font-bold text-ink text-xs block">
                      {fulfillmentType === 'PICKUP' ? 'Pay at Counter on Pickup' : t('customer:checkout.cod', 'Cash on Delivery (COD)')}
                    </span>
                    <span className="text-[11px] text-ink-muted font-mono">Pay with cash or UPI on receiving goods</span>
                  </div>
                </div>
                <Banknote className="w-5 h-5 text-ink-muted" />
              </label>
            </div>
          </div>
        </div>

        {/* Right Column: Order Summary & Place Order CTA */}
        <div className="space-y-6">
          <div className="bg-surface rounded-lg border border-sand-300 p-4 sm:p-6 space-y-6 lg:sticky lg:top-24 shadow-sm">
            <h3 className="font-bold text-base text-ink border-b border-sand-200 pb-3">
              {t('customer:cart.orderSummary', 'Order Summary')}
            </h3>

            {/* Itemized preview */}
            <div className="space-y-2.5 max-h-56 overflow-y-auto divide-y divide-sand-100 text-xs pr-1">
              {items.map((i) => (
                <div key={i.medicine.id} className="pt-2 first:pt-0 flex justify-between items-start">
                  <div>
                    <p className="font-bold text-ink line-clamp-1">{i.medicine.name}</p>
                    <p className="text-[11px] text-ink-muted font-mono">
                      Qty: {i.quantity} × ₹{i.unitPrice.toFixed(2)}
                    </p>
                  </div>
                  <span className="font-bold text-ink font-sans">
                    ₹{(i.quantity * i.unitPrice).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            {/* Loyalty & Promo Coupon Panel (OTC Eligible Only) */}
            <div className="border-t border-sand-200 pt-3 space-y-2.5 text-xs">
              <div className="flex gap-1.5">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-ink-subtle" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="OTC Coupon Code (e.g. WELLNESS50)"
                    className="w-full pl-8 pr-2.5 py-1.5 rounded border border-sand-300 text-xs font-mono uppercase bg-surface"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="px-3 py-1.5 rounded border border-sand-300 bg-sand-100 hover:bg-sand-200 text-xs font-semibold text-ink"
                >
                  Apply
                </button>
              </div>

              {wallet && wallet.availablePoints > 0 && (
                <div className="flex items-center justify-between gap-2 p-2 rounded bg-sand-50 border border-sand-200">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={redeemPointsInput > 0}
                      onChange={(e) => {
                        if (!e.target.checked) {
                          setRedeemPointsInput(0);
                        } else {
                          const maxEligiblePct = rewardPreview?.eligibleOtcSubtotal
                            ? Math.floor(
                                (rewardPreview.eligibleOtcSubtotal *
                                  (wallet.rules.maxRedemptionPercentOfOrder || 25)) /
                                  100
                              )
                            : 0;
                          const suggested = Math.min(
                            wallet.availablePoints,
                            wallet.rules.maxRedeemablePointsPerOrder || 500,
                            maxEligiblePct
                          );
                          if (suggested >= (wallet.rules.minRedemptionPoints || 25)) {
                            setRedeemPointsInput(suggested);
                          } else {
                            showToast(
                              'OTC Threshold',
                              'Add more non-prescription OTC items to redeem loyalty points.',
                              'info'
                            );
                          }
                        }
                      }}
                    />
                    <Coins className="w-3.5 h-3.5 text-pine-700" />
                    Redeem Loyalty Points ({wallet.availablePoints} avail.)
                  </label>
                  {redeemPointsInput > 0 && (
                    <span className="font-mono text-[11px] font-bold text-pine-800">
                      -{redeemPointsInput} pts
                    </span>
                  )}
                </div>
              )}

              {rewardPreview && rewardPreview.estimatedPointsToEarn > 0 && (
                <p className="text-[11px] text-pine-800 font-medium">
                  You will earn <strong>+{rewardPreview.estimatedPointsToEarn} pts</strong> on eligible OTC items.
                </p>
              )}
            </div>

            {/* Calculations breakdown */}
            <div className="border-t border-sand-200 pt-3 space-y-2 text-xs">
              <div className="flex justify-between text-ink-muted">
                <span>{t('customer:cart.subtotal', 'Items Subtotal')}</span>
                <span className="font-mono font-semibold text-ink">₹{subtotal.toFixed(2)}</span>
              </div>

              {effectiveDiscount > 0 && (
                <div className="flex justify-between text-status-success font-medium">
                  <span>{appliedCoupon ? `Discounts (${appliedCoupon} & Points)` : t('pharmacy:pos.discount', 'Discounts')}</span>
                  <span className="font-mono font-semibold">-₹{effectiveDiscount.toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between text-ink-muted">
                <span>{t('customer:cart.deliveryFee', 'Fulfillment Fee')}</span>
                <span className="font-mono font-semibold text-ink">
                  {effectiveDeliveryFee === 0 ? t('common:status.free', 'FREE') : `₹${effectiveDeliveryFee.toFixed(2)}`}
                </span>
              </div>

              <div className="border-t border-sand-200 pt-3 flex justify-between items-baseline">
                <div>
                  <span className="font-bold text-sm text-ink">{t('customer:cart.total', 'Total Payable')}</span>
                  <span className="text-[10px] text-ink-subtle font-mono block">{t('pharmacy:pos.taxGst', 'All taxes included')}</span>
                </div>
                <span className="text-2xl font-extrabold text-pine-800 font-sans">
                  ₹{grandPayable.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Place Order CTA */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-pine-700 hover:bg-pine-800 disabled:bg-sand-200 disabled:text-ink-subtle text-white font-semibold text-sm py-3.5 sm:py-4 px-4 rounded-lg transition-colors duration-150 flex items-center justify-center gap-2 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {isSubmitting ? (
                <span>{t('customer:checkout.processingOrder', 'CREATING ORDER...')}</span>
              ) : (
                <>
                  <span>{t('customer:checkout.placeOrder', 'CONFIRM & PLACE ORDER')}</span>
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>

            {/* Regulatory Footer */}
            <div className="text-[11px] text-ink-muted space-y-1.5 pt-2 border-t border-sand-200 font-sans">
              <p className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-pine-700 shrink-0" />
                <span>Dispensed by licensed pharmacist from <strong>{selectedBranch.name}</strong></span>
              </p>
              <p className="text-[10px] text-ink-subtle leading-tight">
                By placing this order you consent to branch pharmacists reviewing attached medical prescriptions.
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
