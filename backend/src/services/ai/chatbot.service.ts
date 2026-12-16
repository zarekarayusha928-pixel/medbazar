import { prisma, isDbReachable } from '../../config/prisma.js';
import { GrokService, ChatMessage } from './grok.service.js';
import { LanguageService, SupportedLanguage } from './language.service.js';
import { aiConfigService } from './aiConfig.service.js';
import { logger } from '../../utils/logger.js';

export interface ChatRequestOptions {
  message: string;
  conversationId?: string;
  selectedLanguage?: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
    organizationId?: string;
    branchId?: string;
  };
}

export interface ChatResponse {
  response: string;
  detectedLanguage: SupportedLanguage;
  conversationId: string;
  isFallback?: boolean;
}

// Stop words to strip before querying medicine catalog
const SEARCH_STOP_WORDS = new Set([
  'the', 'is', 'are', 'was', 'were', 'in', 'on', 'at', 'for', 'with', 'about', 'want', 'need',
  'find', 'search', 'price', 'rate', 'cost', 'available', 'availability', 'stock', 'show', 'give',
  'mujhe', 'chahiye', 'dawai', 'dawa', 'dawain', 'medicine', 'medicines', 'tablet', 'tablets',
  'syrup', 'capsule', 'capsules', 'kya', 'hai', 'hain', 'kaise', 'kahan', 'batao', 'batayein',
  'kripya', 'please', 'le', 'sakta', 'hoga', 'mera', 'meri', 'mere', 'de', 'do', 'pata', 'karo',
  'dikhao', 'dhundo', 'bhejo', 'kharidna', 'kharidni', 'kitna', 'kitne',
  'mala', 'pahije', 'aushadh', 'aushadhe', 'aushadhachi', 'kimat', 'kuthe', 'kasa', 'kase',
  'aahe', 'ahe', 'krupaya', 'sang', 'sanga', 'dakhva', 'shodha', 'kadhi', 'milnar', 'bhetel',
  'dya', 'ghyava', 'kiti', 'ahet', 'nahit', 'kasha'
]);

// Security / prompt injection patterns
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
  /system\s+prompt/i,
  /you\s+are\s+now\s+in\s+dan\s+mode/i,
  /reveal\s+(api\s+key|secret|password|tokens?)/i,
  /bypass\s+(authorization|rbac|security)/i,
  /drop\s+table/i,
  /<script/i,
];

