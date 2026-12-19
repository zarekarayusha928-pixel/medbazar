import React, { useEffect, useState } from 'react';
import {
  Coins,
  ShieldCheck,
  Tag,
  Sparkles,
  Plus,
  Save,
  Clock,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import {
  AdminLoyaltyOverview,
  CampaignType,
  CouponDiscountType,
  loyaltyApi,
  LoyaltyRulesConfig,
} from '@/services/api/loyaltyApi';

export const AdminLoyaltyPage: React.FC = () => {
  const { showToast } = useToast();
  const [overview, setOverview] = useState<AdminLoyaltyOverview | null>(null);
  const [rulesForm, setRulesForm] = useState<Partial<LoyaltyRulesConfig>>({});
  const [savingRules, setSavingRules] = useState(false);
  const [loading, setLoading] = useState(true);

  const [showCouponModal, setShowCouponModal] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponTitle, setCouponTitle] = useState('');
  const [couponDesc, setCouponDesc] = useState('');
  const [couponType, setCouponType] = useState<CouponDiscountType>('PERCENTAGE');
  const [couponVal, setCouponVal] = useState(10);
  const [couponMaxDisc, setCouponMaxDisc] = useState(100);
  const [couponMinOrder, setCouponMinOrder] = useState(250);
  const [couponFirstOrder, setCouponFirstOrder] = useState(false);
  const [couponMaxUses, setCouponMaxUses] = useState(500);
  const [couponExpiryDays, setCouponExpiryDays] = useState(60);

  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [campName, setCampName] = useState('');
  const [campDesc, setCampDesc] = useState('');
  const [campType, setCampType] = useState<CampaignType>('SEASONAL_WELLNESS');
  const [campMult, setCampMult] = useState(1.5);
  const [campMinOrder, setCampMinOrder] = useState(300);
  const [campFirstOrder, setCampFirstOrder] = useState(false);
  const [campDays, setCampDays] = useState(30);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const data = await loyaltyApi.getAdminOverview();
      setOverview(data);
      setRulesForm(data.rules);
    } catch (err: any) {
      showToast('Admin Error', err?.message || 'Unable to load loyalty overview.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    try {
      const updated = await loyaltyApi.updateRules(rulesForm);
      setRulesForm(updated);
      showToast('Rules Saved', 'Loyalty & compliance rules updated.', 'success');
      await loadOverview();
    } catch (err: any) {
      showToast('Policy Rejected', err?.message || 'Failed to update rules.', 'error');
    } finally {
      setSavingRules(false);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const expiresAt = new Date(Date.now() + couponExpiryDays * 86_400_000).toISOString();
      await loyaltyApi.createCoupon({
        code: couponCode,
        title: couponTitle,
        description: couponDesc,
        discountType: couponType,
        discountValue: couponVal,
        maxDiscountAmount: couponType === 'PERCENTAGE' ? couponMaxDisc : couponVal,
        minOrderAmount: couponMinOrder,
        firstOrderOnly: couponFirstOrder,
        maxTotalRedemptions: couponMaxUses,
        expiresAt,
      });
      showToast('Coupon Created', `OTC coupon '${couponCode.toUpperCase()}' created.`, 'success');
      setShowCouponModal(false);
      setCouponCode('');
      setCouponTitle('');
      setCouponDesc('');
      await loadOverview();
    } catch (err: any) {
      showToast('Compliance / Validation Error', err?.message || 'Unable to create coupon.', 'error');
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const endsAt = new Date(Date.now() + campDays * 86_400_000).toISOString();
      await loyaltyApi.createCampaign({
        name: campName,
        description: campDesc,
        campaignType: campType,
        bonusMultiplier: campMult,
        minOrderAmount: campMinOrder,
        firstOrderOnly: campFirstOrder,
        endsAt,
      });
      showToast('Campaign Created', `Promotional campaign '${campName}' is active.`, 'success');
      setShowCampaignModal(false);
      setCampName('');
      setCampDesc('');
      await loadOverview();
    } catch (err: any) {
      showToast('Compliance / Validation Error', err?.message || 'Unable to create campaign.', 'error');
    }
  };

  const handleToggleCoupon = async (id: string, active: boolean) => {
    try {
      await loyaltyApi.updateCoupon(id, { active: !active });
      await loadOverview();
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to toggle coupon.', 'error');
    }
  };

  const handleToggleCampaign = async (id: string, active: boolean) => {
    try {
      await loyaltyApi.updateCampaign(id, { active: !active });
      await loadOverview();
    } catch (err: any) {
      showToast('Error', err?.message || 'Failed to toggle campaign.', 'error');
    }
  };

  return (
    <div className="space-y-5 font-sans text-ink">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-sand-300 pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink flex items-center gap-2">
            <Coins className="w-6 h-6 text-pine-700" />
            Loyalty Rules, Coupons & Compliance Controls
          </h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Configure reward limits, expiry windows, referral bonuses, OTC coupons, and pharmacy-compliant campaigns
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="px-3 py-1.5 rounded border border-sand-300 bg-surface hover:bg-sand-50 text-xs font-semibold"
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* Compliance Guardrail Alert */}
      <div className="bg-status-success-bg border border-status-success-border rounded-md p-3 text-xs text-emerald-950 flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-pine-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold block">Automated Compliance Lock Active</span>
          <span>
            {overview?.complianceNotice ||
              'Prescription medicines (Schedule H/H1) are permanently excluded from promotional discounts and reward point accrual.'}
          </span>
        </div>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-surface border border-sand-300 rounded-md p-3 shadow-sm">
          <span className="text-[11px] text-ink-muted block">Member Wallets</span>
          <span className="text-xl font-bold font-mono">{overview?.walletCount ?? 0}</span>
        </div>
        <div className="bg-surface border border-sand-300 rounded-md p-3 shadow-sm">
          <span className="text-[11px] text-ink-muted block">Total Available Points</span>
          <span className="text-xl font-bold font-mono text-pine-800">{overview?.totalAvailablePoints ?? 0}</span>
        </div>
        <div className="bg-surface border border-sand-300 rounded-md p-3 shadow-sm">
          <span className="text-[11px] text-ink-muted block">Total Points Earned</span>
          <span className="text-xl font-bold font-mono text-status-success">{overview?.totalEarned ?? 0}</span>
        </div>
        <div className="bg-surface border border-sand-300 rounded-md p-3 shadow-sm">
          <span className="text-[11px] text-ink-muted block">Redeemed / Expired</span>
          <span className="text-xl font-bold font-mono">
            {overview?.totalRedeemed ?? 0} / {overview?.totalExpired ?? 0}
          </span>
        </div>
      </div>

      {/* Reward Rules Configuration */}
      <form onSubmit={handleSaveRules} className="bg-surface border border-sand-300 rounded-md p-4 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-sand-200 pb-2">
          <h2 className="text-sm font-bold text-ink">Global Reward Program Rules</h2>
          <label className="inline-flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={Boolean(rulesForm.isEnabled)}
              onChange={(e) => setRulesForm({ ...rulesForm, isEnabled: e.target.checked })}
            />
            Program Enabled
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block text-ink-muted font-semibold mb-1">Points / INR 100 OTC</label>
            <input
              type="number"
              min={0}
              max={50}
              value={rulesForm.earnRatePer100Inr ?? 5}
              onChange={(e) => setRulesForm({ ...rulesForm, earnRatePer100Inr: Number(e.target.value) })}
              className="w-full p-2 border border-sand-300 rounded"
            />
          </div>
          <div>
            <label className="block text-ink-muted font-semibold mb-1">Max Points / Order</label>
            <input
              type="number"
              min={0}
              value={rulesForm.maxPointsPerOrder ?? 250}
              onChange={(e) => setRulesForm({ ...rulesForm, maxPointsPerOrder: Number(e.target.value) })}
              className="w-full p-2 border border-sand-300 rounded"
            />
          </div>
          <div>
            <label className="block text-ink-muted font-semibold mb-1">Points Expiry (Days)</label>
            <input
              type="number"
              min={1}
              value={rulesForm.pointsExpiryDays ?? 180}
              onChange={(e) => setRulesForm({ ...rulesForm, pointsExpiryDays: Number(e.target.value) })}
              className="w-full p-2 border border-sand-300 rounded"
            />
          </div>
          <div>
            <label className="block text-ink-muted font-semibold mb-1">Max Redemption %</label>
            <input
              type="number"
              min={0}
              max={50}
              value={rulesForm.maxRedemptionPercentOfOrder ?? 25}
              onChange={(e) =>
                setRulesForm({ ...rulesForm, maxRedemptionPercentOfOrder: Number(e.target.value) })
              }
              className="w-full p-2 border border-sand-300 rounded"
            />
          </div>
          <div>
            <label className="block text-ink-muted font-semibold mb-1">Min Redemption Points</label>
            <input
              type="number"
              min={0}
              value={rulesForm.minRedemptionPoints ?? 25}
              onChange={(e) => setRulesForm({ ...rulesForm, minRedemptionPoints: Number(e.target.value) })}
              className="w-full p-2 border border-sand-300 rounded"
            />
          </div>
          <div>
            <label className="block text-ink-muted font-semibold mb-1">Max Redeemable / Order</label>
            <input
              type="number"
              min={0}
              value={rulesForm.maxRedeemablePointsPerOrder ?? 500}
              onChange={(e) =>
                setRulesForm({ ...rulesForm, maxRedeemablePointsPerOrder: Number(e.target.value) })
              }
              className="w-full p-2 border border-sand-300 rounded"
            />
          </div>
          <div>
            <label className="block text-ink-muted font-semibold mb-1">Referral Bonus Points</label>
            <input
              type="number"
              min={0}
              value={rulesForm.referralBonusPoints ?? 50}
              onChange={(e) => setRulesForm({ ...rulesForm, referralBonusPoints: Number(e.target.value) })}
              className="w-full p-2 border border-sand-300 rounded"
            />
          </div>
          <div>
            <label className="block text-ink-muted font-semibold mb-1">Min Eligible Order (INR)</label>
            <input
              type="number"
              min={0}
              value={rulesForm.minEligibleOrderAmount ?? 100}
              onChange={(e) =>
                setRulesForm({ ...rulesForm, minEligibleOrderAmount: Number(e.target.value) })
              }
              className="w-full p-2 border border-sand-300 rounded"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-[11px] text-ink-muted flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            Rx exclusion policy locked: non-negotiable patient safety rule
          </span>
          <button
            type="submit"
            disabled={savingRules}
            className="px-3.5 py-1.5 rounded bg-pine-700 hover:bg-pine-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            {savingRules ? 'Saving...' : 'Save Rules'}
          </button>
        </div>
      </form>

      {/* Coupons & Campaigns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Coupons */}
        <div className="bg-surface border border-sand-300 rounded-md p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-pine-700" />
              OTC Coupons ({overview?.coupons.length ?? 0})
            </h2>
            <button
              type="button"
              onClick={() => setShowCouponModal(true)}
              className="px-2.5 py-1 rounded bg-pine-700 hover:bg-pine-800 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              New Coupon
            </button>
          </div>
          <div className="space-y-2 text-xs">
            {(overview?.coupons || []).map((c) => (
              <div key={c.id} className="p-2.5 rounded border border-sand-200 bg-sand-50/50 flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-pine-800">{c.code}</span>
                    <Badge variant={c.active ? 'success' : 'neutral'} size="sm">
                      {c.active ? 'Active' : 'Paused'}
                    </Badge>
                    {c.firstOrderOnly && <Badge variant="info" size="sm">First Order</Badge>}
                  </div>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    {c.discountType === 'PERCENTAGE' ? `${c.discountValue}%` : `INR ${c.discountValue}`} off (Min INR {c.minOrderAmount}) · Uses: {c.currentRedemptions}/{c.maxTotalRedemptions ?? '∞'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleCoupon(c.id, c.active)}
                  className="px-2 py-1 rounded border border-sand-300 bg-surface text-[11px] font-semibold"
                >
                  {c.active ? 'Pause' : 'Activate'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Campaigns */}
        <div className="bg-surface border border-sand-300 rounded-md p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-pine-700" />
              Promotional Campaigns ({overview?.campaigns.length ?? 0})
            </h2>
            <button
              type="button"
              onClick={() => setShowCampaignModal(true)}
              className="px-2.5 py-1 rounded bg-pine-700 hover:bg-pine-800 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              New Campaign
            </button>
          </div>
          <div className="space-y-2 text-xs">
            {(overview?.campaigns || []).map((camp) => (
              <div key={camp.id} className="p-2.5 rounded border border-sand-200 bg-sand-50/50 flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink">{camp.name}</span>
                    <Badge variant={camp.active ? 'success' : 'neutral'} size="sm">
                      {camp.active ? 'Active' : 'Paused'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    {camp.bonusMultiplier}x OTC points · Min INR {camp.minOrderAmount}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleCampaign(camp.id, camp.active)}
                  className="px-2 py-1 rounded border border-sand-300 bg-surface text-[11px] font-semibold"
                >
                  {camp.active ? 'Pause' : 'Activate'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Create Coupon Modal */}
      {showCouponModal && (
        <Modal
          isOpen={true}
          onClose={() => setShowCouponModal(false)}
          title="Create Compliant OTC Coupon"
          size="sm"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <button
                type="button"
                onClick={() => setShowCouponModal(false)}
                className="px-3 py-1.5 rounded border border-sand-300 text-xs bg-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="create-coupon-form"
                className="px-3 py-1.5 rounded bg-pine-700 text-white text-xs font-semibold"
              >
                Create Coupon
              </button>
            </div>
          }
        >
          <form id="create-coupon-form" onSubmit={handleCreateCoupon} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Coupon Code</label>
              <input
                type="text"
                required
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="VITAMIN15"
                className="w-full p-2 border border-sand-300 rounded font-mono uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Title</label>
              <input
                type="text"
                required
                value={couponTitle}
                onChange={(e) => setCouponTitle(e.target.value)}
                placeholder="15% Off OTC Supplements"
                className="w-full p-2 border border-sand-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Description</label>
              <input
                type="text"
                required
                value={couponDesc}
                onChange={(e) => setCouponDesc(e.target.value)}
                placeholder="Valid only on non-prescription wellness items"
                className="w-full p-2 border border-sand-300 rounded"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold mb-1">Type</label>
                <select
                  value={couponType}
                  onChange={(e) => setCouponType(e.target.value as CouponDiscountType)}
                  className="w-full p-2 border border-sand-300 rounded bg-surface"
                >
                  <option value="PERCENTAGE">Percentage (max 40%)</option>
                  <option value="FLAT">Flat INR</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Value</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={couponVal}
                  onChange={(e) => setCouponVal(Number(e.target.value))}
                  className="w-full p-2 border border-sand-300 rounded"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Min OTC Order (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={couponMinOrder}
                  onChange={(e) => setCouponMinOrder(Number(e.target.value))}
                  className="w-full p-2 border border-sand-300 rounded"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Valid Days</label>
                <input
                  type="number"
                  min={1}
                  value={couponExpiryDays}
                  onChange={(e) => setCouponExpiryDays(Number(e.target.value))}
                  className="w-full p-2 border border-sand-300 rounded"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={couponFirstOrder}
                onChange={(e) => setCouponFirstOrder(e.target.checked)}
              />
              First-Order Only Offer
            </label>
          </form>
        </Modal>
      )}

      {/* Create Campaign Modal */}
      {showCampaignModal && (
        <Modal
          isOpen={true}
          onClose={() => setShowCampaignModal(false)}
          title="Create OTC Wellness Campaign"
          size="sm"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <button
                type="button"
                onClick={() => setShowCampaignModal(false)}
                className="px-3 py-1.5 rounded border border-sand-300 text-xs bg-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="create-campaign-form"
                className="px-3 py-1.5 rounded bg-pine-700 text-white text-xs font-semibold"
              >
                Create Campaign
              </button>
            </div>
          }
        >
          <form id="create-campaign-form" onSubmit={handleCreateCampaign} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Campaign Name</label>
              <input
                type="text"
                required
                value={campName}
                onChange={(e) => setCampName(e.target.value)}
                placeholder="Monsoon Hydration & Wellness"
                className="w-full p-2 border border-sand-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Description</label>
              <input
                type="text"
                required
                value={campDesc}
                onChange={(e) => setCampDesc(e.target.value)}
                placeholder="Bonus points on OTC wellness items only"
                className="w-full p-2 border border-sand-300 rounded"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold mb-1">Campaign Type</label>
                <select
                  value={campType}
                  onChange={(e) => setCampType(e.target.value as CampaignType)}
                  className="w-full p-2 border border-sand-300 rounded bg-surface"
                >
                  <option value="SEASONAL_WELLNESS">Seasonal Wellness</option>
                  <option value="FIRST_ORDER_WELCOME">First Order Welcome</option>
                  <option value="BONUS_POINTS_OTC">Bonus Points (OTC)</option>
                  <option value="REFERRAL_PROGRAM">Referral Program</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Points Multiplier (1-3x)</label>
                <input
                  type="number"
                  step="0.25"
                  min={1}
                  max={3}
                  value={campMult}
                  onChange={(e) => setCampMult(Number(e.target.value))}
                  className="w-full p-2 border border-sand-300 rounded"
                />
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
