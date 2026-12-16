import { NotificationChannel, NotificationEvent } from './templates.js';
import { DeliveryStatus, ProviderResult } from './providers/provider.interface.js';
import { smsProvider } from './providers/sms.provider.js';
import { whatsAppProvider } from './providers/whatsapp.provider.js';
import { emailProvider } from './providers/email.provider.js';
import { notificationPreferenceService } from './preference.service.js';
import { prisma, isDbReachable } from '../../config/prisma.js';

export interface NotificationJob {
  id: string;
  event: NotificationEvent;
  channel: NotificationChannel;
  userId: string;
  recipient: string;
  title: string;
  content: string;
  referenceId?: string;
  metadata?: Record<string, any>;
  status: DeliveryStatus;
  retries: number;
  maxRetries: number;
  nextAttemptAt: number;
  lastError?: string;
  messageId?: string;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface EnqueueOptions {
  event: NotificationEvent;
  channel: NotificationChannel;
  userId: string;
  recipient?: string;
  title: string;
  content: string;
  referenceId?: string;
  metadata?: Record<string, any>;
  idempotencyKey?: string;
}

export interface ChannelStats {
  total: number;
  sent: number;
  delivered: number;
  failed: number;
  pending: number;
  providerNotConfigured: number;
  optedOut: number;
}

export class NotificationQueueService {
  private queue: NotificationJob[] = [];
  private auditLogs: NotificationJob[] = [];
  private deduplicationWindowMs = 10 * 60 * 1000; // 10 minutes
  private seenKeys: Map<string, { jobId: string; timestamp: number }> = new Map();
  private isProcessing = false;
  private processInterval?: NodeJS.Timeout;

  constructor(autoStart = true) {
    if (autoStart && process.env.NODE_ENV !== 'test') {
      this.startWorker();
    }
  }

  startWorker() {
    if (this.processInterval) return;
    const interval = setInterval(() => {
      this.processQueue().catch((err) => {
        console.error('Notification queue worker error:', err);
      });
    }, 2000);
    if (interval && typeof interval.unref === 'function') {
      interval.unref();
    }
    this.processInterval = interval;
  }

  stopWorker() {
    if (this.processInterval) {
      clearInterval(this.processInterval);
      this.processInterval = undefined;
    }
  }

  /**
   * Generates or uses provided idempotency key
   */
  private generateIdempotencyKey(
    event: NotificationEvent,
    userId: string,
    channel: NotificationChannel,
    referenceId?: string
  ): string {
    return `${event}:${userId}:${channel}:${referenceId || 'global'}`;
  }

  /**
   * Clean up deduplication cache older than deduplicationWindowMs
   */
  private pruneDeduplicationCache() {
    const now = Date.now();
    for (const [key, val] of this.seenKeys.entries()) {
      if (now - val.timestamp > this.deduplicationWindowMs) {
        this.seenKeys.delete(key);
      }
    }
  }

