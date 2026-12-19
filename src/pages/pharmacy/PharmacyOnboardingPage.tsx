import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck,
  FileText,
  Info,
  Lock,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LoadingState } from '@/components/ui/LoadingState';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import {
  DocumentRequirement,
  OnboardingBranchInput,
  PharmacyOnboardingApplication,
  VerificationStatus,
  verificationApi,
} from '@/services/api/verificationApi';

const STATUS_BADGE_MAP: Record<
  VerificationStatus,
  { variant: 'neutral' | 'info' | 'warning' | 'success' | 'danger' | 'brand'; label: string }
> = {
  DRAFT: { variant: 'neutral', label: 'Draft' },
  SUBMITTED: { variant: 'info', label: 'Submitted' },
  UNDER_REVIEW: { variant: 'brand', label: 'Under Review' },
  APPROVED: { variant: 'success', label: 'Approved & Active' },
  REJECTED: { variant: 'danger', label: 'Rejected' },
  MORE_INFO_REQUIRED: { variant: 'warning', label: 'More Information Required' },
  SUSPENDED: { variant: 'danger', label: 'Suspended' },
};

export const PharmacyOnboardingPage: React.FC<{ standalone?: boolean }> = ({
  standalone = false,
}) => {
  const { showToast } = useToast();
  const { user } = useAuth();

  const [requirements, setRequirements] = useState<DocumentRequirement[]>([]);
  const [application, setApplication] = useState<PharmacyOnboardingApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingType, setUploadingType] = useState<string | null>(null);

  // Registration / Draft form state
  const [businessName, setBusinessName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [password, setPassword] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Pune');
  const [stateName, setStateName] = useState('Maharashtra');
  const [pincode, setPincode] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [registrationAuthority, setRegistrationAuthority] = useState('');
  const [taxRegistrationNumber, setTaxRegistrationNumber] = useState('');
  const [pharmacistName, setPharmacistName] = useState('');
  const [pharmacistRegistrationNumber, setPharmacistRegistrationNumber] = useState('');
  const [branches, setBranches] = useState<OnboardingBranchInput[]>([
    {
      name: '',
      address: '',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '',
      phone: '',
      operatingHours: '09:00 AM - 10:00 PM',
    },
  ]);

  const populateForm = (app: PharmacyOnboardingApplication) => {
    setBusinessName(app.businessName);
    setLegalName(app.legalName);
    setOwnerName(app.ownerName);
    setOwnerEmail(app.ownerEmail);
    setOwnerPhone(app.ownerPhone);
    setContactEmail(app.contactEmail);
    setContactPhone(app.contactPhone);
    setAddress(app.address);
    setCity(app.city);
    setStateName(app.state);
    setPincode(app.pincode);
    setLicenseNumber(app.licenseNumber);
    setRegistrationAuthority(app.registrationAuthority || '');
    setTaxRegistrationNumber(app.taxRegistrationNumber || '');
    setPharmacistName(app.pharmacistName || '');
    setPharmacistRegistrationNumber(app.pharmacistRegistrationNumber || '');
    setBranches(app.branches.length > 0 ? app.branches : branches);
  };

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const reqs = await verificationApi.getRequirements();
      setRequirements(reqs);

      if (user && !standalone) {
        const apps = await verificationApi.listApplications().catch(() => []);
        if (apps.length > 0) {
          setApplication(apps[0]);
          populateForm(apps[0]);
        }
      }
    } catch (err: any) {
      showToast('Error', err.message || 'Unable to load onboarding requirements.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, standalone]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveOrRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);

      const preparedBranches = branches.map((b) => ({
        ...b,
        name: b.name.trim() || `${businessName} - Main Branch`,
        address: b.address.trim() || address,
        city: b.city.trim() || city,
        state: b.state.trim() || stateName,
        pincode: b.pincode.trim() || pincode,
        phone: b.phone.trim() || contactPhone,
      }));

      if (!application) {
        const res = await verificationApi.registerPharmacy({
          businessName,
          legalName: legalName || businessName,
          ownerName,
          ownerEmail,
          ownerPhone,
          password: password || 'MedBazar@2026',
          contactEmail,
          contactPhone,
          address,
          city,
          state: stateName,
          pincode,
          licenseNumber,
          registrationAuthority: registrationAuthority || undefined,
          taxRegistrationNumber: taxRegistrationNumber || undefined,
          pharmacistName: pharmacistName || undefined,
          pharmacistRegistrationNumber: pharmacistRegistrationNumber || undefined,
          branches: preparedBranches,
        });
        setApplication(res.application);
        showToast(
          'Draft Created',
          'Pharmacy application saved as Draft. Upload required documents below to submit.',
          'success'
        );
      } else {
        const updated = await verificationApi.updateApplication(application.id, {
          businessName,
          legalName: legalName || businessName,
          ownerName,
          ownerEmail,
          ownerPhone,
          contactEmail,
          contactPhone,
          address,
          city,
          state: stateName,
          pincode,
          licenseNumber,
          registrationAuthority: registrationAuthority || undefined,
          taxRegistrationNumber: taxRegistrationNumber || undefined,
          pharmacistName: pharmacistName || undefined,
          pharmacistRegistrationNumber: pharmacistRegistrationNumber || undefined,
          branches: preparedBranches,
        });
        setApplication(updated);
        showToast('Draft Updated', 'Application details saved.', 'success');
      }
    } catch (err: any) {
      showToast('Save Failed', err.message || 'Please check required fields.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileUpload = async (docType: string, file: File | null) => {
    if (!file || !application) return;

    const req = requirements.find((r) => r.code === docType);
    const maxBytes = req?.maxSizeBytes || 5 * 1024 * 1024;
    const allowed = req?.allowedMimeTypes || [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowed.includes(file.type)) {
      showToast(
        'Invalid File Type',
        `Allowed formats: PDF, JPG, PNG, WEBP. Received: ${file.type || 'unknown'}.`,
        'error'
      );
      return;
    }

    if (file.size > maxBytes) {
      showToast(
        'File Too Large',
        `Maximum allowed size is ${Math.round((maxBytes / (1024 * 1024)) * 10) / 10} MB.`,
        'error'
      );
      return;
    }

    try {
      setUploadingType(docType);
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });

      await verificationApi.uploadDocument(application.id, {
        documentType: docType,
        fileName: file.name,
        mimeType: file.type,
        contentBase64: base64,
      });

      const refreshed = await verificationApi.getApplication(application.id);
      setApplication(refreshed);
      showToast('Document Uploaded', `${file.name} securely stored.`, 'success');
    } catch (err: any) {
      showToast('Upload Failed', err.message || 'Document validation failed.', 'error');
    } finally {
      setUploadingType(null);
    }
  };

  const handleSubmitForReview = async () => {
    if (!application) return;
    try {
      setSubmitting(true);
      const submitted = await verificationApi.submitApplication(application.id);
      setApplication(submitted);
      showToast(
        'Application Submitted',
        'Your pharmacy onboarding application is now queued for Platform Admin review.',
        'success'
      );
    } catch (err: any) {
      showToast('Submission Blocked', err.message || 'Missing required documents.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePreviewDocument = async (docId: string) => {
    if (!application) return;
    try {
      const url = await verificationApi.downloadDocumentBlob(application.id, docId);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      showToast('Access Denied', err.message || 'Could not open document.', 'error');
    }
  };

  const isEditable =
    !application ||
    ['DRAFT', 'MORE_INFO_REQUIRED', 'REJECTED'].includes(application.status);

  if (loading) {
    return (
      <div className="py-16">
        <LoadingState message="Loading pharmacy onboarding & configurable compliance checklist..." />
      </div>
    );
  }

  return (
    <div className={standalone ? 'min-h-screen bg-sand-50 py-8 px-4 sm:px-6' : ''}>
      <div className="max-w-5xl mx-auto space-y-5 font-sans text-ink">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-sand-300 pb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-pine-700" />
                <span>Pharmacy Onboarding & Verification</span>
              </h1>
              {application && (
                <Badge variant={STATUS_BADGE_MAP[application.status].variant} size="sm" dot>
                  {STATUS_BADGE_MAP[application.status].label}
                </Badge>
              )}
            </div>
            <p className="text-xs text-ink-muted mt-1">
              Submit your pharmacy registration, branch locations, and required supporting documents for administrator approval.
            </p>
          </div>
          {standalone && (
            <Link
              to="/login"
              className="text-xs font-semibold text-pine-700 hover:underline shrink-0"
            >
              Already verified? Sign in →
            </Link>
          )}
        </div>

        {/* Status / Access Restriction Banner */}
        {application && application.status !== 'APPROVED' && (
          <div
            className={`rounded-lg border px-4 py-3 flex items-start gap-3 text-xs ${
              application.status === 'REJECTED' || application.status === 'SUSPENDED'
                ? 'bg-status-danger-bg border-status-danger-border text-status-danger'
                : application.status === 'MORE_INFO_REQUIRED'
                ? 'bg-status-warning-bg border-status-warning-border text-status-warning'
                : 'bg-status-info-bg border-status-info-border text-sky-900'
            }`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">
                Verification Status: {STATUS_BADGE_MAP[application.status].label}
              </p>
              <p>
                Until approved by a Platform Administrator, your pharmacy cannot publish medicines or accept customer orders.
              </p>
              {application.reviewRemarks && (
                <p className="font-mono text-[11px] bg-surface px-2 py-1 rounded border border-current/20">
                  Admin Remarks: {application.reviewRemarks}
                </p>
              )}
              {application.requestedItems && application.requestedItems.length > 0 && (
                <ul className="list-disc pl-4 text-[11px]">
                  {application.requestedItems.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {application && application.status === 'APPROVED' && (
          <div className="rounded-lg border border-status-success-border bg-status-success-bg px-4 py-3 flex items-center justify-between gap-3 text-xs text-emerald-900">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-status-success shrink-0" />
              <div>
                <p className="font-bold">Pharmacy Verified & Active</p>
                <p className="text-status-success">
                  Your organization is approved to publish medicines and accept online & POS customer orders.
                </p>
              </div>
            </div>
            <Link
              to="/pharmacy"
              className="font-semibold text-pine-800 hover:underline shrink-0"
            >
              Open Dispensary Console →
            </Link>
          </div>
        )}

        {/* Step 1: Registration & Business Details */}
        <form onSubmit={handleSaveOrRegister} className="space-y-4">
          <Card className="border-sand-300">
            <CardHeader className="bg-sand-50/70 py-3">
              <div>
                <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-ink">
                  1. Pharmacy Business, Owner & Registration Details
                </h2>
                <p className="text-[11px] text-ink-muted">
                  Only necessary operational & applicable regulatory details are collected
                </p>
              </div>
            </CardHeader>
            <CardBody className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-ink-muted mb-1">
                  Pharmacy / Store Name *
                </label>
                <input
                  type="text"
                  required
                  disabled={!isEditable}
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. HealthFirst Pharmacy"
                  className="w-full px-3 py-2 border border-sand-300 rounded-md focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                />
              </div>
              <div>
                <label className="block font-semibold text-ink-muted mb-1">
                  Registered Legal Entity Name
                </label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  placeholder="e.g. HealthFirst Chemists Pvt Ltd"
                  className="w-full px-3 py-2 border border-sand-300 rounded-md focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                />
              </div>

              <div>
                <label className="block font-semibold text-ink-muted mb-1">
                  Owner Full Name *
                </label>
                <input
                  type="text"
                  required
                  disabled={!isEditable}
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full px-3 py-2 border border-sand-300 rounded-md focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                />
              </div>
              <div>
                <label className="block font-semibold text-ink-muted mb-1">
                  Owner Email *
                </label>
                <input
                  type="email"
                  required
                  disabled={!isEditable}
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-sand-300 rounded-md focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                />
              </div>

              <div>
                <label className="block font-semibold text-ink-muted mb-1">
                  Owner Phone *
                </label>
                <input
                  type="text"
                  required
                  disabled={!isEditable}
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-sand-300 rounded-md focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                />
              </div>
              {!application && (
                <div>
                  <label className="block font-semibold text-ink-muted mb-1">
                    Account Password (min 8 chars) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create owner portal password"
                    className="w-full px-3 py-2 border border-sand-300 rounded-md focus:outline-none focus:border-pine-700"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-ink-muted mb-1">
                  Business Contact Email *
                </label>
                <input
                  type="email"
                  required
                  disabled={!isEditable}
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-sand-300 rounded-md focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                />
              </div>
              <div>
                <label className="block font-semibold text-ink-muted mb-1">
                  Business Contact Phone *
                </label>
                <input
                  type="text"
                  required
                  disabled={!isEditable}
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-sand-300 rounded-md focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-ink-muted mb-1">
                  Business Registered Address *
                </label>
                <input
                  type="text"
                  required
                  disabled={!isEditable}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-sand-300 rounded-md focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                />
              </div>

              <div>
                <label className="block font-semibold text-ink-muted mb-1">City *</label>
                <input
                  type="text"
                  required
                  disabled={!isEditable}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 border border-sand-300 rounded-md focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-ink-muted mb-1">State *</label>
                  <input
                    type="text"
                    required
                    disabled={!isEditable}
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full px-3 py-2 border border-sand-300 rounded-md focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-ink-muted mb-1">PIN / Postal *</label>
                  <input
                    type="text"
                    required
                    disabled={!isEditable}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    className="w-full px-3 py-2 border border-sand-300 rounded-md focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-ink-muted mb-1">
                  Pharmacy License / Registration Number *
                </label>
                <input
                  type="text"
                  required
                  disabled={!isEditable}
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder="Applicable retail pharmacy license ID"
                  className="w-full px-3 py-2 border border-sand-300 rounded-md font-mono focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                />
              </div>
              <div>
                <label className="block font-semibold text-ink-muted mb-1">
                  Applicable Tax / GST Registration (Optional)
                </label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={taxRegistrationNumber}
                  onChange={(e) => setTaxRegistrationNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-sand-300 rounded-md font-mono focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                />
              </div>

              <div>
                <label className="block font-semibold text-ink-muted mb-1">
                  Supervising Pharmacist Name
                </label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={pharmacistName}
                  onChange={(e) => setPharmacistName(e.target.value)}
                  className="w-full px-3 py-2 border border-sand-300 rounded-md focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                />
              </div>
              <div>
                <label className="block font-semibold text-ink-muted mb-1">
                  Pharmacist Registration ID
                </label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={pharmacistRegistrationNumber}
                  onChange={(e) => setPharmacistRegistrationNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-sand-300 rounded-md font-mono focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                />
              </div>
            </CardBody>
          </Card>

          {/* Branch Information */}
          <Card className="border-sand-300">
            <CardHeader className="bg-sand-50/70 py-3">
              <div>
                <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-ink">
                  2. Branch Dispensary Location(s)
                </h2>
                <p className="text-[11px] text-ink-muted">
                  At least one operating branch must be registered
                </p>
              </div>
              {isEditable && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setBranches([
                      ...branches,
                      {
                        name: '',
                        address: '',
                        city,
                        state: stateName,
                        pincode,
                        phone: contactPhone,
                        operatingHours: '09:00 AM - 10:00 PM',
                      },
                    ])
                  }
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                >
                  Add Branch
                </Button>
              )}
            </CardHeader>
            <CardBody className="p-4 space-y-3 text-xs">
              {branches.map((br, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-md border border-sand-200 bg-sand-50/50 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                >
                  <div>
                    <label className="block font-semibold text-ink-muted mb-1">
                      Branch Name *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!isEditable}
                      value={br.name}
                      onChange={(e) => {
                        const next = [...branches];
                        next[idx] = { ...br, name: e.target.value };
                        setBranches(next);
                      }}
                      placeholder="Main Dispensary"
                      className="w-full px-2.5 py-1.5 border border-sand-300 rounded focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-ink-muted mb-1">
                      Branch Address *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!isEditable}
                      value={br.address}
                      onChange={(e) => {
                        const next = [...branches];
                        next[idx] = { ...br, address: e.target.value };
                        setBranches(next);
                      }}
                      className="w-full px-2.5 py-1.5 border border-sand-300 rounded focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <label className="block font-semibold text-ink-muted mb-1">
                        Branch Phone *
                      </label>
                      <input
                        type="text"
                        required
                        disabled={!isEditable}
                        value={br.phone}
                        onChange={(e) => {
                          const next = [...branches];
                          next[idx] = { ...br, phone: e.target.value };
                          setBranches(next);
                        }}
                        className="w-full px-2.5 py-1.5 border border-sand-300 rounded focus:outline-none focus:border-pine-700 disabled:bg-surface-hover"
                      />
                    </div>
                    {isEditable && branches.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setBranches(branches.filter((_, i) => i !== idx))}
                        className="p-2 text-status-danger hover:bg-status-danger-bg rounded"
                        title="Remove branch"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {isEditable && (
                <div className="flex justify-end pt-2">
                  <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
                    {application ? 'Save Draft Updates' : 'Save Draft & Continue to Documents'}
                  </Button>
                </div>
              )}
            </CardBody>
          </Card>
        </form>

        {/* Step 3: Configurable Supporting Documents Upload */}
        <Card className="border-sand-300">
          <CardHeader className="bg-sand-50/70 py-3">
            <div>
              <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-ink">
                3. Required Supporting Documents (Secure Private Upload)
              </h2>
              <p className="text-[11px] text-ink-muted">
                Documents are validated for file signature & size and stored privately. Only authorized admins and your account can view them.
              </p>
            </div>
            <Lock className="w-4 h-4 text-pine-700" />
          </CardHeader>
          <CardBody className="p-4 space-y-3">
            {!application && (
              <div className="p-3 rounded-md bg-status-warning-bg border border-status-warning-border text-xs text-status-warning flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" />
                <span>
                  Save your pharmacy details above first to create your Draft application and unlock secure document uploads.
                </span>
              </div>
            )}

            <div className="divide-y divide-sand-200 border border-sand-200 rounded-lg">
              {requirements.map((req) => {
                const uploaded = application?.documents.find(
                  (d) => d.documentType === req.code
                );
                return (
                  <div
                    key={req.code}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-ink">{req.label}</span>
                        <Badge variant={req.required ? 'brand' : 'neutral'} size="sm">
                          {req.required ? 'Required' : 'Optional'}
                        </Badge>
                        {uploaded && (
                          <Badge variant="success" size="sm">
                            Uploaded
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-ink-muted">{req.description}</p>
                      {uploaded && (
                        <div className="text-[11px] font-mono text-pine-800 pt-0.5 flex items-center gap-3">
                          <span>
                            {uploaded.originalFileName} ({Math.round(uploaded.sizeBytes / 1024)} KB)
                          </span>
                          <button
                            type="button"
                            onClick={() => handlePreviewDocument(uploaded.id)}
                            className="underline font-semibold hover:text-pine-900"
                          >
                            View Securely
                          </button>
                        </div>
                      )}
                    </div>

                    {application && isEditable && (
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-sand-300 bg-surface hover:bg-sand-50 font-semibold text-xs cursor-pointer shrink-0 shadow-sm">
                        <Upload className="w-3.5 h-3.5 text-pine-700" />
                        <span>
                          {uploadingType === req.code
                            ? 'Uploading...'
                            : uploaded
                            ? 'Replace File'
                            : 'Upload PDF / Image'}
                        </span>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,.webp"
                          disabled={uploadingType === req.code}
                          onChange={(e) =>
                            handleFileUpload(req.code, e.target.files?.[0] || null)
                          }
                          className="sr-only"
                        />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>

            {application && isEditable && (
              <div className="flex items-center justify-between pt-2">
                <span className="text-[11px] text-ink-muted">
                  Ensure all required documents are uploaded before submitting for review.
                </span>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  isLoading={submitting}
                  onClick={handleSubmitForReview}
                  leftIcon={<Send className="w-3.5 h-3.5" />}
                >
                  {application.status === 'DRAFT'
                    ? 'Submit for Verification'
                    : 'Resubmit Application'}
                </Button>
              </div>
            )}
          </CardBody>
        </Card>

        {/* Verification History */}
        {application && application.history.length > 0 && (
          <Card className="border-sand-300">
            <CardHeader className="bg-sand-50/70 py-3">
              <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-ink">
                Verification Audit History
              </h2>
            </CardHeader>
            <CardBody className="p-4 space-y-2.5">
              {application.history.map((h) => (
                <div
                  key={h.id}
                  className="p-2.5 rounded border border-sand-200 bg-sand-50/40 flex items-start justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant={STATUS_BADGE_MAP[h.toStatus].variant} size="sm">
                        {h.toStatus}
                      </Badge>
                      <span className="font-semibold text-ink">{h.actorName}</span>
                      <span className="text-[10px] font-mono text-ink-muted">
                        ({h.actorRole})
                      </span>
                    </div>
                    <p className="text-ink-muted mt-1">{h.remarks}</p>
                  </div>
                  <span className="font-mono text-[10px] text-ink-subtle shrink-0">
                    {new Date(h.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
};
