import { apiClient, isMockMode, mockDelay } from './client';

export type NotificationChannel = 'IN_APP' | 'EMAIL' | 'SMS' | 'WHATSAPP';
export type DeliveryStatus =
  | 'PENDING'
  | 'SENT'
  | 'DELIVERED'
  | 'FAILED'
  | 'PROVIDER_NOT_CONFIGURED'
  | 'OPTED_OUT';

export interface UserPreferences {
  userId: string;
  inApp: boolean;
  email: boolean;
  sms: boolean;
  whatsapp: boolean;
  orderUpdates: boolean;
  prescriptionAlerts: boolean;
  accountAlerts: boolean;
  marketingOffers: boolean;
  preferredLanguage: 'en' | 'hi' | 'mr';
  phoneNumber?: string;
  emailAddress?: string;
  updatedAt: string;
}

export interface ChannelStatusInfo {
  enabled: boolean;
  status: 'ACTIVE' | 'UNCONFIGURED';
  provider?: string;
  description?: string;
}

export interface NotificationStatusResponse {
  inApp: ChannelStatusInfo;
  sms: ChannelStatusInfo;
  email: ChannelStatusInfo;
  whatsapp: ChannelStatusInfo;
  stats?: {
    total: number;
    sent: number;
    delivered: number;
    failed: number;
    pending: number;
    providerNotConfigured: number;
    optedOut: number;
  };
  message: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  linkUrl?: string | null;
  createdAt: string;
}

