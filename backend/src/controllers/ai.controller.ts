import { Request, Response, NextFunction } from 'express';
import { ChatbotService } from '../services/ai/chatbot.service.js';
import { aiConfigService } from '../services/ai/aiConfig.service.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess } from '../utils/apiResponse.js';

// In-memory rate limiting map: ip -> [timestamp, ...]
const ipRateMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute

function isRateLimited(ip: string): boolean {
  const limit = aiConfigService.getConfig().rateLimitPerMinute || 35;
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = (ipRateMap.get(ip) || []).filter(t => t > windowStart);

  if (timestamps.length >= limit) {
    ipRateMap.set(ip, timestamps);
    return true;
  }

  timestamps.push(now);
  ipRateMap.set(ip, timestamps);
  return false;
}

export class AiController {
  /**
   * Process customer or staff chat message
   */
  public async chat(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (isRateLimited(clientIp)) {
        aiConfigService.recordRequest({
          success: false,
          isRateLimit: true,
        });
        throw ApiError.tooManyRequests('Too many chat requests. Please wait a moment before trying again.');
      }

      const { message, conversationId, selectedLanguage } = req.body;

      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        throw ApiError.badRequest('Message is required and must be non-empty.');
      }

      if (message.length > 1000) {
        throw ApiError.badRequest('Message exceeds the maximum allowed length of 1000 characters.');
      }

      const validLanguages = ['en', 'hi', 'mr'];
      const lang = validLanguages.includes(selectedLanguage) ? selectedLanguage : undefined;

      const user = req.user ? {
        id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        organizationId: req.user.organizationId,
        branchId: req.user.branchId,
      } : undefined;

      const result = await ChatbotService.processMessage({
        message,
        conversationId,
        selectedLanguage: lang,
        user,
      });

      sendSuccess(res, result, 'Message processed successfully');
    } catch (err) {
      next(err);
    }
  }

  /**
   * Get public AI assistant configuration
   */
  public async getConfig(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const config = aiConfigService.getPublicConfig();
      sendSuccess(res, config, 'AI Assistant configuration retrieved');
    } catch (err) {
      next(err);
    }
  }

  /**
   * Update AI assistant configuration (Admin only)
   */
  public async updateConfig(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = aiConfigService.updateConfig(req.body);
      sendSuccess(res, updated, 'AI Assistant configuration updated successfully');
    } catch (err) {
      next(err);
    }
  }

  /**
   * Get telemetry stats (Admin only)
   */
  public async getStats(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const stats = aiConfigService.getStats();
      sendSuccess(res, stats, 'AI Assistant telemetry retrieved');
    } catch (err) {
      next(err);
    }
  }
}

export const aiController = new AiController();
