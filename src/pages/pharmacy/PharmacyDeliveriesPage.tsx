import React, { useState, useEffect, useCallback } from 'react';
import {
  Truck,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Package,
  MapPin,
  ShieldCheck,
  Route as RouteIcon,
  RotateCcw,
  FileCheck2,
  UserCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import {
  deliveryApi,
  DeliveryDashboardSummary,
  DeliveryStaffOption,
  ReadyForDeliveryOrderSummary,
  RouteOptimizationResult,
} from '@/services/api/deliveryApi';
import {
  DeliveryAssignment,
  DeliveryConfirmationType,
  DeliveryStatusType,
  ProofOfDeliveryRecord,
} from '@/types';
import { useTranslation } from 'react-i18next';

type ActiveTab = 'dispatches' | 'ready' | 'optimize';

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read attachment file.'));
    reader.readAsDataURL(file);
  });
}

function formatDateTime(val?: string | null): string {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const PharmacyDeliveriesPage: React.FC = () => {
  const { t } = useTranslation(['pharmacy', 'common', 'customer']);
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<ActiveTab>('dispatches');
  const [deliveries, setDeliveries] = useState<DeliveryAssignment[]>([]);
  const [readyOrders, setReadyOrders] = useState<ReadyForDeliveryOrderSummary[]>([]);
  const [dashboard, setDashboard] = useState<DeliveryDashboardSummary | null>(null);
  const [staffOptions, setStaffOptions] = useState<DeliveryStaffOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [delayedOnly, setDelayedOnly] = useState(false);

  // Assign / Reassign modal state
  const [assignTarget, setAssignTarget] = useState<{
    mode: 'CREATE_FROM_ORDER' | 'REASSIGN';
    delivery?: DeliveryAssignment;
    readyOrder?: ReadyForDeliveryOrderSummary;
  } | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [assignNotes, setAssignNotes] = useState('');
  const [submittingAssign, setSubmittingAssign] = useState(false);

  // Failure / Return modal state
  const [failureTarget, setFailureTarget] = useState<{
    delivery: DeliveryAssignment;
    targetStatus: 'FAILED' | 'RETURNED';
  } | null>(null);
  const [failureReason, setFailureReason] = useState('');
  const [submittingFailure, setSubmittingFailure] = useState(false);

  // POD submission modal state
  const [podTarget, setPodTarget] = useState<DeliveryAssignment | null>(null);
  const [podConfirmationType, setPodConfirmationType] =
    useState<DeliveryConfirmationType>('STAFF_CONFIRMED');
  const [podRecipientName, setPodRecipientName] = useState('');
  const [podRecipientRelation, setPodRecipientRelation] = useState('Self');
  const [podNotes, setPodNotes] = useState('');
  const [podAttachment, setPodAttachment] = useState<{
    fileName: string;
    mimeType: string;
    contentBase64: string;
  } | null>(null);
  const [submittingPod, setSubmittingPod] = useState(false);

  // View POD modal state
  const [viewingPod, setViewingPod] = useState<{
    delivery: DeliveryAssignment;
    pod: ProofOfDeliveryRecord;
  } | null>(null);

  // Route optimization state
  const [optimizationResult, setOptimizationResult] =
    useState<RouteOptimizationResult | null>(null);
  const [optimizing, setOptimizing] = useState(false);

  const loadDeliveryWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const [delList, summary, readyList, staffList] = await Promise.all([
        deliveryApi.getDeliveries(),
        deliveryApi.getDashboard(),
        deliveryApi.getReadyOrders(),
        deliveryApi.getDeliveryStaff(),
      ]);
      setDeliveries(delList);
      setDashboard(summary);
      setReadyOrders(readyList);
      setStaffOptions(staffList);
      if (staffList.length > 0 && !selectedStaffId) {
        setSelectedStaffId(staffList[0].id);
      }
    } catch (err: any) {
      showToast(
        'Delivery Sync Warning',
        err?.message || 'Unable to refresh all delivery metrics.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [selectedStaffId, showToast]);

  useEffect(() => {
    loadDeliveryWorkspace();
  }, [loadDeliveryWorkspace]);

  const filteredDeliveries = deliveries.filter((d) => {
    if (search.trim()) {
      const q = search.toLowerCase();
      const matches =
        (d.orderNumber || d.orderId).toLowerCase().includes(q) ||
        d.customerName.toLowerCase().includes(q) ||
        (d.deliveryStaffName || '').toLowerCase().includes(q) ||
        d.deliveryAddress.toLowerCase().includes(q);
      if (!matches) return false;
    }
    if (statusFilter !== 'ALL' && d.status !== statusFilter) {
      return false;
    }
    if (delayedOnly && !d.isDelayed) {
      return false;
    }
    return true;
  });

  const handleUpdateStatus = async (
    id: string,
    nextStatus: DeliveryStatusType,
    notes?: string
  ) => {
    try {
      await deliveryApi.updateDeliveryStatus(id, { status: nextStatus, notes });
      showToast(
        'Dispatch Status Updated',
        `Delivery updated to ${nextStatus.replace(/_/g, ' ')}.`,
        'success'
      );
      await loadDeliveryWorkspace();
    } catch (err: any) {
      showToast('Status Update Failed', err?.message || 'Invalid transition.', 'error');
    }
  };

  const handleOpenAssignModal = (
    target:
      | { mode: 'REASSIGN'; delivery: DeliveryAssignment }
      | { mode: 'CREATE_FROM_ORDER'; readyOrder: ReadyForDeliveryOrderSummary }
  ) => {
    setAssignTarget(target);
    const defaultStaff =
      (target.mode === 'REASSIGN' && target.delivery.deliveryStaffId) ||
      staffOptions[0]?.id ||
      '';
    setSelectedStaffId(defaultStaff);
    setAssignNotes('');
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget || !selectedStaffId) return;

    const chosenStaff = staffOptions.find((s) => s.id === selectedStaffId);
    setSubmittingAssign(true);
    try {
      if (assignTarget.mode === 'CREATE_FROM_ORDER') {
        const ord = assignTarget.readyOrder!;
        if (ord.existingDeliveryId) {
          await deliveryApi.reassignDelivery(ord.existingDeliveryId, {
            deliveryStaffId: selectedStaffId,
            deliveryStaffName: chosenStaff?.name,
            deliveryStaffPhone: chosenStaff?.phone,
            notes: assignNotes || undefined,
          });
        } else {
          await deliveryApi.assignDelivery({
            orderId: ord.orderId,
            orderNumber: ord.orderNumber,
            branchId: ord.branchId,
            branchName: ord.branchName,
            customerName: ord.customerName,
            customerPhone: ord.customerPhone,
            deliveryAddress: ord.deliveryAddress,
            deliveryStaffId: selectedStaffId,
            deliveryStaffName: chosenStaff?.name,
            deliveryStaffPhone: chosenStaff?.phone,
            notes: assignNotes || undefined,
          });
        }
        showToast(
          'Order Dispatched',
          `Assigned ${chosenStaff?.name || 'courier'} to Order ${ord.orderNumber}.`,
          'success'
        );
      } else if (assignTarget.delivery) {
        await deliveryApi.reassignDelivery(assignTarget.delivery.id, {
          deliveryStaffId: selectedStaffId,
          deliveryStaffName: chosenStaff?.name,
          deliveryStaffPhone: chosenStaff?.phone,
          notes: assignNotes || undefined,
        });
        showToast(
          'Courier Assigned',
          `Assigned ${chosenStaff?.name || 'courier'} to Order ${assignTarget.delivery.orderNumber}.`,
          'success'
        );
      }
      setAssignTarget(null);
      await loadDeliveryWorkspace();
    } catch (err: any) {
      showToast('Assignment Failed', err?.message || 'Unable to assign rider.', 'error');
    } finally {
      setSubmittingAssign(false);
    }
  };

  const handleFailureSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!failureTarget) return;
    setSubmittingFailure(true);
    try {
      if (failureTarget.targetStatus === 'RETURNED') {
        await deliveryApi.cancelDelivery(
          failureTarget.delivery.id,
          failureReason || 'Returned to branch counter'
        );
      } else {
        await deliveryApi.updateDeliveryStatus(failureTarget.delivery.id, {
          status: 'FAILED',
          failureReason: failureReason || 'Delivery attempt failed',
          notes: failureReason || undefined,
        });
      }
      showToast(
        failureTarget.targetStatus === 'FAILED' ? 'Delivery Marked Failed' : 'Delivery Returned',
        `Order ${failureTarget.delivery.orderNumber} updated.`,
        'success'
      );
      setFailureTarget(null);
      setFailureReason('');
      await loadDeliveryWorkspace();
    } catch (err: any) {
      showToast('Update Failed', err?.message || 'Could not update delivery.', 'error');
    } finally {
      setSubmittingFailure(false);
    }
  };

  const handleOpenPodModal = (delivery: DeliveryAssignment) => {
    setPodTarget(delivery);
    setPodConfirmationType('STAFF_CONFIRMED');
    setPodRecipientName(delivery.customerName || '');
    setPodRecipientRelation('Self');
    setPodNotes('');
    setPodAttachment(null);
  };

  const handlePodFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setPodAttachment(null);
      return;
    }
    try {
      const contentBase64 = await readFileAsBase64(file);
      setPodAttachment({
        fileName: file.name,
        mimeType: file.type || 'image/png',
        contentBase64,
      });
    } catch (err: any) {
      showToast('File Error', err?.message || 'Could not load proof attachment.', 'error');
    }
  };

  const handlePodSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!podTarget || !podRecipientName.trim()) return;
    setSubmittingPod(true);
    try {
      await deliveryApi.submitProofOfDelivery(podTarget.id, {
        confirmationType: podConfirmationType,
        recipientName: podRecipientName.trim(),
        recipientRelation: podRecipientRelation.trim() || undefined,
        notes: podNotes.trim() || undefined,
        markDelivered: true,
        attachment: podAttachment || undefined,
      });
      showToast(
        'Delivery Confirmed',
        `Proof of Delivery recorded for Order ${podTarget.orderNumber}.`,
        'success'
      );
      setPodTarget(null);
      await loadDeliveryWorkspace();
    } catch (err: any) {
      showToast('POD Error', err?.message || 'Failed to record Proof of Delivery.', 'error');
    } finally {
      setSubmittingPod(false);
    }
  };

  const handleViewPod = async (delivery: DeliveryAssignment) => {
    try {
      const pod =
        delivery.proofOfDelivery || (await deliveryApi.getProofOfDelivery(delivery.id));
      setViewingPod({ delivery, pod });
    } catch (err: any) {
      showToast('POD Unavailable', err?.message || 'No Proof of Delivery found.', 'error');
    }
  };

  const handleRunOptimization = async () => {
    setOptimizing(true);
    try {
      const res = await deliveryApi.optimizeRoute({});
      setOptimizationResult(res);
      showToast(
        'Delivery Plan Generated',
        `Grouped ${res.optimizedCount} eligible deliveries into ${res.clusters.length} zone(s).`,
        'success'
      );
    } catch (err: any) {
      showToast(
        'Optimization Failed',
        err?.message || 'Could not compute delivery sequence.',
        'error'
      );
    } finally {
      setOptimizing(false);
    }
  };

  const renderStatusBadge = (status: DeliveryStatusType) => {
    switch (status) {
      case 'READY_FOR_PICKUP':
        return <Badge variant="warning" size="sm">Ready for Pickup</Badge>;
      case 'ASSIGNED':
        return <Badge variant="info" size="sm">Assigned</Badge>;
      case 'PICKED_UP':
        return <Badge variant="brand" size="sm">Picked Up</Badge>;
      case 'OUT_FOR_DELIVERY':
        return <Badge variant="brand" size="sm">{t('pharmacy:deliveries.outForDelivery', 'Out for Delivery')}</Badge>;
      case 'DELIVERED':
        return <Badge variant="success" size="sm">{t('customer:orderList.statusDelivered', 'Delivered')}</Badge>;
      case 'FAILED':
        return <Badge variant="danger" size="sm">Failed</Badge>;
      case 'RETURNED':
        return <Badge variant="neutral" size="sm">Returned</Badge>;
    }
  };

  const metrics = dashboard || {
    slaMinutes: 90,
    pendingCount: deliveries.filter((d) => d.status === 'READY_FOR_PICKUP').length + readyOrders.length,
    assignedCount: deliveries.filter((d) => d.status === 'ASSIGNED').length,
    activeCount: deliveries.filter((d) => d.status === 'PICKED_UP' || d.status === 'OUT_FOR_DELIVERY').length,
    completedCount: deliveries.filter((d) => d.status === 'DELIVERED').length,
    failedCount: deliveries.filter((d) => d.status === 'FAILED').length,
    returnedCount: deliveries.filter((d) => d.status === 'RETURNED').length,
    delayedCount: deliveries.filter((d) => d.isDelayed).length,
    readyOrdersCount: readyOrders.length,
  };

  return (
    <div className="space-y-4 font-sans text-ink">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-sand-300 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
              {t('pharmacy:deliveries.title', 'Smart Delivery Management')}
            </h1>
            <span className="font-mono text-[11px] bg-sand-200 text-ink-muted px-2 py-0.5 rounded border border-sand-300">
              {deliveries.length} dispatches
            </span>
          </div>
          <p className="text-xs text-ink-muted mt-0.5">
            Ready-order dispatch assignment, SLA delay monitoring, route grouping, and verified Proof of Delivery
          </p>
        </div>

        <button
          type="button"
          onClick={loadDeliveryWorkspace}
          disabled={loading}
          className="px-3 py-1.5 rounded border border-sand-300 bg-surface hover:bg-sand-50 text-xs font-semibold text-ink self-start sm:self-auto"
        >
          {loading ? 'Refreshing...' : 'Refresh Queue'}
        </button>
      </div>

      {/* Dashboard Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-surface border border-sand-300 rounded-md p-3 shadow-sm">
          <div className="flex items-center justify-between text-[11px] text-ink-muted font-medium">
            <span>Pending Pickup</span>
            <Package className="w-3.5 h-3.5 text-status-warning" />
          </div>
          <p className="text-xl font-bold font-mono text-ink mt-1">{metrics.pendingCount}</p>
          <p className="text-[10px] text-ink-muted mt-0.5">{readyOrders.length} ready order(s)</p>
        </div>

        <div className="bg-surface border border-sand-300 rounded-md p-3 shadow-sm">
          <div className="flex items-center justify-between text-[11px] text-ink-muted font-medium">
            <span>Assigned</span>
            <UserCheck className="w-3.5 h-3.5 text-sky-600" />
          </div>
          <p className="text-xl font-bold font-mono text-ink mt-1">{metrics.assignedCount}</p>
          <p className="text-[10px] text-ink-muted mt-0.5">Awaiting rider handoff</p>
        </div>

        <div className="bg-surface border border-sand-300 rounded-md p-3 shadow-sm">
          <div className="flex items-center justify-between text-[11px] text-ink-muted font-medium">
            <span>Active Runs</span>
            <Truck className="w-3.5 h-3.5 text-pine-700" />
          </div>
          <p className="text-xl font-bold font-mono text-ink mt-1">{metrics.activeCount}</p>
          <p className="text-[10px] text-ink-muted mt-0.5">Picked up / Out for delivery</p>
        </div>

        <div className="bg-surface border border-sand-300 rounded-md p-3 shadow-sm">
          <div className="flex items-center justify-between text-[11px] text-ink-muted font-medium">
            <span>Completed</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-status-success" />
          </div>
          <p className="text-xl font-bold font-mono text-status-success mt-1">{metrics.completedCount}</p>
          <p className="text-[10px] text-ink-muted mt-0.5">Verified delivery & POD</p>
        </div>

        <div className="bg-surface border border-sand-300 rounded-md p-3 shadow-sm">
          <div className="flex items-center justify-between text-[11px] text-ink-muted font-medium">
            <span>Delayed (SLA)</span>
            <AlertTriangle className={`w-3.5 h-3.5 ${metrics.delayedCount > 0 ? 'text-status-danger' : 'text-ink-subtle'}`} />
          </div>
          <p className={`text-xl font-bold font-mono mt-1 ${metrics.delayedCount > 0 ? 'text-status-danger' : 'text-ink'}`}>
            {metrics.delayedCount}
          </p>
          <p className="text-[10px] text-ink-muted mt-0.5">{metrics.slaMinutes}m SLA window</p>
        </div>

        <div className="bg-surface border border-sand-300 rounded-md p-3 shadow-sm">
          <div className="flex items-center justify-between text-[11px] text-ink-muted font-medium">
            <span>Failed / Returned</span>
            <RotateCcw className="w-3.5 h-3.5 text-ink-muted" />
          </div>
          <p className="text-xl font-bold font-mono text-ink mt-1">
            {metrics.failedCount + metrics.returnedCount}
          </p>
          <p className="text-[10px] text-ink-muted mt-0.5">
            {metrics.failedCount} failed · {metrics.returnedCount} returned
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-sand-300 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('dispatches')}
          className={`px-3 py-1.5 rounded text-xs font-semibold border transition-colors ${
            activeTab === 'dispatches'
              ? 'bg-pine-700 text-white border-pine-700'
              : 'bg-surface text-ink-muted border-sand-300 hover:bg-sand-50'
          }`}
        >
          All Deliveries ({deliveries.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ready')}
          className={`px-3 py-1.5 rounded text-xs font-semibold border transition-colors ${
            activeTab === 'ready'
              ? 'bg-pine-700 text-white border-pine-700'
              : 'bg-surface text-ink-muted border-sand-300 hover:bg-sand-50'
          }`}
        >
          Ready for Dispatch ({readyOrders.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('optimize')}
          className={`px-3 py-1.5 rounded text-xs font-semibold border transition-colors flex items-center gap-1.5 ${
            activeTab === 'optimize'
              ? 'bg-pine-700 text-white border-pine-700'
              : 'bg-surface text-ink-muted border-sand-300 hover:bg-sand-50'
          }`}
        >
          <RouteIcon className="w-3.5 h-3.5" />
          Delivery Route Optimization
        </button>
      </div>

      {/* TAB 1: DISPATCHES TABLE */}
      {activeTab === 'dispatches' && (
        <>
          <div className="bg-surface border border-sand-300 rounded-md p-3 shadow-sm">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center text-xs">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-ink-subtle" aria-hidden="true" />
                <input
                  id="deliveries-search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('pharmacy:deliveries.search', 'Search by Order #, customer, rider, address...')}
                  aria-label="Search deliveries"
                  className="w-full pl-9 pr-3 py-1.5 rounded border border-sand-300 text-xs bg-surface text-ink focus:outline-none focus:border-pine-700"
                />
              </div>

              <select
                id="deliveries-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by delivery status"
                className="px-2.5 py-1.5 rounded border border-sand-300 text-xs bg-surface text-ink focus:outline-none focus:border-pine-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="READY_FOR_PICKUP">Ready for Pickup</option>
                <option value="ASSIGNED">Assigned</option>
                <option value="PICKED_UP">Picked Up</option>
                <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                <option value="DELIVERED">Delivered</option>
                <option value="FAILED">Failed</option>
                <option value="RETURNED">Returned</option>
              </select>

              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={delayedOnly}
                  onChange={(e) => setDelayedOnly(e.target.checked)}
                  className="rounded border-sand-300 text-pine-700"
                />
                Delayed only ({metrics.delayedCount})
              </label>
            </div>
          </div>

          <div className="bg-surface border border-sand-300 rounded-md overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-sand-200 text-[10px] font-mono uppercase tracking-wider text-ink-muted bg-sand-50/80">
                    <th className="py-2.5 px-3">Order</th>
                    <th className="py-2.5 px-3">Recipient & Address</th>
                    <th className="py-2.5 px-3">Courier</th>
                    <th className="py-2.5 px-3">Status & SLA</th>
                    <th className="py-2.5 px-3">Timeline</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-200">
                  {filteredDeliveries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-ink-muted text-xs">
                        No delivery dispatches match the current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredDeliveries.map((d) => (
                      <tr key={d.id} className="hover:bg-sand-50/50 transition-colors">
                        <td className="py-2.5 px-3 align-top">
                          <span className="font-mono font-bold text-ink block">
                            {d.orderNumber || d.orderId}
                          </span>
                          <span className="text-[10px] text-ink-muted">
                            Attempt #{d.attemptCount || 1}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 align-top">
                          <span className="font-semibold text-ink block">{d.customerName}</span>
                          <span className="text-[11px] text-ink-muted block max-w-[240px]" title={d.deliveryAddress}>
                            {d.deliveryAddress}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 align-top">
                          <span className="font-medium text-ink block">
                            {d.deliveryStaffName || 'Unassigned'}
                          </span>
                          {!['DELIVERED', 'RETURNED'].includes(d.status) && (
                            <button
                              type="button"
                              onClick={() => handleOpenAssignModal({ mode: 'REASSIGN', delivery: d })}
                              className="text-[10px] font-mono text-pine-700 hover:underline mt-0.5"
                            >
                              {d.deliveryStaffId ? 'Reassign →' : 'Assign Rider →'}
                            </button>
                          )}
                        </td>

                        <td className="py-2.5 px-3 align-top space-y-1">
                          <div>{renderStatusBadge(d.status)}</div>
                          {d.isDelayed && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-status-danger bg-status-danger-bg border border-status-danger-border px-1.5 py-0.5 rounded">
                              <Clock className="w-3 h-3" />
                              Delayed {d.delayMinutes}m
                            </span>
                          )}
                          {d.failureReason && (
                            <span className="block text-[10px] text-status-danger max-w-[180px]">
                              Reason: {d.failureReason}
                            </span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 align-top font-mono text-[10px] text-ink-muted space-y-0.5">
                          <div>Assigned: {formatDateTime(d.assignedTime)}</div>
                          {d.pickedUpTime && <div>Picked up: {formatDateTime(d.pickedUpTime)}</div>}
                          {d.completedTime && (
                            <div className="text-status-success font-semibold">
                              Delivered: {formatDateTime(d.completedTime)}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-3 align-top text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            {d.status === 'READY_FOR_PICKUP' && (
                              <button
                                type="button"
                                onClick={() => handleOpenAssignModal({ mode: 'REASSIGN', delivery: d })}
                                className="px-2 py-1 rounded bg-pine-700 hover:bg-pine-800 text-white font-semibold text-[11px]"
                              >
                                Assign Rider
                              </button>
                            )}

                            {d.status === 'ASSIGNED' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateStatus(d.id, 'PICKED_UP')}
                                  className="px-2 py-1 rounded bg-sand-100 hover:bg-sand-200 border border-sand-300 text-ink font-semibold text-[11px]"
                                >
                                  Picked Up
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateStatus(d.id, 'OUT_FOR_DELIVERY')}
                                  className="px-2 py-1 rounded bg-pine-700 hover:bg-pine-800 text-white font-semibold text-[11px]"
                                >
                                  Out for Delivery
                                </button>
                              </>
                            )}

                            {d.status === 'PICKED_UP' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateStatus(d.id, 'OUT_FOR_DELIVERY')}
                                className="px-2 py-1 rounded bg-pine-700 hover:bg-pine-800 text-white font-semibold text-[11px]"
                              >
                                Out for Delivery
                              </button>
                            )}

                            {d.status === 'OUT_FOR_DELIVERY' && (
                              <button
                                type="button"
                                onClick={() => handleOpenPodModal(d)}
                                className="px-2 py-1 rounded bg-pine-700 hover:bg-pine-800 text-white font-semibold text-[11px]"
                              >
                                Confirm + POD
                              </button>
                            )}

                            {['ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(d.status) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setFailureReason('');
                                  setFailureTarget({ delivery: d, targetStatus: 'FAILED' });
                                }}
                                className="px-2 py-1 rounded border border-status-danger-border bg-status-danger-bg hover:bg-status-danger-bg text-status-danger font-semibold text-[11px]"
                              >
                                Mark Failed
                              </button>
                            )}

                            {d.status === 'FAILED' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenAssignModal({ mode: 'REASSIGN', delivery: d })}
                                  className="px-2 py-1 rounded bg-pine-700 hover:bg-pine-800 text-white font-semibold text-[11px]"
                                >
                                  Reassign / Retry
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFailureReason('Returned after failed delivery');
                                    setFailureTarget({ delivery: d, targetStatus: 'RETURNED' });
                                  }}
                                  className="px-2 py-1 rounded border border-sand-300 bg-surface hover:bg-sand-50 text-ink-muted font-semibold text-[11px]"
                                >
                                  Mark Returned
                                </button>
                              </>
                            )}

                            {['READY_FOR_PICKUP', 'ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(d.status) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setFailureReason('Cancelled dispatch / returned to shelf');
                                  setFailureTarget({ delivery: d, targetStatus: 'RETURNED' });
                                }}
                                className="px-2 py-1 rounded border border-sand-300 bg-surface hover:bg-sand-50 text-ink-muted text-[11px]"
                              >
                                Return
                              </button>
                            )}

                            {d.status === 'DELIVERED' && (
                              <button
                                type="button"
                                onClick={() => handleViewPod(d)}
                                className="px-2 py-1 rounded border border-status-success-border bg-status-success-bg hover:bg-status-success-bg text-status-success font-semibold text-[11px] inline-flex items-center gap-1"
                              >
                                <FileCheck2 className="w-3 h-3" />
                                View POD
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 2: READY FOR DELIVERY ORDERS */}
      {activeTab === 'ready' && (
        <div className="bg-surface border border-sand-300 rounded-md overflow-hidden shadow-sm">
          <div className="px-4 py-3 border-b border-sand-200 bg-sand-50/70 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-ink">Ready-for-Delivery Orders</h2>
              <p className="text-[11px] text-ink-muted">
                Packed online orders awaiting courier assignment or pickup
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-sand-200 text-[10px] font-mono uppercase tracking-wider text-ink-muted bg-sand-50/80">
                  <th className="py-2.5 px-3">Order</th>
                  <th className="py-2.5 px-3">Customer & Drop Address</th>
                  <th className="py-2.5 px-3">Payment / Total</th>
                  <th className="py-2.5 px-3">SLA Status</th>
                  <th className="py-2.5 px-3 text-right">Dispatch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200">
                {readyOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-ink-muted">
                      All packed online orders have active couriers assigned.
                    </td>
                  </tr>
                ) : (
                  readyOrders.map((ord) => (
                    <tr key={ord.orderId} className="hover:bg-sand-50/50">
                      <td className="py-2.5 px-3 font-mono font-bold text-ink">
                        {ord.orderNumber}
                        <span className="block text-[10px] font-normal text-ink-muted">
                          {ord.branchName}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-ink block">{ord.customerName}</span>
                        <span className="text-[11px] text-ink-muted">{ord.deliveryAddress}</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        ₹{ord.total.toFixed(2)}
                        <span className="block text-[10px] text-ink-muted">{ord.paymentMethod}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        {ord.isDelayed ? (
                          <Badge variant="danger" size="sm">
                            Delayed {ord.delayMinutes}m
                          </Badge>
                        ) : (
                          <Badge variant="success" size="sm">Within SLA</Badge>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenAssignModal({ mode: 'CREATE_FROM_ORDER', readyOrder: ord })
                          }
                          className="px-3 py-1.5 rounded bg-pine-700 hover:bg-pine-800 text-white text-xs font-semibold"
                        >
                          Assign & Dispatch
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ROUTE OPTIMIZATION */}
      {activeTab === 'optimize' && (
        <div className="space-y-4">
          <div className="bg-surface border border-sand-300 rounded-md p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-ink flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-pine-700" />
                Delivery Route Sequence & Zone Grouping
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Groups active deliveries by verified postal zones or configured mapping distances. Never fabricates live rider GPS or ETA promises.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunOptimization}
              disabled={optimizing}
              className="px-3.5 py-2 rounded bg-pine-700 hover:bg-pine-800 text-white text-xs font-semibold disabled:opacity-60"
            >
              {optimizing ? 'Computing Sequence...' : 'Suggest Delivery Sequence'}
            </button>
          </div>

          {optimizationResult && (
            <div className="space-y-4">
              <div
                className={`p-3 rounded-md border text-xs ${
                  optimizationResult.mappingService.distanceEstimationAvailable
                    ? 'bg-status-success-bg border-status-success-border text-emerald-900'
                    : 'bg-status-warning-bg border-status-warning-border text-status-warning'
                }`}
              >
                <div className="font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Mapping Provider: {optimizationResult.mappingService.provider} (
                  {optimizationResult.mappingService.distanceEstimationAvailable
                    ? 'Distance Estimation Active'
                    : 'Unconfigured — Zone Clustering Mode'}
                  )
                </div>
                <p className="mt-1">{optimizationResult.mappingService.reason}</p>
                <p className="mt-1 text-[11px] opacity-90">{optimizationResult.etaPolicy}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {optimizationResult.clusters.map((cluster) => (
                  <div
                    key={cluster.clusterId}
                    className="bg-surface border border-sand-300 rounded-md p-3 shadow-sm space-y-2"
                  >
                    <div className="flex items-center justify-between border-b border-sand-200 pb-2">
                      <span className="font-bold text-xs text-ink">{cluster.label}</span>
                      <Badge variant="neutral" size="sm">
                        {cluster.stopCount} stop{cluster.stopCount === 1 ? '' : 's'}
                      </Badge>
                    </div>
                    <ol className="space-y-2 text-xs">
                      {cluster.stops.map((stop) => (
                        <li
                          key={stop.deliveryId}
                          className="flex items-start gap-2.5 p-2 rounded bg-sand-50 border border-sand-200"
                        >
                          <span className="w-5 h-5 rounded bg-pine-700 text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                            {stop.sequence}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-ink">
                              {stop.orderNumber || stop.orderId} · {stop.customerName}
                            </div>
                            <div className="text-[11px] text-ink-muted">{stop.deliveryAddress}</div>
                            {stop.distanceFromPreviousKm !== null && (
                              <div className="text-[10px] font-mono text-pine-700 mt-0.5">
                                +{stop.distanceFromPreviousKm} km leg ({stop.cumulativeDistanceKm} km total)
                              </div>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>

              {optimizationResult.unclusteredStops.length > 0 && (
                <div className="bg-surface border border-status-warning-border rounded-md p-3 text-xs">
                  <h3 className="font-bold text-status-warning mb-1.5">
                    Excluded Due to Insufficient Address Data ({optimizationResult.unclusteredStops.length})
                  </h3>
                  <ul className="space-y-1 text-[11px] text-ink-muted">
                    {optimizationResult.unclusteredStops.map((u) => (
                      <li key={u.deliveryId}>
                        <span className="font-mono font-semibold">{u.orderNumber || u.orderId}</span>: {u.deliveryAddress} — {u.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ASSIGN / REASSIGN RIDER MODAL */}
      {assignTarget && (
        <Modal
          isOpen={true}
          onClose={() => setAssignTarget(null)}
          title={
            assignTarget.mode === 'CREATE_FROM_ORDER'
              ? `Dispatch Order ${assignTarget.readyOrder?.orderNumber}`
              : `Assign / Reassign Courier: ${assignTarget.delivery?.orderNumber}`
          }
          size="sm"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="px-3 py-1.5 rounded border border-sand-300 text-xs text-ink-muted bg-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="assign-courier-form"
                disabled={submittingAssign || !selectedStaffId}
                className="px-3 py-1.5 rounded bg-pine-700 hover:bg-pine-800 text-white text-xs font-semibold disabled:opacity-50"
              >
                {submittingAssign ? 'Saving...' : 'Confirm Assignment'}
              </button>
            </div>
          }
        >
          <form id="assign-courier-form" onSubmit={handleAssignSubmit} className="space-y-3 text-xs">
            <p className="text-ink-muted">
              Assign authorized delivery personnel for dispatch to{' '}
              <span className="font-semibold text-ink">
                {assignTarget.mode === 'CREATE_FROM_ORDER'
                  ? assignTarget.readyOrder?.customerName
                  : assignTarget.delivery?.customerName}
              </span>
              .
            </p>
            <div>
              <label className="block text-ink-muted font-semibold mb-1">Delivery Personnel</label>
              <select
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                required
                className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink focus:outline-none focus:border-pine-700"
              >
                {staffOptions.length === 0 ? (
                  <option value="">No eligible riders found</option>
                ) : (
                  staffOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.role.replace(/_/g, ' ')})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-ink-muted font-semibold mb-1">Dispatch Notes (optional)</label>
              <input
                type="text"
                value={assignNotes}
                onChange={(e) => setAssignNotes(e.target.value)}
                placeholder="e.g., Collect COD ₹445, call on arrival"
                className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink focus:outline-none focus:border-pine-700"
              />
            </div>
          </form>
        </Modal>
      )}

      {/* FAILURE / RETURN MODAL */}
      {failureTarget && (
        <Modal
          isOpen={true}
          onClose={() => setFailureTarget(null)}
          title={
            failureTarget.targetStatus === 'FAILED'
              ? `Report Delivery Failure (${failureTarget.delivery.orderNumber})`
              : `Return Delivery Dispatch (${failureTarget.delivery.orderNumber})`
          }
          size="sm"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <button
                type="button"
                onClick={() => setFailureTarget(null)}
                className="px-3 py-1.5 rounded border border-sand-300 text-xs text-ink-muted bg-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="failure-reason-form"
                disabled={submittingFailure}
                className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                {submittingFailure ? 'Updating...' : 'Confirm Status'}
              </button>
            </div>
          }
        >
          <form id="failure-reason-form" onSubmit={handleFailureSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block text-ink-muted font-semibold mb-1">Reason / Audit Note</label>
              <textarea
                rows={3}
                required
                value={failureReason}
                onChange={(e) => setFailureReason(e.target.value)}
                placeholder="Enter customer unreachable, wrong address, refused package, or cancellation note..."
                className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink focus:outline-none focus:border-pine-700"
              />
            </div>
          </form>
        </Modal>
      )}

      {/* PROOF OF DELIVERY CAPTURE MODAL */}
      {podTarget && (
        <Modal
          isOpen={true}
          onClose={() => setPodTarget(null)}
          title={`Confirm Delivery & Proof (${podTarget.orderNumber})`}
          size="sm"
          footer={
            <div className="flex justify-end gap-2 w-full">
              <button
                type="button"
                onClick={() => setPodTarget(null)}
                className="px-3 py-1.5 rounded border border-sand-300 text-xs text-ink-muted bg-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="pod-capture-form"
                disabled={submittingPod || !podRecipientName.trim()}
                className="px-3 py-1.5 rounded bg-pine-700 hover:bg-pine-800 text-white text-xs font-semibold disabled:opacity-50"
              >
                {submittingPod ? 'Recording...' : 'Confirm Delivered'}
              </button>
            </div>
          }
        >
          <form id="pod-capture-form" onSubmit={handlePodSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block text-ink-muted font-semibold mb-1">Confirmation Method</label>
              <select
                value={podConfirmationType}
                onChange={(e) => setPodConfirmationType(e.target.value as DeliveryConfirmationType)}
                className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink"
              >
                <option value="STAFF_CONFIRMED">Authorized Courier / Staff Confirmation</option>
                <option value="OTP_VERIFIED">Customer OTP Verified</option>
                <option value="RECIPIENT_SIGNATURE">Recipient Signature</option>
                <option value="PHOTO_PROOF">Handover Photo Proof</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-ink-muted font-semibold mb-1">Recipient Name</label>
                <input
                  type="text"
                  required
                  value={podRecipientName}
                  onChange={(e) => setPodRecipientName(e.target.value)}
                  className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink"
                />
              </div>
              <div>
                <label className="block text-ink-muted font-semibold mb-1">Relation</label>
                <input
                  type="text"
                  value={podRecipientRelation}
                  onChange={(e) => setPodRecipientRelation(e.target.value)}
                  placeholder="Self / Family / Security"
                  className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink"
                />
              </div>
            </div>

            <div>
              <label className="block text-ink-muted font-semibold mb-1">
                Attachment (Optional Image/PDF)
              </label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                onChange={handlePodFileChange}
                className="w-full text-[11px] text-ink-muted"
              />
            </div>

            <div>
              <label className="block text-ink-muted font-semibold mb-1">Delivery Notes</label>
              <input
                type="text"
                value={podNotes}
                onChange={(e) => setPodNotes(e.target.value)}
                placeholder="Handed over cleanly at doorstep"
                className="w-full p-2 border border-sand-300 rounded text-xs bg-surface text-ink"
              />
            </div>
          </form>
        </Modal>
      )}

      {/* VIEW PROOF OF DELIVERY MODAL */}
      {viewingPod && (
        <Modal
          isOpen={true}
          onClose={() => setViewingPod(null)}
          title={`Proof of Delivery: ${viewingPod.delivery.orderNumber}`}
          size="sm"
          footer={
            <button
              type="button"
              onClick={() => setViewingPod(null)}
              className="px-3 py-1.5 rounded border border-sand-300 text-xs text-ink-muted bg-surface"
            >
              Close
            </button>
          }
        >
          <div className="space-y-2 text-xs">
            <div className="p-2.5 rounded bg-status-success-bg border border-status-success-border text-emerald-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                Delivered at <strong>{formatDateTime(viewingPod.pod.deliveredAt)}</strong>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 p-2.5 rounded border border-sand-200 bg-sand-50">
              <div>
                <span className="text-[10px] text-ink-muted uppercase block">Recipient</span>
                <span className="font-semibold text-ink">
                  {viewingPod.pod.recipientName}
                  {viewingPod.pod.recipientRelation ? ` (${viewingPod.pod.recipientRelation})` : ''}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-ink-muted uppercase block">Method</span>
                <span className="font-semibold text-ink">
                  {viewingPod.pod.confirmationType.replace(/_/g, ' ')}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-ink-muted uppercase block">Confirmed By</span>
                <span className="font-mono text-[11px] text-ink">
                  {viewingPod.pod.confirmedByName || viewingPod.pod.confirmedByUserId} ({viewingPod.pod.confirmedByRole})
                </span>
              </div>
              {viewingPod.pod.attachment && (
                <div>
                  <span className="text-[10px] text-ink-muted uppercase block">Verified File</span>
                  <span className="font-mono text-[11px] text-ink block truncate">
                    {viewingPod.pod.attachment.originalFileName}
                  </span>
                </div>
              )}
            </div>
            {viewingPod.pod.notes && (
              <p className="text-ink-muted bg-surface p-2 rounded border border-sand-200">
                {viewingPod.pod.notes}
              </p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
