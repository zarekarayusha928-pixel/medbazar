import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ShoppingBag,
  Trash2,
  ArrowRight,
  ShieldAlert,
  MapPin,
  Tag,
  CheckCircle2,
  Plus,
  Minus,
  ArrowLeft
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';

export const CartPage: React.FC = () => {
  const { t } = useTranslation(['customer', 'common', 'pharmacy']);
  const navigate = useNavigate();
  const { items, updateQuantity, removeFromCart, selectedBranch, subtotal, discount, deliveryFee, total, hasRxItems } = useCart();
  const { showToast } = useToast();

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponDiscount, setCouponDiscount] = useState(0);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    const code = couponCode.trim().toUpperCase();
    if (code === 'MEDBAZAR10' || code === 'SAVE25' || code === 'FIRSTCARE') {
      const disc = 25.00;
      setAppliedCoupon(code);
      setCouponDiscount(disc);
      showToast('Coupon Applied', `Code ${code} applied successfully! Saved ₹${disc.toFixed(2)}`, 'success');
    } else {
      showToast('Invalid Coupon', 'Code not recognized. Try MEDBAZAR10', 'error');
    }
  };

  const finalDiscount = discount + couponDiscount;
  const grandTotal = Math.max(0, subtotal + deliveryFee - finalDiscount);

  return (
    <div className="space-y-8">
      <Breadcrumbs items={[{ label: t('common:navigation.home', 'Home'), href: '/customer' }, { label: t('customer:cart.title', 'Shopping Cart') }]} />

      {/* Header */}
      <div className="border-b border-sand-300 pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-pine-800">{t('customer:cart.orderSummary', 'Order Pre-Checkout')}</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mt-1">{t('customer:cart.title', 'Review Your Shopping Cart')}</h1>
          <p className="text-xs text-ink-muted mt-1">
            {t('customer:dashboard.branchPicker', 'Fulfilling branch')}: <span className="font-semibold text-ink">{selectedBranch.name}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="brand" size="md">
            {items.length} {items.length === 1 ? t('customer:dashboard.cartItems', 'Product') : t('customer:dashboard.cartItems', 'Products')}
          </Badge>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-16 sm:py-20 bg-surface rounded-lg border border-sand-300 space-y-4 max-w-xl mx-auto p-6 sm:p-8 shadow-sm">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg bg-sand-100 text-ink-subtle flex items-center justify-center mx-auto">
            <ShoppingBag className="w-8 h-8" aria-hidden="true" />
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-ink">{t('customer:cart.empty', 'Your shopping cart is empty')}</h3>
          <p className="text-xs text-ink-muted max-w-sm mx-auto">
            {t('customer:dashboard.heroSubtitle', 'Browse our verified pharmacy inventory to add prescribed medicines or daily healthcare supplies.')}
          </p>
          <div className="pt-2">
            <Link
              to="/customer/medicines"
              className="inline-flex items-center gap-2 bg-pine-700 hover:bg-pine-800 text-white font-semibold text-xs px-6 py-3 rounded-lg transition-colors shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <span>{t('customer:cart.startShopping', 'Explore Medicine Catalogue')}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Cart Items List */}
          <div className="lg:col-span-2 space-y-4">
            {/* Prescription Warning Banner if applicable */}
            {hasRxItems && (
              <div className="p-4 sm:p-5 rounded-lg bg-status-warning-bg border border-status-warning-border text-status-warning flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-status-warning shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs space-y-1">
                  <p className="font-bold">{t('customer:cart.rxWarning', 'Prescription (Rx) Required for One or More Items')}</p>
                  <p className="text-status-warning">
                    {t('customer:medicineDetail.prescriptionWarning', 'Your cart contains Schedule H medicines. You will be able to attach an existing uploaded prescription or upload a new photo/PDF at checkout before order confirmation.')}
                  </p>
                </div>
              </div>
            )}

            {/* Dispensing Branch Summary Pill */}
            <div className="bg-sand-100 rounded-lg border border-sand-300 p-3.5 flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-2 truncate">
                <MapPin className="w-4 h-4 text-pine-700 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {t('customer:dashboard.branchPicker', 'Dispensed by')}: <strong>{selectedBranch.name}</strong> ({selectedBranch.city})
                </span>
              </div>
              <Link
                to="/customer/pharmacies"
                className="text-pine-800 font-bold hover:underline shrink-0 text-[11px]"
              >
                {t('common:actions.switch', 'Change Branch')}
              </Link>
            </div>

            {/* Items Table / List */}
            <div className="bg-surface rounded-lg border border-sand-300 overflow-hidden divide-y divide-sand-200 shadow-sm">
              {items.map((item) => (
                <div
                  key={item.medicine.id}
                  className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                >
                  {/* Medicine Info */}
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={item.medicine.prescriptionRequired ? 'warning' : 'success'}
                        size="sm"
                      >
                        {item.medicine.prescriptionRequired ? t('customer:marketplace.prescriptionRequiredBadge', 'Rx Required') : t('customer:marketplace.otcBadge', 'OTC')}
                      </Badge>
                      <span className="font-mono text-[10px] text-ink-subtle uppercase tracking-wider">
                        {item.medicine.dosageForm} • {item.medicine.strength}
                      </span>
                    </div>

                    <Link
                      to={`/customer/medicines/${item.medicine.id}`}
                      className="font-bold text-ink text-sm sm:text-base hover:text-pine-800 transition-colors block"
                    >
                      {item.medicine.name}
                    </Link>

                    <p className="text-xs text-ink-muted font-sans">
                      {t('customer:marketplace.genericSalt', 'Salt')}: <span className="text-ink-muted">{item.medicine.genericName}</span>
                    </p>

                    <p className="font-mono text-[11px] text-ink-subtle">
                      ₹{item.unitPrice.toFixed(2)} {t('pharmacy:pos.price', 'per unit')}
                    </p>
                  </div>

                  {/* Quantity & Price Actions */}
                  <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-sand-200">
                    {/* Stepper */}
                    <div className="flex items-center border border-sand-300 rounded-lg bg-surface p-0.5">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.medicine.id, item.quantity - 1)}
                        className="w-8 h-8 rounded hover:bg-sand-100 flex items-center justify-center text-ink-muted transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                        aria-label={`Decrease quantity of ${item.medicine.name}`}
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="w-9 text-center font-bold text-xs text-ink font-mono" aria-live="polite">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.medicine.id, item.quantity + 1)}
                        className="w-8 h-8 rounded hover:bg-sand-100 flex items-center justify-center text-ink-muted transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                        aria-label={`Increase quantity of ${item.medicine.name}`}
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Total for item & Remove */}
                    <div className="text-right min-w-[90px]">
                      <span className="font-bold text-base text-ink block font-sans">
                        ₹{(item.unitPrice * item.quantity).toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.medicine.id)}
                        aria-label={`Remove ${item.medicine.name} from cart`}
                        className="text-ink-subtle hover:text-status-danger text-[11px] font-mono mt-0.5 transition-colors inline-flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded px-1"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        <span>{t('common:actions.remove', 'Remove')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-between items-center pt-2">
              <Link
                to="/customer/medicines"
                className="text-xs font-semibold text-ink-muted hover:text-pine-800 flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded p-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('customer:cart.startShopping', 'Continue shopping medicines')}</span>
              </Link>
            </div>
          </div>

          {/* Right Column: Order Summary & Checkout CTA */}
          <div className="space-y-6">
            <div className="bg-surface rounded-lg border border-sand-300 p-5 sm:p-6 space-y-6 shadow-sm">
              <h3 className="text-base font-bold text-ink font-sans border-b border-sand-200 pb-3">
                {t('customer:cart.orderSummary', 'Order Summary')}
              </h3>

              {/* Promo Code Form */}
              <form onSubmit={handleApplyCoupon} className="space-y-2">
                <label htmlFor="cart-coupon-input" className="block text-xs font-semibold text-ink-muted">Promo Code or Coupon:</label>
                <div className="flex gap-2">
                  <input
                    id="cart-coupon-input"
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="e.g. MEDBAZAR10"
                    aria-label="Enter promo code or coupon"
                    className="flex-1 px-3 py-2 rounded-lg border border-sand-300 text-xs font-mono uppercase bg-sand-50 focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-sand-200 hover:bg-sand-300 text-ink font-semibold text-xs rounded-lg transition-colors font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    {t('common:actions.apply', 'Apply')}
                  </button>
                </div>
                {appliedCoupon && (
                  <p className="text-[11px] text-status-success font-mono flex items-center gap-1 mt-2">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    <span>Coupon {appliedCoupon} active (₹{couponDiscount.toFixed(2)} off)</span>
                  </p>
                )}
              </form>

              {/* Price Calculations */}
              <div className="space-y-3 text-xs divide-y divide-sand-200 pt-1">
                <div className="flex justify-between text-ink-muted">
                  <span>{t('customer:cart.subtotal', 'Items Subtotal')}</span>
                  <span className="font-mono font-semibold text-ink">₹{subtotal.toFixed(2)}</span>
                </div>

                {finalDiscount > 0 && (
                  <div className="flex justify-between text-status-success pt-2 font-medium">
                    <span>{t('pharmacy:pos.discount', 'Discount Savings')}</span>
                    <span className="font-mono font-semibold">-₹{finalDiscount.toFixed(2)}</span>
                  </div>
                )}

                <div className="flex justify-between text-ink-muted pt-2">
                  <div>
                    <span>{t('customer:cart.deliveryFee', 'Delivery Fee')}</span>
                    {deliveryFee === 0 && (
                      <span className="text-[10px] text-status-success font-mono block">{t('customer:cart.freeDelivery', 'Free above ₹500')}</span>
                    )}
                  </div>
                  <span className="font-mono font-semibold text-ink">
                    {deliveryFee === 0 ? t('common:status.free', 'FREE') : `₹${deliveryFee.toFixed(2)}`}
                  </span>
                </div>

                <div className="flex justify-between items-baseline pt-3 text-sm">
                  <div>
                    <span className="font-bold text-ink">{t('customer:cart.total', 'Final Total')}</span>
                    <span className="text-[10px] text-ink-subtle font-mono block">{t('pharmacy:pos.taxGst', 'Inclusive of GST')}</span>
                  </div>
                  <span className="text-2xl font-extrabold text-pine-800 font-sans">
                    ₹{grandTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Checkout CTA */}
              <button
                type="button"
                onClick={() => navigate('/customer/checkout')}
                className="w-full bg-pine-700 hover:bg-pine-800 text-white font-semibold text-sm py-3 px-4 rounded-lg transition-colors duration-150 flex items-center justify-center gap-2 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <span>{t('customer:cart.proceedToCheckout', 'PROCEED TO CHECKOUT')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              {/* Trust Metadata */}
              <div className="text-[11px] text-ink-muted space-y-1.5 pt-2 border-t border-sand-200 font-sans">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-pine-700" />
                  <span>{t('customer:dashboard.genuineBadge', 'Licensed chemist branch packaging')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-pine-700" />
                  <span>{t('customer:dashboard.fastBadge', 'Doorstep delivery or zero-cost counter pickup')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
