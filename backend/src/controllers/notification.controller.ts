import { Request, Response, NextFunction } from 'express';
import { notificationService } from '../services/notification.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { NotificationEvent, NotificationChannel, NotificationLanguage } from '../services/notifications/templates.js';

export class NotificationController {
  async getChannelsStatus(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const status = notificationService.getChannelsStatus();
      sendSuccess(res, status);
    } catch (err) {
      next(err);
    }
  }

  async getNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const unreadOnly = req.query.unreadOnly === 'true';
      const notifications = await notificationService.getNotifications(req.user, unreadOnly);
      sendSuccess(res, notifications);
    } catch (err) {
      next(err);
    }
  }

  async markAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const notification = await notificationService.markAsRead(req.params.id as string, req.user);
      sendSuccess(res, notification, 'Notification marked as read.');
    } catch (err) {
      next(err);
    }
  }

  async markAllAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const result = await notificationService.markAllAsRead(req.user);
      sendSuccess(res, result, 'All notifications marked as read.');
    } catch (err) {
      next(err);
    }
  }

  async getPreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const userId = req.user.id || (req.user as any).userId;
      const preferences = await notificationService.getUserPreferences(userId);
      sendSuccess(res, preferences, 'User notification preferences retrieved.');
    } catch (err) {
      next(err);
    }
  }

  async updatePreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const userId = req.user.id || (req.user as any).userId;
      const {
        inApp,
        email,
        sms,
        whatsapp,
        orderUpdates,
        prescriptionAlerts,
        accountAlerts,
        marketingOffers,
        preferredLanguage,
        phoneNumber,
        emailAddress,
      } = req.body;

      const updated = await notificationService.updateUserPreferences(userId, {
        inApp,
        email,
        sms,
        whatsapp,
        orderUpdates,
        prescriptionAlerts,
        accountAlerts,
        marketingOffers,
        preferredLanguage,
        phoneNumber,
        emailAddress,
      });

      sendSuccess(res, updated, 'Notification preferences updated successfully.');
    } catch (err) {
      next(err);
    }
  }

  async dispatchNotification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      if (!['PLATFORM_ADMIN', 'PHARMACY_OWNER', 'BRANCH_MANAGER', 'PHARMACIST'].includes(req.user.role)) {
        throw ApiError.forbidden('Notification dispatch requires staff or administrative privileges.');
      }
      const {
        event,
        userId,
        recipientPhone,
        recipientEmail,
        referenceId,
        language,
        variables,
        channels,
      } = req.body;

      if (!event) {
        throw ApiError.badRequest('Missing required field: event');
      }

      const targetUserId = userId || req.user.id || (req.user as any).userId;

      const jobs = await notificationService.sendEventNotification({
        event: event as NotificationEvent,
        userId: targetUserId,
        recipientPhone,
        recipientEmail,
        referenceId,
        language: language as NotificationLanguage,
        variables: variables || {},
        channels: channels as NotificationChannel[],
      });

      sendSuccess(res, jobs, 'Notification queued successfully.');
    } catch (err) {
      next(err);
    }
  }

  async getAdminStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      if (req.user.role !== 'PLATFORM_ADMIN') {
        throw ApiError.forbidden('Admin telemetry requires platform administrator privileges.');
      }

      const stats = notificationService.getAdminStats();
      sendSuccess(res, stats, 'Notification delivery metrics retrieved.');
    } catch (err) {
      next(err);
    }
  }

  async getAdminLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized();
      if (req.user.role !== 'PLATFORM_ADMIN') {
        throw ApiError.forbidden('Admin logs require platform administrator privileges.');
      }

      const channel = req.query.channel as NotificationChannel | undefined;
      const status = req.query.status as any;
      const userId = req.query.userId as string | undefined;
      const parsedLimit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
      const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(1, parsedLimit), 200) : 50;

      const logs = notificationService.getAdminLogs({ channel, status, userId, limit });
      sendSuccess(res, logs, 'Notification audit logs retrieved.');
    } catch (err) {
      next(err);
    }
  }
}

export const notificationController = new NotificationController();
