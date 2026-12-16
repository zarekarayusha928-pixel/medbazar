import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

// Load root .env or local environment variables
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().default('5000').transform((val) => parseInt(val, 10)),
  API_PREFIX: z.string().default('/api/v1'),
  DATABASE_URL: z.string().optional().default('postgresql://postgres:postgres@localhost:5432/medbazar_db?schema=public'),
  DIRECT_URL: z.string().optional(),
  DATABASE_URL_UNPOOLED: z.string().optional(),
  JWT_SECRET: z.string().default('medbazar_jwt_super_secret_signing_key_2026_dev_mode'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: z.string().default('http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173'),
  // Google OAuth — optional; Google login is only available when configured
  GOOGLE_CLIENT_ID: z.string().optional(),
  // AI Assistant (Groq / xAI API) — must be provided via environment variable
  XAI_API_KEY: z.string().optional().default(''),
  XAI_BASE_URL: z.string().default('https://api.groq.com/openai/v1'),
  XAI_MODEL: z.string().default('qwen/qwen3.8-27b'),
  // SMS Notifications
  ENABLE_SMS_NOTIFICATIONS: z.string().optional().default('false').transform((v) => v === 'true'),
  SMS_PROVIDER: z.enum(['twilio', 'fast2sms', 'msg91', 'custom']).optional(),
  SMS_API_KEY: z.string().optional(),
  SMS_SENDER_ID: z.string().optional(),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_PHONE_NUMBER: z.string().optional(),
  // Official WhatsApp Business API
  ENABLE_WHATSAPP_NOTIFICATIONS: z.string().optional().default('false').transform((v) => v === 'true'),
  WHATSAPP_PROVIDER: z.enum(['meta', 'twilio', 'gupshup']).optional().default('meta'),
  WHATSAPP_API_KEY: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_BUSINESS_ACCOUNT_ID: z.string().optional(),
  // Email Notifications
  ENABLE_EMAIL_NOTIFICATIONS: z.string().optional().default('false').transform((v) => v === 'true'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 587)),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().optional().default('notifications@medbazar.in'),
  // Mapping & Delivery SLA Configuration (optional — never invented when unset)
  MAP_SERVICE_PROVIDER: z.enum(['none', 'osrm', 'mapbox', 'google_maps']).optional().default('none'),
  MAP_SERVICE_API_KEY: z.string().optional(),
  MAP_SERVICE_BASE_URL: z.string().optional(),
  DELIVERY_SLA_MINUTES: z.string().optional().default('90').transform((v) => parseInt(v, 10) || 90),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('❌ Invalid backend environment configuration:', parsedEnv.error.format());
  process.exit(1);
}

export const env = parsedEnv.data;

if (
  env.NODE_ENV === 'production' &&
  (!process.env.JWT_SECRET ||
    env.JWT_SECRET === 'medbazar_jwt_super_secret_signing_key_2026_dev_mode' ||
    env.JWT_SECRET.length < 32)
) {
  console.error('❌ FATAL: Production requires a strong JWT_SECRET (>= 32 chars) via environment variable.');
  process.exit(1);
}

// Guarantee process.env.DATABASE_URL & DIRECT_URL are available to Prisma Client
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = env.DATABASE_URL;
}
if (!process.env.DIRECT_URL && env.DIRECT_URL) {
  process.env.DIRECT_URL = env.DIRECT_URL;
}
