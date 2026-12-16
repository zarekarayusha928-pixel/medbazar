import { Router } from 'express';
import { verificationController } from '../controllers/verification.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createApplicationSchema,
  registerPharmacySchema,
  reviewApplicationSchema,
  submitApplicationSchema,
  updateApplicationSchema,
  updateRequirementsSchema,
  uploadDocumentSchema,
} from '../validators/verification.validator.js';

const router = Router();

// Configurable regulatory document checklist
router.get('/requirements', (req, res, next) =>
  verificationController.getRequirements(req, res, next)
);

router.put(
  '/requirements',
  authenticate,
  authorizeRoles('PLATFORM_ADMIN'),
  validateRequest(updateRequirementsSchema),
  (req, res, next) => verificationController.updateRequirements(req, res, next)
);

// Public self-service pharmacy onboarding registration (creates PENDING org + DRAFT app)
router.post(
  '/register',
  validateRequest(registerPharmacySchema),
  (req, res, next) => verificationController.registerPharmacy(req, res, next)
);

// Protected verification workflow routes
router.get(
  '/applications',
  authenticate,
  authorizeRoles('PLATFORM_ADMIN', 'PHARMACY_OWNER'),
  (req, res, next) => verificationController.listApplications(req, res, next)
);

router.post(
  '/applications',
  authenticate,
  authorizeRoles('PLATFORM_ADMIN', 'PHARMACY_OWNER', 'CUSTOMER'),
  validateRequest(createApplicationSchema),
  (req, res, next) => verificationController.createApplication(req, res, next)
);

router.get(
  '/applications/:id',
  authenticate,
  (req, res, next) => verificationController.getApplicationById(req, res, next)
);

router.put(
  '/applications/:id',
  authenticate,
  validateRequest(updateApplicationSchema),
  (req, res, next) => verificationController.updateApplication(req, res, next)
);

router.post(
  '/applications/:id/documents',
  authenticate,
  validateRequest(uploadDocumentSchema),
  (req, res, next) => verificationController.uploadDocument(req, res, next)
);

router.get(
  '/applications/:id/documents/:docId/download',
  authenticate,
  (req, res, next) => verificationController.downloadDocument(req, res, next)
);

router.post(
  '/applications/:id/submit',
  authenticate,
  validateRequest(submitApplicationSchema),
  (req, res, next) => verificationController.submitApplication(req, res, next)
);

router.post(
  '/applications/:id/review',
  authenticate,
  authorizeRoles('PLATFORM_ADMIN'),
  validateRequest(reviewApplicationSchema),
  (req, res, next) => verificationController.reviewApplication(req, res, next)
);

router.get(
  '/applications/:id/history',
  authenticate,
  (req, res, next) => verificationController.getVerificationHistory(req, res, next)
);

export const verificationRoutes = router;
