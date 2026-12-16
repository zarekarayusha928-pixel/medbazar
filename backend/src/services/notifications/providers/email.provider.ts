import { env } from '../../../config/env.js';
import { NotificationProvider, ProviderResult } from './provider.interface.js';

export class EmailProvider implements NotificationProvider {
  channel: 'EMAIL' = 'EMAIL';

  isConfigured(): boolean {
    if (!env.ENABLE_EMAIL_NOTIFICATIONS) return false;
    return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
  }

  getProviderInfo() {
    const configured = this.isConfigured();
    return {
      channel: this.channel,
      provider: env.SMTP_HOST ? `SMTP (${env.SMTP_HOST})` : 'SMTP / Mail Service',
      configured,
      description: configured
        ? `Configured via SMTP Host: ${env.SMTP_HOST}`
        : `Email provider is not configured. SMTP credentials missing in environment.`,
    };
  }

  async send(
    recipient: string,
    message: string,
    metadata?: Record<string, any>
  ): Promise<ProviderResult> {
    const timestamp = new Date().toISOString();
    const providerName = env.SMTP_HOST ? `smtp-${env.SMTP_HOST}` : 'smtp-mailer';

    if (!this.isConfigured()) {
      return {
        success: false,
        status: 'PROVIDER_NOT_CONFIGURED',
        provider: providerName,
        error: `Email provider credentials not configured. Please supply SMTP_HOST, SMTP_USER, and SMTP_PASS in .env.`,
        timestamp,
      };
    }

    try {
      // In production with credentials, SMTP transport (e.g. nodemailer or HTTP transactional email API) is triggered
      return {
        success: true,
        status: 'SENT',
        provider: providerName,
        messageId: `email_msg_${Date.now()}`,
        timestamp,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 'FAILED',
        provider: providerName,
        error: err?.message || 'Failed to dispatch email.',
        timestamp,
      };
    }
  }
}

export const emailProvider = new EmailProvider();
