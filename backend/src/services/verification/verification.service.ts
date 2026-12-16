import { prisma, isDbReachable } from '../../config/prisma.js';
import { ApiError } from '../../utils/apiError.js';
import { AuthenticatedUser } from '../../types/index.js';
import { hashPassword } from '../../utils/password.js';
import { signToken } from '../../utils/jwt.js';
import { organizationService } from '../organization.service.js';
import { branchService } from '../branch.service.js';
import { secureDocumentStorage } from './documentStorage.js';
import { verificationConfigService } from './verificationConfig.js';
import {
  OnboardingBranchInput,
  PharmacyOnboardingApplication,
  UploadedDocumentRecord,
  VerificationHistoryEntry,
  VerificationStatus,
} from './types.js';

export interface RegisterPharmacyPayload {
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
}

export interface CreateApplicationPayload {
  businessName: string;
  legalName?: string;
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
}

export type AdminReviewAction =
  | 'START_REVIEW'
  | 'APPROVE'
  | 'REJECT'
  | 'REQUEST_MORE_INFO'
  | 'SUSPEND'
  | 'REINSTATE';

function buildSeededMockApplications(): PharmacyOnboardingApplication[] {
  const now = new Date().toISOString();
  return [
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
      documents: [],
      status: 'SUBMITTED',
      submittedAt: now,
      history: [
        {
          id: 'vh_seed_1',
          fromStatus: null,
          toStatus: 'DRAFT',
          actorId: 'usr_owner_4',
          actorName: 'Anil Agarwal',
          actorRole: 'PHARMACY_OWNER',
          remarks: 'Initial onboarding draft created.',
          timestamp: now,
        },
        {
          id: 'vh_seed_2',
          fromStatus: 'DRAFT',
          toStatus: 'SUBMITTED',
          actorId: 'usr_owner_4',
          actorName: 'Anil Agarwal',
          actorRole: 'PHARMACY_OWNER',
          remarks: 'Submitted application for platform verification.',
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export class VerificationService {
  private applications: PharmacyOnboardingApplication[] = buildSeededMockApplications();

  resetForTesting(): void {
    this.applications = buildSeededMockApplications();
    secureDocumentStorage.resetForTesting();
    verificationConfigService.resetForTesting();
  }

  private async logAudit(params: {
    organizationId?: string;
    branchId?: string;
    userId?: string;
    action: string;
    entityId: string;
    details: Record<string, any>;
  }) {
    if (await isDbReachable()) {
      try {
        await prisma.auditLog.create({
          data: {
            organizationId: params.organizationId,
            branchId: params.branchId,
            userId: params.userId,
            action: params.action,
            entityType: 'PharmacyVerification',
            entityId: params.entityId,
            details: params.details as any,
          },
        });
      } catch (_err) {
        // Non-blocking audit log fallback
      }
    }
  }

  private async syncOrgAndBranchStatus(
    organizationId: string,
    orgStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED',
    branchStatus: 'ACTIVE' | 'INACTIVE'
  ) {
    if (await isDbReachable()) {
      try {
        await prisma.organization.update({
          where: { id: organizationId },
          data: { status: orgStatus },
        });
        await prisma.branch.updateMany({
          where: { organizationId },
          data: { status: branchStatus },
        });
        return;
      } catch (_err) {
        // Fallback to mock services
      }
    }

    try {
      await organizationService.updateOrganization(organizationId, { status: orgStatus });
    } catch {
      // Org may not exist in mock array if newly injected
    }
    try {
      const branches = await branchService.getBranches(organizationId);
      for (const br of branches) {
        await branchService.updateBranchStatus(br.id, branchStatus);
      }
    } catch {
      // Ignore if no mock branches
    }
  }

  /**
   * Self-service registration of a brand-new pharmacy owner + PENDING organization + DRAFT application.
   */
  async registerPharmacy(data: RegisterPharmacyPayload) {
    if (!data.branches || data.branches.length === 0) {
      throw ApiError.badRequest('At least one primary branch record is required.');
    }

    const emailLower = data.ownerEmail.toLowerCase().trim();
    const passwordHash = await hashPassword(data.password);

    let userId = `usr_owner_${Date.now()}`;
    let organizationId = '';
    const createdBranches: OnboardingBranchInput[] = [];

    if (await isDbReachable()) {
      try {
        const existingUser = await prisma.user.findUnique({ where: { email: emailLower } });
        if (existingUser) {
          throw ApiError.conflict('An account with this owner email already exists.');
        }

        const existingOrg = await prisma.organization.findUnique({
          where: { licenseNumber: data.licenseNumber },
        });
        if (existingOrg) {
          throw ApiError.conflict(
            'A pharmacy organization with this license/registration number is already registered.'
          );
        }

        const created = await prisma.$transaction(async (tx) => {
          const user = await tx.user.create({
            data: {
              email: emailLower,
              name: data.ownerName,
              phone: data.ownerPhone,
              passwordHash,
              role: 'PHARMACY_OWNER',
              status: 'ACTIVE',
            },
          });

          const org = await tx.organization.create({
            data: {
              name: data.businessName,
              legalName: data.legalName || data.businessName,
              licenseNumber: data.licenseNumber,
              gstNumber: data.taxRegistrationNumber,
              phone: data.contactPhone,
              email: data.contactEmail,
              ownerName: data.ownerName,
              ownerEmail: emailLower,
              ownerPhone: data.ownerPhone,
              address: data.address,
              city: data.city,
              state: data.state,
              pincode: data.pincode,
              status: 'PENDING',
            },
          });

          const branchRecords = [];
          for (const br of data.branches) {
            const branch = await tx.branch.create({
              data: {
                organizationId: org.id,
                name: br.name,
                address: br.address,
                city: br.city,
                state: br.state,
                pincode: br.pincode,
                phone: br.phone,
                operatingHours: br.operatingHours,
                status: 'INACTIVE',
              },
            });
            branchRecords.push({
              id: branch.id,
              name: branch.name,
              address: branch.address,
              city: branch.city,
              state: branch.state,
              pincode: branch.pincode,
              phone: branch.phone,
              operatingHours: branch.operatingHours || undefined,
            });
          }

          await tx.organizationMember.create({
            data: {
              organizationId: org.id,
              userId: user.id,
              branchId: branchRecords[0]?.id,
              role: 'PHARMACY_OWNER',
              status: 'ACTIVE',
            },
          });

          return { user, org, branchRecords };
        });

        userId = created.user.id;
        organizationId = created.org.id;
        createdBranches.push(...created.branchRecords);
      } catch (err: any) {
        if (err instanceof ApiError) throw err;
      }
    }

    if (!organizationId) {
      // Offline / test fallback
      const existingMockOrgs = await organizationService.getOrganizations();
      if (
        existingMockOrgs.some(
          (o: any) => o.licenseNumber?.toLowerCase() === data.licenseNumber.toLowerCase()
        )
      ) {
        throw ApiError.conflict(
          'A pharmacy organization with this license/registration number is already registered.'
        );
      }

      const org = await organizationService.createOrganization({
        name: data.businessName,
        legalName: data.legalName || data.businessName,
        licenseNumber: data.licenseNumber,
        gstNumber: data.taxRegistrationNumber,
        phone: data.contactPhone,
        email: data.contactEmail,
        ownerName: data.ownerName,
        ownerEmail: emailLower,
        ownerPhone: data.ownerPhone,
        address: data.address,
        city: data.city,
        state: data.state,
        pincode: data.pincode,
        status: 'PENDING',
      });
      organizationId = org.id;

      for (const br of data.branches) {
        const createdBr = await branchService.createBranch({
          organizationId,
          name: br.name,
          address: br.address,
          city: br.city,
          state: br.state,
          pincode: br.pincode,
          phone: br.phone,
          operatingHours: br.operatingHours,
          status: 'INACTIVE',
        });
        createdBranches.push({
          id: createdBr.id,
          name: createdBr.name,
          address: createdBr.address,
          city: createdBr.city,
          state: createdBr.state,
          pincode: createdBr.pincode,
          phone: createdBr.phone,
          operatingHours: createdBr.operatingHours,
        });
      }
    }

    const now = new Date().toISOString();
    const appId = `verif_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;

    const application: PharmacyOnboardingApplication = {
      id: appId,
      organizationId,
      applicantUserId: userId,
      businessName: data.businessName,
      legalName: data.legalName || data.businessName,
      ownerName: data.ownerName,
      ownerEmail: emailLower,
      ownerPhone: data.ownerPhone,
      contactEmail: data.contactEmail,
      contactPhone: data.contactPhone,
      address: data.address,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
      licenseNumber: data.licenseNumber,
      registrationAuthority: data.registrationAuthority,
      taxRegistrationNumber: data.taxRegistrationNumber,
      pharmacistName: data.pharmacistName,
      pharmacistRegistrationNumber: data.pharmacistRegistrationNumber,
      branches: createdBranches,
      documents: [],
      status: 'DRAFT',
      history: [
        {
          id: `vh_${Date.now()}`,
          fromStatus: null,
          toStatus: 'DRAFT',
          actorId: userId,
          actorName: data.ownerName,
          actorRole: 'PHARMACY_OWNER',
          remarks: 'Pharmacy onboarding application registered as Draft.',
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    this.applications.unshift(application);

    await this.logAudit({
      organizationId,
      branchId: createdBranches[0]?.id,
      userId,
      action: 'PHARMACY_ONBOARDING_REGISTERED',
      entityId: appId,
      details: {
        businessName: data.businessName,
        licenseNumber: data.licenseNumber,
        status: 'DRAFT',
      },
    });

    const token = signToken({
      userId,
      email: emailLower,
      role: 'PHARMACY_OWNER',
      organizationId,
      branchId: createdBranches[0]?.id,
    });

    return {
      token,
      user: {
        id: userId,
        name: data.ownerName,
        email: emailLower,
        phone: data.ownerPhone,
        role: 'PHARMACY_OWNER',
        organizationId,
        branchId: createdBranches[0]?.id,
        status: 'ACTIVE',
      },
      application,
    };
  }

  /**
   * Creates an onboarding draft application for an already-authenticated applicant.
   */
  async createApplication(data: CreateApplicationPayload, user: AuthenticatedUser) {
    if (!data.branches || data.branches.length === 0) {
      throw ApiError.badRequest('At least one branch record is required.');
    }

    const userId = user.id || (user as any).userId;
    let organizationId = user.organizationId;

    // Create a PENDING organization if caller doesn't already own an unapproved draft org
    if (!organizationId || user.role === 'CUSTOMER' || user.role === 'PLATFORM_ADMIN') {
      const org = await organizationService.createOrganization({
        name: data.businessName,
        legalName: data.legalName || data.businessName,
        licenseNumber: data.licenseNumber,
        gstNumber: data.taxRegistrationNumber,
        phone: data.contactPhone,
        email: data.contactEmail,
        ownerName: data.ownerName,
        ownerEmail: data.ownerEmail,
        ownerPhone: data.ownerPhone,
        address: data.address,
        city: data.city,
        state: data.state,
        pincode: data.pincode,
        status: 'PENDING',
      });
      organizationId = org.id;
    }

    const createdBranches: OnboardingBranchInput[] = [];
    for (const br of data.branches) {
      const createdBr = await branchService.createBranch({
        organizationId: organizationId!,
        name: br.name,
        address: br.address,
        city: br.city,
        state: br.state,
        pincode: br.pincode,
        phone: br.phone,
        operatingHours: br.operatingHours,
        status: 'INACTIVE',
      });
      createdBranches.push({
        id: createdBr.id,
        name: createdBr.name,
        address: createdBr.address,
        city: createdBr.city,
        state: createdBr.state,
        pincode: createdBr.pincode,
        phone: createdBr.phone,
        operatingHours: createdBr.operatingHours,
      });
    }

    const now = new Date().toISOString();
    const appId = `verif_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;

    const application: PharmacyOnboardingApplication = {
      id: appId,
      organizationId: organizationId!,
      applicantUserId: userId,
      businessName: data.businessName,
      legalName: data.legalName || data.businessName,
      ownerName: data.ownerName,
      ownerEmail: data.ownerEmail,
      ownerPhone: data.ownerPhone,
      contactEmail: data.contactEmail,
      contactPhone: data.contactPhone,
      address: data.address,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
      licenseNumber: data.licenseNumber,
      registrationAuthority: data.registrationAuthority,
      taxRegistrationNumber: data.taxRegistrationNumber,
      pharmacistName: data.pharmacistName,
      pharmacistRegistrationNumber: data.pharmacistRegistrationNumber,
      branches: createdBranches,
      documents: [],
      status: 'DRAFT',
      history: [
        {
          id: `vh_${Date.now()}`,
          fromStatus: null,
          toStatus: 'DRAFT',
          actorId: userId,
          actorName: user.name || data.ownerName,
          actorRole: user.role,
          remarks: 'Onboarding draft application created.',
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    this.applications.unshift(application);

    await this.logAudit({
      organizationId: organizationId!,
      branchId: createdBranches[0]?.id,
      userId,
      action: 'PHARMACY_ONBOARDING_DRAFT_CREATED',
      entityId: appId,
      details: { businessName: data.businessName, status: 'DRAFT' },
    });

    return application;
  }

  private assertCanAccessApplication(
    app: PharmacyOnboardingApplication,
    user: AuthenticatedUser
  ): void {
    if (user.role === 'PLATFORM_ADMIN') return;
    const userId = user.id || (user as any).userId;
    if (
      user.role === 'PHARMACY_OWNER' &&
      (user.organizationId === app.organizationId || userId === app.applicantUserId)
    ) {
      return;
    }
    if (userId === app.applicantUserId) {
      return;
    }
    throw ApiError.forbidden(
      'Access Denied: You do not have permission to access this pharmacy onboarding application.'
    );
  }

  async listApplications(
    filters: { status?: VerificationStatus; search?: string },
    user: AuthenticatedUser
  ): Promise<PharmacyOnboardingApplication[]> {
    let list = [...this.applications];

    if (user.role === 'PLATFORM_ADMIN') {
      // Full visibility across platform applications
    } else if (user.role === 'PHARMACY_OWNER') {
      const userId = user.id || (user as any).userId;
      list = list.filter(
        (a) => a.organizationId === user.organizationId || a.applicantUserId === userId
      );
    } else {
      throw ApiError.forbidden(
        'Forbidden: Only Platform Administrators or Pharmacy Owners may access onboarding applications.'
      );
    }

    if (filters.status) {
      list = list.filter((a) => a.status === filters.status);
    }

    if (filters.search && filters.search.trim()) {
      const q = filters.search.toLowerCase().trim();
      list = list.filter(
        (a) =>
          a.businessName.toLowerCase().includes(q) ||
          a.licenseNumber.toLowerCase().includes(q) ||
          a.ownerName.toLowerCase().includes(q) ||
          a.city.toLowerCase().includes(q)
      );
    }

    return list;
  }

  async getApplicationById(
    applicationId: string,
    user: AuthenticatedUser
  ): Promise<PharmacyOnboardingApplication> {
    const app = this.applications.find((a) => a.id === applicationId);
    if (!app) {
      throw ApiError.notFound(`Onboarding application '${applicationId}' not found.`);
    }
    this.assertCanAccessApplication(app, user);
    return app;
  }

  async updateApplication(
    applicationId: string,
    updates: Partial<CreateApplicationPayload>,
    user: AuthenticatedUser
  ): Promise<PharmacyOnboardingApplication> {
    const app = await this.getApplicationById(applicationId, user);

    if (!['DRAFT', 'MORE_INFO_REQUIRED', 'REJECTED'].includes(app.status)) {
      throw ApiError.badRequest(
        `Cannot edit application details while status is '${app.status}'.`
      );
    }

    const allowedFields: Array<keyof CreateApplicationPayload> = [
      'businessName',
      'legalName',
      'ownerName',
      'ownerEmail',
      'ownerPhone',
      'contactEmail',
      'contactPhone',
      'address',
      'city',
      'state',
      'pincode',
      'licenseNumber',
      'registrationAuthority',
      'taxRegistrationNumber',
      'pharmacistName',
      'pharmacistRegistrationNumber',
      'branches',
    ];

    for (const key of allowedFields) {
      if (updates[key] !== undefined) {
        (app as any)[key] = updates[key];
      }
    }
    app.updatedAt = new Date().toISOString();

    await this.logAudit({
      organizationId: app.organizationId,
      userId: user.id || (user as any).userId,
      action: 'PHARMACY_ONBOARDING_UPDATED',
      entityId: app.id,
      details: { status: app.status },
    });

    return app;
  }

  /**
   * Securely validates and stores a supporting verification document for an onboarding application.
   */
  async uploadDocument(
    applicationId: string,
    payload: {
      documentType: string;
      fileName: string;
      mimeType: string;
      contentBase64: string;
    },
    user: AuthenticatedUser
  ): Promise<UploadedDocumentRecord> {
    const app = await this.getApplicationById(applicationId, user);

    if (!['DRAFT', 'MORE_INFO_REQUIRED', 'REJECTED'].includes(app.status)) {
      throw ApiError.badRequest(
        `Documents can only be uploaded in DRAFT, MORE_INFO_REQUIRED, or REJECTED status (current: '${app.status}').`
      );
    }

    const requirements = verificationConfigService.getRequirements();
    const matchedReq = requirements.find((r) => r.code === payload.documentType);

    const stored = await secureDocumentStorage.storeBase64Document({
      applicationId: app.id,
      fileName: payload.fileName,
      mimeType: payload.mimeType,
      contentBase64: payload.contentBase64,
      allowedMimeTypes: matchedReq?.allowedMimeTypes,
      maxSizeBytes: matchedReq?.maxSizeBytes,
    });

    const userId = user.id || (user as any).userId;
    const docRecord: UploadedDocumentRecord = {
      id: `doc_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
      applicationId: app.id,
      organizationId: app.organizationId,
      documentType: payload.documentType,
      originalFileName: stored.originalFileName,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      checksumSha256: stored.checksumSha256,
      storageKey: stored.storageKey,
      uploadedById: userId,
      uploadedAt: new Date().toISOString(),
    };

    // Replace existing doc of the same type or append
    const existingIdx = app.documents.findIndex(
      (d) => d.documentType === payload.documentType
    );
    if (existingIdx >= 0) {
      app.documents[existingIdx] = docRecord;
    } else {
      app.documents.push(docRecord);
    }
    app.updatedAt = new Date().toISOString();

    await this.logAudit({
      organizationId: app.organizationId,
      userId,
      action: 'PHARMACY_DOCUMENT_UPLOADED',
      entityId: docRecord.id,
      details: {
        applicationId: app.id,
        documentType: payload.documentType,
        sizeBytes: stored.sizeBytes,
        checksumSha256: stored.checksumSha256,
      },
    });

    return docRecord;
  }

  /**
   * Securely retrieves a document binary after verifying strict ownership or Platform Admin privilege.
   */
  async downloadDocument(
    applicationId: string,
    documentId: string,
    user: AuthenticatedUser
  ): Promise<{ document: UploadedDocumentRecord; buffer: Buffer }> {
    const app = await this.getApplicationById(applicationId, user);
    const doc = app.documents.find((d) => d.id === documentId);
    if (!doc) {
      throw ApiError.notFound(`Document '${documentId}' not found on application '${applicationId}'.`);
    }

    const buffer = await secureDocumentStorage.readDocument(doc.storageKey);

    await this.logAudit({
      organizationId: app.organizationId,
      userId: user.id || (user as any).userId,
      action: 'PHARMACY_DOCUMENT_ACCESSED',
      entityId: doc.id,
      details: {
        applicationId: app.id,
        documentType: doc.documentType,
        accessedByRole: user.role,
      },
    });

    return { document: doc, buffer };
  }

  /**
   * Submits or resubmits an onboarding application after verifying all configurable required documents are attached.
   */
  async submitApplication(
    applicationId: string,
    user: AuthenticatedUser,
    notes?: string
  ): Promise<PharmacyOnboardingApplication> {
    const app = await this.getApplicationById(applicationId, user);

    if (!['DRAFT', 'MORE_INFO_REQUIRED', 'REJECTED'].includes(app.status)) {
      throw ApiError.badRequest(
        `Application cannot be submitted from status '${app.status}'.`
      );
    }

    // Check against dynamic configurable document requirements
    const requiredDocs = verificationConfigService
      .getRequirements()
      .filter((r) => r.required);
    const uploadedTypes = new Set(app.documents.map((d) => d.documentType));
    const missing = requiredDocs.filter((r) => !uploadedTypes.has(r.code));

    if (missing.length > 0) {
      throw ApiError.badRequest(
        `Missing required supporting documents: ${missing.map((m) => m.label).join(', ')}.`,
        {
          documents: missing.map((m) => `Missing required document: ${m.code} (${m.label})`),
        }
      );
    }

    const now = new Date().toISOString();
    const prevStatus = app.status;
    const userId = user.id || (user as any).userId;

    app.status = 'SUBMITTED';
    app.submittedAt = now;
    app.updatedAt = now;
    app.reviewRemarks = undefined;
    app.requestedItems = undefined;

    app.history.push({
      id: `vh_${Date.now()}`,
      fromStatus: prevStatus,
      toStatus: 'SUBMITTED',
      actorId: userId,
      actorName: user.name || app.ownerName,
      actorRole: user.role,
      remarks:
        notes ||
        (prevStatus === 'DRAFT'
          ? 'Application submitted for admin verification.'
          : `Application resubmitted from ${prevStatus}.`),
      timestamp: now,
    });

    await this.syncOrgAndBranchStatus(app.organizationId, 'PENDING', 'INACTIVE');

    await this.logAudit({
      organizationId: app.organizationId,
      userId,
      action: 'PHARMACY_APPLICATION_SUBMITTED',
      entityId: app.id,
      details: { fromStatus: prevStatus, toStatus: 'SUBMITTED' },
    });

    return app;
  }

  /**
   * Platform Administrator verification review transitions.
   */
  async reviewApplication(
    applicationId: string,
    action: AdminReviewAction,
    payload: { remarks?: string; requestedItems?: string[] },
    admin: AuthenticatedUser
  ): Promise<PharmacyOnboardingApplication> {
    if (admin.role !== 'PLATFORM_ADMIN') {
      throw ApiError.forbidden(
        'Forbidden: Only authorized Platform Administrators can review or change pharmacy verification status.'
      );
    }

    const app = this.applications.find((a) => a.id === applicationId);
    if (!app) {
      throw ApiError.notFound(`Onboarding application '${applicationId}' not found.`);
    }

    const prevStatus = app.status;
    let nextStatus: VerificationStatus;
    let orgStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' = 'PENDING';
    let branchStatus: 'ACTIVE' | 'INACTIVE' = 'INACTIVE';

    switch (action) {
      case 'START_REVIEW':
        if (prevStatus !== 'SUBMITTED') {
          throw ApiError.badRequest(
            `Cannot move application to UNDER_REVIEW from '${prevStatus}'.`
          );
        }
        nextStatus = 'UNDER_REVIEW';
        break;

      case 'APPROVE':
        if (!['SUBMITTED', 'UNDER_REVIEW', 'MORE_INFO_REQUIRED'].includes(prevStatus)) {
          throw ApiError.badRequest(
            `Cannot approve application from status '${prevStatus}'. Application must be submitted first.`
          );
        }
        nextStatus = 'APPROVED';
        orgStatus = 'ACTIVE';
        branchStatus = 'ACTIVE';
        app.approvedAt = new Date().toISOString();
        break;

      case 'REJECT':
        if (!['SUBMITTED', 'UNDER_REVIEW', 'MORE_INFO_REQUIRED'].includes(prevStatus)) {
          throw ApiError.badRequest(`Cannot reject application from status '${prevStatus}'.`);
        }
        if (!payload.remarks || !payload.remarks.trim()) {
          throw ApiError.badRequest('Rejection remarks are required.');
        }
        nextStatus = 'REJECTED';
        orgStatus = 'PENDING';
        branchStatus = 'INACTIVE';
        break;

      case 'REQUEST_MORE_INFO':
        if (!['SUBMITTED', 'UNDER_REVIEW'].includes(prevStatus)) {
          throw ApiError.badRequest(
            `Cannot request additional information from status '${prevStatus}'.`
          );
        }
        if (!payload.remarks || !payload.remarks.trim()) {
          throw ApiError.badRequest('Please specify what additional information or documents are required.');
        }
        nextStatus = 'MORE_INFO_REQUIRED';
        orgStatus = 'PENDING';
        branchStatus = 'INACTIVE';
        break;

      case 'SUSPEND':
        if (prevStatus !== 'APPROVED') {
          throw ApiError.badRequest(`Only APPROVED pharmacies can be suspended (current: '${prevStatus}').`);
        }
        if (!payload.remarks || !payload.remarks.trim()) {
          throw ApiError.badRequest('Suspension reason remarks are required.');
        }
        nextStatus = 'SUSPENDED';
        orgStatus = 'SUSPENDED';
        branchStatus = 'INACTIVE';
        break;

      case 'REINSTATE':
        if (prevStatus !== 'SUSPENDED') {
          throw ApiError.badRequest(`Only SUSPENDED pharmacies can be reinstated.`);
        }
        nextStatus = 'APPROVED';
        orgStatus = 'ACTIVE';
        branchStatus = 'ACTIVE';
        break;

      default:
        throw ApiError.badRequest(`Unsupported verification action '${action}'.`);
    }

    const now = new Date().toISOString();
    const adminId = admin.id || (admin as any).userId || 'usr_admin';
    const remarks =
      payload.remarks?.trim() || `Verification status transitioned from ${prevStatus} to ${nextStatus}.`;

    app.status = nextStatus;
    app.reviewRemarks = remarks;
    app.requestedItems =
      action === 'REQUEST_MORE_INFO' ? payload.requestedItems || [] : undefined;
    app.reviewedById = adminId;
    app.reviewedByName = admin.name || admin.email;
    app.reviewedAt = now;
    app.updatedAt = now;

    app.history.push({
      id: `vh_${Date.now()}`,
      fromStatus: prevStatus,
      toStatus: nextStatus,
      actorId: adminId,
      actorName: admin.name || admin.email,
      actorRole: admin.role,
      remarks,
      requestedItems: app.requestedItems,
      timestamp: now,
    });

    await this.syncOrgAndBranchStatus(app.organizationId, orgStatus, branchStatus);

    await this.logAudit({
      organizationId: app.organizationId,
      userId: adminId,
      action: `PHARMACY_VERIFICATION_${nextStatus}`,
      entityId: app.id,
      details: {
        fromStatus: prevStatus,
        toStatus: nextStatus,
        remarks,
        requestedItems: app.requestedItems,
      },
    });

    return app;
  }

  /**
   * Returns full verification history and audit log entries for an application.
   */
  async getVerificationHistory(applicationId: string, user: AuthenticatedUser) {
    const app = await this.getApplicationById(applicationId, user);
    return {
      applicationId: app.id,
      organizationId: app.organizationId,
      currentStatus: app.status,
      history: app.history,
    };
  }

  /**
   * Enforces Phase 16 Pharmacy Access Rule:
   * Unapproved or suspended pharmacies must NOT publish medicines or accept customer orders.
   * Existing verified organizations (Organization.status === 'ACTIVE' without unapproved application)
   * continue operating without disruption.
   */
  async assertOrganizationApproved(organizationId: string, actionLabel: string): Promise<void> {
    if (!organizationId) {
      throw ApiError.forbidden(
        `Pharmacy Verification Required: Organization identity is required to ${actionLabel}.`
      );
    }

    // 1. Check onboarding application status if one exists for this organization
    const app = this.applications.find((a) => a.organizationId === organizationId);
    if (app && app.status !== 'APPROVED') {
      throw ApiError.forbidden(
        `Pharmacy Verification Required: '${app.businessName}' is currently '${app.status}' and cannot ${actionLabel} until approved by a Platform Administrator.`
      );
    }

    // 2. Check Organization status in DB or OrganizationService
    if (await isDbReachable()) {
      try {
        const org = await prisma.organization.findUnique({
          where: { id: organizationId },
          select: { id: true, name: true, status: true },
        });
        if (org && org.status !== 'ACTIVE') {
          throw ApiError.forbidden(
            `Pharmacy Verification Required: '${org.name}' is currently '${org.status}' and cannot ${actionLabel} until verified and active.`
          );
        }
        return;
      } catch (err: any) {
        if (err instanceof ApiError) throw err;
      }
    }

    try {
      const org = await organizationService.getOrganizationById(organizationId);
      if (org && org.status !== 'ACTIVE') {
        throw ApiError.forbidden(
          `Pharmacy Verification Required: '${org.name}' is currently '${org.status}' and cannot ${actionLabel} until verified and active.`
        );
      }
    } catch (err: any) {
      if (err instanceof ApiError && err.statusCode === 403) {
        throw err;
      }
      // If organizationId is an ad-hoc legacy test identifier not in mockOrganizations, allow unless blocked above
    }
  }

  /**
   * Non-throwing check used to filter unapproved organizations out of customer search results.
   */
  async isOrganizationApproved(organizationId: string): Promise<boolean> {
    try {
      await this.assertOrganizationApproved(organizationId, 'publish medicines');
      return true;
    } catch {
      return false;
    }
  }
}

export const verificationService = new VerificationService();