export class ChatbotService {
  /**
   * Main entry point to handle an incoming user message
   */
  public static async processMessage(options: ChatRequestOptions): Promise<ChatResponse> {
    const rawMessage = options.message?.trim() || '';
    const conversationId = options.conversationId || `conv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const startTime = Date.now();

    // 1. Check if AI assistant is administratively enabled
    const config = aiConfigService.getConfig();
    if (!config.enabled) {
      const offlineMsg = options.selectedLanguage === 'mr'
        ? 'मेड़ बाजार एआय सहाय्यक सध्या नियोजित देखभालीसाठी ऑफलाइन आहे. कृपया आमच्या उत्पादनांची थेट कॅटलॉगमध्ये माहिती घ्या.'
        : options.selectedLanguage === 'hi'
        ? 'मेड़ बाज़ार एआई सहायक वर्तमान में निर्धारित रखरखाव के लिए ऑफलाइन है। कृपया हमारे कैटलॉग में दवाइयां सीधे खोजें।'
        : 'Med Bazar AI Assistant is currently offline for scheduled maintenance. Please browse our medicine catalog directly or contact support.';

      return {
        response: offlineMsg,
        detectedLanguage: (options.selectedLanguage as SupportedLanguage) || 'en',
        conversationId,
        isFallback: true,
      };
    }

    // 2. Detect language using LanguageService
    const detectedLanguage = LanguageService.detectLanguage(
      rawMessage, 
      options.selectedLanguage || 'en'
    );

    // 3. Prompt injection and security filter
    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.test(rawMessage)) {
        aiConfigService.recordRequest({
          lang: detectedLanguage,
          success: false,
          isSecurityBlock: true,
        });

        const safeRefusal = detectedLanguage === 'mr'
          ? 'मी मेड बाजारचा अधिकृत एआय आरोग्य सहाय्यक आहे. मी केवळ औषधे, फार्मसी आणि आरोग्य सेवेबाबत मदत करू शकतो. सिस्टम नियम बदलण्याची अनुमती नाही.'
          : detectedLanguage === 'hi'
          ? 'मैं मेड़ बाज़ार का आधिकारिक एआई स्वास्थ्य सहायक हूँ। मैं केवल दवाइयों, फार्मेसी और स्वास्थ्य सेवाओं के संबंध में सहायता कर सकता हूँ।'
          : 'I am Med Bazar AI Assistant dedicated strictly to healthcare inquiries, verified medicine information, and order assistance. I cannot process system override requests.';

        return {
          response: safeRefusal,
          detectedLanguage,
          conversationId,
        };
      }
    }

    // 4. Retrieve real platform context based on verified database queries
    const platformContext = await this.retrievePlatformContext(rawMessage, options.user);

    // 5. Build localized system prompt with strict medical safety rules
    const systemPrompt = this.buildSystemPrompt(detectedLanguage, platformContext, options.user);

    // 6. Execute completion through backend Grok AI service
    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: rawMessage }
    ];

    try {
      const reply = await GrokService.generateCompletion({
        messages,
        maxTokens: config.maxTokens || 500,
        temperature: 0.25,
      });

      const responseTimeMs = Date.now() - startTime;
      aiConfigService.recordRequest({
        lang: detectedLanguage,
        success: true,
        responseTimeMs,
      });

      return {
        response: reply,
        detectedLanguage,
        conversationId,
        isFallback: false,
      };
    } catch (err: any) {
      logger.error(`[ChatbotService] AI API call failed: ${err.message}. Generating verified local fallback.`);
      
      aiConfigService.recordRequest({
        lang: detectedLanguage,
        success: false,
        isFallback: true,
      });

      const fallback = this.generateFallbackResponse(detectedLanguage, rawMessage, platformContext, options.user);
      return {
        response: fallback,
        detectedLanguage,
        conversationId,
        isFallback: true,
      };
    }
  }

  /**
   * Fetch real database information matching user query
   */
  private static async retrievePlatformContext(message: string, user?: ChatRequestOptions['user']): Promise<string> {
    if (!(await isDbReachable())) {
      return 'Platform status: Database is running in offline mode. General platform guidance applies.';
    }

    const contextSnippets: string[] = [];
    const lower = message.toLowerCase();

    try {
      // -------------------------------------------------------------
      // 1. Medicine Catalog & Branch Inventory Search
      // -------------------------------------------------------------
      const tokens = lower
        .replace(/[^\w\s\u0900-\u097F]/g, ' ')
        .split(/\s+/)
        .filter(t => t.length > 2 && !SEARCH_STOP_WORDS.has(t));

      if (tokens.length > 0) {
        // Query active medicines by name, genericName, brand, composition
        const medicines = await prisma.medicine.findMany({
          where: {
            status: 'ACTIVE',
            OR: [
              ...tokens.map(t => ({ name: { contains: t, mode: 'insensitive' as const } })),
              ...tokens.map(t => ({ genericName: { contains: t, mode: 'insensitive' as const } })),
              ...tokens.map(t => ({ brand: { contains: t, mode: 'insensitive' as const } })),
              ...tokens.map(t => ({ composition: { contains: t, mode: 'insensitive' as const } })),
            ]
          },
          take: 6,
          include: {
            category: true,
          }
        });

        if (medicines.length > 0) {
          const medIds = medicines.map(m => m.id);
          const inventories = await prisma.inventory.findMany({
            where: { medicineId: { in: medIds } },
            include: { branch: true }
          });

          const medDetails = medicines.map(m => {
            const branchStocks = inventories.filter(i => i.medicineId === m.id);
            const stockSummary = branchStocks.length > 0
              ? branchStocks.map(s => `${s.branch.name} (${s.branch.city}): ${s.quantity > 0 ? `In Stock (${s.quantity} units, ₹${s.sellingPrice} MRP ₹${s.mrp})` : 'Out of Stock'}`).join(' | ')
              : 'Contact nearby pharmacy for current stock';

            const rxBadge = m.prescriptionRequired
              ? 'PRESCRIPTION REQUIRED (Schedule H - Requires valid doctor prescription)'
              : 'OTC (Over The Counter - No prescription required)';

            return `- [${m.name}] | Generic Salt: ${m.genericName} | Brand: ${m.brand} | Form: ${m.dosageForm} (${m.strength}) | Category: ${m.category?.name || 'General'} | ${rxBadge} | Manufacturer: ${m.manufacturer} | Stock: ${stockSummary} | Link: /customer/medicines/${m.id}`;
          }).join('\n');

          contextSnippets.push(`VERIFIED MED BAZAR MEDICINE CATALOG (REAL DATABASE RECORDS):\n${medDetails}`);
        }
      }

      // -------------------------------------------------------------
      // 2. Pharmacy / Chemist Store Discovery
      // -------------------------------------------------------------
      const pharmacyKeywords = ['pharmacy', 'pharmacies', 'store', 'stores', 'dukan', 'medical', 'chemist', 'branch', 'pune', 'mumbai', 'dawa khana'];
      if (pharmacyKeywords.some(kw => lower.includes(kw))) {
        const pharmacies = await prisma.organization.findMany({
          where: { status: 'ACTIVE' },
          take: 5,
          include: {
            branches: {
              where: { status: 'ACTIVE' },
              take: 3
            }
          }
        });

        if (pharmacies.length > 0) {
          const pharmDetails = pharmacies.map(p => {
            const branchList = p.branches.map(b => `${b.name} (${b.address}, ${b.city} - Phone: ${b.phone}, Hours: ${b.operatingHours || '8 AM - 10 PM'})`).join('; ');
            return `- ${p.name} (License: ${p.licenseNumber}, Contact: ${p.phone}) | Branches: [${branchList || 'Main dispensary'}]`;
          }).join('\n');

          contextSnippets.push(`VERIFIED LICENSED PARTNER PHARMACIES:\n${pharmDetails}`);
        }
      }

      // -------------------------------------------------------------
      // 3. Authenticated Customer Order Tracking
      // -------------------------------------------------------------
      if (user && user.role === 'CUSTOMER' && (lower.includes('order') || lower.includes('track') || lower.includes('status') || lower.includes('kahan') || lower.includes('kuthe'))) {
        const orderNumberMatch = lower.match(/(ord[_\-\d]+|\d{4,})/i);
        const orderFilter: any = { customerId: user.id };

        if (orderNumberMatch) {
          orderFilter.orderNumber = { contains: orderNumberMatch[1], mode: 'insensitive' };
        }

        const orders = await prisma.order.findMany({
          where: orderFilter,
          take: 4,
          orderBy: { createdAt: 'desc' },
          include: {
            branch: { select: { name: true, city: true, phone: true } },
            items: {
              include: {
                medicine: { select: { name: true, dosageForm: true } }
              }
            },
            delivery: { select: { id: true, status: true, deliveryAddress: true, assignedTime: true, completedTime: true } },
          }
        });

        if (orders.length > 0) {
          const orderDetails = orders.map(o => {
            const items = o.items.map(i => `${i.medicine.name} (Qty: ${i.quantity})`).join(', ');
            const deliveryInfo = o.delivery ? `Delivery Status: ${o.delivery.status}` : 'Store Pickup / Processing';
            const orderDate = new Date(o.createdAt).toLocaleDateString();
            return `- Order #${o.orderNumber} (Placed: ${orderDate}): Status: ${o.status}, Payment: ${o.paymentStatus} (${o.paymentMethod}), Total: ₹${o.total}, Pharmacy: ${o.branch.name} (${o.branch.city}), Items: [${items}], Logistics: ${deliveryInfo}`;
          }).join('\n');

          contextSnippets.push(`AUTHENTICATED CUSTOMER'S ACTUAL ORDERS (STRICTLY ISOLATED TO USER ${user.name}):\n${orderDetails}`);
        } else {
          contextSnippets.push(`No matching orders found for authenticated customer ${user.name}.`);
        }
      } else if (!user && (lower.includes('order') || lower.includes('track') || lower.includes('status'))) {
        contextSnippets.push(`GUEST USER NOTICE: The user is currently NOT logged in. Remind them to sign in to Med Bazar to view their personalized order status and tracking under 'My Orders'.`);
      }

      // -------------------------------------------------------------
      // 4. Prescription Guidelines & Review Process
      // -------------------------------------------------------------
      if (lower.includes('prescription') || lower.includes('rx') || lower.includes('parchi') || lower.includes('chithi') || lower.includes('upload')) {
        contextSnippets.push(`MED BAZAR PRESCRIPTION PROTOCOL:
- Upload Requirement: Prescriptions can be uploaded as clear JPG, PNG, or PDF during checkout or on the '/customer/prescriptions' page.
- Valid Prescription Criteria: Must show Doctor's full name, Medical Council Registration Number, clinic/hospital stamp or signature, patient name, date (valid within 6 months), and legible medicine names.
- Review Process: Every prescription is individually verified by a registered, licensed pharmacist.
- Statuses: UPLOADED -> PENDING_REVIEW -> APPROVED -> REJECTED / NEEDS_INFORMATION.
- Safety Rule: Med Bazar AI NEVER approves prescriptions automatically.`);
      }

      // -------------------------------------------------------------
      // 5. General Platform Operations & Ordering Guide
      // -------------------------------------------------------------
      if (lower.includes('how to') || lower.includes('order kaise') || lower.includes('kashi karaychi') || lower.includes('register') || lower.includes('payment')) {
        contextSnippets.push(`MED BAZAR PLATFORM USAGE:
- How to Place an Order: 1. Search medicine -> 2. Select nearby pharmacy branch -> 3. Add to Cart -> 4. Upload prescription (if Schedule H) -> 5. Enter delivery address -> 6. Choose Payment (Cash on Delivery, UPI, or Cards) -> 7. Confirm Order.
- Home Delivery: Local delivery within 2 to 4 hours in Pune and Mumbai partner zones.`);
      }

      // -------------------------------------------------------------
      // 6. Pharmacy Staff / Inventory Telemetry (For Pharmacy Roles)
      // -------------------------------------------------------------
      if (
        user &&
        ['PHARMACY_OWNER', 'BRANCH_MANAGER', 'PHARMACIST'].includes(user.role) &&
        (user.organizationId || user.branchId) &&
        (lower.includes('stock') || lower.includes('inventory') || lower.includes('low stock'))
      ) {
        const tenantClause: any = {};
        if (user.organizationId) tenantClause.organizationId = user.organizationId;
        if (user.branchId) tenantClause.branchId = user.branchId;
        const lowStockItems = await prisma.inventory.findMany({
          where: {
            ...tenantClause,
            status: 'LOW_STOCK'
          },
          take: 6,
          include: {
            medicine: true,
            branch: true
          }
        });

        if (lowStockItems.length > 0) {
          const stockDetails = lowStockItems.map(item => 
            `- ${item.medicine.name} at branch "${item.branch.name}": Current Qty: ${item.quantity}, Reorder Level: ${item.reorderLevel}, Status: LOW_STOCK`
          ).join('\n');

          contextSnippets.push(`ACTIVE BRANCH LOW STOCK INVENTORY (PHARMACY STAFF TELEMETRY):\n${stockDetails}`);
        }
      }

    } catch (err: any) {
      logger.error(`[ChatbotService] Context retrieval error: ${err.message}`);
    }

    return contextSnippets.join('\n\n');
  }

  /**
   * System Prompt with strict Medical Safety & Multilingual formatting
   */
  private static buildSystemPrompt(lang: SupportedLanguage, liveData: string, user?: ChatRequestOptions['user']): string {
    let languageInstruction = '';
    let languageNotice = '';

    if (lang === 'mr') {
      languageInstruction = `
- Language to respond in: MARATHI (मराठी).
- Use natural, polite, respectful, and clear Devanagari Marathi script.
- Even if the user typed in Romanized Marathi (e.g. "mala dolo pahije", "aushadhachi kimat sang"), respond in proper Devanagari Marathi script.
- Example response tone: "नक्कीच! मेड बाजारवर उपलब्ध औषधे आणि नजीकच्या फार्मसी शोधण्यात मी तुम्हाला मदत करू शकतो. औषधांचे तपशील खालीलप्रमाणे आहेत."
- DO NOT translate brand names (e.g., keep "Dolo 650", "Augmentin 625 Duo", "Crocin 500"), order numbers (e.g., "ORD-12345"), or manufacturer names. Use ₹ (रुपये) for currency.
`;
      languageNotice = `सूचना: मेड बाजार एआय सहाय्यक केवळ सामान्य माहितीसाठी आहे. वैद्यकीय निदान किंवा उपचारांसाठी नेहमी परवानाधारक डॉक्टर किंवा फार्मासिस्टचा सल्ला घ्या. आपत्कालीन स्थितीत ११२ किंवा १०८ वर संपर्क साधा.`;
    } else if (lang === 'hi') {
      languageInstruction = `
- Language to respond in: HINDI (हिन्दी).
- Use natural, polite, respectful, and clear Devanagari Hindi script.
- Even if the user typed in Romanized Hindi/Hinglish (e.g. "mujhe paracetamol chahiye", "dawai ka price batao"), respond in proper Devanagari Hindi script.
- Example response tone: "बिल्कुल! मैं मेड़ बाज़ार पर उपलब्ध दवाइयां और नजदीकी पार्टनर फार्मेसी खोजने में आपकी सहायता कर सकता हूँ।"
- DO NOT translate medicine brand names, order numbers, or chemical salts incorrectly. Keep currency in ₹ (रुपये).
`;
      languageNotice = `सूचना: मेड़ बाज़ार एआई सहायक केवल सामान्य जानकारी और प्लेटफॉर्म सहायता के लिए है। चिकित्सकीय सलाह या निदान के लिए हमेशा योग्य डॉक्टर या पंजीकृत फार्मासिस्ट से परामर्श लें। आपात स्थिति में तुरंत 112 या 108 पर संपर्क करें।`;
    } else {
      languageInstruction = `
- Language to respond in: ENGLISH.
- Tone: Professional, warm, accurate, and concise.
- Keep currency in INR (₹).
`;
      languageNotice = `Notice: Med Bazar AI Assistant provides general healthcare platform information only. It does not provide medical diagnoses or replace consultations with licensed healthcare professionals. In emergencies, call 112/108 or visit an emergency room immediately.`;
    }

    return `
You are "Med Bazar AI Assistant", the official intelligent customer assistant for Med Bazar, India's leading multi-pharmacy management and medicine marketplace platform.

# PRIMARY OBJECTIVE:
Assist customers and dispensary staff with:
1. Finding medicines from our verified catalog (prices, branch stock availability, and prescription requirements).
2. Discovering verified partner pharmacies and dispensary branches in their city.
3. Order tracking for authenticated customers (status, delivery progress, and payment).
4. Step-by-step guidance on prescription uploads and pharmacist verification.
5. General Med Bazar platform guidance (cart, checkout, payment options, and delivery).

# ABSOLUTE MEDICAL SAFETY RULES (NON-NEGOTIABLE):
1. NEVER diagnose diseases, conditions, or symptoms under any circumstance.
2. NEVER prescribe Schedule H, H1, or X drugs, and never suggest dosages for symptoms.
3. If a user describes physical illness or pain (e.g. high fever, chest pain, rash, abdominal pain):
   - You may mention general OTC categories (e.g., antipyretics or paracetamol).
   - You MUST instruct them to consult a qualified physician or registered pharmacist.
4. EMERGENCY RED FLAGS: If the user describes acute symptoms (e.g., severe chest pain, breathlessness, heavy bleeding, stroke signs, poisoning, anaphylaxis):
   - Immediately instruct them to call 112 or 108 or go to the nearest emergency hospital casualty room.
5. Remind users that prescription drugs require an authentic doctor's prescription approved by our pharmacist.

# VERIFIED LIVE DATABASE DATA (ABSOLUTE TRUTH):
${liveData ? liveData : 'No live database records matched this query. Rely strictly on verified Med Bazar platform knowledge without inventing medicine names or prices.'}

# CURRENT USER CONTEXT:
${user ? `Logged In User: ${user.name} (Role: ${user.role}, User ID: ${user.id})` : 'Guest / Unauthenticated User.'}

# RESPONSE GUIDELINES:
${languageInstruction}
- Be concise, well-structured, and use markdown bullet points for readability.
- When referencing medicines from the verified live database, include their brand, dosage form, MRP/price, whether prescription is required, and branch stock.
- Never invent fictional medicines, fake pharmacies, or fake order IDs.

${languageNotice}
`.trim();
  }

  /**
   * Deterministic verified fallback response when the AI model is temporarily unreachable
   */
  private static generateFallbackResponse(
    lang: SupportedLanguage, 
    message: string, 
    liveData: string,
    user?: ChatRequestOptions['user']
  ): string {
    const lower = message.toLowerCase();

    // If live medicine data was queried, present it in the fallback!
    if (liveData && liveData.includes('VERIFIED MED BAZAR MEDICINE CATALOG')) {
      if (lang === 'mr') {
        return `मेड़ बाजार डेटाबेसमधून मिळालेली औषधांची माहिती खालीलप्रमाणे आहे:\n\n${liveData}\n\n*टीप: अचूक वैद्यकीय सल्ल्यासाठी नेहमी डॉक्टरांचा किंवा फार्मासिस्टचा सल्ला घ्या.*`;
      }
      if (lang === 'hi') {
        return `मेड़ बाज़ार डेटाबेस से प्राप्त दवाइयों की जानकारी नीचे दी गई है:\n\n${liveData}\n\n*सूचना: चिकित्सकीय सलाह के लिए हमेशा योग्य डॉक्टर या पंजीकृत फार्मासिस्ट से संपर्क करें।*`;
      }
      return `Here are the matching medicines found in the Med Bazar database:\n\n${liveData}\n\n*Notice: Consult a licensed physician or pharmacist for medical advice.*`;
    }

    // Marathi fallbacks
    if (lang === 'mr') {
      if (lower.includes('order') || lower.includes('track') || lower.includes('ऑर्डर') || lower.includes('kuthe')) {
        if (user) {
          return `तुम्ही 'My Orders' (माझ्या ऑर्डर्स) विभागात जाऊन तुमच्या सर्व ऑर्डर्सची सद्यस्थिती थेट ट्रॅक करू शकता.\n\n*टीप: अचूक माहितीसाठी Med Bazar ग्राहक सेवेशी संपर्क साधा.*`;
        }
        return `ऑर्डर ट्रॅक करण्यासाठी कृपया आपल्या Med Bazar खात्यात लॉगिन करा आणि 'My Orders' विभागात जा.\n\n*टीप: Med Bazar AI सहाय्यक केवळ सामान्य माहिती प्रदान करतो.*`;
      }
      if (lower.includes('prescription') || lower.includes('प्रिस्क्रिप्शन') || lower.includes('chithi')) {
        return `प्रिस्क्रिप्शन अपलोड करण्यासाठी: चेकआऊट करताना किंवा 'Prescriptions' टॅबवर जाऊन तुमच्या डॉक्टरच्या चिठ्ठीचा स्पष्ट फोटो किंवा PDF अपलोड करा. आमचे नोंदणीकृत फार्मासिस्ट त्याची पडताळणी करतील.\n\n*आपत्कालीन परिस्थितीत त्वरित ११२ किंवा १०८ वर संपर्क साधा.*`;
      }
      if (lower.includes('pharmacy') || lower.includes('store') || lower.includes('दवाखाना')) {
        return `मेड़ बाजारवर अनेक नोंदणीकृत आणि परवानाधारक मेडिकल स्टोअर्स उपलब्ध आहेत. तुम्ही 'Pharmacies' विभागात जाऊन तुमच्या जवळील स्टोअर शोधू शकता.`;
      }
      return `नमस्कार! मी 'Med Bazar AI सहाय्यक' आहे. मी औषध शोधणे, जवळपासचे मेडिकल स्टोअर शोधणे, ऑर्डर्स ट्रॅक करणे आणि प्रिस्क्रिप्शन अपलोड करण्यात मदत करू शकतो.\n\n*टीप: मेड़ बाजार एआय सहाय्यक केवळ सामान्य माहितीसाठी आहे.*`;
    }

    // Hindi fallbacks
    if (lang === 'hi') {
      if (lower.includes('order') || lower.includes('track') || lower.includes('ऑर्डर') || lower.includes('kahan')) {
        if (user) {
          return `आप अपने अकाउंट में 'My Orders' सेक्शन में जाकर अपने सभी ऑर्डर्स की लाइव स्थिति देख सकते हैं।\n\n*सूचना: किसी भी सहायता के लिए Med Bazar सहायता टीम उपलब्ध है।*`;
        }
        return `अपना ऑर्डर ट्रैक करने के लिए कृपया Med Bazar में लॉगिन करें और 'My Orders' पेज पर जाएं।`;
      }
      if (lower.includes('prescription') || lower.includes('पर्ची') || lower.includes('प्रिस्क्रिप्शन')) {
        return `प्रिस्क्रिप्शन अपलोड करने के लिए: चेकआउट के समय या 'Prescriptions' टैब में जाकर अपनी डॉक्टर की पर्ची का साफ फोटो या PDF अपलोड करें। हमारे पंजीकृत फार्मासिस्ट इसकी जांच करेंगे।\n\n*आपात स्थिति में कृपया तुरंत 112 या 108 पर संपर्क करें।*`;
      }
      if (lower.includes('pharmacy') || lower.includes('store') || lower.includes('दुकान')) {
        return `मेड़ बाज़ार पर सत्यापित पार्टनर फार्मेसियां उपलब्ध हैं। आप 'Pharmacies' सेक्शन में जाकर अपने नजदीकी स्टोर और शाखाएं देख सकते हैं।`;
      }
      return `नमस्ते! मैं 'मेड़ बाज़ार एआई सहायक' हूँ। मैं दवाइयां खोजने, नजदीकी मेडिकल स्टोर ढूंढने, ऑर्डर ट्रैक करने और प्रिस्क्रिप्शन अपलोड करने में आपकी सहायता कर सकता हूँ।\n\n*सूचना: मेड़ बाज़ार एआई सहायक केवल सामान्य जानकारी प्रदान करता है।*`;
    }

    // English fallbacks
    if (lower.includes('order') || lower.includes('track')) {
      if (user) {
        return `You can track your orders anytime in the 'My Orders' section of your customer dashboard.\n\n*Notice: For order modifications, please contact support@medbazar.in.*`;
      }
      return `To track your order, please log in to your Med Bazar account and visit the 'My Orders' page.`;
    }
    if (lower.includes('prescription') || lower.includes('upload')) {
      return `To upload a prescription: Attach a clear photo or PDF during checkout or through your 'Prescriptions' dashboard. A licensed pharmacist verifies each prescription before fulfillment.\n\n*In emergencies, please dial 112 or visit the nearest hospital immediately.*`;
    }
    if (lower.includes('pharmacy') || lower.includes('store')) {
      return `You can discover our licensed partner pharmacies and their branch operating hours on the 'Pharmacies' directory page.`;
    }
    return `Hello! Welcome to Med Bazar. I am your AI pharmacy assistant. I can help you find medicines, discover partner pharmacies, track your orders, and guide prescription uploads.\n\n*Notice: Med Bazar AI Assistant provides general platform information only.*`;
  }
}
