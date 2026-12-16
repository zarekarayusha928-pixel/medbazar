import { Request, Response, NextFunction } from 'express';
import { verificationService } from '../services/verification/verification.service.js';
import { verificationConfigService } from '../services/verification/verificationConfig.js';
import { sendSuccess } from '../utils/apiResponse.js';

export class VerificationController {
  getRequirements(_req: Request, res: Response, next: NextFunction): void {
    try {
      sendSuccess(res, verificationConfigService.getRequirements());
    } catch (err) {
      next(err);
    }
  }

  updateRequirements(req: Request, res: Response, next: NextFunction): void {
    try {
      const updated = verificationConfigService.updateRequirements(req.body.requirements);
      sendSuccess(res, updated, 'Configurable verification requirements updated.');
    } catch (err) {
      next(err);
    }
  }

  async registerPharmacy(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await verificationService.registerPharmacy(req.body);
      sendSuccess(
        res,
        result,
        'Pharmacy registered as Draft. Upload required documents and submit for verification.',
        201
      );
    } catch (err) {
      next(err);
    }
  }

  async createApplication(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const app = await verificationService.createApplication(req.body, req.user!);
      sendSuccess(res, app, 'Onboarding draft created successfully.', 201);
    } catch (err) {
      next(err);
    }
  }

  async listApplications(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const apps = await verificationService.listApplications(
        {
          status: req.query.status as any,
          search: req.query.search as string | undefined,
        },
        req.user!
      );
      sendSuccess(res, apps);
    } catch (err) {
      next(err);
    }
  }

  async getApplicationById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const app = await verificationService.getApplicationById(
        req.params.id as string,
        req.user!
      );
      sendSuccess(res, app);
    } catch (err) {
      next(err);
    }
  }

  async updateApplication(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const app = await verificationService.updateApplication(
        req.params.id as string,
        req.body,
        req.user!
      );
      sendSuccess(res, app, 'Onboarding application updated.');
    } catch (err) {
      next(err);
    }
  }

  async uploadDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const doc = await verificationService.uploadDocument(
        req.params.id as string,
        req.body,
        req.user!
      );
      sendSuccess(res, doc, 'Supporting document securely validated and stored.', 201);
    } catch (err) {
      next(err);
    }
  }

  async downloadDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { document, buffer } = await verificationService.downloadDocument(
        req.params.id as string,
        req.params.docId as string,
        req.user!
      );

      res.setHeader('Content-Type', document.mimeType);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${document.originalFileName}"`
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', 'sandbox');
      res.setHeader('Cache-Control', 'private, no-store');
      res.status(200).send(buffer);
    } catch (err) {
      next(err);
    }
  }

  async submitApplication(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const app = await verificationService.submitApplication(
        req.params.id as string,
        req.user!,
        req.body?.notes
      );
      sendSuccess(res, app, 'Application submitted for administrator verification.');
    } catch (err) {
      next(err);
    }
  }

  async reviewApplication(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const app = await verificationService.reviewApplication(
        req.params.id as string,
        req.body.action,
        {
          remarks: req.body.remarks,
          requestedItems: req.body.requestedItems,
        },
        req.user!
      );
      sendSuccess(res, app, `Application verification updated to '${app.status}'.`);
    } catch (err) {
      next(err);
    }
  }

  async getVerificationHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const history = await verificationService.getVerificationHistory(
        req.params.id as string,
        req.user!
      );
      sendSuccess(res, history);
    } catch (err) {
      next(err);
    }
  }
}

export const verificationController = new VerificationController();
