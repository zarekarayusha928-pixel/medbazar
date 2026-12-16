import { env } from '../../../config/env.js';
import { NotificationProvider, ProviderResult } from './provider.interface.js';

export class WhatsAppProvider implements NotificationProvider {
  channel: 'WHATSAPP' = 'WHATSAPP';

  isConfigured(): boolean {
    if (!env.ENABLE_WHATSAPP_NOTIFICATIONS) return false;
    if (env.WHATSAPP_PROVIDER === 'meta') {
      return Boolean(env.WHATSAPP_API_KEY && env.WHATSAPP_PHONE_NUMBER_ID);
    }
    if (env.WHATSAPP_PROVIDER === 'twilio') {
      return Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_PHONE_NUMBER);
    }
    return Boolean(env.WHATSAPP_API_KEY);
  }

  getProviderInfo() {
    const configured = this.isConfigured();
    const providerName = env.WHATSAPP_PROVIDER || 'meta';
    return {
      channel: this.channel,
      provider: providerName,
      configured,
      description: configured
        ? `Configured via Official Meta WhatsApp Cloud API (${providerName})`
        : `Official WhatsApp Business API is not configured. External credentials missing in environment.`,
    };
  }

  async send(
    recipient: string,
    message: string,
    metadata?: Record<string, any>
  ): Promise<ProviderResult> {
    const timestamp = new Date().toISOString();
    const providerName = env.WHATSAPP_PROVIDER || 'meta';

    if (!this.isConfigured()) {
      return {
        success: false,
        status: 'PROVIDER_NOT_CONFIGURED',
        provider: `official-${providerName}-whatsapp-api`,
        error: `Official WhatsApp Business API credentials not configured. Please supply WHATSAPP_API_KEY and WHATSAPP_PHONE_NUMBER_ID in .env.`,
        timestamp,
      };
    }

    try {
      if (providerName === 'meta' && env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_API_KEY) {
        // Format recipient to E.164 without '+'
        const cleanedNumber = recipient.replace(/[^0-9]/g, '');
        const url = `https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

        const res = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.WHATSAPP_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: cleanedNumber,
            type: 'text',
            text: {
              preview_url: false,
              body: message,
            },
          }),
        });

        if (!res.ok) {
          const errData = await res.text();
          return {
            success: false,
            status: 'FAILED',
            provider: 'official-meta-cloud-api',
            error: `Meta Cloud API returned HTTP ${res.status}: ${errData}`,
            timestamp,
          };
        }

        const data = (await res.json()) as any;
        const msgId = data?.messages?.[0]?.id || `wamid_${Date.now()}`;
        return {
          success: true,
          status: 'SENT',
          provider: 'official-meta-cloud-api',
          messageId: msgId,
          timestamp,
        };
      }

      if (providerName === 'twilio' && env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN) {
        const url = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`;
        const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64');
        const formattedTo = recipient.startsWith('whatsapp:') ? recipient : `whatsapp:${recipient}`;
        const formattedFrom = env.TWILIO_PHONE_NUMBER?.startsWith('whatsapp:')
          ? env.TWILIO_PHONE_NUMBER
          : `whatsapp:${env.TWILIO_PHONE_NUMBER}`;

        const body = new URLSearchParams({
          To: formattedTo,
          From: formattedFrom || '',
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
            provider: 'twilio-whatsapp',
            error: `Twilio WhatsApp returned HTTP ${res.status}: ${errData}`,
            timestamp,
          };
        }

        const data = (await res.json()) as any;
        return {
          success: true,
          status: 'SENT',
          provider: 'twilio-whatsapp',
          messageId: data.sid || `wa_tw_${Date.now()}`,
          timestamp,
        };
      }

      return {
        success: false,
        status: 'PROVIDER_NOT_CONFIGURED',
        provider: providerName,
        error: 'No valid WhatsApp provider configuration found.',
        timestamp,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 'FAILED',
        provider: providerName,
        error: err?.message || 'Network error executing WhatsApp message dispatch.',
        timestamp,
      };
    }
  }
}

export const whatsAppProvider = new WhatsAppProvider();
