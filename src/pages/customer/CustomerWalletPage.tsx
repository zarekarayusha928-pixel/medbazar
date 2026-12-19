import React, { useEffect, useState } from 'react';
import {
  Gift,
  Coins,
  TrendingUp,
  Clock,
  ShieldCheck,
  Copy,
  Tag,
  CheckCircle2,
  History,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { useToast } from '@/components/ui/Toast';
import {
  loyaltyApi,
  LoyaltyCouponRecord,
  LoyaltyTransactionType,
  LoyaltyWalletSummary,
  PromotionalCampaignRecord,
} from '@/services/api/loyaltyApi';

function txBadge(type: LoyaltyTransactionType) {
  switch (type) {
    case 'EARN':
      return <Badge variant="success" size="sm">Earned</Badge>;
    case 'REFERRAL_BONUS':
      return <Badge variant="brand" size="sm">Referral Bonus</Badge>;
    case 'REDEEM':
      return <Badge variant="info" size="sm">Redeemed</Badge>;
    case 'REFUND_RESTORE':
      return <Badge variant="success" size="sm">Restored</Badge>;
    case 'REVERSAL':
      return <Badge variant="warning" size="sm">Reversed</Badge>;
    case 'EXPIRE':
      return <Badge variant="danger" size="sm">Expired</Badge>;
  }
}

export const CustomerWalletPage: React.FC = () => {
  const { showToast } = useToast();
  const [wallet, setWallet] = useState<LoyaltyWalletSummary | null>(null);
  const [coupons, setCoupons] = useState<LoyaltyCouponRecord[]>([]);
  const [campaigns, setCampaigns] = useState<PromotionalCampaignRecord[]>([]);
  const [referralInput, setReferralInput] = useState('');
  const [claimingReferral, setClaimingReferral] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadWalletData = async () => {
    setLoading(true);
    try {
      const [walletRes, offersRes] = await Promise.all([
        loyaltyApi.getMyWallet(),
        loyaltyApi.getAvailableOffers(),
      ]);
      setWallet(walletRes);
      setCoupons(offersRes.coupons);
      setCampaigns(offersRes.campaigns);
    } catch (err: any) {
      showToast('Wallet Load Error', err?.message || 'Unable to load rewards wallet.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWalletData();
  }, []);

  const handleCopy = (value: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    showToast('Copied', `${label} '${value}' copied to clipboard.`, 'success');
  };

  const handleClaimReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!referralInput.trim()) return;
    setClaimingReferral(true);
    try {
      await loyaltyApi.applyReferralCode(referralInput.trim());
      showToast(
        'Referral Applied',
        'Referral bonus will unlock when your first qualifying OTC order completes.',
        'success'
      );
      setReferralInput('');
      await loadWalletData();
    } catch (err: any) {
      showToast('Referral Rejected', err?.message || 'Unable to apply referral code.', 'error');
    } finally {
      setClaimingReferral(false);
    }
  };

  return (
    <div className="space-y-6 font-sans text-ink">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/customer' },
          { label: 'Loyalty & Wallet' },
        ]}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-sand-300 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink flex items-center gap-2">
            <Coins className="w-6 h-6 text-pine-700" />
            Med Bazar Wellness Wallet & Rewards
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Track reward points, expiry dates, OTC coupons, referral rewards, and full transaction ledger
          </p>
        </div>
        <button
          type="button"
          onClick={loadWalletData}
          disabled={loading}
          className="px-3 py-1.5 rounded border border-sand-300 bg-surface hover:bg-sand-50 text-xs font-semibold text-ink self-start"
        >
          {loading ? 'Refreshing...' : 'Refresh Wallet'}
        </button>
      </div>

      {/* Compliance Notice */}
      <div className="bg-status-success-bg border border-status-success-border rounded-md p-3.5 text-xs text-emerald-950 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-pine-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold block">Pharmacy Compliance & Patient Safety</span>
          <span className="text-emerald-900">
            {wallet?.complianceNotice ||
              'Reward points and promotional coupons apply strictly to eligible OTC health & wellness items and never incentivize prescription medicines.'}
          </span>
        </div>
      </div>

      {/* Wallet Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-surface border border-sand-300 rounded-md p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-ink-muted font-medium">
            <span>Available Points</span>
            <Coins className="w-4 h-4 text-pine-700" />
          </div>
          <p className="text-2xl font-bold font-mono text-pine-800 mt-1">
            {wallet?.availablePoints ?? 0}
          </p>
          <p className="text-[11px] text-ink-muted mt-0.5">
            Worth INR {(wallet?.availableValueInr ?? 0).toFixed(2)} on OTC orders
          </p>
        </div>

        <div className="bg-surface border border-sand-300 rounded-md p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-ink-muted font-medium">
            <span>Points Earned</span>
            <TrendingUp className="w-4 h-4 text-status-success" />
          </div>
          <p className="text-2xl font-bold font-mono text-ink mt-1">
            {wallet?.pointsEarned ?? 0}
          </p>
          <p className="text-[11px] text-ink-muted mt-0.5">
            Rate: {wallet?.rules.earnRatePer100Inr ?? 5} pts / INR 100 OTC
          </p>
        </div>

        <div className="bg-surface border border-sand-300 rounded-md p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-ink-muted font-medium">
            <span>Points Redeemed</span>
            <CheckCircle2 className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-ink mt-1">
            {wallet?.pointsRedeemed ?? 0}
          </p>
          <p className="text-[11px] text-ink-muted mt-0.5">
            Up to {wallet?.rules.maxRedemptionPercentOfOrder ?? 25}% of OTC order
          </p>
        </div>

        <div className="bg-surface border border-sand-300 rounded-md p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-ink-muted font-medium">
            <span>Expired Points</span>
            <Clock className="w-4 h-4 text-status-warning" />
          </div>
          <p className="text-2xl font-bold font-mono text-ink mt-1">
            {wallet?.expiredPoints ?? 0}
          </p>
          <p className="text-[11px] text-ink-muted mt-0.5">
            {(wallet?.expiringSoonPoints ?? 0) > 0
              ? `${wallet?.expiringSoonPoints} expiring within 14d`
              : `${wallet?.rules.pointsExpiryDays ?? 180}-day point validity`}
          </p>
        </div>
      </div>

      {/* Referral & Offers Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Referral Section */}
        <div className="bg-surface border border-sand-300 rounded-md p-4 shadow-sm space-y-4">
          <div>
            <h2 className="text-sm font-bold text-ink flex items-center gap-1.5">
              <Gift className="w-4 h-4 text-pine-700" />
              Referral Rewards
            </h2>
            <p className="text-[11px] text-ink-muted mt-0.5">
              Earn {wallet?.rules.referralBonusPoints ?? 50} wellness points when a new friend completes their first qualifying OTC purchase.
            </p>
          </div>

          <div className="p-3 rounded bg-sand-50 border border-sand-200 flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] uppercase font-mono text-ink-muted block">
                Your Referral Code
              </span>
              <span className="font-mono font-bold text-sm text-pine-800">
                {wallet?.referralCode || '—'}
              </span>
            </div>
            {wallet?.referralCode && (
              <button
                type="button"
                onClick={() => handleCopy(wallet.referralCode, 'Referral code')}
                className="px-2.5 py-1 rounded border border-sand-300 bg-surface hover:bg-sand-100 text-xs font-semibold inline-flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                Copy
              </button>
            )}
          </div>

          {!wallet?.referredByUserId && (
            <form onSubmit={handleClaimReferral} className="space-y-2">
              <label className="block text-[11px] font-semibold text-ink-muted">
                Have a referral code? Claim before first order
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={referralInput}
                  onChange={(e) => setReferralInput(e.target.value)}
                  placeholder="MB-XXXXXX-XXXX"
                  className="flex-1 px-2.5 py-1.5 rounded border border-sand-300 text-xs font-mono uppercase bg-surface"
                />
                <button
                  type="submit"
                  disabled={claimingReferral || !referralInput.trim()}
                  className="px-3 py-1.5 rounded bg-pine-700 hover:bg-pine-800 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {claimingReferral ? 'Applying...' : 'Claim'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Coupons & Campaigns */}
        <div className="lg:col-span-2 bg-surface border border-sand-300 rounded-md p-4 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-ink flex items-center gap-1.5">
            <Tag className="w-4 h-4 text-pine-700" />
            Available OTC Coupons & Campaigns
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {coupons.map((cpn) => (
              <div
                key={cpn.id}
                className="p-3 rounded border border-sand-200 bg-sand-50/60 flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-xs text-pine-800 bg-surface px-2 py-0.5 rounded border border-pine-200">
                      {cpn.code}
                    </span>
                    {cpn.firstOrderOnly && (
                      <Badge variant="info" size="sm">First Order</Badge>
                    )}
                  </div>
                  <p className="font-semibold text-xs text-ink mt-1.5">{cpn.title}</p>
                  <p className="text-[11px] text-ink-muted mt-0.5">{cpn.description}</p>
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-ink-muted pt-1.5 border-t border-sand-200">
                  <span>Min OTC: INR {cpn.minOrderAmount}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(cpn.code, 'Coupon')}
                    className="text-pine-700 font-semibold hover:underline"
                  >
                    Copy Code
                  </button>
                </div>
              </div>
            ))}
          </div>

          {campaigns.length > 0 && (
            <div className="pt-2 border-t border-sand-200 space-y-1.5">
              <span className="text-[10px] font-mono uppercase text-ink-muted font-semibold block">
                Active Wellness Campaigns
              </span>
              {campaigns.map((camp) => (
                <div
                  key={camp.id}
                  className="text-xs flex items-center justify-between bg-sand-50 px-3 py-2 rounded border border-sand-200"
                >
                  <div>
                    <span className="font-semibold text-ink">{camp.name}</span>
                    <span className="text-[11px] text-ink-muted block">{camp.description}</span>
                  </div>
                  <Badge variant="brand" size="sm">{camp.bonusMultiplier}x Points</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Transaction History Ledger */}
      <div className="bg-surface border border-sand-300 rounded-md overflow-hidden shadow-sm">
        <div className="px-4 py-3 border-b border-sand-200 bg-sand-50/70 flex items-center gap-2">
          <History className="w-4 h-4 text-pine-700" />
          <h2 className="text-sm font-bold text-ink">Points Transaction Ledger</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-sand-200 text-[10px] font-mono uppercase tracking-wider text-ink-muted bg-sand-50/80">
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3">Expiry</th>
                <th className="py-2.5 px-3 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-200">
              {!wallet || wallet.transactions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-ink-muted">
                    No reward transactions yet. Earn points automatically on eligible OTC wellness orders.
                  </td>
                </tr>
              ) : (
                wallet.transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-sand-50/50">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-ink-muted">
                      {new Date(tx.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-3">{txBadge(tx.type)}</td>
                    <td className="py-2.5 px-3 text-ink">{tx.description}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-ink-muted">
                      {tx.expiresAt
                        ? tx.expired
                          ? 'Expired'
                          : new Date(tx.expiresAt).toLocaleDateString()
                        : '—'}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-bold ${
                        tx.points >= 0 ? 'text-status-success' : 'text-ink-muted'
                      }`}
                    >
                      {tx.points >= 0 ? `+${tx.points}` : tx.points}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
