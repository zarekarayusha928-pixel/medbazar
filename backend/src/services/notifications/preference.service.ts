import { NotificationChannel, NotificationEvent, NotificationLanguage } from './templates.js';

export interface UserNotificationPreferences {
  userId: string;
  inApp: boolean;
  email: boolean;
  sms: boolean;
  whatsapp: boolean;
  orderUpdates: boolean;
  prescriptionAlerts: boolean;
  accountAlerts: boolean;
  marketingOffers: boolean;
  preferredLanguage: NotificationLanguage;
  phoneNumber?: string;
  emailAddress?: string;
  updatedAt: string;
}

const defaultPreferences = (userId: string): UserNotificationPreferences => ({
  userId,
  inApp: true,
  email: true,
  sms: true,
  whatsapp: true,
  orderUpdates: true,
  prescriptionAlerts: true,
  accountAlerts: true,
  marketingOffers: false,
  preferredLanguage: 'en',
  updatedAt: new Date().toISOString(),
});

class NotificationPreferenceService {
  private preferenceStore: Map<string, UserNotificationPreferences> = new Map();

  constructor() {
    // Seed default preferences for common demo/test accounts
    this.preferenceStore.set('usr_cust_1', {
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
      phoneNumber: '+919876543210',
      emailAddress: 'customer1@medbazar.in',
      updatedAt: new Date().toISOString(),
    });
  }

  async getPreferences(userId: string): Promise<UserNotificationPreferences> {
    const existing = this.preferenceStore.get(userId);
    if (existing) {
      return { ...existing };
    }
    const def = defaultPreferences(userId);
    this.preferenceStore.set(userId, def);
    return { ...def };
  }

  async updatePreferences(
    userId: string,
    updates: Partial<Omit<UserNotificationPreferences, 'userId' | 'updatedAt'>>
  ): Promise<UserNotificationPreferences> {
    const current = await this.getPreferences(userId);
    const updated: UserNotificationPreferences = {
      ...current,
      ...updates,
      userId,
      updatedAt: new Date().toISOString(),
    };
    this.preferenceStore.set(userId, updated);
    return { ...updated };
  }

  async shouldNotify(
    userId: string,
    channel: NotificationChannel,
    event: NotificationEvent
  ): Promise<{ allowed: boolean; reason?: string }> {
    const prefs = await this.getPreferences(userId);

    // Channel level check
    if (channel === 'IN_APP' && !prefs.inApp) {
      return { allowed: false, reason: 'OPTED_OUT_CHANNEL_IN_APP' };
    }
    if (channel === 'EMAIL' && !prefs.email) {
      return { allowed: false, reason: 'OPTED_OUT_CHANNEL_EMAIL' };
    }
    if (channel === 'SMS' && !prefs.sms) {
      return { allowed: false, reason: 'OPTED_OUT_CHANNEL_SMS' };
    }
    if (channel === 'WHATSAPP' && !prefs.whatsapp) {
      return { allowed: false, reason: 'OPTED_OUT_CHANNEL_WHATSAPP' };
    }

    // Category level check
    const isOrderEvent = [
      'ORDER_PLACED',
      'PAYMENT_CONFIRMED',
      'ORDER_ACCEPTED',
      'ORDER_PACKED',
      'ORDER_DISPATCHED',
      'DELIVERY_COMPLETED',
      'ORDER_CANCELLED',
      'REFUND_ISSUED',
    ].includes(event);

    const isPrescriptionEvent = [
      'PRESCRIPTION_SUBMITTED',
      'PRESCRIPTION_APPROVED',
      'PRESCRIPTION_REJECTED',
    ].includes(event);

    const isAccountEvent = event === 'ACCOUNT_ALERT';

    if (isOrderEvent && !prefs.orderUpdates) {
      return { allowed: false, reason: 'OPTED_OUT_CATEGORY_ORDER_UPDATES' };
    }

    if (isPrescriptionEvent && !prefs.prescriptionAlerts) {
      return { allowed: false, reason: 'OPTED_OUT_CATEGORY_PRESCRIPTION_ALERTS' };
    }

    if (isAccountEvent && !prefs.accountAlerts) {
      return { allowed: false, reason: 'OPTED_OUT_CATEGORY_ACCOUNT_ALERTS' };
    }

    return { allowed: true };
  }
}

export const notificationPreferenceService = new NotificationPreferenceService();
