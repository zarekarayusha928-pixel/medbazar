import React, { useState, useEffect } from 'react';
import {
  Settings,
  Save,
  ShieldCheck,
  Percent,
  Truck,
  FileCheck,
  Bell,
  RefreshCw,
  Lock,
  Globe,
  Sliders,
  Bot,
  Activity,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles
} from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { useTranslation } from 'react-i18next';
import { adminService } from '@/services/api/adminService';
import { aiApi, AiConfigData, AiStatsData } from '@/services/api/aiApi';
import {
  notificationApi,
  NotificationStats,
  NotificationAuditLog,
  NotificationStatusResponse,
} from '@/services/api/notificationApi';
import { PlatformSettings } from '@/types';

export const AdminSettingsPage: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'general' | 'commercial' | 'compliance' | 'notifications' | 'ai'>('general');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);

  // AI Assistant administration state
  const [aiConfig, setAiConfig] = useState<AiConfigData | null>(null);
  const [aiStats, setAiStats] = useState<AiStatsData | null>(null);
  const [savingAi, setSavingAi] = useState(false);

  // Notification administration state
  const [notifStats, setNotifStats] = useState<NotificationStats | null>(null);
  const [notifChannels, setNotifChannels] = useState<NotificationStatusResponse | null>(null);
  const [notifLogs, setNotifLogs] = useState<NotificationAuditLog[]>([]);
  const [testingDispatch, setTestingDispatch] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setLoading(true);
        const [data, aiCfg, stats, nChannels, nStats, nLogs] = await Promise.all([
          adminService.getPlatformSettings(),
          aiApi.getConfig().catch(() => null),
          aiApi.getStats().catch(() => null),
          notificationApi.getChannelsStatus().catch(() => null),
          notificationApi.getAdminStats().catch(() => null),
          notificationApi.getAdminLogs().catch(() => []),
        ]);
        setSettings(data);
        if (aiCfg) setAiConfig(aiCfg);
        if (stats) setAiStats(stats);
        if (nChannels) setNotifChannels(nChannels);
        if (nStats) setNotifStats(nStats);
        if (nLogs) setNotifLogs(nLogs);
      } catch {
        showToast('Error', 'Failed to retrieve platform settings', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleTriggerTest = async (event: string) => {
    try {
      setTestingDispatch(true);
      await notificationApi.dispatchTestNotification({
        event,
        variables: {
          orderId: 'MB-TEST-' + Math.floor(1000 + Math.random() * 9000),
          customerName: 'Demo Customer',
          pharmacyName: 'Shivajinagar Central Dispensary',
          amount: '499',
          trackingUrl: '/customer/orders/test-1',
        },
      });
      showToast('Notification Dispatched', `Queued multi-channel delivery for ${event}.`, 'success');
      const [updatedStats, updatedLogs, updatedChannels] = await Promise.all([
        notificationApi.getAdminStats().catch(() => null),
        notificationApi.getAdminLogs().catch(() => []),
        notificationApi.getChannelsStatus().catch(() => null),
      ]);
      if (updatedStats) setNotifStats(updatedStats);
      if (updatedLogs) setNotifLogs(updatedLogs);
      if (updatedChannels) setNotifChannels(updatedChannels);
    } catch {
      showToast('Error', 'Failed to dispatch test notification.', 'error');
    } finally {
      setTestingDispatch(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      setSaving(true);
      await adminService.updatePlatformSettings(settings);
      showToast('Settings Saved', 'Platform system configuration updated successfully.', 'success');
    } catch {
      showToast('Save Failed', 'Unable to persist configuration parameters', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAiConfig = async () => {
    if (!aiConfig) return;
    try {
      setSavingAi(true);
      await aiApi.updateConfig(aiConfig);
      showToast('AI Settings Saved', 'Chatbot parameters and welcome messages updated.', 'success');
      const updatedStats = await aiApi.getStats().catch(() => null);
      if (updatedStats) setAiStats(updatedStats);
    } catch {
      showToast('Error', 'Failed to update AI Assistant configuration', 'error');
    } finally {
      setSavingAi(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="py-20 text-center">
        <RefreshCw className="w-8 h-8 text-brand-600 animate-spin mx-auto mb-2" />
        <p className="text-xs text-gray-500">Loading platform configuration parameters...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1 rounded bg-brand-50 text-brand-700 border border-brand-200/60 text-xs font-mono font-semibold">
              CORE CONTROLS
            </span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">{t('admin:settings.title', 'Platform Settings & Parameters')}</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {t('admin:settings.subtitle', 'Configure system parameters, take-rate commissions, regulatory compliance, and notification gateways')}
          </p>
        </div>

        <Button
          onClick={handleSave}
          isLoading={saving}
          leftIcon={<Save className="w-3.5 h-3.5" />}
        >
          {t('admin:settings.saveBtn', 'Save All Changes')}
        </Button>
      </div>

      {/* Tabs */}
      <Tabs
        variant="pills"
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as any)}
        tabs={[
          { id: 'general', label: 'General & Marketplace', icon: <Globe className="w-4 h-4" /> },
          { id: 'commercial', label: 'Commissions & Payouts', icon: <Percent className="w-4 h-4" /> },
          { id: 'compliance', label: 'Regulatory & Compliance', icon: <ShieldCheck className="w-4 h-4" /> },
          { id: 'notifications', label: 'Alerts & Communications', icon: <Bell className="w-4 h-4" /> },
          { id: 'ai', label: 'AI Pharmacy Assistant', icon: <Bot className="w-4 h-4" /> },
        ]}
      />

      <form onSubmit={handleSave} className="space-y-6">
        {/* Tab 1: General & Marketplace */}
        {activeTab === 'general' && (
          <Card>
            <CardHeader className="bg-gray-50/70 py-3.5 px-5">
              <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                General System Parameters
              </h2>
            </CardHeader>
            <CardBody className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Platform Marketplace Brand Name"
                  value={settings.platformName}
                  onChange={(e) => setSettings({ ...settings, platformName: e.target.value })}
                  helperText="Displayed across consumer app, pharmacy receipts, and dispatch labels"
                />

                <Input
                  label="Default System Currency"
                  value={settings.defaultCurrency}
                  onChange={(e) => setSettings({ ...settings, defaultCurrency: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Platform Support Email"
                  type="email"
                  value={settings.supportEmail}
                  onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                  helperText="Recipient for regulatory inquiries and consumer escalations"
                />

                <Input
                  label="Platform Helpline Phone"
                  value={settings.supportPhone}
                  onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="System Timezone"
                  value={settings.timezone}
                  onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                />

                <div className="flex flex-col justify-center">
                  <label className="text-xs font-semibold text-gray-700 mb-1">
                    System Maintenance Mode
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer mt-1">
                    <input
                      type="checkbox"
                      checked={settings.maintenanceMode}
                      onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
                      className="rounded border-gray-300 text-brand-600 focus:ring-brand-500 w-4 h-4"
                    />
                    <span className="text-xs text-gray-800">
                      Temporarily pause public marketplace transactions for scheduled maintenance
                    </span>
                  </label>
                </div>
              </div>
            </CardBody>
          </Card>
        )}

        {/* Tab 2: Commissions & Payouts */}
        {activeTab === 'commercial' && (
          <Card>
            <CardHeader className="bg-gray-50/70 py-3.5 px-5">
              <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                Commercial Rules & Automated Payout Policies
              </h2>
            </CardHeader>
            <CardBody className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Platform Take-Rate Commission (%)"
                  type="number"
                  step="0.1"
                  value={settings.commissionRate}
                  onChange={(e) => setSettings({ ...settings, commissionRate: parseFloat(e.target.value) || 0 })}
                  helperText="Default transaction fee deducted from retail partner gross sales"
                />

                <Input
                  label="Base Customer Delivery Fee (₹)"
                  type="number"
                  value={settings.deliveryFeeBase}
                  onChange={(e) => setSettings({ ...settings, deliveryFeeBase: parseFloat(e.target.value) || 0 })}
                  helperText="Applied when order is below free delivery threshold"
                />

                <Input
                  label="Minimum Order Value (₹)"
                  type="number"
                  value={settings.minimumOrderValue}
                  onChange={(e) => setSettings({ ...settings, minimumOrderValue: parseFloat(e.target.value) || 0 })}
                  helperText="Minimum cart subtotal allowed for home delivery"
                />
              </div>

              <div className="border-t border-gray-100 pt-4">
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Automated Settlement & Payout Frequency
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'WEEKLY', title: 'Weekly Cycle', desc: 'Settles every Monday 02:00 AM' },
                    { id: 'BIWEEKLY', title: 'Bi-Weekly Cycle', desc: 'Settles on 1st & 16th of each month' },
                    { id: 'MONTHLY', title: 'Monthly Cycle', desc: 'Settles on 1st calendar day' },
                  ].map((cycle) => (
                    <label
                      key={cycle.id}
                      className={`border rounded-xl p-3.5 cursor-pointer transition-colors flex items-start gap-3 ${
                        settings.payoutCycle === cycle.id
                          ? 'border-brand-600 bg-brand-50/40 text-gray-900'
                          : 'border-gray-200 hover:border-gray-300 text-gray-600'
                      }`}
                    >
                      <input
                        type="radio"
                        name="payoutCycle"
                        value={cycle.id}
                        checked={settings.payoutCycle === cycle.id}
                        onChange={() => setSettings({ ...settings, payoutCycle: cycle.id as any })}
                        className="text-brand-600 focus:ring-brand-500 mt-0.5"
                      />
                      <div>
                        <div className="text-xs font-bold text-gray-900">{cycle.title}</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">{cycle.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </CardBody>
          </Card>
        )}

        {/* Tab 3: Regulatory & Compliance */}
        {activeTab === 'compliance' && (
          <Card>
            <CardHeader className="bg-gray-50/70 py-3.5 px-5">
              <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                Drug Regulatory Authority & Statutory Controls
              </h2>
            </CardHeader>
            <CardBody className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Central Drug Standard Authority Registration ID"
                  value={settings.drugRegulatoryAuthorityId}
                  onChange={(e) => setSettings({ ...settings, drugRegulatoryAuthorityId: e.target.value })}
                  helperText="Platform intermediary regulatory certificate code (CDSCO)"
                />

                <Input
                  label="Prescription & Dispensing Audit Retention (Years)"
                  type="number"
                  value={settings.rxRecordRetentionYears}
                  onChange={(e) => setSettings({ ...settings, rxRecordRetentionYears: parseInt(e.target.value) || 5 })}
                  helperText="Statutory requirement under Drugs and Cosmetics Act"
                />
              </div>

              <div className="border-t border-gray-100 pt-4 space-y-3.5">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.requireDigitalRxVerification}
                    onChange={(e) => setSettings({ ...settings, requireDigitalRxVerification: e.target.checked })}
                    className="rounded border-gray-300 text-brand-600 focus:ring-brand-500 w-4 h-4 mt-0.5"
                  />
                  <div>
                    <span className="text-xs font-semibold text-gray-900">
                      Enforce Mandatory Registered Pharmacist Verification for Schedule H / X Drugs
                    </span>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Prevents order packing and payment collection until a pharmacist reviews the uploaded Rx.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.require2FAForOwners}
                    onChange={(e) => setSettings({ ...settings, require2FAForOwners: e.target.checked })}
                    className="rounded border-gray-300 text-brand-600 focus:ring-brand-500 w-4 h-4 mt-0.5"
                  />
                  <div>
                    <span className="text-xs font-semibold text-gray-900">
                      Enforce Two-Factor Authentication (2FA) for Pharmacy Owners & Branch Managers
                    </span>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Requires OTP verification on all pharmacy business profile modifications and bank payout changes.
                    </p>
                  </div>
                </label>
              </div>
            </CardBody>
          </Card>
        )}

        {/* Tab 4: Notifications & Multi-Channel Communications Engine */}
        {activeTab === 'notifications' && (
          <div className="space-y-6">
            {/* Telemetry Metrics Header */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Total Notifications</span>
                  <Bell className="w-4 h-4 text-brand-600" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-gray-900">{notifStats?.total ?? 0}</span>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">Enqueued across all channels</p>
              </div>

              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Delivered / Sent</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-emerald-600">{notifStats?.delivered ?? 0}</span>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">Successfully dispatched</p>
              </div>

              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Pending in Queue</span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-amber-600">{notifStats?.pending ?? 0}</span>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">Awaiting retry / worker poll</p>
              </div>

              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Failed Dispatches</span>
                  <AlertCircle className="w-4 h-4 text-red-600" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-red-600">{notifStats?.failed ?? 0}</span>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">Exceeded max retries</p>
              </div>

              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Setup Pending</span>
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-blue-600">{notifStats?.providerNotConfigured ?? 0}</span>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">Awaiting provider credentials</p>
              </div>
            </div>

            {/* Provider Integrations Status Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* In-App */}
              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-900">In-App Notifications</span>
                  <Badge variant="success" size="sm">ACTIVE</Badge>
                </div>
                <p className="text-[11px] text-gray-500">Internal navigation bell alerts & toast triggers.</p>
                <div className="pt-2 text-[10px] text-emerald-700 font-mono">100% Operational</div>
              </div>

              {/* WhatsApp */}
              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-900">Official WhatsApp API</span>
                  <Badge variant={notifChannels?.whatsapp.enabled ? 'success' : 'neutral'} size="sm">
                    {notifChannels?.whatsapp.status ?? 'UNCONFIGURED'}
                  </Badge>
                </div>
                <p className="text-[11px] text-gray-500">
                  {notifChannels?.whatsapp.description || 'Meta WhatsApp Cloud API integration'}
                </p>
                <div className="pt-2 text-[10px] text-gray-400 font-mono">
                  {notifChannels?.whatsapp.enabled ? 'Live Cloud API' : 'WHATSAPP_API_KEY required in .env'}
                </div>
              </div>

              {/* SMS Gateway */}
              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-900">SMS Gateway</span>
                  <Badge variant={notifChannels?.sms.enabled ? 'success' : 'neutral'} size="sm">
                    {notifChannels?.sms.status ?? 'UNCONFIGURED'}
                  </Badge>
                </div>
                <p className="text-[11px] text-gray-500">
                  {notifChannels?.sms.description || 'Twilio / Fast2SMS gateway routing'}
                </p>
                <div className="pt-2 text-[10px] text-gray-400 font-mono">
                  {notifChannels?.sms.enabled ? 'Live SMS Provider' : 'SMS_API_KEY or TWILIO credentials in .env'}
                </div>
              </div>

              {/* Email */}
              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-900">Email (SMTP)</span>
                  <Badge variant={notifChannels?.email.enabled ? 'success' : 'neutral'} size="sm">
                    {notifChannels?.email.status ?? 'UNCONFIGURED'}
                  </Badge>
                </div>
                <p className="text-[11px] text-gray-500">
                  {notifChannels?.email.description || 'Automated GST tax receipts & order emails'}
                </p>
                <div className="pt-2 text-[10px] text-gray-400 font-mono">
                  {notifChannels?.email.enabled ? 'Live SMTP Transport' : 'SMTP_HOST/USER/PASS in .env'}
                </div>
              </div>
            </div>

            {/* Test Notification Triggers */}
            <Card>
              <CardHeader className="bg-gray-50/70 py-3.5 px-5 flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                    Notification Test Simulator
                  </h2>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Trigger test events to verify template rendering across English, Hindi, and Marathi channels.
                  </p>
                </div>
              </CardHeader>
              <CardBody className="p-5 flex flex-wrap items-center gap-3">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={testingDispatch}
                  onClick={() => handleTriggerTest('ORDER_PLACED')}
                >
                  Test Order Placed
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={testingDispatch}
                  onClick={() => handleTriggerTest('PRESCRIPTION_APPROVED')}
                >
                  Test Rx Approved
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={testingDispatch}
                  onClick={() => handleTriggerTest('DELIVERY_COMPLETED')}
                >
                  Test Delivery Completed
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={testingDispatch}
                  onClick={() => handleTriggerTest('ACCOUNT_ALERT')}
                >
                  Test Account Alert
                </Button>
              </CardBody>
            </Card>

            {/* Notification Delivery & Audit Logs */}
            <Card>
              <CardHeader className="bg-gray-50/70 py-3.5 px-5">
                <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                  Live Dispatch Audit Trail ({notifLogs.length} events logged)
                </h2>
              </CardHeader>
              <CardBody className="p-0 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 text-[11px] uppercase font-mono">
                    <tr>
                      <th className="py-2.5 px-4">Timestamp</th>
                      <th className="py-2.5 px-4">Event</th>
                      <th className="py-2.5 px-4">Channel</th>
                      <th className="py-2.5 px-4">Recipient</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Retries</th>
                      <th className="py-2.5 px-4">Message / Error Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {notifLogs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-8 text-gray-400 text-xs">
                          No notification events logged yet. Trigger a test event or place an order to see live dispatches.
                        </td>
                      </tr>
                    ) : (
                      notifLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-gray-50/50">
                          <td className="py-2.5 px-4 font-mono text-[11px] text-gray-500">
                            {new Date(log.createdAt).toLocaleTimeString()}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-gray-900">{log.event}</td>
                          <td className="py-2.5 px-4">
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-gray-100 text-gray-700">
                              {log.channel}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-gray-600">{log.recipient}</td>
                          <td className="py-2.5 px-4">
                            <Badge
                              size="sm"
                              variant={
                                log.status === 'DELIVERED' || log.status === 'SENT'
                                  ? 'success'
                                  : log.status === 'PENDING'
                                  ? 'warning'
                                  : log.status === 'PROVIDER_NOT_CONFIGURED'
                                  ? 'neutral'
                                  : 'danger'
                              }
                            >
                              {log.status}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-4 text-center font-mono text-gray-600">{log.retries}</td>
                          <td className="py-2.5 px-4 text-gray-500 text-[11px] max-w-xs truncate" title={log.lastError || log.content}>
                            {log.lastError || log.content}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </CardBody>
            </Card>
          </div>
        )}

        {/* Tab 5: AI Pharmacy Assistant */}
        {activeTab === 'ai' && aiConfig && (
          <div className="space-y-6">
            {/* Status & Telemetry Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Engine Status</span>
                  <Activity className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${aiConfig.enabled ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                  <span className="text-sm font-bold text-gray-900">
                    {aiConfig.enabled ? 'ACTIVE & ONLINE' : 'ADMIN DISABLED'}
                  </span>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">Model: {aiConfig.model}</p>
              </div>

              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Total Conversions</span>
                  <Bot className="w-4 h-4 text-brand-600" />
                </div>
                <div className="text-xl font-bold text-gray-900 mt-2">
                  {aiStats?.totalRequests ?? 0}
                </div>
                <p className="text-[10px] text-gray-400 mt-1">
                  Success: {aiStats?.successfulRequests ?? 0} | Fallback: {aiStats?.fallbackRequests ?? 0}
                </p>
              </div>

              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Supported Locales</span>
                  <Globe className="w-4 h-4 text-blue-600" />
                </div>
                <div className="text-sm font-bold text-gray-900 mt-2">
                  English, हिन्दी, मराठी
                </div>
                <p className="text-[10px] text-gray-400 mt-1">
                  EN: {aiStats?.requestsByLanguage.en ?? 0} | HI: {aiStats?.requestsByLanguage.hi ?? 0} | MR: {aiStats?.requestsByLanguage.mr ?? 0}
                </p>
              </div>

              <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Latency & Safety</span>
                  <ShieldCheck className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-sm font-bold text-gray-900 mt-2">
                  {aiStats?.averageResponseTimeMs ? `${aiStats.averageResponseTimeMs} ms avg` : 'Instant cache'}
                </div>
                <p className="text-[10px] text-gray-400 mt-1">
                  Security Blocks: {aiStats?.blockedSecurityRequests ?? 0}
                </p>
              </div>
            </div>

            {/* AI Controls */}
            <Card>
              <CardHeader className="bg-gray-50/70 py-3.5 px-5 flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                    Grok AI Pharmacy Assistant Configuration
                  </h2>
                  <p className="text-[11px] text-gray-500">Manage runtime availability, rate limits, and custom localized greeting prompts.</p>
                </div>
                <Badge variant={aiConfig.enabled ? 'success' : 'danger'}>
                  {aiConfig.enabled ? 'Operational' : 'Disabled'}
                </Badge>
              </CardHeader>
              <CardBody className="p-6 space-y-5">
                <label className="flex items-start gap-3 cursor-pointer p-3 bg-gray-50/80 rounded-xl border border-gray-200">
                  <input
                    type="checkbox"
                    checked={aiConfig.enabled}
                    onChange={(e) => setAiConfig({ ...aiConfig, enabled: e.target.checked })}
                    className="rounded border-gray-300 text-brand-600 focus:ring-brand-500 w-4 h-4 mt-0.5"
                  />
                  <div>
                    <span className="text-xs font-semibold text-gray-900">
                      Enable Multilingual AI Assistant for Consumers & Dispensary Staff
                    </span>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      When enabled, the 24/7 floating assistant appears on the marketplace to answer medicine, order, and prescription inquiries in English, Hindi, and Marathi.
                    </p>
                  </div>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="AI Reasoning Model"
                    value={aiConfig.model}
                    onChange={(e) => setAiConfig({ ...aiConfig, model: e.target.value })}
                    helperText="Configured via backend XAI_MODEL (Never exposed publicly)"
                  />
                  <Input
                    label="Rate Limit (Max Requests / Minute / IP)"
                    type="number"
                    value={String(aiConfig.rateLimitPerMinute ?? 35)}
                    disabled
                    helperText="Strict in-memory IP window throttling against abuse"
                  />
                </div>

                <div className="space-y-4 pt-2 border-t border-gray-100">
                  <h3 className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    Custom Welcome Messages by Language
                  </h3>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      English Greeting
                    </label>
                    <textarea
                      rows={2}
                      value={aiConfig.welcomeMessage.en}
                      onChange={(e) =>
                        setAiConfig({
                          ...aiConfig,
                          welcomeMessage: { ...aiConfig.welcomeMessage, en: e.target.value },
                        })
                      }
                      className="w-full text-xs rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      हिन्दी स्वागत संदेश (Hindi Greeting)
                    </label>
                    <textarea
                      rows={2}
                      value={aiConfig.welcomeMessage.hi}
                      onChange={(e) =>
                        setAiConfig({
                          ...aiConfig,
                          welcomeMessage: { ...aiConfig.welcomeMessage, hi: e.target.value },
                        })
                      }
                      className="w-full text-xs rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      मराठी स्वागत संदेश (Marathi Greeting)
                    </label>
                    <textarea
                      rows={2}
                      value={aiConfig.welcomeMessage.mr}
                      onChange={(e) =>
                        setAiConfig({
                          ...aiConfig,
                          welcomeMessage: { ...aiConfig.welcomeMessage, mr: e.target.value },
                        })
                      }
                      className="w-full text-xs rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-3">
                  <Button
                    type="button"
                    onClick={handleSaveAiConfig}
                    isLoading={savingAi}
                    leftIcon={<Save className="w-4 h-4" />}
                  >
                    Save AI Configuration
                  </Button>
                </div>
              </CardBody>
            </Card>
          </div>
        )}

        {/* Save Bar */}
        <div className="flex items-center justify-end gap-3 pt-3">
          <Button
            type="submit"
            isLoading={saving}
            leftIcon={<Save className="w-4 h-4" />}
          >
            Save Configuration Changes
          </Button>
        </div>
      </form>
    </div>
  );
};
