export type DeliveryStatus =
  | 'PENDING'
  | 'SENT'
  | 'DELIVERED'
  | 'FAILED'
  | 'PROVIDER_NOT_CONFIGURED'
  | 'OPTED_OUT';

export interface ProviderResult {
  success: boolean;
  status: DeliveryStatus;
  messageId?: string;
  error?: string;
  provider: string;
  timestamp: string;
}

export interface NotificationProvider {
  channel: 'SMS' | 'WHATSAPP' | 'EMAIL';
  isConfigured(): boolean;
  getProviderInfo(): {
    provider: string;
    configured: boolean;
    channel: 'SMS' | 'WHATSAPP' | 'EMAIL';
    description: string;
  };
  send(
    recipient: string,
    message: string,
    metadata?: Record<string, any>
  ): Promise<ProviderResult>;
}
