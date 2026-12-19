import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { FileText, ExternalLink } from 'lucide-react';
import { clsx } from 'clsx';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { StatusPill } from '@/components/ui/StatusPill';
import { Textarea } from '@/components/ui/Textarea';
import { LoadingState } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { usePharmacyScope } from '@/layouts/PharmacyDashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { prescriptionApi } from '@/services/api/prescriptionApi';
import { Prescription } from '@/types';
import { useTranslation } from 'react-i18next';

type RxTab = 'PENDING' | 'APPROVED' | 'REJECTED';

export const PharmacyPrescriptionsPage: React.FC = () => {
  const { t } = useTranslation(['pharmacy', 'common']);
  const { showToast } = useToast();
  const { selectedPharmacyId } = usePharmacyScope();
  const { user } = useAuth();

  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<RxTab>('PENDING');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [rejectingRx, setRejectingRx] = useState<Prescription | null>(null);
  const [rejectReason, setRejectReason] = useState('Prescription date exceeds 6 months validity');
  const [requestInfoRx, setRequestInfoRx] = useState<Prescription | null>(null);
  const [infoRequestText, setInfoRequestText] = useState(
    'Please upload a clear image showing doctor signature and medical registration number.'
  );
  const [isUpdating, setIsUpdating] = useState(false);

  const loadPrescriptions = useCallback(() => {
    setLoading(true);
    setError(null);
    prescriptionApi
      .getPrescriptions({ organizationId: selectedPharmacyId || undefined })
      .then((data) => {
        const list = data || [];
        setPrescriptions(list);
      })
      .catch((err: any) => {
        setError(err?.message || 'Unable to load prescription verification queue.');
      })
      .finally(() => setLoading(false));
  }, [selectedPharmacyId]);

  useEffect(() => {
    loadPrescriptions();
    const onMode = () => loadPrescriptions();
    window.addEventListener('medbazar:mock-mode-changed', onMode);
    return () => window.removeEventListener('medbazar:mock-mode-changed', onMode);
  }, [loadPrescriptions]);

  const counts = useMemo(() => {
    const pending = prescriptions.filter(
      (p) => p.status === 'PENDING_REVIEW' || p.status === 'UPLOADED' || p.status === 'NEEDS_INFORMATION'
    ).length;
    const approved = prescriptions.filter((p) => p.status === 'APPROVED').length;
    const rejected = prescriptions.filter((p) => p.status === 'REJECTED').length;
    return { pending, approved, rejected };
  }, [prescriptions]);

  const filtered = useMemo(() => {
    return prescriptions.filter((p) => {
      if (activeTab === 'PENDING') {
        return p.status === 'PENDING_REVIEW' || p.status === 'UPLOADED' || p.status === 'NEEDS_INFORMATION';
      }
      if (activeTab === 'APPROVED') return p.status === 'APPROVED';
      return p.status === 'REJECTED';
    });
  }, [prescriptions, activeTab]);

  const activeRx = useMemo(() => {
    return filtered.find((p) => p.id === selectedId) || filtered[0] || null;
  }, [filtered, selectedId]);

  const handleApprove = async (rx: Prescription) => {
    const reviewer = user?.name || 'Pharmacist';
    try {
      setIsUpdating(true);
      const updatedRx = await prescriptionApi.updatePrescriptionStatus(
        rx.id,
        'APPROVED',
        'Verified by registered pharmacist',
        reviewer
      );
      setPrescriptions((prev) =>
        prev.map((p) => (p.id === rx.id ? { ...p, ...updatedRx, status: 'APPROVED' } : p))
      );
      showToast('Prescription Approved', `Approved Rx #${rx.id} for ${rx.customerName}.`, 'success');
    } catch (err: any) {
      showToast('Approval Failed', err?.message || 'Could not approve prescription.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectingRx) return;
    const reviewer = user?.name || 'Pharmacist';
    try {
      setIsUpdating(true);
      const updatedRx = await prescriptionApi.updatePrescriptionStatus(
        rejectingRx.id,
        'REJECTED',
        `Rejected by pharmacist: ${rejectReason}`,
        reviewer
      );
      setPrescriptions((prev) =>
        prev.map((p) => (p.id === rejectingRx.id ? { ...p, ...updatedRx, status: 'REJECTED' } : p))
      );
      showToast('Prescription Rejected', `Rx #${rejectingRx.id} rejected.`, 'error');
      setRejectingRx(null);
    } catch (err: any) {
      showToast('Rejection Failed', err?.message || 'Could not reject prescription.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRequestInfoConfirm = async () => {
    if (!requestInfoRx) return;
    const reviewer = user?.name || 'Pharmacist';
    try {
      setIsUpdating(true);
      const updatedRx = await prescriptionApi.updatePrescriptionStatus(
        requestInfoRx.id,
        'NEEDS_INFORMATION',
        `Requested information: ${infoRequestText}`,
        reviewer
      );
      setPrescriptions((prev) =>
        prev.map((p) => (p.id === requestInfoRx.id ? { ...p, ...updatedRx, status: 'NEEDS_INFORMATION' } : p))
      );
      showToast('Information Requested', `Alert dispatched to ${requestInfoRx.customerName}.`, 'info');
      setRequestInfoRx(null);
    } catch (err: any) {
      showToast('Update Failed', err?.message || 'Could not update prescription.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  if (loading && prescriptions.length === 0) {
    return (
      <div className="py-16">
        <LoadingState message="Loading prescription verification queue..." />
      </div>
    );
  }

  if (error && prescriptions.length === 0) {
    return (
      <div className="py-12 max-w-xl mx-auto">
        <ErrorState message={error} onRetry={loadPrescriptions} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('pharmacy:prescriptions.title', 'Prescriptions')}
        subtitle="Review uploaded prescriptions and verify before dispensing."
        actions={
          <SegmentedControl<RxTab>
            ariaLabel="Prescription status filter"
            value={activeTab}
            onChange={(tab) => {
              setActiveTab(tab);
              setSelectedId(null);
            }}
            size="sm"
            options={[
              { value: 'PENDING', label: `Pending (${counts.pending})` },
              { value: 'APPROVED', label: 'Approved' },
              { value: 'REJECTED', label: 'Rejected' },
            ]}
          />
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="No prescriptions in this queue"
          description="Uploaded customer prescriptions will appear here for pharmacist verification."
        />
      ) : (
        /* Split-pane layout matching MedBazar-Dark-10-prescription-review */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Queue List */}
          <div className="lg:col-span-4 bg-surface rounded-card border border-line overflow-hidden">
            <ul className="divide-y divide-line">
              {filtered.map((rx) => {
                const isSelected = activeRx?.id === rx.id;
                return (
                  <li key={rx.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(rx.id)}
                      className={clsx(
                        'w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 transition-colors',
                        isSelected
                          ? 'bg-tint-lime-bg'
                          : 'hover:bg-surface-subtle'
                      )}
                    >
                      <div className="min-w-0">
                        <p className="text-body font-medium text-ink truncate">{rx.customerName}</p>
                        <p className="text-label text-ink-muted truncate tabular-nums mt-0.5">
                          Rx-{rx.id} • {rx.createdAt ? new Date(rx.createdAt).toLocaleDateString('en-IN') : '—'}
                        </p>
                      </div>
                      <StatusPill
                        status={rx.status === 'UPLOADED' ? 'NEW' : rx.status}
                        label={rx.status === 'UPLOADED' ? 'New' : undefined}
                        variant={rx.status === 'UPLOADED' ? 'lime' : undefined}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Right Review Panel */}
          {activeRx && (
            <div className="lg:col-span-8 mb-card-glow bg-surface rounded-card border border-line p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-card-title text-ink">
                    Rx-{activeRx.id} · {activeRx.customerName}
                  </h2>
                  <p className="text-label-md text-ink-muted mt-0.5">
                    {activeRx.doctorName ? `${activeRx.doctorName} · ` : ''}
                    {activeRx.customerPhone || 'No phone on record'}
                    {activeRx.createdAt ? ` · Uploaded ${new Date(activeRx.createdAt).toLocaleDateString('en-IN')}` : ''}
                  </p>
                </div>
                <StatusPill status={activeRx.status} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Prescription Image Preview */}
                <div className="rounded-card bg-surface-sage border border-line min-h-[240px] flex flex-col items-center justify-center p-4 overflow-hidden">
                  {activeRx.fileType === 'IMAGE' && activeRx.fileUrl ? (
                    <img
                      src={activeRx.fileUrl}
                      alt={`Prescription ${activeRx.id}`}
                      className="max-h-72 w-full object-contain rounded-lg"
                    />
                  ) : (
                    <div className="text-center space-y-2 text-ink-muted">
                      <FileText className="w-8 h-8 mx-auto" strokeWidth={1.5} />
                      <p className="text-label-md">{activeRx.fileName || 'Prescription document'}</p>
                      {activeRx.fileUrl && (
                        <a
                          href={activeRx.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-label-md font-medium text-accent hover:underline"
                        >
                          Open file <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.7} />
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {/* Details & Review Metadata */}
                <div className="space-y-4">
                  <h3 className="text-label-md font-semibold text-ink">Verification details</h3>
                  <dl className="divide-y divide-line border border-line rounded-lg text-label-md">
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <dt className="text-ink-muted">Patient</dt>
                      <dd className="font-medium text-ink truncate">{activeRx.customerName}</dd>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <dt className="text-ink-muted">Linked order</dt>
                      <dd className="font-medium text-ink tabular-nums">{activeRx.orderId || '—'}</dd>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <dt className="text-ink-muted">Document</dt>
                      <dd className="font-medium text-ink truncate max-w-[160px]">{activeRx.fileName || '—'}</dd>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <dt className="text-ink-muted">Reviewed by</dt>
                      <dd className="font-medium text-ink truncate">{activeRx.reviewedBy || 'Pending'}</dd>
                    </div>
                  </dl>

                  {activeRx.notes && (
                    <div className="rounded-lg bg-surface-subtle border border-line p-3 text-label-md text-ink-muted">
                      <span className="font-medium text-ink block mb-1">Pharmacist notes</span>
                      {activeRx.notes}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Bar matching Dark-10 */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-line">
                <Button
                  variant="secondary"
                  size="md"
                  disabled={isUpdating}
                  onClick={() => setRequestInfoRx(activeRx)}
                >
                  Request info
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  disabled={isUpdating || activeRx.status === 'REJECTED'}
                  onClick={() => setRejectingRx(activeRx)}
                >
                  Reject
                </Button>
                <Button
                  size="md"
                  isLoading={isUpdating}
                  disabled={activeRx.status === 'APPROVED'}
                  onClick={() => handleApprove(activeRx)}
                >
                  Approve &amp; create order
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Reject Modal */}
      <Modal
        isOpen={Boolean(rejectingRx)}
        onClose={() => setRejectingRx(null)}
        title="Reject prescription"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectingRx(null)} disabled={isUpdating}>
              Cancel
            </Button>
            <Button variant="danger" isLoading={isUpdating} onClick={handleRejectConfirm}>
              Confirm reject
            </Button>
          </>
        }
      >
        <Textarea
          label="Rejection reason"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          rows={3}
        />
      </Modal>

      {/* Request Info Modal */}
      <Modal
        isOpen={Boolean(requestInfoRx)}
        onClose={() => setRequestInfoRx(null)}
        title="Request additional information"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRequestInfoRx(null)} disabled={isUpdating}>
              Cancel
            </Button>
            <Button isLoading={isUpdating} onClick={handleRequestInfoConfirm}>
              Send request
            </Button>
          </>
        }
      >
        <Textarea
          label="Message to patient"
          value={infoRequestText}
          onChange={(e) => setInfoRequestText(e.target.value)}
          rows={3}
        />
      </Modal>
    </div>
  );
};
