import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// English translations
import enCommon from './locales/en/common.json';
import enLanding from './locales/en/landing.json';
import enAuth from './locales/en/auth.json';
import enCustomer from './locales/en/customer.json';
import enPharmacy from './locales/en/pharmacy.json';
import enAdmin from './locales/en/admin.json';
import enChatbot from './locales/en/chatbot.json';

// Hindi translations
import hiCommon from './locales/hi/common.json';
import hiLanding from './locales/hi/landing.json';
import hiAuth from './locales/hi/auth.json';
import hiCustomer from './locales/hi/customer.json';
import hiPharmacy from './locales/hi/pharmacy.json';
import hiAdmin from './locales/hi/admin.json';
import hiChatbot from './locales/hi/chatbot.json';

// Marathi translations
import mrCommon from './locales/mr/common.json';
import mrLanding from './locales/mr/landing.json';
import mrAuth from './locales/mr/auth.json';
import mrCustomer from './locales/mr/customer.json';
import mrPharmacy from './locales/mr/pharmacy.json';
import mrAdmin from './locales/mr/admin.json';
import mrChatbot from './locales/mr/chatbot.json';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeName: 'English' },
  { code: 'hi', label: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'mr', label: 'Marathi', nativeName: 'मराठी' },
] as const;

export type SupportedLangCode = typeof SUPPORTED_LANGUAGES[number]['code'];

export const resources = {
  en: {
    common: enCommon,
    landing: enLanding,
    auth: enAuth,
    customer: enCustomer,
    pharmacy: enPharmacy,
    admin: enAdmin,
    chatbot: enChatbot,
  },
  hi: {
    common: hiCommon,
    landing: hiLanding,
    auth: hiAuth,
    customer: hiCustomer,
    pharmacy: hiPharmacy,
    admin: hiAdmin,
    chatbot: hiChatbot,
  },
  mr: {
    common: mrCommon,
    landing: mrLanding,
    auth: mrAuth,
    customer: mrCustomer,
    pharmacy: mrPharmacy,
    admin: mrAdmin,
    chatbot: mrChatbot,
  },
} as const;

// Read persisted language from localStorage
const storedLang = typeof window !== 'undefined' ? localStorage.getItem('medbazar_lang') : null;
const initialLanguage = storedLang && ['en', 'hi', 'mr'].includes(storedLang) ? storedLang : 'en';

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: initialLanguage,
    fallbackLng: 'en',
    ns: ['common', 'landing', 'auth', 'customer', 'pharmacy', 'admin', 'chatbot'],
    defaultNS: 'common',
    interpolation: {
      escapeValue: false, // React already escapes
    },
    react: {
      useSuspense: false,
    },
  });

// Update document language tag
if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLanguage;
}

// Function to change language and persist to localStorage + backend
export const switchLanguage = async (newLang: SupportedLangCode) => {
  await i18n.changeLanguage(newLang);
  if (typeof window !== 'undefined') {
    localStorage.setItem('medbazar_lang', newLang);
    document.documentElement.lang = newLang;
  }

  // Attempt to sync with backend user profile if token exists
  try {
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('medbazar_auth_token') || localStorage.getItem('token')
        : null;
    if (token) {
      const baseUrl = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || '/api/v1';
      const cleanBaseUrl = baseUrl.replace(/\/+$/, '');
      await fetch(`${cleanBaseUrl}/users/me/language`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ language: newLang }),
      }).catch(() => null);
    }
  } catch (_e) {
    // Non-blocking
  }
};

export default i18n;
