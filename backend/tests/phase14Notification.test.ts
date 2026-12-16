process.env.NODE_ENV = 'test';

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app } from '../src/app.js';
import {
  NOTIFICATION_TEMPLATES,
  NotificationEvent,
  NotificationLanguage,
  renderTemplate,
} from '../src/services/notifications/templates.js';
import { notificationPreferenceService } from '../src/services/notifications/preference.service.js';
import { smsProvider } from '../src/services/notifications/providers/sms.provider.js';
import { whatsAppProvider } from '../src/services/notifications/providers/whatsapp.provider.js';
import { emailProvider } from '../src/services/notifications/providers/email.provider.js';
import { notificationQueueService } from '../src/services/notifications/queue.service.js';
import { notificationService } from '../src/services/notification.service.js';

let server: http.Server;
let baseUrl: string;

describe('PHASE 14: WhatsApp and SMS Notification System Test Suite', () => {
  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address();
        if (address && typeof address === 'object') {
          baseUrl = `http://localhost:${address.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    notificationQueueService.stopWorker();
    if (server) {
      (server as any).closeAllConnections?.();
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });

  beforeEach(() => {
    notificationQueueService.resetForTesting();
  });

  // ========================================================
  // 1. Multilingual Templates & Interpolation (en, hi, mr)
  // ========================================================
  describe('1. Multilingual Notification Templates & Variable Interpolation', () => {
    const allExpectedEvents: NotificationEvent[] = [
      'ORDER_PLACED',
      'PAYMENT_CONFIRMED',
      'PRESCRIPTION_SUBMITTED',
      'PRESCRIPTION_APPROVED',
      'PRESCRIPTION_REJECTED',
      'ORDER_ACCEPTED',
      'ORDER_PACKED',
      'ORDER_DISPATCHED',
      'DELIVERY_COMPLETED',
      'ORDER_CANCELLED',
      'REFUND_ISSUED',
      'ACCOUNT_ALERT',
    ];

    it('should have templates defined for all 12 events across en, hi, and mr', () => {
      const languages: NotificationLanguage[] = ['en', 'hi', 'mr'];

      for (const event of allExpectedEvents) {
        assert.ok(NOTIFICATION_TEMPLATES[event], `Template missing for event: ${event}`);
        for (const lang of languages) {
          const tpl = NOTIFICATION_TEMPLATES[event][lang];
          assert.ok(tpl, `Language '${lang}' missing for event: ${event}`);
          assert.ok(tpl.title && tpl.title.length > 0, `Title missing for ${event} in ${lang}`);
          assert.ok(tpl.sms && tpl.sms.length > 0, `SMS missing for ${event} in ${lang}`);
          assert.ok(tpl.whatsapp && tpl.whatsapp.length > 0, `WhatsApp missing for ${event} in ${lang}`);
          assert.ok(tpl.emailSubject && tpl.emailSubject.length > 0, `Email subject missing for ${event} in ${lang}`);
          assert.ok(tpl.emailBody && tpl.emailBody.length > 0, `Email body missing for ${event} in ${lang}`);
        }
      }
    });

    it('should interpolate variables cleanly in templates using renderTemplate', () => {
      const template = 'Order {orderId} of Rs.{amount} placed with {pharmacyName}. Track: {trackingUrl}';
      const rendered = renderTemplate(template, {
        orderId: 'MB-1001',
        amount: 450,
        pharmacyName: 'Shivajinagar Dispensary',
        trackingUrl: 'https://medbazar.in/track/1001',
      });

      assert.equal(
        rendered,
        'Order MB-1001 of Rs.450 placed with Shivajinagar Dispensary. Track: https://medbazar.in/track/1001'
      );
    });

    it('should handle missing or empty variables gracefully without throwing', () => {
      const template = 'Hello {customerName}, order {orderId} is {status}.';
      const rendered = renderTemplate(template, { customerName: 'Rajesh' });
      assert.equal(rendered, 'Hello Rajesh, order  is .');
    });

    it('should correctly render Devanagari Hindi and Marathi order templates', () => {
      const hiTpl = NOTIFICATION_TEMPLATES.ORDER_PLACED.hi.sms;
      const hiRendered = renderTemplate(hiTpl, {
        orderId: 'MB-999',
        amount: 350,
        pharmacyName: 'पुणे मेडिकल',
        trackingUrl: 'https://medbazar.in/track/999',
      });
      assert.ok(hiRendered.includes('MB-999'));
      assert.ok(hiRendered.includes('350'));
      assert.ok(hiRendered.includes('पुणे मेडिकल'));

      const mrTpl = NOTIFICATION_TEMPLATES.ORDER_PLACED.mr.whatsapp;
      const mrRendered = renderTemplate(mrTpl, {
        customerName: 'अमित जोशी',
        orderId: 'MB-888',
        amount: 600,
        pharmacyName: 'शिवाजीनगर औषधालय',
        trackingUrl: 'https://medbazar.in/track/888',
      });
      assert.ok(mrRendered.includes('अमित जोशी'));
      assert.ok(mrRendered.includes('MB-888'));
      assert.ok(mrRendered.includes('शिवाजीनगर औषधालय'));
    });
  });

  // ========================================================
  // 2. Truthful Provider Reporting & Unconfigured Behavior
  // ========================================================
  describe('2. Truthful Provider Reporting & Configuration Check', () => {
    it('should report SMS provider as UNCONFIGURED when credentials are missing', async () => {
      const isConfig = smsProvider.isConfigured();
      assert.equal(isConfig, false);

      const info = smsProvider.getProviderInfo();
      assert.equal(info.configured, false);
      assert.ok(info.description.includes('not configured'));

      const result = await smsProvider.send('+919876543210', 'Test message');
      assert.equal(result.success, false);
      assert.equal(result.status, 'PROVIDER_NOT_CONFIGURED');
      assert.ok(result.error?.includes('credentials not configured'));
    });

    it('should report official WhatsApp Business API as UNCONFIGURED without fake success or unofficial scraping', async () => {
      const isConfig = whatsAppProvider.isConfigured();
      assert.equal(isConfig, false);

      const info = whatsAppProvider.getProviderInfo();
      assert.equal(info.configured, false);

      const result = await whatsAppProvider.send('+919876543210', 'Test WhatsApp message');
      assert.equal(result.success, false);
      assert.equal(result.status, 'PROVIDER_NOT_CONFIGURED');
      assert.ok(result.error?.includes('WhatsApp Business API credentials not configured'));
    });

    it('should report Email SMTP provider as UNCONFIGURED when credentials are not set', async () => {
      const isConfig = emailProvider.isConfigured();
      assert.equal(isConfig, false);

      const result = await emailProvider.send('customer@medbazar.in', 'Test Email body');
      assert.equal(result.success, false);
      assert.equal(result.status, 'PROVIDER_NOT_CONFIGURED');
    });

    it('should return channel status summary indicating in-app active and external channels pending', () => {
      const status = notificationService.getChannelsStatus();
      assert.equal(status.inApp.enabled, true);
      assert.equal(status.inApp.status, 'ACTIVE');
      assert.equal(status.sms.status, 'UNCONFIGURED');
      assert.equal(status.whatsapp.status, 'UNCONFIGURED');
      assert.equal(status.email.status, 'UNCONFIGURED');
      assert.ok(status.message.includes('In-app notifications active'));
    });
  });

  // ========================================================
  // 3. User Preferences, Consent & Opt-Out Enforcement
  // ========================================================
  describe('3. User Communication Preferences & Opt-Out Enforcement', () => {
    it('should return default preferences for new users', async () => {
      const prefs = await notificationPreferenceService.getPreferences('usr_new_test_1');
      assert.equal(prefs.userId, 'usr_new_test_1');
      assert.equal(prefs.inApp, true);
      assert.equal(prefs.email, true);
      assert.equal(prefs.sms, true);
      assert.equal(prefs.whatsapp, true);
      assert.equal(prefs.orderUpdates, true);
      assert.equal(prefs.preferredLanguage, 'en');
    });

    it('should update preferences and persist modifications', async () => {
      const updated = await notificationPreferenceService.updatePreferences('usr_new_test_1', {
        whatsapp: false,
        preferredLanguage: 'hi',
      });
      assert.equal(updated.whatsapp, false);
      assert.equal(updated.preferredLanguage, 'hi');

      const reRead = await notificationPreferenceService.getPreferences('usr_new_test_1');
      assert.equal(reRead.whatsapp, false);
      assert.equal(reRead.preferredLanguage, 'hi');
    });

    it('should disallow notification dispatch to opted-out WhatsApp channel', async () => {
      const check = await notificationPreferenceService.shouldNotify(
        'usr_new_test_1',
        'WHATSAPP',
        'ORDER_PLACED'
      );
      assert.equal(check.allowed, false);
      assert.equal(check.reason, 'OPTED_OUT_CHANNEL_WHATSAPP');
    });

    it('should allow notification dispatch to enabled SMS channel for same user', async () => {
      const check = await notificationPreferenceService.shouldNotify(
        'usr_new_test_1',
        'SMS',
        'ORDER_PLACED'
      );
      assert.equal(check.allowed, true);
    });

    it('should enforce topic/category level opt-out (e.g. orderUpdates: false)', async () => {
      await notificationPreferenceService.updatePreferences('usr_new_test_1', {
        orderUpdates: false,
      });

      const check = await notificationPreferenceService.shouldNotify(
        'usr_new_test_1',
        'SMS',
        'ORDER_PLACED'
      );
      assert.equal(check.allowed, false);
      assert.equal(check.reason, 'OPTED_OUT_CATEGORY_ORDER_UPDATES');

      // Prescription alerts should still be allowed if enabled
      const rxCheck = await notificationPreferenceService.shouldNotify(
        'usr_new_test_1',
        'SMS',
        'PRESCRIPTION_APPROVED'
      );
      assert.equal(rxCheck.allowed, true);
    });
  });

  // ========================================================
  // 4. Queue Service: Idempotency, Deduplication & Telemetry
  // ========================================================
  describe('4. Notification Queue, Idempotency & Telemetry Metrics', () => {
    it('should process in-app notification immediately with status DELIVERED', async () => {
      const job = await notificationQueueService.enqueue({
        event: 'ORDER_PLACED',
        channel: 'IN_APP',
        userId: 'usr_cust_demo_queue',
        title: 'Order Placed',
        content: 'Your order was placed successfully',
        referenceId: 'ord_q_1',
      });

      assert.ok(job.id);
      assert.equal(job.channel, 'IN_APP');
      assert.equal(job.status, 'DELIVERED');
      assert.ok(job.messageId);
    });

    it('should assign status PROVIDER_NOT_CONFIGURED without infinite retries when provider is unconfigured', async () => {
      const job = await notificationQueueService.enqueue({
        event: 'ORDER_PLACED',
        channel: 'SMS',
        userId: 'usr_cust_demo_queue',
        recipient: '+919999988888',
        title: 'Order Placed SMS',
        content: 'SMS notification body',
        referenceId: 'ord_q_2',
      });

      assert.equal(job.status, 'PROVIDER_NOT_CONFIGURED');
      assert.equal(job.retries, 0); // Unconfigured provider should not retry endlessly
      assert.ok(job.lastError?.includes('credentials not configured'));
    });

    it('should deduplicate identical requests using idempotencyKey within the deduplication window', async () => {
      const job1 = await notificationQueueService.enqueue({
        event: 'ORDER_PLACED',
        channel: 'IN_APP',
        userId: 'usr_cust_dedup',
        title: 'Order Placed',
        content: 'Duplicate test',
        referenceId: 'ord_dedup_100',
      });

      const job2 = await notificationQueueService.enqueue({
        event: 'ORDER_PLACED',
        channel: 'IN_APP',
        userId: 'usr_cust_dedup',
        title: 'Order Placed',
        content: 'Duplicate test',
        referenceId: 'ord_dedup_100',
      });

      // Both must point to the identical job id
      assert.equal(job1.id, job2.id);

      const logs = notificationQueueService.getLogs({ userId: 'usr_cust_dedup' });
      assert.equal(logs.length, 1);
    });

    it('should accurately compute telemetry statistics across channels', async () => {
      const stats = notificationQueueService.getStats();
      assert.ok(typeof stats.total === 'number');
      assert.ok(typeof stats.delivered === 'number');
      assert.ok(typeof stats.providerNotConfigured === 'number');
      assert.ok(stats.channelBreakdown.IN_APP);
      assert.ok(stats.channelBreakdown.SMS);
      assert.ok(stats.channelBreakdown.WHATSAPP);
      assert.ok(stats.channelBreakdown.EMAIL);
    });
  });

  // ========================================================
  // 5. Multi-Channel Dispatch Coordinator
  // ========================================================
  describe('5. Multi-Channel Notification Coordination & In-App Creation', () => {
    it('should dispatch event notification across all channels and generate an in-app alert record', async () => {
      const targetUserId = 'usr_dispatch_test';
      const jobs = await notificationService.sendEventNotification({
        event: 'ORDER_PLACED',
        userId: targetUserId,
        recipientPhone: '+919876501234',
        recipientEmail: 'dispatch@medbazar.in',
        referenceId: 'ord_dispatch_55',
        language: 'en',
        variables: {
          orderId: 'MB-DISP-55',
          customerName: 'Sanjay Kumar',
          pharmacyName: 'Shivajinagar Central Dispensary',
          amount: 520,
          trackingUrl: '/customer/orders/ord_dispatch_55',
        },
      });

      assert.equal(jobs.length, 4); // IN_APP, WHATSAPP, SMS, EMAIL
      const inAppJob = jobs.find((j) => j.channel === 'IN_APP');
      const smsJob = jobs.find((j) => j.channel === 'SMS');
      const waJob = jobs.find((j) => j.channel === 'WHATSAPP');
      const emailJob = jobs.find((j) => j.channel === 'EMAIL');

      assert.ok(inAppJob);
      assert.equal(inAppJob?.status, 'DELIVERED');

      assert.ok(smsJob);
      assert.equal(smsJob?.status, 'PROVIDER_NOT_CONFIGURED');

      assert.ok(waJob);
      assert.equal(waJob?.status, 'PROVIDER_NOT_CONFIGURED');

      assert.ok(emailJob);
      assert.equal(emailJob?.status, 'PROVIDER_NOT_CONFIGURED');

      // Verify the in-app notification feed contains this notification
      const userNotifs = await notificationService.getNotifications({
        id: targetUserId,
        role: 'CUSTOMER',
        email: 'dispatch@medbazar.in',
      } as any);

      assert.ok(userNotifs.length > 0);
      const foundInFeed = userNotifs.find((n) => n.title.includes('MB-DISP-55'));
      assert.ok(foundInFeed, 'In-app notification should appear in user notification list');
    });

    it('should respect recipient preferred language when dispatching notifications', async () => {
      await notificationPreferenceService.updatePreferences('usr_hindi_user', {
        preferredLanguage: 'hi',
      });

      const jobs = await notificationService.sendEventNotification({
        event: 'PRESCRIPTION_APPROVED',
        userId: 'usr_hindi_user',
        variables: {
          orderId: 'RX-777',
          customerName: 'सुनील वर्मा',
          pharmacyName: 'शिवाजीनगर डिस्पेंसरी',
          trackingUrl: '/customer/prescriptions/rx-777',
        },
      });

      const inAppJob = jobs.find((j) => j.channel === 'IN_APP');
      assert.ok(inAppJob);
      assert.ok(inAppJob?.title.includes('प्रिस्क्रिप्शन स्वीकृत'));
    });
  });

  // ========================================================
  // 6. HTTP API Endpoints & Auth Access Control
  // ========================================================
  describe('6. Notification API Endpoints & Channels Status', () => {
    it('GET /api/v1/notifications/channels-status should return 200 without requiring auth', async () => {
      const res = await fetch(`${baseUrl}/api/v1/notifications/channels-status`);
      assert.equal(res.status, 200);

      const body = (await res.json()) as any;
      assert.equal(body.success, true);
      assert.equal(body.data.inApp.status, 'ACTIVE');
      assert.equal(body.data.sms.status, 'UNCONFIGURED');
      assert.equal(body.data.whatsapp.status, 'UNCONFIGURED');
      assert.equal(body.data.email.status, 'UNCONFIGURED');
    });

    it('GET /api/v1/notifications should reject unauthenticated requests with 401', async () => {
      const res = await fetch(`${baseUrl}/api/v1/notifications`);
      assert.equal(res.status, 401);
    });

    it('GET /api/v1/notifications/preferences should reject unauthenticated requests with 401', async () => {
      const res = await fetch(`${baseUrl}/api/v1/notifications/preferences`);
      assert.equal(res.status, 401);
    });
  });
});
