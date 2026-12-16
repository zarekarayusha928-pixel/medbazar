import { Request, Response, NextFunction } from 'express';
import { purchaseService } from '../services/purchase.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

function assertPurchaseScope(
  actor: Request['user'] | undefined,
  targetOrgId: string,
  targetBranchId?: string
): void {
  if (!actor) throw ApiError.unauthorized();
  if (actor.role === 'PLATFORM_ADMIN') return;
  if (!actor.organizationId || actor.organizationId !== targetOrgId) {
    throw ApiError.forbidden('Tenant Access Violation: Cannot access or modify purchase orders for another pharmacy.');
  }
  if (
    targetBranchId &&
    ['BRANCH_MANAGER', 'PHARMACIST', 'CASHIER'].includes(actor.role) &&
    actor.branchId &&
    actor.branchId !== targetBranchId
  ) {
    throw ApiError.forbidden('Branch Access Violation: Cannot access or modify purchase orders for another branch.');
  }
}

export class PurchaseController {
  async getPurchaseOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = req.user;
      if (!actor) throw ApiError.unauthorized();
      const requestedOrgId = req.query.organizationId as string | undefined;
      let organizationId = requestedOrgId || actor.organizationId;
      let branchId = req.query.branchId as string | undefined;

      if (actor.role !== 'PLATFORM_ADMIN') {
        if (!actor.organizationId) {
          throw ApiError.forbidden('Tenant Access Violation: User is not linked to any pharmacy organization.');
        }
        if (requestedOrgId && requestedOrgId !== actor.organizationId) {
          throw ApiError.forbidden('Tenant Access Violation: Cannot list purchase orders for another pharmacy.');
        }
        organizationId = actor.organizationId;
        if (['BRANCH_MANAGER', 'PHARMACIST'].includes(actor.role) && actor.branchId) {
          if (branchId && branchId !== actor.branchId) {
            throw ApiError.forbidden('Branch Access Violation: Cannot list purchase orders for another branch.');
          }
          branchId = actor.branchId;
        }
      }

      const status = req.query.status as any;
      const search = (req.query.search || req.query.query) as string;

      const orders = await purchaseService.getPurchaseOrders({
        organizationId,
        branchId,
        status,
        search,
      });
      sendSuccess(res, orders);
    } catch (err) {
      next(err);
    }
  }

  async getPurchaseOrderById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const order = await purchaseService.getPurchaseOrderById(req.params.id as string);
      assertPurchaseScope(req.user, order.organizationId, order.branchId);
      sendSuccess(res, order);
    } catch (err) {
      next(err);
    }
  }

  async createPurchaseOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = req.user;
      if (!actor) throw ApiError.unauthorized();
      const organizationId =
        actor.role === 'PLATFORM_ADMIN'
          ? req.body.organizationId || actor.organizationId
          : actor.organizationId;
      if (!organizationId) {
        throw ApiError.badRequest('Organization ID is required.');
      }
      if (req.body.organizationId && actor.role !== 'PLATFORM_ADMIN' && req.body.organizationId !== actor.organizationId) {
        throw ApiError.forbidden('Tenant Access Violation: Cannot create purchase orders for another pharmacy.');
      }
      assertPurchaseScope(actor, organizationId, req.body.branchId);

      const order = await purchaseService.createPurchaseOrder({
        ...req.body,
        organizationId,
      });
      sendSuccess(res, order, 'Purchase order created successfully.', 201);
    } catch (err) {
      next(err);
    }
  }

  async receivePurchaseOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = req.user;
      if (!actor) throw ApiError.unauthorized();
      const existing = await purchaseService.getPurchaseOrderById(req.params.id as string);
      assertPurchaseScope(actor, existing.organizationId, existing.branchId);

      const userId = actor.id || 'system';
      const received = await purchaseService.receivePurchaseOrder(req.params.id as string, userId);
      sendSuccess(res, received, 'Purchase order stock received and ingested into branch inventory.');
    } catch (err) {
      next(err);
    }
  }
}

export const purchaseController = new PurchaseController();
