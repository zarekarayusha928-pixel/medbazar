import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck,
  FileText,
  Lock,
  MessageSquarePlus,
  RefreshCw,
  Settings,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { LoadingState } from '@/components/ui/LoadingState';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import {
  AdminReviewAction,
  DocumentRequirement,
  PharmacyOnboardingApplication,
  VerificationStatus,
  verificationApi,
} from '@/services/api/verificationApi';

const STATUS_BADGE: Record<
  VerificationStatus,
  { variant: 'neutral' | 'info' | 'warning' | 'success' | 'danger' | 'brand'; label: string }
> = {
  DRAFT: { variant: 'neutral', label: 'Draft' },
  SUBMITTED: { variant: 'info', label: 'Submitted' },
  UNDER_REVIEW: { variant: 'brand', label: 'Under Review' },
  APPROVED: { variant: 'success', label: 'Approved' },
  REJECTED: { variant: 'danger', label: 'Rejected' },
  MORE_INFO_REQUIRED: { variant: 'warning', label: 'More Info Required' },
  SUSPENDED: { variant: 'danger', label: 'Suspended' },
};

export const AdminVerificationPage: React.FC = () => {
  const { showToast } = useToast();

  const [applications, setApplications] = useState<PharmacyOnboardingApplication[]>([]);
  const [requirements, setRequirements] = useState<DocumentRequirement[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [selectedApp, setSelectedApp] = useState<PharmacyOnboardingApplication | null>(null);
  const [reviewAction, setReviewAction] = useState<AdminReviewAction | null>(null);
  const [remarks, setRemarks] = useState('');
  const [requestedItemsText, setRequestedItemsText] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);

  // Configurable document requirements modal
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [editableReqs, setEditableReqs] = useState<DocumentRequirement[]>([]);
  const [savingReqs, setSavingReqs] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [apps, reqs] = await Promise.all([
        verificationApi.listApplications({
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          search: search.trim() || undefined,
        }),
        verificationApi.getRequirements(),
      ]);
      setApplications(apps);
      setRequirements(reqs);
      if (selectedApp) {
        const refreshed = apps.find((a) => a.id === selectedApp.id);
        if (refreshed) setSelectedApp(refreshed);
      }
    } catch (err: any) {
      showToast('Error', err.message || 'Failed to load verification queue.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenDocument = async (appId: string, docId: string) => {
    try {
      const url = await verificationApi.downloadDocumentBlob(appId, docId);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      showToast('Access Error', err.message || 'Unable to view secure document.', 'error');
    }
  };

  const openActionModal = (action: AdminReviewAction) => {
    setReviewAction(action);
    setRemarks(
      action === 'APPROVE'
        ? 'Verified registration details and supporting compliance documents.'
        : ''
    );
    setRequestedItemsText('');
  };

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp || !reviewAction) return;

    try {
      setIsReviewing(true);
      const requestedItems =
        reviewAction === 'REQUEST_MORE_INFO'
          ? requestedItemsText
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined;

      const updated = await verificationApi.reviewApplication(selectedApp.id, {
        action: reviewAction,
        remarks,
        requestedItems,
      });

      setSelectedApp(updated);
      setReviewAction(null);
      await loadData();
      showToast(
        'Verification Updated',
        `${updated.businessName} moved to ${updated.status}.`,
        updated.status === 'APPROVED' ? 'success' : 'info'
      );
    } catch (err: any) {
      showToast('Review Failed', err.message || 'Unable to update verification.', 'error');
    } finally {
      setIsReviewing(false);
    }
  };

  const handleSaveRequirements = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingReqs(true);
      const saved = await verificationApi.updateRequirements(editableReqs);
      setRequirements(saved);
      setIsConfigOpen(false);
      showToast('Requirements Updated', 'Document checklist rules saved.', 'success');
    } catch (err: any) {
      showToast('Error', err.message || 'Could not update document rules.', 'error');
    } finally {
      setSavingReqs(false);
    }
  };

  const pendingCount = applications.filter((a) =>
    ['SUBMITTED', 'UNDER_REVIEW', 'MORE_INFO_REQUIRED'].includes(a.status)
  ).length;

  return (
    <div className="space-y-5 font-sans text-gray-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-sand-300 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-brand-600" />
              <span>Pharmacy Onboarding & Verification Queue</span>
            </h1>
            <Badge variant="warning" size="sm">
              {pendingCount} Pending Action
            </Badge>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Review submitted pharmacy registrations, inspect securely stored documents, and manage verification lifecycle.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditableReqs(requirements.map((r) => ({ ...r })));
              setIsConfigOpen(true);
            }}
            leftIcon={<Settings className="w-3.5 h-3.5" />}
          >
            Configure Required Docs
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-sand-300 rounded-lg p-3 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between shadow-sm">
        <div className="flex flex-wrap gap-1.5 text-xs font-mono">
          {[
            'ALL',
            'SUBMITTED',
            'UNDER_REVIEW',
            'MORE_INFO_REQUIRED',
            'APPROVED',
            'REJECTED',
            'SUSPENDED',
            'DRAFT',
          ].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded transition-colors ${
                statusFilter === st
                  ? 'bg-brand-600 text-white font-bold'
                  : 'bg-sand-100 text-gray-700 hover:bg-sand-200'
              }`}
            >
              {st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search pharmacy, owner, license..."
          className="px-3 py-1.5 border border-sand-300 rounded-md text-xs focus:outline-none focus:border-brand-600 sm:w-64"
        />
      </div>

      {/* Applications Table */}
      <Card className="border-sand-300">
        {loading ? (
          <div className="py-12">
            <LoadingState message="Loading onboarding applications..." />
          </div>
        ) : applications.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No verification applications match filter"
              description="Submitted pharmacy onboarding requests will appear here for administrator review."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-sand-50">
                <TableRow>
                  <TableHead className="text-[11px] font-mono">Pharmacy & License</TableHead>
                  <TableHead className="text-[11px] font-mono">Owner & Contact</TableHead>
                  <TableHead className="text-[11px] font-mono">Branches</TableHead>
                  <TableHead className="text-[11px] font-mono">Documents</TableHead>
                  <TableHead className="text-[11px] font-mono">Status</TableHead>
                  <TableHead className="text-[11px] font-mono text-right">Review</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {applications.map((app) => (
                  <TableRow key={app.id}>
                    <TableCell>
                      <div className="font-bold text-xs text-gray-900">{app.businessName}</div>
                      <div className="font-mono text-[11px] text-gray-500">
                        Lic: {app.licenseNumber}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {app.city}, {app.state}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="font-semibold text-gray-800">{app.ownerName}</div>
                      <div className="text-[11px] text-gray-500">{app.ownerEmail}</div>
                      <div className="text-[11px] font-mono text-gray-500">{app.ownerPhone}</div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {app.branches.length} branch(es)
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {app.documents.length} uploaded
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE[app.status].variant} size="sm" dot>
                        {STATUS_BADGE[app.status].label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedApp(app)}
                        leftIcon={<Eye className="w-3.5 h-3.5" />}
                      >
                        Inspect
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {/* Application Review Modal */}
      <Modal
        isOpen={Boolean(selectedApp)}
        onClose={() => {
          setSelectedApp(null);
          setReviewAction(null);
        }}
        title={
          selectedApp
            ? `Verification Review — ${selectedApp.businessName}`
            : 'Verification Review'
        }
        size="lg"
      >
        {selectedApp && (
          <div className="space-y-4 text-xs max-h-[75vh] overflow-y-auto pr-1">
            {/* Status & Quick Actions */}
            <div className="p-3 rounded-lg bg-sand-50 border border-sand-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant={STATUS_BADGE[selectedApp.status].variant} size="sm" dot>
                    {STATUS_BADGE[selectedApp.status].label}
                  </Badge>
                  <span className="font-mono text-[11px] text-gray-500">
                    Org ID: {selectedApp.organizationId}
                  </span>
                </div>
                {selectedApp.reviewRemarks && (
                  <p className="text-[11px] text-gray-700">
                    Latest Remarks: <strong>{selectedApp.reviewRemarks}</strong>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {selectedApp.status === 'SUBMITTED' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openActionModal('START_REVIEW')}
                  >
                    Start Review
                  </Button>
                )}
                {['SUBMITTED', 'UNDER_REVIEW', 'MORE_INFO_REQUIRED'].includes(
                  selectedApp.status
                ) && (
                  <>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => openActionModal('APPROVE')}
                      leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openActionModal('REQUEST_MORE_INFO')}
                      leftIcon={<MessageSquarePlus className="w-3.5 h-3.5" />}
                    >
                      Request Info
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => openActionModal('REJECT')}
                      leftIcon={<XCircle className="w-3.5 h-3.5" />}
                    >
                      Reject
                    </Button>
                  </>
                )}
                {selectedApp.status === 'APPROVED' && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => openActionModal('SUSPEND')}
                  >
                    Suspend
                  </Button>
                )}
                {selectedApp.status === 'SUSPENDED' && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => openActionModal('REINSTATE')}
                  >
                    Reinstate
                  </Button>
                )}
              </div>
            </div>

            {/* Action Confirmation Sub-form */}
            {reviewAction && (
              <form
                onSubmit={handleConfirmReview}
                className="p-3.5 rounded-lg border-2 border-brand-500/40 bg-brand-50/40 space-y-3"
              >
                <div className="font-bold text-gray-900">
                  Confirm Action: {reviewAction.replace(/_/g, ' ')}
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Review Remarks{' '}
                    {['REJECT', 'REQUEST_MORE_INFO', 'SUSPEND'].includes(reviewAction) && '*'}
                  </label>
                  <textarea
                    rows={2}
                    required={['REJECT', 'REQUEST_MORE_INFO', 'SUSPEND'].includes(reviewAction)}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Enter verification remarks for the audit log..."
                    className="w-full px-3 py-2 border border-sand-300 rounded-md bg-white focus:outline-none focus:border-brand-600"
                  />
                </div>
                {reviewAction === 'REQUEST_MORE_INFO' && (
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Specific Requested Items (one per line)
                    </label>
                    <textarea
                      rows={2}
                      value={requestedItemsText}
                      onChange={(e) => setRequestedItemsText(e.target.value)}
                      placeholder="Clearer scan of Pharmacist Registration&#10;Updated Retail Drug License expiry"
                      className="w-full px-3 py-2 border border-sand-300 rounded-md bg-white focus:outline-none focus:border-brand-600"
                    />
                  </div>
                )}
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setReviewAction(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" variant="primary" isLoading={isReviewing}>
                    Submit Decision
                  </Button>
                </div>
              </form>
            )}

            {/* Business & Registration Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-sand-200 rounded-lg p-3">
              <div>
                <span className="text-[10px] font-mono uppercase text-gray-500">Legal Entity</span>
                <p className="font-semibold text-gray-900">{selectedApp.legalName}</p>
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase text-gray-500">
                  License Number
                </span>
                <p className="font-mono font-semibold text-gray-900">
                  {selectedApp.licenseNumber}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase text-gray-500">Owner</span>
                <p className="text-gray-800">
                  {selectedApp.ownerName} ({selectedApp.ownerEmail} • {selectedApp.ownerPhone})
                </p>
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase text-gray-500">
                  Registered Pharmacist
                </span>
                <p className="text-gray-800">
                  {selectedApp.pharmacistName || '—'}{' '}
                  {selectedApp.pharmacistRegistrationNumber &&
                    `(${selectedApp.pharmacistRegistrationNumber})`}
                </p>
              </div>
              <div className="sm:col-span-2">
                <span className="text-[10px] font-mono uppercase text-gray-500">
                  Address & Branches ({selectedApp.branches.length})
                </span>
                <p className="text-gray-800">
                  {selectedApp.address}, {selectedApp.city}, {selectedApp.state} -{' '}
                  {selectedApp.pincode}
                </p>
              </div>
            </div>

            {/* Uploaded Documents */}
            <div className="space-y-2">
              <h3 className="font-mono font-bold text-[11px] uppercase text-gray-700 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-pine-700" />
                <span>Uploaded Supporting Documents ({selectedApp.documents.length})</span>
              </h3>
              {selectedApp.documents.length === 0 ? (
                <p className="text-gray-500 italic">No documents uploaded yet.</p>
              ) : (
                <div className="divide-y divide-sand-200 border border-sand-200 rounded-lg">
                  {selectedApp.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-gray-900">
                          {doc.documentType} — {doc.originalFileName}
                        </div>
                        <div className="font-mono text-[10px] text-gray-500 truncate">
                          {doc.mimeType} • {Math.round(doc.sizeBytes / 1024)} KB • SHA256:{' '}
                          {doc.checksumSha256.slice(0, 16)}...
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenDocument(selectedApp.id, doc.id)}
                        leftIcon={<Eye className="w-3.5 h-3.5" />}
                      >
                        Review Doc
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Verification History */}
            <div className="space-y-2">
              <h3 className="font-mono font-bold text-[11px] uppercase text-gray-700">
                Verification History & Audit Trail
              </h3>
              <div className="space-y-1.5">
                {selectedApp.history.map((h) => (
                  <div
                    key={h.id}
                    className="p-2 rounded border border-sand-200 bg-sand-50/50 flex justify-between gap-2"
                  >
                    <div>
                      <span className="font-bold">{h.toStatus}</span> by{' '}
                      <span className="font-semibold">{h.actorName}</span> ({h.actorRole}) —{' '}
                      <span className="text-gray-700">{h.remarks}</span>
                    </div>
                    <span className="font-mono text-[10px] text-gray-400 shrink-0">
                      {new Date(h.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Configurable Regulatory Document Requirements Modal */}
      <Modal
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title="Configure Required Verification Documents"
        size="lg"
      >
        <form onSubmit={handleSaveRequirements} className="space-y-3 text-xs">
          <p className="text-gray-600">
            Customize required and optional verification documents for your deployment jurisdiction without hardcoding regulatory rules.
          </p>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {editableReqs.map((req, idx) => (
              <div
                key={req.code}
                className="p-3 rounded border border-sand-200 bg-sand-50/50 flex items-start justify-between gap-3"
              >
                <div className="flex-1 space-y-1">
                  <div className="font-mono text-[10px] text-gray-500">{req.code}</div>
                  <input
                    type="text"
                    value={req.label}
                    onChange={(e) => {
                      const next = [...editableReqs];
                      next[idx] = { ...req, label: e.target.value };
                      setEditableReqs(next);
                    }}
                    className="w-full px-2 py-1 border border-sand-300 rounded font-semibold bg-white"
                  />
                  <input
                    type="text"
                    value={req.description}
                    onChange={(e) => {
                      const next = [...editableReqs];
                      next[idx] = { ...req, description: e.target.value };
                      setEditableReqs(next);
                    }}
                    className="w-full px-2 py-1 border border-sand-300 rounded text-[11px] bg-white"
                  />
                </div>
                <label className="flex items-center gap-1.5 font-semibold pt-4 shrink-0">
                  <input
                    type="checkbox"
                    checked={req.required}
                    onChange={(e) => {
                      const next = [...editableReqs];
                      next[idx] = { ...req, required: e.target.checked };
                      setEditableReqs(next);
                    }}
                  />
                  <span>Required</span>
                </label>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-sand-200">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setIsConfigOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="primary" isLoading={savingReqs}>
              Save Requirements
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
