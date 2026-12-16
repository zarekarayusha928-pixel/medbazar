import { env } from '../../../config/env.js';
import { NotificationProvider, ProviderResult } from './provider.interface.js';

export class SmsProvider implements NotificationProvider {
  channel: 'SMS' = 'SMS';

  isConfigured(): boolean {
    if (!env.ENABLE_SMS_NOTIFICATIONS) return false;
    if (env.SMS_PROVIDER === 'twilio') {
      return Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_PHONE_NUMBER);
    }
    return Boolean(env.SMS_API_KEY);
  }

  getProviderInfo() {
    const configured = this.isConfigured();
    const providerName = env.SMS_PROVIDER || 'twilio';
    return {
      channel: this.channel,
      provider: providerName,
      configured,
      description: configured
        ? `Configured via ${providerName.toUpperCase()}`
        : `SMS provider is not configured. External credentials missing in environment.`,
    };
  }

  async send(
    recipient: string,
    message: string,
    metadata?: Record<string, any>
  ): Promise<ProviderResult> {
    const timestamp = new Date().toISOString();
    const providerName = env.SMS_PROVIDER || 'twilio';

    if (!this.isConfigured()) {
      return {
        success: false,
        status: 'PROVIDER_NOT_CONFIGURED',
        provider: providerName,
        error: `SMS provider (${providerName}) credentials not configured. Please supply SMS_API_KEY or TWILIO credentials in .env.`,
        timestamp,
      };
    }

    try {
      if (env.SMS_PROVIDER === 'twilio' && env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN) {
        const url = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`;
        const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64');
        const body = new URLSearchParams({
          To: recipient,
          From: env.TWILIO_PHONE_NUMBER || '',
          Body: message,
        });

        const res = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body.toString(),
        });

        if (!res.ok) {
          const errData = await res.text();
          return {
            success: false,
            status: 'FAILED',
            provider: 'twilio',
            error: `Twilio API returned HTTP ${res.status}: ${errData}`,
            timestamp,
          };
        }

        const data = (await res.json()) as any;
        return {
          success: true,
          status: 'SENT',
          provider: 'twilio',
          messageId: data.sid || `sms_${Date.now()}`,
          timestamp,
        };
      }

      // Generic HTTP SMS Provider (e.g. Fast2SMS / MSG91)
      if (env.SMS_API_KEY) {
        const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
          method: 'POST',
          headers: {
            authorization: env.SMS_API_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            route: 'v3',
            sender_id: env.SMS_SENDER_ID || 'TXTIND',
            message,
            language: 'english',
            numbers: recipient.replace(/[^0-9]/g, ''),
          }),
        });

        if (!res.ok) {
          const errData = await res.text();
          return {
            success: false,
            status: 'FAILED',
            provider: providerName,
            error: `SMS Gateway returned HTTP ${res.status}: ${errData}`,
            timestamp,
          };
        }

        return {
          success: true,
          status: 'SENT',
          provider: providerName,
          messageId: `sms_f2s_${Date.now()}`,
          timestamp,
        };
      }

      return {
        success: false,
        status: 'PROVIDER_NOT_CONFIGURED',
        provider: providerName,
        error: 'No valid SMS provider routing resolved.',
        timestamp,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 'FAILED',
        provider: providerName,
        error: err?.message || 'Network error executing SMS dispatch.',
        timestamp,
      };
    }
  }
}

export const smsProvider = new SmsProvider();
