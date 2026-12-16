import { Request, Response, NextFunction } from 'express';
import { inventoryAiService } from '../services/inventoryAi/inventoryAi.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export class InventoryAiController {
  async getInsights(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const organizationId = req.query.organizationId as string | undefined;
      const branchId = req.query.branchId as string | undefined;
      const lookbackDays = req.query.lookbackDays ? Number(req.query.lookbackDays) : undefined;
      const expiryWarningDays = req.query.expiryWarningDays
        ? Number(req.query.expiryWarningDays)
        : undefined;

      const data = await inventoryAiService.getInventoryInsights(
        { organizationId, branchId, lookbackDays, expiryWarningDays },
        req.user!
      );
      sendSuccess(res, data);
    } catch (err) {
      next(err);
    }
  }

  async getForecast(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const organizationId = req.query.organizationId as string | undefined;
      const branchId = req.query.branchId as string | undefined;
      const medicineId = req.query.medicineId as string | undefined;
      const horizonDays = req.query.horizonDays ? Number(req.query.horizonDays) : undefined;
      const lookbackDays = req.query.lookbackDays ? Number(req.query.lookbackDays) : undefined;

      const data = await inventoryAiService.getDemandForecast(
        { organizationId, branchId, medicineId, horizonDays, lookbackDays },
        req.user!
      );
      sendSuccess(res, data);
    } catch (err) {
      next(err);
    }
  }

  async getReorderSuggestions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const organizationId = req.query.organizationId as string | undefined;
      const branchId = req.query.branchId as string | undefined;
      const status = req.query.status as any;
      const coverageDays = req.query.coverageDays ? Number(req.query.coverageDays) : undefined;

      const data = await inventoryAiService.getReorderSuggestions(
        { organizationId, branchId, status, coverageDays },
        req.user!
      );
      sendSuccess(res, data);
    } catch (err) {
      next(err);
    }
  }

  async approveReorder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await inventoryAiService.approveReorderSuggestion(
        req.params.id as string,
        req.body,
        req.user!
      );
      sendSuccess(
        res,
        result,
        'Reorder suggestion approved and Purchase Order created in PENDING status.',
        201
      );
    } catch (err) {
      next(err);
    }
  }

  async dismissReorder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await inventoryAiService.dismissReorderSuggestion(
        req.params.id as string,
        req.body,
        req.user!
      );
      sendSuccess(res, result, 'Reorder suggestion dismissed.');
    } catch (err) {
      next(err);
    }
  }

  async getBranchComparison(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const organizationId = req.query.organizationId as string | undefined;
      const lookbackDays = req.query.lookbackDays ? Number(req.query.lookbackDays) : undefined;

      const data = await inventoryAiService.getBranchComparison(
        { organizationId, lookbackDays },
        req.user!
      );
      sendSuccess(res, data);
    } catch (err) {
      next(err);
    }
  }
}

export const inventoryAiController = new InventoryAiController();
