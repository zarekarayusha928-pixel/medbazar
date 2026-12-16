import { DocumentRequirement } from './types.js';

export const DEFAULT_ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];

export const DEFAULT_MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Default configurable document requirements template.
 * Kept configurable (never hardcoded as rigid jurisdiction law) so platform administrators
 * can tailor required documents to applicable regional regulations before production use.
 */
const DEFAULT_DOCUMENT_REQUIREMENTS: DocumentRequirement[] = [
  {
    code: 'PHARMACY_LICENSE',
    label: 'Retail Pharmacy / Drug Establishment License',
    description:
      'Applicable retail pharmacy or drug dispensing establishment license issued by the competent health/drug authority.',
    required: true,
    applicableWhen: 'Required for all retail dispensing establishments',
    allowedMimeTypes: DEFAULT_ALLOWED_MIME_TYPES,
    maxSizeBytes: DEFAULT_MAX_DOCUMENT_SIZE_BYTES,
  },
  {
    code: 'BUSINESS_REGISTRATION',
    label: 'Business / Legal Entity Registration',
    description:
      'Certificate of incorporation, partnership deed, shop establishment certificate, or applicable business registration.',
    required: true,
    applicableWhen: 'Required for legal entity verification',
    allowedMimeTypes: DEFAULT_ALLOWED_MIME_TYPES,
    maxSizeBytes: DEFAULT_MAX_DOCUMENT_SIZE_BYTES,
  },
  {
    code: 'PHARMACIST_REGISTRATION',
    label: 'Registered Pharmacist Qualification / License',
    description:
      'Valid registration certificate of the supervising or dispensing pharmacist on duty.',
    required: true,
    applicableWhen: 'Required when dispensing prescription medicines',
    allowedMimeTypes: DEFAULT_ALLOWED_MIME_TYPES,
    maxSizeBytes: DEFAULT_MAX_DOCUMENT_SIZE_BYTES,
  },
  {
    code: 'OWNER_IDENTITY',
    label: 'Authorized Owner / Signatory Photo ID',
    description: 'Government-issued identification of the pharmacy owner or authorized signatory.',
    required: true,
    applicableWhen: 'Required for account ownership verification',
    allowedMimeTypes: DEFAULT_ALLOWED_MIME_TYPES,
    maxSizeBytes: DEFAULT_MAX_DOCUMENT_SIZE_BYTES,
  },
  {
    code: 'TAX_REGISTRATION',
    label: 'Applicable Tax / GST Registration',
    description: 'Applicable business tax registration document if registered for tax invoicing.',
    required: false,
    applicableWhen: 'Optional unless mandated by local tax threshold',
    allowedMimeTypes: DEFAULT_ALLOWED_MIME_TYPES,
    maxSizeBytes: DEFAULT_MAX_DOCUMENT_SIZE_BYTES,
  },
];

export class VerificationConfigService {
  private requirements: DocumentRequirement[] = DEFAULT_DOCUMENT_REQUIREMENTS.map((r) => ({
    ...r,
    allowedMimeTypes: [...r.allowedMimeTypes],
  }));

  getRequirements(): DocumentRequirement[] {
    return this.requirements.map((r) => ({
      ...r,
      allowedMimeTypes: [...r.allowedMimeTypes],
    }));
  }

  updateRequirements(newRequirements: DocumentRequirement[]): DocumentRequirement[] {
    this.requirements = newRequirements.map((r) => ({
      ...r,
      allowedMimeTypes: r.allowedMimeTypes?.length
        ? [...r.allowedMimeTypes]
        : [...DEFAULT_ALLOWED_MIME_TYPES],
      maxSizeBytes: r.maxSizeBytes || DEFAULT_MAX_DOCUMENT_SIZE_BYTES,
    }));
    return this.getRequirements();
  }

  resetForTesting(): void {
    this.requirements = DEFAULT_DOCUMENT_REQUIREMENTS.map((r) => ({
      ...r,
      allowedMimeTypes: [...r.allowedMimeTypes],
    }));
  }
}

export const verificationConfigService = new VerificationConfigService();
