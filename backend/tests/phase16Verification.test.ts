process.env.NODE_ENV = 'test';

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app } from '../src/app.js';
import { signToken } from '../src/utils/jwt.js';
import { verificationService } from '../src/services/verification/verification.service.js';
import { verificationConfigService } from '../src/services/verification/verificationConfig.js';
import { inventoryService } from '../src/services/inventory.service.js';
import { orderService } from '../src/services/order.service.js';
import { AuthenticatedUser } from '../src/types/index.js';

let server: http.Server;
let baseUrl: string;

function authHeader(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

// Valid minimal PDF & PNG binary buffers encoded in Base64
const VALID_PDF_BASE64 = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF').toString(
  'base64'
);
const VALID_PNG_BASE64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]).toString('base64');
const SPOOFED_HTML_AS_PDF_BASE64 = Buffer.from('<script>alert("xss")</script>').toString('base64');

const adminUser: AuthenticatedUser = {
  id: 'usr_admin',
  name: 'Platform Admin',
  email: 'admin@medbazar.com',
  role: 'PLATFORM_ADMIN',
  status: 'ACTIVE',
};

const customerUser: AuthenticatedUser = {
  id: 'usr_cust_1',
  name: 'Rajesh Sharma',
  email: 'customer@gmail.com',
  role: 'CUSTOMER',
  status: 'ACTIVE',
};

const existingOwnerPharm1: AuthenticatedUser = {
  id: 'usr_owner_1',
  name: 'Dr. Suresh Mehta',
  email: 'owner@apothecary.com',
  role: 'PHARMACY_OWNER',
  organizationId: 'pharm_1',
  branchId: 'br_1',
  status: 'ACTIVE',
};

