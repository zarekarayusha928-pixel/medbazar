import { Request, Response, NextFunction } from 'express';
import { deliveryService } from '../services/delivery.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export class DeliveryController {
  async getDeliveries(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const delayedOnly =
        req.query.delayedOnly === 'true' || req.query.delayed === 'true';
      const list = await deliveryService.getDeliveries(
        {
          branchId: req.query.branchId as string | undefined,
          status: req.query.status as string | undefined,
          deliveryStaffId: req.query.deliveryStaffId as string | undefined,
          delayedOnly,
          search: req.query.search as string | undefined,
        },
        req.user
      );
      sendSuccess(res, list);
    } catch (err) {
      next(err);
    }
  }

  async getDashboardSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const summary = await deliveryService.getDashboardSummary(
        { branchId: req.query.branchId as string | undefined },
        req.user
      );
      sendSuccess(res, summary);
    } catch (err) {
      next(err);
    }
  }

  async getReadyOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const readyOrders = await deliveryService.getReadyForDeliveryOrders(
        { branchId: req.query.branchId as string | undefined },
        req.user
      );
      sendSuccess(res, readyOrders);
    } catch (err) {
      next(err);
    }
  }

  async getEligibleStaff(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const staff = await deliveryService.getEligibleDeliveryStaff(
        { branchId: req.query.branchId as string | undefined },
        req.user
      );
      sendSuccess(res, staff);
    } catch (err) {
      next(err);
    }
  }

  async getDeliveryById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const delivery = await deliveryService.getDeliveryById(req.params.id as string, req.user);
      sendSuccess(res, delivery);
    } catch (err) {
      next(err);
    }
  }

  async createDelivery(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const delivery = await deliveryService.createDelivery(req.body, req.user);
      sendSuccess(res, delivery, 'Delivery dispatched successfully.', 201);
    } catch (err) {
      next(err);
    }
  }

  async assignDelivery(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const delivery = await deliveryService.assignOrReassignDelivery(
        req.params.id as string,
        req.body,
        req.user
      );
      sendSuccess(res, delivery, 'Delivery personnel assigned successfully.');
    } catch (err) {
      next(err);
    }
  }

  async updateDeliveryStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const delivery = await deliveryService.updateDeliveryStatus(
        req.params.id as string,
        req.body,
        req.user
      );
      sendSuccess(res, delivery, 'Delivery status updated successfully.');
    } catch (err) {
      next(err);
    }
  }

  async cancelDelivery(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const reason = req.body?.reason || req.body?.notes;
      const delivery = await deliveryService.cancelOrReturnDelivery(
        req.params.id as string,
        reason,
        req.user
      );
      sendSuccess(res, delivery, 'Delivery cancelled and marked as returned.');
    } catch (err) {
      next(err);
    }
  }

  async submitProofOfDelivery(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const delivery = await deliveryService.submitProofOfDelivery(
        req.params.id as string,
        req.body,
        req.user
      );
      sendSuccess(res, delivery, 'Proof of Delivery recorded successfully.');
    } catch (err) {
      next(err);
    }
  }

  async getProofOfDelivery(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const pod = await deliveryService.getProofOfDelivery(req.params.id as string, req.user);
      sendSuccess(res, pod);
    } catch (err) {
      next(err);
    }
  }

  async getProofOfDeliveryFile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const file = await deliveryService.getProofOfDeliveryFile(req.params.id as string, req.user);
      const safeFileName = String(file.fileName || 'pod').replace(/["\r\n\\\/]/g, '_');
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${safeFileName}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', 'sandbox');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Document-SHA256', file.sha256);
      res.send(file.buffer);
    } catch (err) {
      next(err);
    }
  }

  async optimizeRoute(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const plan = await deliveryService.optimizeDeliveries(req.body || {}, req.user);
      sendSuccess(res, plan, 'Delivery optimization generated successfully.');
    } catch (err) {
      next(err);
    }
  }
}

export const deliveryController = new DeliveryController();