export interface NotificationAuditLog {
  id: string;
  event: string;
  channel: NotificationChannel;
  userId: string;
  recipient: string;
  title: string;
  content: string;
  referenceId?: string;
  status: DeliveryStatus;
  retries: number;
  lastError?: string;
  messageId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationStats {
  total: number;
  sent: number;
  delivered: number;
  failed: number;
  pending: number;
  providerNotConfigured: number;
  optedOut: number;
  channelBreakdown: Record<
    NotificationChannel,
    {
      total: number;
      sent: number;
      delivered: number;
      failed: number;
      pending: number;
      providerNotConfigured: number;
      optedOut: number;
    }
  >;
  providers: {
    sms: { provider: string; configured: boolean; description: string };
    whatsapp: { provider: string; configured: boolean; description: string };
    email: { provider: string; configured: boolean; description: string };
  };
}

const mockPreferences: UserPreferences = {
  userId: 'usr_cust_1',
  inApp: true,
  email: true,
  sms: true,
  whatsapp: true,
  orderUpdates: true,
  prescriptionAlerts: true,
  accountAlerts: true,
  marketingOffers: false,
  preferredLanguage: 'en',
  phoneNumber: '+91 98765 43210',
  emailAddress: 'rajesh.sharma@example.com',
  updatedAt: new Date().toISOString(),
};

export const notificationApi = {
  /**
   * Get truthful channel statuses (SMS, WhatsApp, Email, In-App)
   */
  async getChannelsStatus(): Promise<NotificationStatusResponse> {
    if (isMockMode()) {
      await mockDelay();
      return {
        inApp: { enabled: true, status: 'ACTIVE', provider: 'Internal Websocket / Polling', description: 'Realtime in-app alerts' },
        sms: { enabled: false, status: 'UNCONFIGURED', provider: 'Twilio / Fast2SMS', description: 'SMS provider is not configured. External credentials missing in environment.' },
        email: { enabled: false, status: 'UNCONFIGURED', provider: 'SMTP / Mail Service', description: 'Email provider is not configured. SMTP credentials missing in environment.' },
        whatsapp: { enabled: false, status: 'UNCONFIGURED', provider: 'Meta WhatsApp Cloud API', description: 'Official WhatsApp Business API is not configured. External credentials missing in environment.' },
        message: 'In-app notifications active. External messaging channels truthfully report configured or pending credentials.',
      };
    }
    const res = await apiClient.get<any>('/notifications/channels-status');
    return res.data || res;
  },

  /**
   * Get user in-app notifications
   */
  async getNotifications(unreadOnly = false): Promise<NotificationItem[]> {
    if (isMockMode()) {
      await mockDelay();
      return [
        {
          id: 'notif_1',
          userId: 'usr_cust_1',
          title: 'Order Confirmed: MB-ORD-8801',
          message: 'MedBazar: Order MB-ORD-8801 of Rs.445 placed successfully with Shivajinagar Central Dispensary.',
          type: 'ORDER_UPDATE',
          read: false,
          linkUrl: '/customer/orders/ord_101',
          createdAt: new Date(Date.now() - 1800000).toISOString(),
        },
      ];
    }
    const res = await apiClient.get<any>('/notifications', { params: { unreadOnly } });
    return res.data || res;
  },

  /**
   * Mark single notification as read
   */
  async markAsRead(id: string): Promise<any> {
    if (isMockMode()) {
      await mockDelay();
      return { id, read: true };
    }
    const res = await apiClient.patch<any>(`/notifications/${id}/read`);
    return res.data || res;
  },

  /**
   * Mark all notifications as read
   */
  async markAllAsRead(): Promise<any> {
    if (isMockMode()) {
      await mockDelay();
      return { success: true };
    }
    const res = await apiClient.post<any>('/notifications/read-all');
    return res.data || res;
  },

  /**
   * Get customer communication preferences
   */
  async getPreferences(): Promise<UserPreferences> {
    if (isMockMode()) {
      await mockDelay();
      return { ...mockPreferences };
    }
    const res = await apiClient.get<any>('/notifications/preferences');
    return res.data || res;
  },

  /**
   * Update customer communication preferences
   */
  async updatePreferences(updates: Partial<UserPreferences>): Promise<UserPreferences> {
    if (isMockMode()) {
      await mockDelay();
      Object.assign(mockPreferences, updates, { updatedAt: new Date().toISOString() });
      return { ...mockPreferences };
    }
    const res = await apiClient.patch<any>('/notifications/preferences', updates);
    return res.data || res;
  },

  /**
   * Get admin dashboard notification telemetry
   */
  async getAdminStats(): Promise<NotificationStats> {
    if (isMockMode()) {
      await mockDelay();
      return {
        total: 12,
        sent: 0,
        delivered: 8,
        failed: 0,
        pending: 0,
        providerNotConfigured: 4,
        optedOut: 0,
        channelBreakdown: {
          IN_APP: { total: 8, sent: 0, delivered: 8, failed: 0, pending: 0, providerNotConfigured: 0, optedOut: 0 },
          SMS: { total: 2, sent: 0, delivered: 0, failed: 0, pending: 0, providerNotConfigured: 2, optedOut: 0 },
          WHATSAPP: { total: 2, sent: 0, delivered: 0, failed: 0, pending: 0, providerNotConfigured: 2, optedOut: 0 },
          EMAIL: { total: 0, sent: 0, delivered: 0, failed: 0, pending: 0, providerNotConfigured: 0, optedOut: 0 },
        },
        providers: {
          sms: { provider: 'twilio', configured: false, description: 'SMS provider credentials missing in environment.' },
          whatsapp: { provider: 'meta', configured: false, description: 'Official WhatsApp Business API credentials missing.' },
          email: { provider: 'smtp', configured: false, description: 'SMTP credentials missing in environment.' },
        },
      };
    }
    const res = await apiClient.get<any>('/notifications/admin/stats');
    return res.data || res;
  },

  /**
   * Get admin dashboard notification audit logs
   */
  async getAdminLogs(filters?: {
    channel?: NotificationChannel;
    status?: DeliveryStatus;
    userId?: string;
    limit?: number;
  }): Promise<NotificationAuditLog[]> {
    if (isMockMode()) {
      await mockDelay();
      return [
        {
          id: 'job_demo_1',
          event: 'ORDER_PLACED',
          channel: 'IN_APP',
          userId: 'usr_cust_1',
          recipient: 'usr_cust_1',
          title: 'Order Placed: MB-ORD-8801',
          content: 'MedBazar: Order MB-ORD-8801 placed successfully.',
          status: 'DELIVERED',
          retries: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'job_demo_2',
          event: 'ORDER_PLACED',
          channel: 'WHATSAPP',
          userId: 'usr_cust_1',
          recipient: '+919876543210',
          title: 'Order Placed: MB-ORD-8801',
          content: '✅ Order Confirmed — Med Bazar',
          status: 'PROVIDER_NOT_CONFIGURED',
          retries: 0,
          lastError: 'Official WhatsApp Business API credentials not configured in environment.',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];
    }
    const res = await apiClient.get<any>('/notifications/admin/logs', { params: filters as any });
    return res.data || res;
  },

  /**
   * Dispatch test notification
   */
  async dispatchTestNotification(data: {
    event: string;
    userId?: string;
    recipientPhone?: string;
    recipientEmail?: string;
    language?: 'en' | 'hi' | 'mr';
    variables?: Record<string, any>;
    channels?: NotificationChannel[];
  }): Promise<any> {
    if (isMockMode()) {
      await mockDelay();
      return [{ id: 'job_test_1', status: 'DELIVERED', channel: 'IN_APP' }];
    }
    const res = await apiClient.post<any>('/notifications/dispatch', data);
    return res.data || res;
  },
};
