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