describe('PHASE 16: Pharmacy Onboarding & Verification Test Suite', () => {
  const adminToken = signToken({
    userId: adminUser.id,
    email: adminUser.email,
    role: 'PLATFORM_ADMIN',
  });

  const customerToken = signToken({
    userId: customerUser.id,
    email: customerUser.email,
    role: 'CUSTOMER',
  });

  const pharm1OwnerToken = signToken({
    userId: existingOwnerPharm1.id,
    email: existingOwnerPharm1.email,
    role: 'PHARMACY_OWNER',
    organizationId: 'pharm_1',
  });

  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address();
        if (address && typeof address === 'object') {
          baseUrl = `http://localhost:${address.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      (server as any).closeAllConnections?.();
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });

  beforeEach(() => {
    verificationService.resetForTesting();
  });

  async function registerSamplePharmacy(suffix: string) {
    return verificationService.registerPharmacy({
      businessName: `CarePlus Pharmacy ${suffix}`,
      legalName: `CarePlus Chemists ${suffix} Pvt Ltd`,
      ownerName: `Owner ${suffix}`,
      ownerEmail: `owner.${suffix}@careplus.in`,
      ownerPhone: '+91 98220 11001',
      password: 'Password@123',
      contactEmail: `contact.${suffix}@careplus.in`,
      contactPhone: '+91 98220 11002',
      address: '101 Health Street',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411001',
      licenseNumber: `REG-20B-${suffix}-${Date.now()}`,
      registrationAuthority: 'State Pharmacy Authority',
      pharmacistName: 'Dr. Anita Rao',
      pharmacistRegistrationNumber: `PH-${suffix}-991`,
      branches: [
        {
          name: `CarePlus ${suffix} - Main`,
          address: '101 Health Street',
          city: 'Pune',
          state: 'Maharashtra',
          pincode: '411001',
          phone: '+91 98220 11002',
          operatingHours: '08:00 AM - 10:00 PM',
        },
      ],
    });
  }

  async function uploadAllRequiredDocs(applicationId: string, ownerUser: AuthenticatedUser) {
    const required = verificationConfigService.getRequirements().filter((r) => r.required);
    for (const req of required) {
      await verificationService.uploadDocument(
        applicationId,
        {
          documentType: req.code,
          fileName: `${req.code.toLowerCase()}.pdf`,
          mimeType: 'application/pdf',
          contentBase64: VALID_PDF_BASE64,
        },
        ownerUser
      );
    }
  }

  // =========================================================================
  // 1. PHARMACY REGISTRATION & CONFIGURABLE REQUIREMENTS
  // =========================================================================
  describe('1. Registration & Configurable Regulatory Requirements', () => {
    it('should register a new pharmacy in DRAFT status with PENDING organization and branch info', async () => {
      const res = await fetch(`${baseUrl}/api/v1/verification/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: 'Sunrise Chemists',
          legalName: 'Sunrise Retail Chemists LLP',
          ownerName: 'Meera Joshi',
          ownerEmail: 'meera@sunrisechemists.in',
          ownerPhone: '+91 98100 22334',
          password: 'SecurePassword@2026',
          contactEmail: 'info@sunrisechemists.in',
          contactPhone: '+91 98100 22335',
          address: '22 MG Road',
          city: 'Pune',
          state: 'Maharashtra',
          pincode: '411001',
          licenseNumber: `LIC-SUN-${Date.now()}`,
          pharmacistName: 'Rohan Kulkarni',
          pharmacistRegistrationNumber: 'REG-88120',
          branches: [
            {
              name: 'Sunrise MG Road Branch',
              address: '22 MG Road',
              city: 'Pune',
              state: 'Maharashtra',
              pincode: '411001',
              phone: '+91 98100 22335',
            },
          ],
        }),
      });

      assert.equal(res.status, 201);
      const body = (await res.json()) as any;
      assert.equal(body.success, true);
      assert.ok(body.data.token);
      assert.equal(body.data.application.status, 'DRAFT');
      assert.equal(body.data.application.branches.length, 1);
      assert.equal(body.data.application.history[0].toStatus, 'DRAFT');
    });

    it('should return configurable document requirements and restrict updates to PLATFORM_ADMIN', async () => {
      const getRes = await fetch(`${baseUrl}/api/v1/verification/requirements`);
      assert.equal(getRes.status, 200);
      const getBody = (await getRes.json()) as any;
      assert.ok(Array.isArray(getBody.data));
      assert.ok(getBody.data.length >= 4);

      const nonAdminUpdate = await fetch(`${baseUrl}/api/v1/verification/requirements`, {
        method: 'PUT',
        headers: authHeader(pharm1OwnerToken),
        body: JSON.stringify({ requirements: getBody.data }),
      });
      assert.equal(nonAdminUpdate.status, 403);

      const updatedReqs = getBody.data.map((r: any) =>
        r.code === 'OWNER_IDENTITY' ? { ...r, required: false } : r
      );
      const adminUpdate = await fetch(`${baseUrl}/api/v1/verification/requirements`, {
        method: 'PUT',
        headers: authHeader(adminToken),
        body: JSON.stringify({ requirements: updatedReqs }),
      });
      assert.equal(adminUpdate.status, 200);
      const adminBody = (await adminUpdate.json()) as any;
      const ownerIdReq = adminBody.data.find((r: any) => r.code === 'OWNER_IDENTITY');
      assert.equal(ownerIdReq.required, false);
    });
  });

  // =========================================================================
  // 2. DOCUMENT UPLOAD, SECURITY VALIDATION & ACCESS CONTROL
  // =========================================================================
  describe('2. Document Upload Validation & Access Restrictions', () => {
    it('should reject invalid MIME types, spoofed magic signatures, extension mismatches, and oversized files', async () => {
      const reg = await registerSamplePharmacy('docval');
      const ownerActor: AuthenticatedUser = {
        ...reg.user,
        role: 'PHARMACY_OWNER',
      };

      // 1. Unsupported MIME type
      await assert.rejects(
        () =>
          verificationService.uploadDocument(
            reg.application.id,
            {
              documentType: 'PHARMACY_LICENSE',
              fileName: 'script.exe',
              mimeType: 'application/x-msdownload',
              contentBase64: VALID_PDF_BASE64,
            },
            ownerActor
          ),
        (err: any) => err.statusCode === 400
      );

      // 2. Spoofed HTML content claiming to be PDF
      await assert.rejects(
        () =>
          verificationService.uploadDocument(
            reg.application.id,
            {
              documentType: 'PHARMACY_LICENSE',
              fileName: 'fake.pdf',
              mimeType: 'application/pdf',
              contentBase64: SPOOFED_HTML_AS_PDF_BASE64,
            },
            ownerActor
          ),
        (err: any) => err.statusCode === 400 && err.message.includes('signature')
      );

      // 3. Extension mismatch (PNG declared with .pdf filename)
      await assert.rejects(
        () =>
          verificationService.uploadDocument(
            reg.application.id,
            {
              documentType: 'PHARMACY_LICENSE',
              fileName: 'wrong.pdf',
              mimeType: 'image/png',
              contentBase64: VALID_PNG_BASE64,
            },
            ownerActor
          ),
        (err: any) => err.statusCode === 400
      );

      // 4. Oversized document (> 5 MB)
      const oversizedBuffer = Buffer.concat([
        Buffer.from('%PDF-1.4\n'),
        Buffer.alloc(5 * 1024 * 1024 + 100, 0x41),
      ]);
      await assert.rejects(
        () =>
          verificationService.uploadDocument(
            reg.application.id,
            {
              documentType: 'PHARMACY_LICENSE',
              fileName: 'huge.pdf',
              mimeType: 'application/pdf',
              contentBase64: oversizedBuffer.toString('base64'),
            },
            ownerActor
          ),
        (err: any) => err.statusCode === 400 && err.message.includes('size')
      );

      // 5. Valid PNG upload succeeds
      const stored = await verificationService.uploadDocument(
        reg.application.id,
        {
          documentType: 'PHARMACY_LICENSE',
          fileName: '../../../license.png',
          mimeType: 'image/png',
          contentBase64: VALID_PNG_BASE64,
        },
        ownerActor
      );
      assert.equal(stored.originalFileName, 'license.png'); // Sanitized!
      assert.ok(stored.checksumSha256.length === 64);
    });

    it('should restrict document downloads strictly to Platform Admin and owning pharmacy owner', async () => {
      const reg = await registerSamplePharmacy('docsec');
      const ownerActor: AuthenticatedUser = {
        ...reg.user,
        role: 'PHARMACY_OWNER',
      };
      const doc = await verificationService.uploadDocument(
        reg.application.id,
        {
          documentType: 'PHARMACY_LICENSE',
          fileName: 'license.pdf',
          mimeType: 'application/pdf',
          contentBase64: VALID_PDF_BASE64,
        },
        ownerActor
      );

      // Unauthenticated -> 401
      const unauthRes = await fetch(
        `${baseUrl}/api/v1/verification/applications/${reg.application.id}/documents/${doc.id}/download`
      );
      assert.equal(unauthRes.status, 401);

      // Customer -> 403
      const custRes = await fetch(
        `${baseUrl}/api/v1/verification/applications/${reg.application.id}/documents/${doc.id}/download`,
        { headers: authHeader(customerToken) }
      );
      assert.equal(custRes.status, 403);

      // Other pharmacy tenant owner (pharm_1) -> 403
      const otherTenantRes = await fetch(
        `${baseUrl}/api/v1/verification/applications/${reg.application.id}/documents/${doc.id}/download`,
        { headers: authHeader(pharm1OwnerToken) }
      );
      assert.equal(otherTenantRes.status, 403);

      // Owning pharmacy owner -> 200
      const ownerRes = await fetch(
        `${baseUrl}/api/v1/verification/applications/${reg.application.id}/documents/${doc.id}/download`,
        { headers: authHeader(reg.token) }
      );
      assert.equal(ownerRes.status, 200);
      assert.equal(ownerRes.headers.get('x-content-type-options'), 'nosniff');

      // Platform Admin -> 200
      const adminRes = await fetch(
        `${baseUrl}/api/v1/verification/applications/${reg.application.id}/documents/${doc.id}/download`,
        { headers: authHeader(adminToken) }
      );
      assert.equal(adminRes.status, 200);
    });
  });

  // =========================================================================
  // 3. VERIFICATION WORKFLOW: SUBMIT, MORE INFO, REJECT, RESUBMIT, APPROVE, SUSPEND
  // =========================================================================
  describe('3. Full Verification Lifecycle & Admin Review', () => {
    it('should block submission if required documents are missing and support full review & resubmission flow', async () => {
      const reg = await registerSamplePharmacy('workflow');
      const ownerActor: AuthenticatedUser = {
        ...reg.user,
        role: 'PHARMACY_OWNER',
      };

      // Submit without required docs -> 400
      await assert.rejects(
        () => verificationService.submitApplication(reg.application.id, ownerActor),
        (err: any) => err.statusCode === 400 && err.message.includes('Missing required')
      );

      // Upload all required docs & submit -> SUBMITTED
      await uploadAllRequiredDocs(reg.application.id, ownerActor);
      const submitted = await verificationService.submitApplication(reg.application.id, ownerActor);
      assert.equal(submitted.status, 'SUBMITTED');

      // Owner cannot self-approve -> 403
      await assert.rejects(
        () =>
          verificationService.reviewApplication(
            reg.application.id,
            'APPROVE',
            { remarks: 'Self approve attempt' },
            ownerActor
          ),
        (err: any) => err.statusCode === 403
      );

      // Admin starts review -> UNDER_REVIEW
      const underReview = await verificationService.reviewApplication(
        reg.application.id,
        'START_REVIEW',
        { remarks: 'Assigned to compliance desk.' },
        adminUser
      );
      assert.equal(underReview.status, 'UNDER_REVIEW');

      // Admin requests more info -> MORE_INFO_REQUIRED
      const moreInfo = await verificationService.reviewApplication(
        reg.application.id,
        'REQUEST_MORE_INFO',
        {
          remarks: 'Please upload clearer pharmacist certificate.',
          requestedItems: ['Pharmacist Registration clear scan'],
        },
        adminUser
      );
      assert.equal(moreInfo.status, 'MORE_INFO_REQUIRED');
      assert.equal(moreInfo.requestedItems?.length, 1);

      // Owner updates details & resubmits -> SUBMITTED
      await verificationService.updateApplication(
        reg.application.id,
        { pharmacistRegistrationNumber: 'MH-REG-UPDATED-777' },
        ownerActor
      );
      const resubmitted = await verificationService.submitApplication(
        reg.application.id,
        ownerActor,
        'Updated pharmacist registration ID'
      );
      assert.equal(resubmitted.status, 'SUBMITTED');

      // Admin rejects -> REJECTED
      const rejected = await verificationService.reviewApplication(
        reg.application.id,
        'REJECT',
        { remarks: 'Address mismatch on business registration' },
        adminUser
      );
      assert.equal(rejected.status, 'REJECTED');

      // Owner corrects address & resubmits -> SUBMITTED
      await verificationService.updateApplication(
        reg.application.id,
        { address: '101 Corrected Plaza, MG Road' },
        ownerActor
      );
      const resubmittedAfterReject = await verificationService.submitApplication(
        reg.application.id,
        ownerActor
      );
      assert.equal(resubmittedAfterReject.status, 'SUBMITTED');

      // Admin approves -> APPROVED
      const approved = await verificationService.reviewApplication(
        reg.application.id,
        'APPROVE',
        { remarks: 'All documents verified cleanly.' },
        adminUser
      );
      assert.equal(approved.status, 'APPROVED');

      // Admin suspends -> SUSPENDED, then reinstates -> APPROVED
      const suspended = await verificationService.reviewApplication(
        reg.application.id,
        'SUSPEND',
        { remarks: 'License renewal audit pending' },
        adminUser
      );
      assert.equal(suspended.status, 'SUSPENDED');

      const reinstated = await verificationService.reviewApplication(
        reg.application.id,
        'REINSTATE',
        { remarks: 'Renewal certificate verified' },
        adminUser
      );
      assert.equal(reinstated.status, 'APPROVED');

      const history = await verificationService.getVerificationHistory(reg.application.id, adminUser);
      assert.ok(history.history.length >= 7);
    });
  });

  // =========================================================================
  // 4. ACCESS GATEKEEPING FOR UNAPPROVED PHARMACIES & EXISTING CONTINUITY
  // =========================================================================
  describe('4. Unapproved Pharmacy Access Blocking & Existing Pharmacy Continuity', () => {
    it('should block unapproved pharmacies from publishing medicines or accepting customer orders until APPROVED', async () => {
      const reg = await registerSamplePharmacy('gate');
      const ownerActor: AuthenticatedUser = {
        ...reg.user,
        role: 'PHARMACY_OWNER',
      };
      const newOrgId = reg.application.organizationId;
      const newBranchId = reg.application.branches[0].id!;

      // 1. In DRAFT status -> cannot publish medicine via API or create inventory
      const pubResDraft = await fetch(`${baseUrl}/api/v1/medicines`, {
        method: 'POST',
        headers: authHeader(reg.token),
        body: JSON.stringify({
          name: 'Blocked Draft Med',
          genericName: 'Paracetamol',
          brand: 'TestBrand',
          composition: 'Paracetamol 500mg',
          dosageForm: 'TABLET',
          strength: '500mg',
          categoryId: 'cat_pain',
          prescriptionRequired: false,
          manufacturer: 'Test Labs',
        }),
      });
      assert.equal(pubResDraft.status, 403);

      await assert.rejects(
        () =>
          inventoryService.createInventory({
            medicineId: 'med_1',
            organizationId: newOrgId,
            branchId: newBranchId,
            sellingPrice: 30,
            mrp: 35,
            initialQuantity: 50,
          }),
        (err: any) => err.statusCode === 403 && err.message.includes('Verification Required')
      );

      // 2. Unapproved branch cannot accept customer orders
      await assert.rejects(
        () =>
          orderService.createOrder(
            {
              organizationId: newOrgId,
              branchId: newBranchId,
              items: [{ medicineId: 'med_1', quantity: 1 }],
              deliveryAddress: 'Customer Home Pune',
              paymentMethod: 'COD',
            },
            customerUser
          ),
        (err: any) => err.statusCode === 403 && err.message.includes('Verification Required')
      );

      // 3. Upload docs, submit, and approve -> now publishing and orders SUCCEED
      await uploadAllRequiredDocs(reg.application.id, ownerActor);
      await verificationService.submitApplication(reg.application.id, ownerActor);
      await verificationService.reviewApplication(
        reg.application.id,
        'APPROVE',
        { remarks: 'Approved for production operations' },
        adminUser
      );

      const invCreated = await inventoryService.createInventory({
        medicineId: 'med_1',
        organizationId: newOrgId,
        branchId: newBranchId,
        sellingPrice: 32,
        mrp: 35,
        initialQuantity: 40,
      });
      assert.equal(invCreated.organizationId, newOrgId);

      const orderCreated = await orderService.createOrder(
        {
          organizationId: newOrgId,
          branchId: newBranchId,
          items: [{ medicineId: 'med_1', quantity: 2 }],
          deliveryAddress: 'Customer Home Pune',
          paymentMethod: 'COD',
          idempotencyKey: `approve_ord_${Date.now()}`,
        },
        customerUser
      );
      assert.ok(orderCreated.id);

      // 4. If subsequently SUSPENDED, new customer orders are blocked again
      await verificationService.reviewApplication(
        reg.application.id,
        'SUSPEND',
        { remarks: 'Compliance hold' },
        adminUser
      );
      await assert.rejects(
        () =>
          orderService.createOrder(
            {
              organizationId: newOrgId,
              branchId: newBranchId,
              items: [{ medicineId: 'med_1', quantity: 1 }],
              deliveryAddress: 'Customer Home Pune',
              paymentMethod: 'COD',
              idempotencyKey: `suspend_ord_${Date.now()}`,
            },
            customerUser
          ),
        (err: any) => err.statusCode === 403
      );
    });

    it('should NOT disrupt existing verified pharmacy (pharm_1) inventory or order operations', async () => {
      await verificationService.assertOrganizationApproved('pharm_1', 'accept customer orders');
      const order = await orderService.createOrder(
        {
          organizationId: 'pharm_1',
          branchId: 'br_1',
          items: [{ medicineId: 'med_1', quantity: 1 }],
          deliveryAddress: 'Shivajinagar Pune',
          paymentMethod: 'COD',
          idempotencyKey: `existing_pharm1_${Date.now()}`,
        },
        customerUser
      );
      assert.ok(order.id);
    });
  });

  // =========================================================================
  // 5. TENANT ISOLATION FOR ONBOARDING APPLICATIONS
  // =========================================================================
  describe('5. Multi-Tenant Isolation on Onboarding Records', () => {
    it('should isolate onboarding applications so Pharmacy A cannot view, edit, or submit Pharmacy B applications', async () => {
      const regA = await registerSamplePharmacy('tenantA');
      const regB = await registerSamplePharmacy('tenantB');

      const ownerA: AuthenticatedUser = { ...regA.user, role: 'PHARMACY_OWNER' };

      // Owner A listing only sees Application A
      const listA = await verificationService.listApplications({}, ownerA);
      assert.ok(listA.some((a) => a.id === regA.application.id));
      assert.ok(!listA.some((a) => a.id === regB.application.id));

      // Owner A cannot inspect or edit Application B
      await assert.rejects(
        () => verificationService.getApplicationById(regB.application.id, ownerA),
        (err: any) => err.statusCode === 403
      );

      await assert.rejects(
        () =>
          verificationService.updateApplication(
            regB.application.id,
            { businessName: 'Hijacked Name' },
            ownerA
          ),
        (err: any) => err.statusCode === 403
      );

      // Customer cannot list onboarding applications -> 403
      await assert.rejects(
        () => verificationService.listApplications({}, customerUser),
        (err: any) => err.statusCode === 403
      );
    });
  });
});
