export type SupportedLanguage = 'en' | 'hi' | 'mr';

export class LanguageService {
  private static readonly MARATHI_DEVANAGARI_WORDS = new Set([
    'आहे', 'नाही', 'आणि', 'मला', 'पाहिजे', 'करा', 'नका', 'कसे', 'काय', 'कुठे', 
    'होते', 'होती', 'करतो', 'करते', 'गोळ्या', 'पत्ता', 'माझी', 'माझे', 'माझा', 
    'दवाखाना', 'औषध', 'औषधे', 'सांगा', 'द्या', 'बघा', 'घेऊ', 'दाखवा', 'शोधा',
    'कशी', 'कोणते', 'कोणती', 'करावे', 'मिळेल', 'किंमत', 'तपासा', 'ऑर्डर', 'कधी',
    'माहिती', 'कृपया', 'लवकर', 'जवळचे', 'शोध', 'झाले', 'द्यावे'
  ]);

  private static readonly HINDI_DEVANAGARI_WORDS = new Set([
    'है', 'हैं', 'नहीं', 'और', 'मुझे', 'चाहिए', 'करें', 'मत', 'कैसे', 'क्या', 
    'कहाँ', 'था', 'थी', 'करता', 'करती', 'दवाई', 'दवा', 'दवाएं', 'मेरी', 'मेरा', 
    'मेरे', 'बताएं', 'दीजिए', 'दिखाएं', 'खोजें', 'कैसी', 'कौनसी', 'कौनसा', 
    'करना', 'मिलेगा', 'सकता', 'सकती', 'कीमत', 'जांचें', 'ऑर्डर', 'कब', 'जानकारी',
    'कृपया', 'जल्दी', 'नजदीकी', 'खोज', 'हुआ', 'दीजिये'
  ]);

  private static readonly ROMANIZED_MARATHI_PATTERNS = [
    /\b(mala|pahije|aushadh|aushadhe|aushadhachi|kimat|kuthe|kasa|kase|kashi|aahe|ahe|krupaya|maza|mazi|maze|dakhva|shodha|karaycha|karaychi|bhetel|kadhi|tula|sang|sanga|ahet|nahit|tap|dokeduhi|ghyava|lavkar|milnar|aushdhanche|kiti)\b/i,
    /\b(fever sathi|dokeduhi|sathi|madhye|varil|dya|bhetel ka|ahe ka)\b/i,
  ];

  private static readonly ROMANIZED_HINDI_PATTERNS = [
    /\b(mujhe|chahiye|dawai|dawa|dawain|kahan|kaise|kripya|mera|meri|mere|dikhao|dhundo|karna|karni|milega|kab|tumhe|batao|bataiye|hai|hain|nahi|nahin|hoga|keemat|kimat|bukhar|dard|le|sakta|sakti|bhejo|aayega|aayegi|batayein|kya)\b/i,
    /\b(ke liye|bukhar|sar dard|me|par|chahiye kya|hogi|hoga|milegi)\b/i,
  ];

  public static detectLanguage(text: string, fallbackLang: string = 'en'): SupportedLanguage {
    if (!text || text.trim().length === 0) {
      return (fallbackLang as SupportedLanguage) || 'en';
    }

    const trimmed = text.trim();

    // Check for Devanagari script: \u0900 to \u097F
    const devanagariCount = (trimmed.match(/[\u0900-\u097F]/g) || []).length;
    const isDevanagari = devanagariCount > 3 || (devanagariCount / trimmed.length) > 0.2;

    if (isDevanagari) {
      // Check for distinct Marathi letter 'ळ' (U+0933)
      if (/[\u0933]/.test(trimmed)) {
        return 'mr';
      }

      const words = trimmed.split(/[\s,?.!।]+/).filter(Boolean);
      let mrScore = 0;
      let hiScore = 0;

      for (const word of words) {
        if (this.MARATHI_DEVANAGARI_WORDS.has(word)) mrScore += 2;
        if (this.HINDI_DEVANAGARI_WORDS.has(word)) hiScore += 2;
      }

      if (mrScore > hiScore) return 'mr';
      if (hiScore > mrScore) return 'hi';

      // If tie, check fallback
      if (fallbackLang === 'mr' || fallbackLang === 'hi') {
        return fallbackLang;
      }
      return 'hi'; // Default Devanagari fallback
    }

    // Check Romanized Marathi patterns
    for (const pattern of this.ROMANIZED_MARATHI_PATTERNS) {
      if (pattern.test(trimmed)) {
        return 'mr';
      }
    }

    // Check Romanized Hindi patterns
    for (const pattern of this.ROMANIZED_HINDI_PATTERNS) {
      if (pattern.test(trimmed)) {
        return 'hi';
      }
    }

    // If explicit fallback is Hindi or Marathi and input is not clearly English sentences
    if (fallbackLang === 'mr' || fallbackLang === 'hi') {
      const englishWordCount = (trimmed.match(/\b(the|is|are|was|were|what|where|how|when|why|who|can|you|please|track|find|medicine|order|status)\b/gi) || []).length;
      if (englishWordCount === 0) {
        return fallbackLang;
      }
    }

    return 'en';
  }

  public static getLanguageName(code: SupportedLanguage): string {
    switch (code) {
      case 'mr': return 'Marathi (मराठी)';
      case 'hi': return 'Hindi (हिन्दी)';
      case 'en': default: return 'English';
    }
  }
}
