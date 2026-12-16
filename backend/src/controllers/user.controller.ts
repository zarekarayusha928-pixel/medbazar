import { Request, Response, NextFunction } from 'express';
import { userService } from '../services/user.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export class UserController {
  async getUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = req.user;
      if (!actor) throw ApiError.unauthorized();

      const requestedOrgId = (req.query.pharmacyId || req.query.organizationId) as string | undefined;
      let effectiveOrgId = requestedOrgId;
      let effectiveBranchId = req.query.branchId as string | undefined;

      if (actor.role !== 'PLATFORM_ADMIN') {
        if (!actor.organizationId) {
          throw ApiError.forbidden('Tenant Access Violation: User is not linked to any pharmacy organization.');
        }
        if (requestedOrgId && requestedOrgId !== actor.organizationId) {
          throw ApiError.forbidden('Tenant Access Violation: Cannot list users for another pharmacy organization.');
        }
        effectiveOrgId = actor.organizationId;
        if (actor.role === 'BRANCH_MANAGER' && actor.branchId) {
          if (effectiveBranchId && effectiveBranchId !== actor.branchId) {
            throw ApiError.forbidden('Branch Access Violation: Cannot list users for another branch.');
          }
          effectiveBranchId = actor.branchId;
        }
      }

      const users = await userService.getUsers({
        role: req.query.role as any,
        status: req.query.status as any,
        pharmacyId: effectiveOrgId,
        branchId: effectiveBranchId,
      });
      sendSuccess(res, users);
    } catch (err) {
      next(err);
    }
  }

  async getUserById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = req.user;
      if (!actor) throw ApiError.unauthorized();
      const user = await userService.getUserById(req.params.id as string);

      if (actor.role !== 'PLATFORM_ADMIN' && actor.role !== 'CUSTOMER') {
        if (!actor.organizationId || user.pharmacyId !== actor.organizationId) {
          throw ApiError.forbidden('Tenant Access Violation: Cannot view users outside your pharmacy organization.');
        }
      }

      sendSuccess(res, user);
    } catch (err) {
      next(err);
    }
  }

  async createUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = req.user;
      if (!actor) throw ApiError.unauthorized();

      const payload = { ...req.body };
      if (actor.role !== 'PLATFORM_ADMIN') {
        if (payload.role === 'PLATFORM_ADMIN') {
          throw ApiError.forbidden('Privilege Escalation Blocked: Cannot create platform administrator accounts.');
        }
        if (!actor.organizationId) {
          throw ApiError.forbidden('Tenant Access Violation: User is not linked to any pharmacy organization.');
        }
        if (payload.pharmacyId && payload.pharmacyId !== actor.organizationId) {
          throw ApiError.forbidden('Tenant Access Violation: Cannot create users for another pharmacy organization.');
        }
        payload.pharmacyId = actor.organizationId;
      }

      const user = await userService.createUser(payload);
      sendSuccess(res, user, 'User created successfully.', 201);
    } catch (err) {
      next(err);
    }
  }

  async updateRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = req.user;
      if (!actor) throw ApiError.unauthorized();
      const targetId = req.params.id as string;

      if (actor.role !== 'PLATFORM_ADMIN') {
        if (req.body.role === 'PLATFORM_ADMIN') {
          throw ApiError.forbidden('Privilege Escalation Blocked: Cannot assign PLATFORM_ADMIN role.');
        }
        const existing = await userService.getUserById(targetId);
        if (
          existing.role === 'PLATFORM_ADMIN' ||
          !actor.organizationId ||
          existing.pharmacyId !== actor.organizationId
        ) {
          throw ApiError.forbidden('Tenant Access Violation: Cannot modify role of a user outside your organization.');
        }
      }

      const user = await userService.updateUserRole(targetId, req.body.role);
      sendSuccess(res, user, 'User role updated.');
    } catch (err) {
      next(err);
    }
  }

  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = req.user;
      if (!actor) throw ApiError.unauthorized();
      const targetId = req.params.id as string;

      if (actor.role !== 'PLATFORM_ADMIN') {
        const existing = await userService.getUserById(targetId);
        if (
          existing.role === 'PLATFORM_ADMIN' ||
          !actor.organizationId ||
          existing.pharmacyId !== actor.organizationId
        ) {
          throw ApiError.forbidden('Tenant Access Violation: Cannot modify status of a user outside your organization.');
        }
      }

      const user = await userService.updateUserStatus(targetId, req.body.status);
      sendSuccess(res, user, 'User status updated.');
    } catch (err) {
      next(err);
    }
  }

  async getStaff(req: Request, res: Response, next: NextFunction): Promise<void> {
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
          throw ApiError.forbidden('Tenant Access Violation: Cannot view staff for another pharmacy organization.');
        }
        organizationId = actor.organizationId;
        if (actor.role === 'BRANCH_MANAGER' && actor.branchId) {
          if (branchId && branchId !== actor.branchId) {
            throw ApiError.forbidden('Branch Access Violation: Cannot view staff for another branch.');
          }
          branchId = actor.branchId;
        }
      }

      const staff = await userService.getStaffMembers(organizationId, branchId);
      sendSuccess(res, staff);
    } catch (err) {
      next(err);
    }
  }

  async updateLanguage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req.user?.id || req.params.id) as string;
      const { language } = req.body;
      if (!language || !['en', 'hi', 'mr'].includes(language)) {
        res.status(400).json({ success: false, message: 'Invalid language code. Supported: en, hi, mr' });
        return;
      }
      const result = await userService.updateLanguage(userId, language);
      sendSuccess(res, result, 'Language preference updated.');
    } catch (err) {
      next(err);
    }
  }
}

export const userController = new UserController();
