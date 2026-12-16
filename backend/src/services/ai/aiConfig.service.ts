import { env } from '../../config/env.js';

export interface AiWelcomeMessages {
  en: string;
  hi: string;
  mr: string;
}

export interface AiSuggestedQuestions {
  en: string[];
  hi: string[];
  mr: string[];
}

export interface AiConfiguration {
  enabled: boolean;
  model: string;
  maxTokens: number;
  rateLimitPerMinute: number;
  supportedLanguages: string[];
  welcomeMessage: AiWelcomeMessages;
  suggestedQuestions: AiSuggestedQuestions;
}

export interface AiTelemetryStats {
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

class AiConfigServiceSingleton {
  private config: AiConfiguration = {
    enabled: true,
    model: env.XAI_MODEL || 'qwen/qwen3.8-27b',
    maxTokens: 500,
    rateLimitPerMinute: 35,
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

  private stats = {
    totalRequests: 0,
    successfulRequests: 0,
    fallbackRequests: 0,
    rateLimitedRequests: 0,
    blockedSecurityRequests: 0,
    requestsByLanguage: {
      en: 0,
      hi: 0,
      mr: 0,
    },
    totalResponseTimeMs: 0,
    recordedResponseCount: 0,
    lastActive: null as string | null,
    startedAt: new Date().toISOString(),
  };

  public getConfig(): AiConfiguration {
    return { ...this.config };
  }

  public getPublicConfig() {
    return {
      enabled: this.config.enabled,
      model: this.config.model,
      supportedLanguages: this.config.supportedLanguages,
      welcomeMessage: this.config.welcomeMessage,
      suggestedQuestions: this.config.suggestedQuestions,
    };
  }

  public updateConfig(updates: Partial<AiConfiguration>): AiConfiguration {
    if (typeof updates.enabled === 'boolean') {
      this.config.enabled = updates.enabled;
    }
    if (updates.model && typeof updates.model === 'string') {
      this.config.model = updates.model;
    }
    if (updates.maxTokens && typeof updates.maxTokens === 'number') {
      this.config.maxTokens = Math.max(100, Math.min(2000, updates.maxTokens));
    }
    if (updates.rateLimitPerMinute && typeof updates.rateLimitPerMinute === 'number') {
      this.config.rateLimitPerMinute = Math.max(5, Math.min(120, updates.rateLimitPerMinute));
    }
    if (updates.welcomeMessage) {
      this.config.welcomeMessage = {
        ...this.config.welcomeMessage,
        ...updates.welcomeMessage,
      };
    }
    if (updates.suggestedQuestions) {
      this.config.suggestedQuestions = {
        ...this.config.suggestedQuestions,
        ...updates.suggestedQuestions,
      };
    }
    return this.getConfig();
  }

  public recordRequest(params: {
    lang?: string;
    success: boolean;
    isFallback?: boolean;
    isRateLimit?: boolean;
    isSecurityBlock?: boolean;
    responseTimeMs?: number;
  }) {
    this.stats.totalRequests++;
    this.stats.lastActive = new Date().toISOString();

    const lang = (params.lang === 'hi' || params.lang === 'mr') ? params.lang : 'en';
    this.stats.requestsByLanguage[lang]++;

    if (params.isRateLimit) {
      this.stats.rateLimitedRequests++;
      return;
    }

    if (params.isSecurityBlock) {
      this.stats.blockedSecurityRequests++;
      return;
    }

    if (params.isFallback) {
      this.stats.fallbackRequests++;
    } else if (params.success) {
      this.stats.successfulRequests++;
    }

    if (params.responseTimeMs && params.responseTimeMs > 0) {
      this.stats.totalResponseTimeMs += params.responseTimeMs;
      this.stats.recordedResponseCount++;
    }
  }

  public getStats(): AiTelemetryStats {
    let serviceStatus: 'ONLINE' | 'DEGRADED' | 'DISABLED' = 'ONLINE';
    if (!this.config.enabled) {
      serviceStatus = 'DISABLED';
    } else if (this.stats.fallbackRequests > 0 && this.stats.fallbackRequests >= this.stats.successfulRequests) {
      serviceStatus = 'DEGRADED';
    }

    const avgTime = this.stats.recordedResponseCount > 0
      ? Math.round(this.stats.totalResponseTimeMs / this.stats.recordedResponseCount)
      : 0;

    return {
      serviceStatus,
      model: this.config.model,
      totalRequests: this.stats.totalRequests,
      successfulRequests: this.stats.successfulRequests,
      fallbackRequests: this.stats.fallbackRequests,
      rateLimitedRequests: this.stats.rateLimitedRequests,
      blockedSecurityRequests: this.stats.blockedSecurityRequests,
      requestsByLanguage: { ...this.stats.requestsByLanguage },
      averageResponseTimeMs: avgTime,
      lastActive: this.stats.lastActive,
      startedAt: this.stats.startedAt,
    };
  }
}

export const aiConfigService = new AiConfigServiceSingleton();
