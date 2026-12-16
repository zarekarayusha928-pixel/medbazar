import { apiClient, isMockMode, mockDelay } from './client';

export interface ChatMessagePayload {
  message: string;
  conversationId?: string;
  selectedLanguage?: string;
}

export interface ChatMessageResponse {
  response: string;
  detectedLanguage: 'en' | 'hi' | 'mr';
  conversationId: string;
  isFallback?: boolean;
}

export interface AiConfigData {
  enabled: boolean;
  model: string;
  maxTokens?: number;
  rateLimitPerMinute?: number;
  supportedLanguages: string[];
  welcomeMessage: {
    en: string;
    hi: string;
    mr: string;
  };
  suggestedQuestions: {
    en: string[];
    hi: string[];
    mr: string[];
  };
}

export interface AiStatsData {
  serviceStatus: 'ONLINE' | 'DEGRADED' | 'DISABLED';
  model: string;
  totalRequests: number;
  successfulRequests: number;
  fallbackRequests: number;
  rateLimitedRequests: number;
  blockedSecurityRequests: number;
  requestsByLanguage: {
    en: number;
    hi: number;
    mr: number;
  };
  averageResponseTimeMs: number;
  lastActive: string | null;
  startedAt: string;
}

export const aiApi = {
  async sendMessage(payload: ChatMessagePayload): Promise<ChatMessageResponse> {
    if (!isMockMode()) {
      return apiClient.post<ChatMessageResponse>('/ai/chat', payload);
    }

    await mockDelay(400);
    const lang = (payload.selectedLanguage === 'mr' || payload.selectedLanguage === 'hi') ? payload.selectedLanguage : 'en';
    const convId = payload.conversationId || `conv_mock_${Date.now()}`;
    const lower = payload.message.toLowerCase();

    if (lang === 'mr') {
      if (lower.includes('order') || lower.includes('track') || lower.includes('ऑर्डर')) {
        return {
          response: 'तुम्ही "My Orders" विभागात जाऊन तुमच्या सर्व ऑर्डर्सची थेट स्थिती तपासू शकता. प्रत्येक ऑर्डरची पॅकिंग आणि डिलिव्हरी प्रगती तिथे रिअल-टाइम दिसते.\n\n*टीप: अचूक वैद्यकीय सल्ल्यासाठी नेहमी डॉक्टरांचा किंवा फार्मासिस्टचा सल्ला घ्या.*',
          detectedLanguage: 'mr',
          conversationId: convId,
        };
      }
      return {
        response: 'नमस्कार! मी मेड बाजार एआय सहाय्यक आहे. मी औषध शोधणे, जवळपासचे मेडिकल स्टोअर शोधणे आणि प्रिस्क्रिप्शन अपलोड करण्यात मदत करू शकतो.\n\n*टीप: अचूक वैद्यकीय सल्ल्यासाठी नेहमी डॉक्टरांचा किंवा फार्मासिस्टचा सल्ला घ्या.*',
        detectedLanguage: 'mr',
        conversationId: convId,
      };
    }

    if (lang === 'hi') {
      if (lower.includes('order') || lower.includes('track') || lower.includes('ऑर्डर')) {
        return {
          response: 'आप अपने अकाउंट के "My Orders" सेक्शन में जाकर अपने सभी ऑर्डर्स की लाइव ट्रैकिंग स्थिति देख सकते हैं। डिस्पेंसरी से लेकर डिलीवरी तक की पूरी जानकारी वहां उपलब्ध है।\n\n*सूचना: चिकित्सकीय सलाह के लिए हमेशा योग्य डॉक्टर या फार्मासिस्ट से परामर्श करें।*',
          detectedLanguage: 'hi',
          conversationId: convId,
        };
      }
      return {
        response: 'नमस्ते! मैं मेड़ बाज़ार एआई सहायक हूँ। मैं दवाइयां खोजने, नजदीकी मेडिकल स्टोर ढूंढने, ऑर्डर ट्रैक करने और प्रिस्क्रिप्शन अपलोड करने में आपकी सहायता कर सकता हूँ।\n\n*सूचना: चिकित्सकीय सलाह के लिए हमेशा योग्य डॉक्टर या फार्मासिस्ट से परामर्श करें।*',
        detectedLanguage: 'hi',
        conversationId: convId,
      };
    }

    if (lower.includes('order') || lower.includes('track')) {
      return {
        response: 'You can track all your orders directly in the "My Orders" section of your customer dashboard. You will see real-time updates from dispensary packing to home delivery dispatch.\n\n*Notice: Med Bazar AI provides general platform guidance only.*',
        detectedLanguage: 'en',
        conversationId: convId,
      };
    }

    return {
      response: 'Hello! I am your Med Bazar AI Assistant. I can help you search medicines, find nearby partner pharmacies, track orders, and guide prescription uploads. How can I assist you today?\n\n*Notice: Med Bazar AI provides general platform guidance only. Consult a doctor for medical diagnosis.*',
      detectedLanguage: 'en',
      conversationId: convId,
    };
  },

  async getConfig(): Promise<AiConfigData> {
    if (!isMockMode()) {
      return apiClient.get<AiConfigData>('/ai/config');
    }
    return {
      enabled: true,
      model: 'qwen/qwen3.8-27b',
      supportedLanguages: ['en', 'hi', 'mr'],
      welcomeMessage: {
        en: 'Hello! Welcome to Med Bazar. I am your AI pharmacy assistant. I can help you find medicines, discover pharmacies, track orders, and answer questions about using Med Bazar.\n\nYou can chat with me in English, Hindi, or Marathi.',
        hi: 'नमस्ते! मेड़ बाज़ार में आपका स्वागत है। मैं आपका एआई फार्मेसी सहायक हूँ। मैं आपको दवाइयाँ खोजने, फार्मेसी ढूँढने, ऑर्डर ट्रैक करने और मेड़ बाज़ार के उपयोग से जुड़े सवालों के जवाब देने में मदद कर सकता हूँ।\n\nआप मुझसे अंग्रेज़ी, हिन्दी या मराठी में बात कर सकते हैं।',
        mr: 'नमस्कार! मेड बाजारमध्ये आपले स्वागत आहे. मी आपला एआय फार्मसी सहाय्यक आहे. मी आपल्याला औषधे शोधण्यात, फार्मसी शोधण्यात, ऑर्डर्स ट्रॅक करण्यात आणि मेड बाजार वापरण्याबाबतच्या प्रश्नांची उत्तरे देण्यात मदत करू शकतो.\n\nआपण माझ्याशी इंग्रजी, मराठी किंवा हिंदीमध्ये संवाद साधू शकता.',
      },
      suggestedQuestions: {
        en: [
          'Find a medicine',
          'Check medicine availability',
          'Track my order',
          'How can I upload a prescription?',
          'Find a pharmacy',
          'How do I place an order?',
        ],
        hi: [
          'दवाई खोजें',
          'दवाई की उपलब्धता जांचें',
          'मेरा ऑर्डर ट्रैक करें',
          'प्रिस्क्रिप्शन कैसे अपलोड करें?',
          'नजदीकी मेडिकल स्टोर खोजें',
          'ऑर्डर कैसे करें?',
        ],
        mr: [
          'औषध शोधा',
          'औषधाची उपलब्धता तपासा',
          'माझी ऑर्डर ट्रॅक करा',
          'प्रिस्क्रिप्शन कसे अपलोड करायचे?',
          'जवळचे मेडिकल स्टोअर शोधा',
          'ऑर्डर कशी करायची?',
        ],
      },
    };
  },

  async updateConfig(updates: Partial<AiConfigData>): Promise<AiConfigData> {
    if (!isMockMode()) {
      return apiClient.patch<AiConfigData>('/ai/config', updates);
    }
    await mockDelay(300);
    const existing = await this.getConfig();
    return { ...existing, ...updates };
  },

  async getStats(): Promise<AiStatsData> {
    if (!isMockMode()) {
      return apiClient.get<AiStatsData>('/ai/stats');
    }
    return {
      serviceStatus: 'ONLINE',
      model: 'qwen/qwen3.8-27b',
      totalRequests: 28,
      successfulRequests: 27,
      fallbackRequests: 1,
      rateLimitedRequests: 0,
      blockedSecurityRequests: 0,
      requestsByLanguage: {
        en: 14,
        hi: 8,
        mr: 6,
      },
      averageResponseTimeMs: 1450,
      lastActive: new Date().toISOString(),
      startedAt: new Date(Date.now() - 86400000).toISOString(),
    };
  },
};
