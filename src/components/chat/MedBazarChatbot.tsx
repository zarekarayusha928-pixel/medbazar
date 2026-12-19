import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  MessageSquare,
  X,
  Minimize2,
  Maximize2,
  Send,
  Trash2,
  Bot,
  User,
  Sparkles,
  RotateCcw,
  Copy,
  Check,
  ChevronRight,
  ShieldAlert,
  Globe,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { aiApi } from '@/services/api/aiApi';

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  detectedLang?: string;
  isError?: boolean;
  failedQuery?: string;
}

export const MedBazarChatbot: React.FC = () => {
  const { t, i18n } = useTranslation(['chatbot', 'common']);
  const { user } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string>(() => `conv_${Date.now()}`);

  // In-chat language state (persisted independently for chatbot)
  const [chatLang, setChatLang] = useState<string>(() => {
    return localStorage.getItem('medbazar_chatbot_lang') || i18n.language?.substring(0, 2) || 'en';
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 6 Required Suggested questions localized
  const suggestedQuestions: Record<string, string[]> = {
    en: [
      t('chatbot:suggestions.q1', 'Find a medicine'),
      t('chatbot:suggestions.q2', 'Check medicine availability'),
      t('chatbot:suggestions.q3', 'Track my order'),
      t('chatbot:suggestions.q4', 'How can I upload a prescription?'),
      t('chatbot:suggestions.q5', 'Find a pharmacy'),
      t('chatbot:suggestions.q6', 'How do I place an order?'),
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
  };

  const currentSuggestions = suggestedQuestions[chatLang] || suggestedQuestions.en;

  // Localized welcome texts
  const welcomeTexts: Record<string, string> = {
    en: t('chatbot:welcome', 'Hello! Welcome to Med Bazar. I am your AI pharmacy assistant. I can help you find medicines, discover pharmacies, track orders, and answer questions about using Med Bazar.\n\nYou can chat with me in English, Hindi, or Marathi.'),
    hi: 'नमस्ते! मेड़ बाज़ार में आपका स्वागत है। मैं आपका एआई फार्मेसी सहायक हूँ। मैं आपको दवाइयाँ खोजने, फार्मेसी ढूँढने, ऑर्डर ट्रैक करने और मेड़ बाज़ार के उपयोग से जुड़े सवालों के जवाब देने में मदद कर सकता हूँ।\n\nआप मुझसे अंग्रेज़ी, हिन्दी या मराठी में बात कर सकते हैं।',
    mr: 'नमस्कार! मेड बाजारमध्ये आपले स्वागत आहे. मी आपला एआय फार्मसी सहाय्यक आहे. मी आपल्याला औषधे शोधण्यात, फार्मसी शोधण्यात, ऑर्डर्स ट्रॅक करण्यात आणि मेड बाजार वापरण्याबाबतच्या प्रश्नांची उत्तरे देण्यात मदत करू शकतो.\n\nआपण माझ्याशी इंग्रजी, मराठी किंवा हिंदीमध्ये संवाद साधू शकता.',
  };

  // Initial welcome message
  useEffect(() => {
    if (messages.length === 0) {
      setMessages([
        {
          id: 'welcome_1',
          sender: 'assistant',
          text: welcomeTexts[chatLang] || welcomeTexts.en,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }
  }, [chatLang, messages.length]);

  // Handle switching in-chat language
  const handleLanguageChange = (lang: string) => {
    setChatLang(lang);
    localStorage.setItem('medbazar_chatbot_lang', lang);

    // If conversation only contains welcome message, update it to the new language
    if (messages.length <= 1) {
      setMessages([
        {
          id: `welcome_${Date.now()}`,
          sender: 'assistant',
          text: welcomeTexts[lang] || welcomeTexts.en,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }
  };

  // Scroll to bottom on new message
  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen, isMinimized]);

  // Focus input on open
  useEffect(() => {
    if (isOpen && !isMinimized) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, isMinimized]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || isLoading) return;

    const userMsg: Message = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage('');
    setIsLoading(true);

    try {
      const data = await aiApi.sendMessage({
        message: text,
        conversationId,
        selectedLanguage: chatLang,
      });

      if (data?.conversationId) {
        setConversationId(data.conversationId);
      }

      const botReply: Message = {
        id: `bot_${Date.now()}`,
        sender: 'assistant',
        text: data.response,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        detectedLang: data.detectedLanguage,
      };
      setMessages((prev) => [...prev, botReply]);
    } catch (_err) {
      const errorMsg: Message = {
        id: `err_${Date.now()}`,
        sender: 'assistant',
        text: t('chatbot:states.error', 'Unable to process request right now. Please try again.'),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isError: true,
        failedQuery: text,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: `welcome_${Date.now()}`,
        sender: 'assistant',
        text: welcomeTexts[chatLang] || welcomeTexts.en,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setConversationId(`conv_${Date.now()}`);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Helper to render text with bold and links
  const renderFormattedText = (rawText: string) => {
    const lines = rawText.split('\n');
    return lines.map((line, lIdx) => {
      // Check for route links like /customer/medicines/med_...
      const linkMatch = line.match(/(Link:\s*)(\/customer\/medicines\/[a-zA-Z0-9_\-]+)/);
      if (linkMatch) {
        const pre = line.substring(0, linkMatch.index);
        const path = linkMatch[2];
        return (
          <div key={lIdx} className="my-0.5">
            <span>{pre}</span>
            <Link
              to={path}
              className="inline-flex items-center gap-1 text-status-success font-semibold hover:underline ml-1"
              onClick={() => setIsMinimized(true)}
            >
              <span>View Product</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </Link>
          </div>
        );
      }

      return (
        <div key={lIdx} className={line.trim() === '' ? 'h-2' : ''}>
          {line}
        </div>
      );
    });
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 print:hidden font-sans">
      {/* Floating launcher trigger */}
      {!isOpen && (
        <button
          onClick={() => {
            setIsOpen(true);
            setIsMinimized(false);
          }}
          className="group relative flex items-center gap-2.5 px-4 py-3 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white rounded-full shadow-2xl hover:shadow-emerald-500/25 hover:scale-105 active:scale-95 transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-emerald-400/30"
          aria-label="Open Med Bazar AI Assistant"
        >
          <div className="relative">
            <Bot className="w-5 h-5 transition-transform group-hover:rotate-12" />
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400"></span>
            </span>
          </div>
          <span className="text-xs font-bold tracking-wide hidden sm:inline">
            {t('chatbot:header.title', 'Med Bazar AI Assistant')}
          </span>
          <span className="text-[10px] bg-emerald-800/60 px-1.5 py-0.5 rounded font-mono uppercase tracking-wider text-emerald-200 hidden md:inline">
            AI 24/7
          </span>
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div
          className={`flex flex-col bg-surface rounded-2xl shadow-2xl border border-line overflow-hidden transition-all duration-200 w-[calc(100vw-2rem)] sm:w-[420px] ${
            isMinimized ? 'h-14' : 'h-[600px] max-h-[88vh]'
          }`}
          role="dialog"
          aria-label={t('chatbot:header.title')}
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800 text-white px-3.5 py-2.5 flex items-center justify-between shrink-0 select-none shadow-sm">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-surface backdrop-blur-sm flex items-center justify-center text-white border border-white/20">
                <Bot className="w-4 h-4 text-emerald-100" />
              </div>
              <div>
                <h3 className="text-xs font-bold tracking-tight text-white flex items-center gap-1.5">
                  {t('chatbot:header.title', 'Med Bazar AI Assistant')}
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                </h3>
                <p className="text-[10px] text-emerald-100 font-medium opacity-90">
                  {t('chatbot:header.status', 'Online • 24/7 Pharmacy Guide')}
                </p>
              </div>
            </div>

            {/* In-Chat Language Selector & Window Controls */}
            <div className="flex items-center gap-1.5">
              {/* Language Pills */}
              <div className="flex items-center bg-black/20 rounded-lg p-0.5 border border-white/15 text-[10px] font-semibold mr-1">
                <button
                  type="button"
                  onClick={() => handleLanguageChange('en')}
                  className={`px-1.5 py-0.5 rounded transition-colors ${
                    chatLang === 'en'
                      ? 'bg-surface text-status-success shadow-xs'
                      : 'text-emerald-100 hover:text-white'
                  }`}
                  title="Switch to English"
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => handleLanguageChange('hi')}
                  className={`px-1.5 py-0.5 rounded transition-colors ${
                    chatLang === 'hi'
                      ? 'bg-surface text-status-success shadow-xs'
                      : 'text-emerald-100 hover:text-white'
                  }`}
                  title="हिन्दी में बातचीत करें"
                >
                  हिन्दी
                </button>
                <button
                  type="button"
                  onClick={() => handleLanguageChange('mr')}
                  className={`px-1.5 py-0.5 rounded transition-colors ${
                    chatLang === 'mr'
                      ? 'bg-surface text-status-success shadow-xs'
                      : 'text-emerald-100 hover:text-white'
                  }`}
                  title="मराठीत संवाद साधा"
                >
                  मराठी
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsMinimized(!isMinimized)}
                className="p-1 rounded-lg text-emerald-100 hover:text-white hover:bg-surface transition-colors focus:outline-none"
                title={isMinimized ? 'Maximize' : t('chatbot:header.minimize', 'Minimize')}
                aria-label={isMinimized ? 'Maximize' : 'Minimize'}
              >
                {isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg text-emerald-100 hover:text-white hover:bg-surface transition-colors focus:outline-none"
                title={t('chatbot:header.close', 'Close')}
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body Area (Hidden when minimized) */}
          {!isMinimized && (
            <div className="flex flex-col flex-1 min-h-0 bg-surface-subtle">
              {/* Medical Safety Disclaimer Strip */}
              <div className="bg-status-warning-bg border-b border-status-warning-border px-3 py-2 text-[11px] text-status-warning flex items-start gap-2 shrink-0">
                <ShieldAlert className="w-4 h-4 text-status-warning shrink-0 mt-0.5" />
                <p className="leading-tight text-[10px] text-status-warning">
                  {t('chatbot:disclaimer')}
                </p>
              </div>

              {/* Message List */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
                {messages.map((msg) => {
                  const isUser = msg.sender === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-2 items-start ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      {/* Avatar */}
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                          isUser
                            ? 'bg-emerald-600 text-white'
                            : 'bg-teal-700 text-white'
                        }`}
                      >
                        {isUser ? <User className="w-3 h-3" /> : <Bot className="w-3.5 h-3.5" />}
                      </div>

                      {/* Bubble */}
                      <div className="relative max-w-[84%] group">
                        <div
                          className={`rounded-2xl px-3.5 py-2.5 shadow-xs whitespace-pre-wrap leading-relaxed text-[11px] ${
                            isUser
                              ? 'bg-emerald-600 text-white rounded-tr-none'
                              : msg.isError
                              ? 'bg-status-danger-bg text-status-danger border border-status-danger-border rounded-tl-none'
                              : 'bg-surface text-ink border border-line/80 rounded-tl-none'
                          }`}
                        >
                          {renderFormattedText(msg.text)}

                          {/* Retry button on error */}
                          {msg.isError && msg.failedQuery && (
                            <div className="mt-2 pt-2 border-t border-status-danger-border flex items-center justify-between">
                              <span className="text-[10px] text-status-danger font-medium">Request failed</span>
                              <button
                                type="button"
                                onClick={() => handleSendMessage(msg.failedQuery)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-status-danger-bg hover:bg-red-200 text-status-danger font-semibold text-[10px] transition-colors"
                              >
                                <RotateCcw className="w-2.5 h-2.5" />
                                {t('chatbot:input.retry', 'Retry')}
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Footer & Copy */}
                        <div
                          className={`flex items-center gap-1.5 mt-1 px-1 text-[9px] text-ink-subtle ${
                            isUser ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          <span>{msg.timestamp}</span>
                          {!isUser && !msg.isError && (
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.text)}
                              className="opacity-0 group-hover:opacity-100 text-ink-subtle hover:text-ink-muted transition-opacity p-0.5 rounded"
                              title="Copy response"
                            >
                              {copiedId === msg.id ? (
                                <Check className="w-2.5 h-2.5 text-status-success" />
                              ) : (
                                <Copy className="w-2.5 h-2.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Loading indicator */}
                {isLoading && (
                  <div className="flex gap-2 items-start">
                    <div className="w-6 h-6 rounded-full bg-teal-700 text-white flex items-center justify-center shrink-0">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                    <div className="bg-surface border border-line text-ink-muted rounded-2xl rounded-tl-none px-3.5 py-2.5 shadow-xs flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce" />
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:0.2s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:0.4s]" />
                      <span className="text-[10px] text-ink-subtle font-medium ml-1">
                        {t('chatbot:states.thinking', 'Med Bazar AI is typing...')}
                      </span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* 6 Suggested Questions (Chips) */}
              {messages.length <= 2 && (
                <div className="px-3 py-2 border-t border-line bg-surface shrink-0">
                  <p className="text-[10px] font-semibold text-ink-muted mb-1.5 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    {t('chatbot:suggestions.title', 'Frequently Asked:')}
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {currentSuggestions.map((q, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSendMessage(q)}
                        className="text-[10px] bg-surface-hover hover:bg-status-success-bg hover:text-status-success hover:border-status-success-border border border-line text-ink-muted px-2.5 py-1 rounded-full text-left transition-colors flex items-center gap-1 font-medium"
                      >
                        <span>{q}</span>
                        <ChevronRight className="w-2.5 h-2.5 opacity-50" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Input Form */}
              <div className="p-2.5 bg-surface border-t border-line shrink-0">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className="flex items-center gap-1.5"
                >
                  <button
                    type="button"
                    onClick={handleClearChat}
                    className="p-2 rounded-xl text-ink-subtle hover:text-red-500 hover:bg-surface-hover transition-colors focus:outline-none"
                    title={t('chatbot:input.clearChat', 'Clear Conversation')}
                    aria-label="Clear chat history"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <input
                    ref={inputRef}
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder={
                      chatLang === 'mr'
                        ? 'मराठी, हिन्दी किंवा इंग्रजीमध्ये विचारा...'
                        : chatLang === 'hi'
                        ? 'हिन्दी, अंग्रेजी या मराठी में पूछें...'
                        : 'Ask in English, हिन्दी, or मराठी...'
                    }
                    disabled={isLoading}
                    maxLength={1000}
                    className="flex-1 bg-surface-hover border border-line rounded-xl px-3 py-2 text-xs text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-surface transition-all disabled:opacity-50"
                  />

                  <button
                    type="submit"
                    disabled={!inputMessage.trim() || isLoading}
                    className="p-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs transition-all duration-150 disabled:opacity-40 disabled:hover:bg-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                    title={t('chatbot:input.send', 'Send')}
                    aria-label="Send message"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
