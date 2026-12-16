import { apiClient, isMockMode, mockDelay, setAuthToken } from './client';

export type VerificationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'MORE_INFO_REQUIRED'
  | 'SUSPENDED';

export interface DocumentRequirement {
  code: string;
  label: string;
  description: string;
  required: boolean;
  applicableWhen?: string;
  allowedMimeTypes: string[];
  maxSizeBytes: number;
}

export interface OnboardingBranchInput {
  id?: string;
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  operatingHours?: string;
}

export interface UploadedDocumentRecord {
  id: string;
  applicationId: string;
  organizationId: string;
  documentType: string;
  originalFileName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  storageKey: string;
  uploadedById: string;
  uploadedAt: string;
}

export interface VerificationHistoryEntry {
  id: string;
  fromStatus: VerificationStatus | null;
  toStatus: VerificationStatus;
  actorId: string;
  actorName: string;
  actorRole: string;
  remarks: string;
  requestedItems?: string[];
  timestamp: string;
}

export interface PharmacyOnboardingApplication {
  id: string;
  organizationId: string;
  applicantUserId: string;
  businessName: string;
  legalName: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  licenseNumber: string;
  registrationAuthority?: string;
  taxRegistrationNumber?: string;
  pharmacistName?: string;
  pharmacistRegistrationNumber?: string;
  branches: OnboardingBranchInput[];
  documents: UploadedDocumentRecord[];
  status: VerificationStatus;
  reviewRemarks?: string;
  requestedItems?: string[];
  reviewedById?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  submittedAt?: string;
  approvedAt?: string;
  history: VerificationHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export type AdminReviewAction =
  | 'START_REVIEW'
  | 'APPROVE'
  | 'REJECT'
  | 'REQUEST_MORE_INFO'
  | 'SUSPEND'
  | 'REINSTATE';

// ====================================================
// Mock Mode Store (Synchronized interactive demo)
// ====================================================

const DEFAULT_MOCK_REQUIREMENTS: DocumentRequirement[] = [
  {
    code: 'PHARMACY_LICENSE',
    label: 'Retail Pharmacy / Drug Establishment License',
    description:
      'Applicable retail pharmacy or drug dispensing establishment license issued by the competent authority.',
    required: true,
    applicableWhen: 'Required for all retail dispensing establishments',
    allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    maxSizeBytes: 5 * 1024 * 1024,
  },
  {
    code: 'BUSINESS_REGISTRATION',
    label: 'Business / Legal Entity Registration',
    description:
      'Certificate of incorporation, partnership deed, or applicable business registration.',
    required: true,
    applicableWhen: 'Required for legal entity verification',
    allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    maxSizeBytes: 5 * 1024 * 1024,
  },
  {
    code: 'PHARMACIST_REGISTRATION',
    label: 'Registered Pharmacist Qualification / License',
    description: 'Valid registration certificate of the supervising or dispensing pharmacist.',
    required: true,
    applicableWhen: 'Required when dispensing prescription medicines',
    allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    maxSizeBytes: 5 * 1024 * 1024,
  },
  {
    code: 'OWNER_IDENTITY',
    label: 'Authorized Owner / Signatory Photo ID',
    description: 'Government-issued identification of the pharmacy owner or authorized signatory.',
    required: true,
    applicableWhen: 'Required for account ownership verification',
    allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    maxSizeBytes: 5 * 1024 * 1024,
  },
  {
    code: 'TAX_REGISTRATION',
    label: 'Applicable Tax / GST Registration',
    description: 'Applicable business tax registration document if registered for tax invoicing.',
    required: false,
    applicableWhen: 'Optional unless mandated by local tax threshold',
    allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    maxSizeBytes: 5 * 1024 * 1024,
  },
];

let mockRequirements: DocumentRequirement[] = [...DEFAULT_MOCK_REQUIREMENTS];
const mockDocContents = new Map<string, { mimeType: string; dataUrl: string }>();

let mockApplications: PharmacyOnboardingApplication[] = [
  {
    id: 'verif_pharm_4',
    organizationId: 'pharm_4',
    applicantUserId: 'usr_owner_4',
    businessName: 'LifeCare Meds & Diagnostics',
    legalName: 'LifeCare Healthcare Enterprises',
    ownerName: 'Anil Agarwal',
    ownerEmail: 'anil.agarwal@lifecaremeds.in',
    ownerPhone: '+91 98555 77889',
    contactEmail: 'admin@lifecaremeds.in',
    contactPhone: '+91 98555 77889',
    address: 'College Road, Near City Mall',
    city: 'Nashik',
    state: 'Maharashtra',
    pincode: '422005',
    licenseNumber: '20B/MH-NAS-332190',
    registrationAuthority: 'Maharashtra State Pharmacy & Drug Authority',
    taxRegistrationNumber: '27AABCL3344J5Z9',
    pharmacistName: 'Dr. Kavita Kulkarni',
    pharmacistRegistrationNumber: 'MH-REG-91827',
    branches: [
      {
        id: 'br_lifecare_1',
        name: 'LifeCare Main Dispensary - College Road',
        address: 'College Road, Near City Mall',
        city: 'Nashik',
        state: 'Maharashtra',
        pincode: '422005',
        phone: '+91 98555 77889',
        operatingHours: '08:30 AM - 10:30 PM',
      },
    ],
    documents: [
      {
        id: 'doc_seed_1',
        applicationId: 'verif_pharm_4',
        organizationId: 'pharm_4',
        documentType: 'PHARMACY_LICENSE',
        originalFileName: 'lifecare_retail_license.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 245120,
        checksumSha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        storageKey: 'verif_pharm_4/doc_seed_1.pdf',
        uploadedById: 'usr_owner_4',
        uploadedAt: '2026-12-01T10:15:00Z',
      },
      {
        id: 'doc_seed_2',
        applicationId: 'verif_pharm_4',
        organizationId: 'pharm_4',
        documentType: 'BUSINESS_REGISTRATION',
        originalFileName: 'lifecare_incorporation.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 184320,
        checksumSha256: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
        storageKey: 'verif_pharm_4/doc_seed_2.pdf',
        uploadedById: 'usr_owner_4',
        uploadedAt: '2026-12-01T10:17:00Z',
      },
      {
        id: 'doc_seed_3',
        applicationId: 'verif_pharm_4',
        organizationId: 'pharm_4',
        documentType: 'PHARMACIST_REGISTRATION',
        originalFileName: 'pharmacist_certificate.png',
        mimeType: 'image/png',
        sizeBytes: 312400,
        checksumSha256: '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae',
        storageKey: 'verif_pharm_4/doc_seed_3.png',
        uploadedById: 'usr_owner_4',
        uploadedAt: '2026-12-01T10:19:00Z',
      },
      {
        id: 'doc_seed_4',
        applicationId: 'verif_pharm_4',
        organizationId: 'pharm_4',
        documentType: 'OWNER_IDENTITY',
        originalFileName: 'owner_id_verified.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 158200,
        checksumSha256: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
        storageKey: 'verif_pharm_4/doc_seed_4.jpg',
        uploadedById: 'usr_owner_4',
        uploadedAt: '2026-12-01T10:21:00Z',
      },
    ],
    status: 'SUBMITTED',
    submittedAt: '2026-12-01T10:25:00Z',
    history: [
      {
        id: 'vh_seed_1',
        fromStatus: null,
        toStatus: 'DRAFT',
        actorId: 'usr_owner_4',
        actorName: 'Anil Agarwal',
        actorRole: 'PHARMACY_OWNER',
        remarks: 'Initial pharmacy onboarding draft created.',
        timestamp: '2026-12-01T10:10:00Z',
      },
      {
        id: 'vh_seed_2',
        fromStatus: 'DRAFT',
        toStatus: 'SUBMITTED',
        actorId: 'usr_owner_4',
        actorName: 'Anil Agarwal',
        actorRole: 'PHARMACY_OWNER',
        remarks: 'Uploaded supporting documents and submitted for platform verification.',
        timestamp: '2026-12-01T10:25:00Z',
      },
    ],
    createdAt: '2026-12-01T10:10:00Z',
    updatedAt: '2026-12-01T10:25:00Z',
  },
];

export const verificationApi = {
  async getRequirements(): Promise<DocumentRequirement[]> {
    if (!isMockMode()) {
      return apiClient.get<DocumentRequirement[]>('/verification/requirements');
    }
    await mockDelay(100);
    return mockRequirements.map((r) => ({ ...r }));
  },

  async updateRequirements(requirements: DocumentRequirement[]): Promise<DocumentRequirement[]> {
    if (!isMockMode()) {
      return apiClient.put<DocumentRequirement[]>('/verification/requirements', { requirements });
    }
    await mockDelay(150);
    mockRequirements = requirements.map((r) => ({ ...r }));
    return mockRequirements;
  },

  async registerPharmacy(payload: {
    businessName: string;
    legalName?: string;
    ownerName: string;
    ownerEmail: string;
    ownerPhone: string;
    password: string;
    contactEmail: string;
    contactPhone: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    licenseNumber: string;
    registrationAuthority?: string;
    taxRegistrationNumber?: string;
    pharmacistName?: string;
    pharmacistRegistrationNumber?: string;
    branches: OnboardingBranchInput[];
  }): Promise<{ token: string; user: any; application: PharmacyOnboardingApplication }> {
    if (!isMockMode()) {
      const res = await apiClient.post<{
        token: string;
        user: any;
        application: PharmacyOnboardingApplication;
      }>('/verification/register', payload);
      if (res.token) setAuthToken(res.token);
      return res;
    }

    await mockDelay(250);
    const now = new Date().toISOString();
    const orgId = `pharm_${Date.now()}`;
    const userId = `usr_owner_${Date.now()}`;
    const appId = `verif_${Date.now()}`;
    const app: PharmacyOnboardingApplication = {
      id: appId,
      organizationId: orgId,
      applicantUserId: userId,
      businessName: payload.businessName,
      legalName: payload.legalName || payload.businessName,
      ownerName: payload.ownerName,
      ownerEmail: payload.ownerEmail,
      ownerPhone: payload.ownerPhone,
      contactEmail: payload.contactEmail,
      contactPhone: payload.contactPhone,
      address: payload.address,
      city: payload.city,
      state: payload.state,
      pincode: payload.pincode,
      licenseNumber: payload.licenseNumber,
      registrationAuthority: payload.registrationAuthority,
      taxRegistrationNumber: payload.taxRegistrationNumber,
      pharmacistName: payload.pharmacistName,
      pharmacistRegistrationNumber: payload.pharmacistRegistrationNumber,
      branches: payload.branches.map((b, i) => ({
        ...b,
        id: `br_${Date.now()}_${i}`,
      })),
      documents: [],
      status: 'DRAFT',
      history: [
        {
          id: `vh_${Date.now()}`,
          fromStatus: null,
          toStatus: 'DRAFT',
          actorId: userId,
          actorName: payload.ownerName,
          actorRole: 'PHARMACY_OWNER',
          remarks: 'Pharmacy onboarding application registered as Draft.',
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    mockApplications = [app, ...mockApplications];
    return {
      token: `mock_owner_token_${userId}`,
      user: {
        id: userId,
        name: payload.ownerName,
        email: payload.ownerEmail,
        phone: payload.ownerPhone,
        role: 'PHARMACY_OWNER',
        pharmacyId: orgId,
        status: 'ACTIVE',
      },
      application: app,
    };
  },

  async listApplications(params?: {
    status?: string;
    search?: string;
  }): Promise<PharmacyOnboardingApplication[]> {
    if (!isMockMode()) {
      return apiClient.get<PharmacyOnboardingApplication[]>('/verification/applications', {
        params: params as any,
      });
    }

    await mockDelay(140);
    let list = [...mockApplications];
    if (params?.status && params.status !== 'ALL') {
      list = list.filter((a) => a.status === params.status);
    }
    if (params?.search && params.search.trim()) {
      const q = params.search.toLowerCase().trim();
      list = list.filter(
        (a) =>
          a.businessName.toLowerCase().includes(q) ||
          a.licenseNumber.toLowerCase().includes(q) ||
          a.ownerName.toLowerCase().includes(q)
      );
    }
    return list;
  },

  async getApplication(id: string): Promise<PharmacyOnboardingApplication> {
    if (!isMockMode()) {
      return apiClient.get<PharmacyOnboardingApplication>(`/verification/applications/${id}`);
    }
    await mockDelay(100);
    const app = mockApplications.find((a) => a.id === id);
    if (!app) throw new Error(`Application '${id}' not found.`);
    return { ...app };
  },

  async updateApplication(
    id: string,
    updates: Partial<PharmacyOnboardingApplication>
  ): Promise<PharmacyOnboardingApplication> {
    if (!isMockMode()) {
      return apiClient.put<PharmacyOnboardingApplication>(
        `/verification/applications/${id}`,
        updates
      );
    }
    await mockDelay(150);
    const idx = mockApplications.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error(`Application '${id}' not found.`);
    mockApplications[idx] = {
      ...mockApplications[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    return mockApplications[idx];
  },

  async uploadDocument(
    applicationId: string,
    payload: {
      documentType: string;
      fileName: string;
      mimeType: string;
      contentBase64: string;
    }
  ): Promise<UploadedDocumentRecord> {
    if (!isMockMode()) {
      return apiClient.post<UploadedDocumentRecord>(
        `/verification/applications/${applicationId}/documents`,
        payload
      );
    }

    await mockDelay(180);
    const idx = mockApplications.findIndex((a) => a.id === applicationId);
    if (idx === -1) throw new Error(`Application '${applicationId}' not found.`);
    const docId = `doc_${Date.now()}`;
    const doc: UploadedDocumentRecord = {
      id: docId,
      applicationId,
      organizationId: mockApplications[idx].organizationId,
      documentType: payload.documentType,
      originalFileName: payload.fileName,
      mimeType: payload.mimeType,
      sizeBytes: Math.max(128, Math.round((payload.contentBase64.length * 3) / 4)),
      checksumSha256: 'mock-sha256-' + docId,
      storageKey: `${applicationId}/${docId}`,
      uploadedById: mockApplications[idx].applicantUserId,
      uploadedAt: new Date().toISOString(),
    };

    mockDocContents.set(docId, {
      mimeType: payload.mimeType,
      dataUrl: payload.contentBase64.startsWith('data:')
        ? payload.contentBase64
        : `data:${payload.mimeType};base64,${payload.contentBase64}`,
    });

    const docs = [...mockApplications[idx].documents];
    const existingDocIdx = docs.findIndex((d) => d.documentType === payload.documentType);
    if (existingDocIdx >= 0) docs[existingDocIdx] = doc;
    else docs.push(doc);

    mockApplications[idx] = {
      ...mockApplications[idx],
      documents: docs,
      updatedAt: new Date().toISOString(),
    };
    return doc;
  },

  async submitApplication(
    applicationId: string,
    notes?: string
  ): Promise<PharmacyOnboardingApplication> {
    if (!isMockMode()) {
      return apiClient.post<PharmacyOnboardingApplication>(
        `/verification/applications/${applicationId}/submit`,
        { notes }
      );
    }

    await mockDelay(180);
    const idx = mockApplications.findIndex((a) => a.id === applicationId);
    if (idx === -1) throw new Error(`Application '${applicationId}' not found.`);
    const app = mockApplications[idx];
    const reqs = mockRequirements.filter((r) => r.required);
    const uploaded = new Set(app.documents.map((d) => d.documentType));
    const missing = reqs.filter((r) => !uploaded.has(r.code));
    if (missing.length > 0) {
      throw new Error(
        `Missing required supporting documents: ${missing.map((m) => m.label).join(', ')}`
      );
    }
    const now = new Date().toISOString();
    const prev = app.status;
    app.status = 'SUBMITTED';
    app.submittedAt = now;
    app.updatedAt = now;
    app.reviewRemarks = undefined;
    app.requestedItems = undefined;
    app.history = [
      ...app.history,
      {
        id: `vh_${Date.now()}`,
        fromStatus: prev,
        toStatus: 'SUBMITTED',
        actorId: app.applicantUserId,
        actorName: app.ownerName,
        actorRole: 'PHARMACY_OWNER',
        remarks: notes || 'Submitted for verification review.',
        timestamp: now,
      },
    ];
    return { ...app };
  },

  async reviewApplication(
    applicationId: string,
    payload: { action: AdminReviewAction; remarks?: string; requestedItems?: string[] }
  ): Promise<PharmacyOnboardingApplication> {
    if (!isMockMode()) {
      return apiClient.post<PharmacyOnboardingApplication>(
        `/verification/applications/${applicationId}/review`,
        payload
      );
    }

    await mockDelay(200);
    const idx = mockApplications.findIndex((a) => a.id === applicationId);
    if (idx === -1) throw new Error(`Application '${applicationId}' not found.`);
    const app = mockApplications[idx];
    const prev = app.status;

    const statusMap: Record<AdminReviewAction, VerificationStatus> = {
      START_REVIEW: 'UNDER_REVIEW',
      APPROVE: 'APPROVED',
      REJECT: 'REJECTED',
      REQUEST_MORE_INFO: 'MORE_INFO_REQUIRED',
      SUSPEND: 'SUSPENDED',
      REINSTATE: 'APPROVED',
    };

    const next = statusMap[payload.action];
    const now = new Date().toISOString();
    app.status = next;
    app.reviewRemarks =
      payload.remarks || `Application status changed from ${prev} to ${next}.`;
    app.requestedItems =
      payload.action === 'REQUEST_MORE_INFO' ? payload.requestedItems || [] : undefined;
    app.reviewedAt = now;
    app.reviewedByName = 'Platform Compliance Admin';
    app.updatedAt = now;
    if (next === 'APPROVED') app.approvedAt = now;

    app.history = [
      ...app.history,
      {
        id: `vh_${Date.now()}`,
        fromStatus: prev,
        toStatus: next,
        actorId: 'usr_admin',
        actorName: 'Platform Compliance Admin',
        actorRole: 'PLATFORM_ADMIN',
        remarks: app.reviewRemarks,
        requestedItems: app.requestedItems,
        timestamp: now,
      },
    ];

    return { ...app };
  },

  async downloadDocumentBlob(applicationId: string, docId: string): Promise<string> {
    if (!isMockMode()) {
      const token = localStorage.getItem('medbazar_auth_token');
      const base = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '');
      const res = await fetch(
        `${base}/verification/applications/${applicationId}/documents/${docId}/download`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        }
      );
      if (!res.ok) {
        throw new Error('Unauthorized or failed to download secure document.');
      }
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    }

    await mockDelay(100);
    const saved = mockDocContents.get(docId);
    if (saved) return saved.dataUrl;
    // Seeded sample PDF blob preview
    const sampleText = `Med Bazar Verified Document Placeholder (ID: ${docId})`;
    return `data:text/plain;charset=utf-8,${encodeURIComponent(sampleText)}`;
  },
};