  /**
   * Enqueue a notification with deduplication and preference check
   */
  async enqueue(options: EnqueueOptions): Promise<NotificationJob> {
    this.pruneDeduplicationCache();

    const idempotencyKey =
      options.idempotencyKey ||
      this.generateIdempotencyKey(
        options.event,
        options.userId,
        options.channel,
        options.referenceId
      );

    const now = Date.now();
    const existing = this.seenKeys.get(idempotencyKey);
    if (existing && now - existing.timestamp < this.deduplicationWindowMs) {
      // Duplicate message inside the idempotency window: return existing job
      const found = this.auditLogs.find((j) => j.id === existing.jobId);
      if (found) {
        return found;
      }
    }

    const job: NotificationJob = {
      id: `job_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      event: options.event,
      channel: options.channel,
      userId: options.userId,
      recipient: options.recipient || options.userId,
      title: options.title,
      content: options.content,
      referenceId: options.referenceId,
      metadata: options.metadata,
      status: 'PENDING',
      retries: 0,
      maxRetries: 3,
      nextAttemptAt: now,
      idempotencyKey,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Record idempotency
    this.seenKeys.set(idempotencyKey, { jobId: job.id, timestamp: now });

    // Store in audit logs
    this.auditLogs.unshift(job);
    // Limit memory audit logs to 1000
    if (this.auditLogs.length > 1000) {
      this.auditLogs.pop();
    }

    // Check user preference
    const prefCheck = await notificationPreferenceService.shouldNotify(
      options.userId,
      options.channel,
      options.event
    );

    if (!prefCheck.allowed) {
      job.status = 'OPTED_OUT';
      job.lastError = prefCheck.reason || 'User opted out of this channel or category';
      job.updatedAt = new Date().toISOString();
      return job;
    }

    // Add to pending queue
    this.queue.push(job);

    // If running in test or synchronous needs, automatically trigger processQueue
    if (process.env.NODE_ENV === 'test') {
      await this.processQueue();
    }

    return job;
  }

  /**
   * Drain the queue synchronously (useful for tests or immediate dispatch)
   */
  async drainQueue(): Promise<void> {
    await this.processQueue();
  }

  /**
   * Process all eligible jobs in queue
   */
  async processQueue(): Promise<void> {
    if (this.isProcessing) return;
    this.isProcessing = true;

    try {
      const now = Date.now();
      const eligibleIndices: number[] = [];

      for (let i = 0; i < this.queue.length; i++) {
        if (this.queue[i].nextAttemptAt <= now && this.queue[i].status === 'PENDING') {
          eligibleIndices.push(i);
        }
      }

      for (const idx of eligibleIndices) {
        const job = this.queue[idx];
        if (!job) continue;

        await this.dispatchJob(job);
      }

      // Remove non-pending jobs from active queue
      this.queue = this.queue.filter((j) => j.status === 'PENDING');
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Dispatch a single job through its corresponding channel provider
   */
  private async dispatchJob(job: NotificationJob): Promise<void> {
    try {
      let result: ProviderResult;

      switch (job.channel) {
        case 'SMS':
          result = await smsProvider.send(job.recipient, job.content, job.metadata);
          break;

        case 'WHATSAPP':
          result = await whatsAppProvider.send(job.recipient, job.content, job.metadata);
          break;

        case 'EMAIL':
          result = await emailProvider.send(job.recipient, job.content, job.metadata);
          break;

        case 'IN_APP':
        default:
          // In-app notifications are directly saved and marked DELIVERED
          result = {
            success: true,
            status: 'DELIVERED',
            provider: 'in-app-system',
            messageId: `notif_ia_${Date.now()}`,
            timestamp: new Date().toISOString(),
          };
          break;
      }

      job.updatedAt = new Date().toISOString();
      job.status = result.status;
      job.messageId = result.messageId;

      if (!result.success) {
        job.lastError = result.error;

        // Never retry if provider is unconfigured or user opted out
        if (result.status === 'PROVIDER_NOT_CONFIGURED' || result.status === 'OPTED_OUT') {
          // Terminal status
          return;
        }

        // Handle retry with exponential backoff (1s, 2s, 4s...)
        job.retries += 1;
        if (job.retries < job.maxRetries) {
          job.status = 'PENDING';
          const backoffDelay = Math.pow(2, job.retries) * 1000;
          job.nextAttemptAt = Date.now() + backoffDelay;
        } else {
          job.status = 'FAILED';
        }
      } else {
        // Successful dispatch
        job.status = 'DELIVERED';
      }

      // Record in DB AuditLog if reachable
      if (await isDbReachable()) {
        try {
          await prisma.auditLog.create({
            data: {
              userId: job.userId,
              action: `NOTIFICATION_${job.channel}_${job.status}`,
              entityType: 'NOTIFICATION',
              entityId: job.id,
              details: {
                event: job.event,
                channel: job.channel,
                status: job.status,
                recipient: job.recipient,
                error: job.lastError,
                messageId: job.messageId,
              },
            },
          });
        } catch (_e) {
          // Fallback ignore audit log failure
        }
      }
    } catch (err: any) {
      job.lastError = err?.message || 'Unexpected dispatch error';
      job.retries += 1;
      if (job.retries < job.maxRetries) {
        job.status = 'PENDING';
        job.nextAttemptAt = Date.now() + 1000;
      } else {
        job.status = 'FAILED';
      }
    }
  }

  /**
   * Compute live telemetry metrics
   */
  getStats() {
    const total = this.auditLogs.length;
    let sent = 0;
    let delivered = 0;
    let failed = 0;
    let pending = this.queue.filter((j) => j.status === 'PENDING').length;
    let providerNotConfigured = 0;
    let optedOut = 0;

    const channelBreakdown: Record<NotificationChannel, ChannelStats> = {
      IN_APP: { total: 0, sent: 0, delivered: 0, failed: 0, pending: 0, providerNotConfigured: 0, optedOut: 0 },
      SMS: { total: 0, sent: 0, delivered: 0, failed: 0, pending: 0, providerNotConfigured: 0, optedOut: 0 },
      WHATSAPP: { total: 0, sent: 0, delivered: 0, failed: 0, pending: 0, providerNotConfigured: 0, optedOut: 0 },
      EMAIL: { total: 0, sent: 0, delivered: 0, failed: 0, pending: 0, providerNotConfigured: 0, optedOut: 0 },
    };

    for (const job of this.auditLogs) {
      const ch = channelBreakdown[job.channel];
      if (ch) {
        ch.total += 1;
        if (job.status === 'SENT') {
          ch.sent += 1;
          sent += 1;
        } else if (job.status === 'DELIVERED') {
          ch.delivered += 1;
          delivered += 1;
        } else if (job.status === 'FAILED') {
          ch.failed += 1;
          failed += 1;
        } else if (job.status === 'PENDING') {
          ch.pending += 1;
        } else if (job.status === 'PROVIDER_NOT_CONFIGURED') {
          ch.providerNotConfigured += 1;
          providerNotConfigured += 1;
        } else if (job.status === 'OPTED_OUT') {
          ch.optedOut += 1;
          optedOut += 1;
        }
      }
    }

    return {
      total,
      sent,
      delivered,
      failed,
      pending,
      providerNotConfigured,
      optedOut,
      channelBreakdown,
      providers: {
        sms: smsProvider.getProviderInfo(),
        whatsapp: whatsAppProvider.getProviderInfo(),
        email: emailProvider.getProviderInfo(),
      },
    };
  }

  /**
   * Get audit log history with optional filters
   */
  getLogs(filters?: {
    channel?: NotificationChannel;
    status?: DeliveryStatus;
    userId?: string;
    limit?: number;
  }): NotificationJob[] {
    let list = [...this.auditLogs];

    if (filters?.channel) {
      list = list.filter((j) => j.channel === filters.channel);
    }
    if (filters?.status) {
      list = list.filter((j) => j.status === filters.status);
    }
    if (filters?.userId) {
      list = list.filter((j) => j.userId === filters.userId);
    }

    const limit = filters?.limit || 50;
    return list.slice(0, limit);
  }

  /**
   * Reset store (useful for test isolation)
   */
  resetForTesting() {
    this.queue = [];
    this.auditLogs = [];
    this.seenKeys.clear();
  }
}

export const notificationQueueService = new NotificationQueueService();
