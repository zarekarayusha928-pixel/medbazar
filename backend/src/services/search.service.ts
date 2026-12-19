import { prisma, isDbReachable, isTestInMemoryMode } from '../config/prisma.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';
import { DosageForm, MedicineStatus } from '@prisma/client';

export interface SmartSearchOptions {
  query?: string;
  branchId?: string;
  categoryId?: string;
  brand?: string;
  genericName?: string;
  rx?: boolean;
  dosageForm?: string;
  inStockOnly?: boolean;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: 'relevance' | 'price_asc' | 'price_desc' | 'name' | 'popularity';
  page?: number;
  limit?: number;
}

export interface SearchMedicineItem {
  id: string;
  name: string;
  genericName: string;
  brand: string;
  composition: string;
  dosageForm: string;
  strength: string;
  manufacturer: string;
  prescriptionRequired: boolean;
  categoryId: string;
  categoryName: string;
  imageUrl?: string | null;
  barcode?: string | null;
  status: string;
  // Branch inventory & pricing
  price: number;
  mrp: number;
  discountPercent: number;
  inStock: boolean;
  stockQuantity: number;
  stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  branchId?: string;
  branchName?: string;
  branchCity?: string;
  availablePharmaciesCount: number;
  relevanceScore: number;
  matchedFields: string[];
}

export interface SearchFacetItem {
  id?: string;
  name: string;
  count: number;
}

export interface SearchResultPayload {
  items: SearchMedicineItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  filters: {
    categories: SearchFacetItem[];
    brands: SearchFacetItem[];
    dosageForms: SearchFacetItem[];
    priceRange: { min: number; max: number };
  };
  queryAnalysis: {
    originalQuery: string;
    resolvedKeywords: string[];
    detectedLanguage: 'en' | 'hi' | 'mr';
    suggestedCorrection: string | null;
  };
}

export interface AutocompleteSuggestion {
  id: string;
  name: string;
  brand: string;
  genericName: string;
  dosageForm: string;
  strength: string;
  categoryName: string;
  prescriptionRequired: boolean;
  price: number;
  mrp: number;
  inStock: boolean;
  stockQuantity: number;
  type: 'medicine' | 'generic' | 'brand' | 'category';
}

export interface AutocompleteResult {
  query: string;
  suggestions: AutocompleteSuggestion[];
  suggestedCorrection: string | null;
  popularSearches: string[];
}

export interface SubstituteResult {
  targetMedicine: SearchMedicineItem;
  substitutes: (SearchMedicineItem & {
    priceDifference: number; // positive = cheaper, negative = more expensive
    savingsPercent: number;
    identicalComposition: boolean;
  })[];
}

// Popular searches for India healthcare marketplace
export const POPULAR_SEARCHES = [
  'Dolo 650',
  'Paracetamol',
  'Augmentin 625',
  'Metformin 500',
  'Pantoprazole 40',
  'Becosules Z',
  'Amlodipine 5mg',
  'Cetirizine 10mg',
  'Azithromycin 500',
  'Vitamin C',
];

// Multilingual Medical Thesaurus (Hindi & Marathi terms mapped to generic/brands)
const MEDICAL_THESAURUS: Record<string, { target: string[]; lang: 'hi' | 'mr'; concept: string }> = {
  // Hindi Devanagari
  'पैरासिटामोल': { target: ['Paracetamol', 'Dolo'], lang: 'hi', concept: 'Fever & Pain' },
  'पैरासिटामोल 650': { target: ['Paracetamol', 'Dolo 650'], lang: 'hi', concept: 'Fever' },
  'डोलो': { target: ['Dolo 650', 'Paracetamol'], lang: 'hi', concept: 'Fever & Pain' },
  'डोलो 650': { target: ['Dolo 650', 'Paracetamol'], lang: 'hi', concept: 'Fever' },
  'बुखार': { target: ['Paracetamol', 'Dolo 650'], lang: 'hi', concept: 'Fever' },
  'बुखार की दवा': { target: ['Paracetamol', 'Dolo 650'], lang: 'hi', concept: 'Fever' },
  'दर्द': { target: ['Paracetamol', 'Pain Relief'], lang: 'hi', concept: 'Pain' },
  'दर्द की दवा': { target: ['Paracetamol', 'Pain Relief'], lang: 'hi', concept: 'Pain Relief' },
  'दर्द निवारक': { target: ['Paracetamol', 'Pain Relief'], lang: 'hi', concept: 'Analgesic' },
  'एंटीबायोटिक': { target: ['Augmentin', 'Amoxicillin', 'Azithromycin'], lang: 'hi', concept: 'Antibiotic' },
  'एंटीबायोटिक्स': { target: ['Augmentin', 'Amoxicillin', 'Azithromycin'], lang: 'hi', concept: 'Antibiotic' },
  'शुगर': { target: ['Metformin', 'Glycomet', 'Diabetes'], lang: 'hi', concept: 'Diabetes' },
  'शुगर की दवा': { target: ['Metformin', 'Glycomet', 'Diabetes'], lang: 'hi', concept: 'Diabetes' },
  'डायबिटीज': { target: ['Metformin', 'Glycomet', 'Diabetes'], lang: 'hi', concept: 'Diabetes' },
  'विटामिन': { target: ['Becosules', 'Multivitamin', 'Vitamins'], lang: 'hi', concept: 'Vitamins' },
  'मल्टीविटामिन': { target: ['Becosules', 'Multivitamin', 'Vitamins'], lang: 'hi', concept: 'Vitamins' },
  'खांसी': { target: ['Cough', 'Syrup'], lang: 'hi', concept: 'Cough' },
  'खांसी की दवा': { target: ['Cough', 'Syrup'], lang: 'hi', concept: 'Cough Syrup' },
  'पेट दर्द': { target: ['Pantoprazole', 'Pan 40', 'Antacid'], lang: 'hi', concept: 'Gastro' },
  'गैस': { target: ['Pantoprazole', 'Pan 40', 'Antacid'], lang: 'hi', concept: 'Antacid' },
  'गैस की दवा': { target: ['Pantoprazole', 'Pan 40', 'Antacid'], lang: 'hi', concept: 'Antacid' },
  'एसिडिटी': { target: ['Pantoprazole', 'Pan 40'], lang: 'hi', concept: 'Acidity' },
  'बीपी': { target: ['Amlodipine', 'Amlong', 'Cardiovascular'], lang: 'hi', concept: 'Blood Pressure' },
  'बीपी की दवा': { target: ['Amlodipine', 'Amlong', 'Cardiovascular'], lang: 'hi', concept: 'Blood Pressure' },

  // Marathi Devanagari
  'पॅरासिटामॉल': { target: ['Paracetamol', 'Dolo'], lang: 'mr', concept: 'Fever & Pain' },
  'पॅरासिटामोल': { target: ['Paracetamol', 'Dolo'], lang: 'mr', concept: 'Fever & Pain' },
  'ताप': { target: ['Paracetamol', 'Dolo 650'], lang: 'mr', concept: 'Fever' },
  'तापाची गोळी': { target: ['Paracetamol', 'Dolo 650'], lang: 'mr', concept: 'Fever' },
  'तापाचे औषध': { target: ['Paracetamol', 'Dolo 650'], lang: 'mr', concept: 'Fever' },
  'अंगदुखी': { target: ['Paracetamol', 'Pain Relief'], lang: 'mr', concept: 'Bodyache' },
  'डोकेदुखी': { target: ['Paracetamol', 'Pain Relief'], lang: 'mr', concept: 'Headache' },
  'वेदना शामक': { target: ['Paracetamol', 'Pain Relief'], lang: 'mr', concept: 'Pain Relief' },
  'मधुमेह': { target: ['Metformin', 'Glycomet', 'Diabetes'], lang: 'mr', concept: 'Diabetes' },
  'साखरेचे औषध': { target: ['Metformin', 'Glycomet', 'Diabetes'], lang: 'mr', concept: 'Diabetes' },
  'साखर': { target: ['Metformin', 'Glycomet'], lang: 'mr', concept: 'Diabetes' },
  'प्रतिजैविके': { target: ['Augmentin', 'Amoxicillin', 'Azithromycin'], lang: 'mr', concept: 'Antibiotic' },
  'अँटिबायोटिक': { target: ['Augmentin', 'Amoxicillin', 'Azithromycin'], lang: 'mr', concept: 'Antibiotic' },
  'खोकला': { target: ['Cough', 'Syrup'], lang: 'mr', concept: 'Cough' },
  'खोकल्याचे औषध': { target: ['Cough', 'Syrup'], lang: 'mr', concept: 'Cough' },
  'पोटदुखी': { target: ['Pantoprazole', 'Pan 40'], lang: 'mr', concept: 'Stomach Pain' },
  'रक्तदाब': { target: ['Amlodipine', 'Amlong'], lang: 'mr', concept: 'Blood Pressure' },
  'गोळ्या': { target: ['Tablet'], lang: 'mr', concept: 'Tablets' },
  'औषध': { target: ['Medicine'], lang: 'mr', concept: 'Medicine' },

  // Romanized Hindi / Marathi Transliteration
  'bukhar': { target: ['Paracetamol', 'Dolo 650'], lang: 'hi', concept: 'Fever' },
  'bukhar ki goli': { target: ['Paracetamol', 'Dolo 650'], lang: 'hi', concept: 'Fever' },
  'bukhar ki dawa': { target: ['Paracetamol', 'Dolo 650'], lang: 'hi', concept: 'Fever' },
  'bukhar ki dawai': { target: ['Paracetamol', 'Dolo 650'], lang: 'hi', concept: 'Fever' },
  'tap': { target: ['Paracetamol', 'Dolo 650'], lang: 'mr', concept: 'Fever' },
  'tapachi goli': { target: ['Paracetamol', 'Dolo 650'], lang: 'mr', concept: 'Fever' },
  'tapacha aushadh': { target: ['Paracetamol', 'Dolo 650'], lang: 'mr', concept: 'Fever' },
  'sar dard': { target: ['Paracetamol', 'Pain Relief'], lang: 'hi', concept: 'Headache' },
  'dard ki goli': { target: ['Paracetamol', 'Pain Relief'], lang: 'hi', concept: 'Pain' },
  'dokeduhi': { target: ['Paracetamol', 'Pain Relief'], lang: 'mr', concept: 'Headache' },
  'angdukhi': { target: ['Paracetamol', 'Pain Relief'], lang: 'mr', concept: 'Bodyache' },
  'sugar ki dawai': { target: ['Metformin', 'Diabetes'], lang: 'hi', concept: 'Diabetes' },
  'sugar ki goli': { target: ['Metformin', 'Diabetes'], lang: 'hi', concept: 'Diabetes' },
  'madhumeh': { target: ['Metformin', 'Diabetes'], lang: 'mr', concept: 'Diabetes' },
  'khansi': { target: ['Cough', 'Syrup'], lang: 'hi', concept: 'Cough' },
  'khokla': { target: ['Cough', 'Syrup'], lang: 'mr', concept: 'Cough' },
  'khoklyachi goli': { target: ['Cough', 'Syrup'], lang: 'mr', concept: 'Cough' },
  'pet dard': { target: ['Pantoprazole', 'Pan 40'], lang: 'hi', concept: 'Stomach Ache' },
  'gas ki dawa': { target: ['Pantoprazole', 'Pan 40'], lang: 'hi', concept: 'Acidity' },
  'potdukhi': { target: ['Pantoprazole', 'Pan 40'], lang: 'mr', concept: 'Stomach Pain' },
  'bp ki goli': { target: ['Amlodipine', 'Amlong'], lang: 'hi', concept: 'Blood Pressure' },
};

// Common spelling mistakes / typos for Indian medicines
const COMMON_TYPOS: Record<string, string> = {
  'paracitamol': 'Paracetamol',
  'paracitmol': 'Paracetamol',
  'paracitomol': 'Paracetamol',
  'paracitamel': 'Paracetamol',
  'paracetmol': 'Paracetamol',
  'crocin': 'Crocin',
  'crocine': 'Crocin',
  'crocin650': 'Crocin 650',
  'doloo': 'Dolo 650',
  'dollo': 'Dolo 650',
  'dolo650': 'Dolo 650',
  'augmenten': 'Augmentin',
  'ogmentin': 'Augmentin',
  'amoxycillin': 'Amoxicillin',
  'amoxacillin': 'Amoxicillin',
  'amoxicilin': 'Amoxicillin',
  'amoxycilin': 'Amoxicillin',
  'metphormin': 'Metformin',
  'metformin sr': 'Metformin',
  'metsmal': 'Metsmall',
  'glycomet': 'Glycomet',
  'amlong': 'Amlong',
  'amlodipin': 'Amlodipine',
  'amlodipine besylate': 'Amlodipine',
  'becosul': 'Becosules',
  'becosule': 'Becosules',
  'becosules': 'Becosules Z',
  'pantop': 'Pantoprazole',
  'pantaprazole': 'Pantoprazole',
  'pantoprazol': 'Pantoprazole',
  'pan40': 'Pan 40',
  'pan-40': 'Pan 40',
  'pan-d': 'Pan D',
  'pan d': 'Pan D',
  'azithral': 'Azithral',
  'azithromicin': 'Azithromycin',
  'azitral': 'Azithral',
  'azithro': 'Azithromycin',
  'cetrizine': 'Cetirizine',
  'cetzine': 'Cetzine',
  'cetrizen': 'Cetirizine',
  'citrizine': 'Cetirizine',
  'combiflem': 'Combiflam',
  'kombiflam': 'Combiflam',
  'detol': 'Dettol',
  'sebamead': 'Sebamed',
  'benadryl': 'Benadryl',
  'benadril': 'Benadryl',
};

// Known canonical medicine keywords for fuzzy matching
const KNOWN_KEYWORDS = [
  'Dolo', 'Dolo 650', 'Paracetamol', 'Crocin', 'Augmentin', 'Amoxicillin',
  'Clavulanic Acid', 'Metformin', 'Glycomet', 'Metsmall', 'Amlodipine',
  'Amlong', 'Becosules', 'Multivitamin', 'Zinc', 'Pantoprazole', 'Pan 40',
  'Azithromycin', 'Azithral', 'Cetirizine', 'Cetzine', 'Combiflam',
  'Ibuprofen', 'Dettol', 'Sebamed', 'Benadryl', 'Micro Labs', 'GSK',
  'Pfizer', 'USV', 'Alkem', 'Torrent Pharma', 'Alembic', 'Dr. Reddy',
];

/**
 * Standard Levenshtein Distance implementation for typo tolerance
 */
export function levenshteinDistance(a: string, b: string): number {
  const s1 = a.toLowerCase().trim();
  const s2 = b.toLowerCase().trim();
  if (s1 === s2) return 0;
  if (!s1.length) return s2.length;
  if (!s2.length) return s1.length;

  const matrix: number[][] = [];
  for (let i = 0; i <= s1.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= s2.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= s1.length; i++) {
    for (let j = 1; j <= s2.length; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,       // deletion
        matrix[i][j - 1] + 1,       // insertion
        matrix[i - 1][j - 1] + cost // substitution
      );
    }
  }
  return matrix[s1.length][s2.length];
}

/**
 * Finds closest canonical keyword based on edit distance
 */
export function findFuzzyKeywordMatch(term: string): { match: string; distance: number } | null {
  const clean = term.toLowerCase().trim();
  if (clean.length < 3) return null;

  let bestMatch: string | null = null;
  let minDistance = Infinity;

  for (const kw of KNOWN_KEYWORDS) {
    const dist = levenshteinDistance(clean, kw);
    const maxAllowed = clean.length <= 4 ? 1 : clean.length <= 8 ? 2 : 3;

    if (dist <= maxAllowed && dist < minDistance) {
      minDistance = dist;
      bestMatch = kw;
    }
  }

  if (bestMatch && minDistance > 0) {
    return { match: bestMatch, distance: minDistance };
  }
  return null;
}

// In-Memory Comprehensive Dataset for Mock & Test environments
export const SEARCH_MOCK_MEDICINES = [
  {
    id: 'med_1',
    name: 'Dolo 650 Tablet',
    genericName: 'Paracetamol',
    brand: 'Micro Labs',
    composition: 'Paracetamol 650mg',
    dosageForm: 'TABLET',
    strength: '650mg',
    categoryId: 'cat_pain',
    categoryName: 'Pain Relief',
    prescriptionRequired: false,
    barcode: '8901234567890',
    manufacturer: 'Micro Labs Ltd',
    status: 'ACTIVE',
    defaultPrice: 32.50,
    defaultMrp: 35.00,
  },
  {
    id: 'med_1_alt',
    name: 'Crocin 650 Advance Tablet',
    genericName: 'Paracetamol',
    brand: 'GSK',
    composition: 'Paracetamol 650mg Fast Release',
    dosageForm: 'TABLET',
    strength: '650mg',
    categoryId: 'cat_pain',
    categoryName: 'Pain Relief',
    prescriptionRequired: false,
    barcode: '8901234567899',
    manufacturer: 'GlaxoSmithKline Asia Pvt Ltd',
    status: 'ACTIVE',
    defaultPrice: 30.00,
    defaultMrp: 34.00,
  },
  {
    id: 'med_2',
    name: 'Amoxicillin & Potassium Clavulanate 625mg (Augmentin)',
    genericName: 'Amoxicillin + Clavulanic Acid',
    brand: 'GSK',
    composition: 'Amoxicillin 500mg + Clavulanic Acid 125mg',
    dosageForm: 'TABLET',
    strength: '625mg',
    categoryId: 'cat_antibiotics',
    categoryName: 'Antibiotics',
    prescriptionRequired: true,
    barcode: '8901234567891',
    manufacturer: 'GlaxoSmithKline Pharmaceuticals',
    status: 'ACTIVE',
    defaultPrice: 165.00,
    defaultMrp: 180.00,
  },
  {
    id: 'med_3',
    name: 'Metformin HCl 500mg (Glycomet 500 SR)',
    genericName: 'Metformin Hydrochloride Prolonged Release',
    brand: 'USV Ltd',
    composition: 'Metformin Hydrochloride 500 mg',
    dosageForm: 'TABLET',
    strength: '500mg',
    categoryId: 'cat_diabetes',
    categoryName: 'Diabetes Care',
    prescriptionRequired: true,
    barcode: '8901234567892',
    manufacturer: 'USV Private Ltd',
    status: 'ACTIVE',
    defaultPrice: 48.00,
    defaultMrp: 55.00,
  },
  {
    id: 'med_4',
    name: 'Amlodipine 5mg (Amlong)',
    genericName: 'Amlodipine Besylate',
    brand: 'Micro Labs',
    composition: 'Amlodipine 5 mg',
    dosageForm: 'TABLET',
    strength: '5mg',
    categoryId: 'cat_cardiac',
    categoryName: 'Cardiovascular',
    prescriptionRequired: true,
    barcode: '8901234567893',
    manufacturer: 'Micro Labs Ltd',
    status: 'ACTIVE',
    defaultPrice: 38.00,
    defaultMrp: 42.00,
  },
  {
    id: 'med_5',
    name: 'Multivitamin & Zinc Capsules (Becosules Z)',
    genericName: 'Vitamin B-Complex with Vitamin C & Zinc',
    brand: 'Pfizer',
    composition: 'B-Complex + Vitamin C 50mg + Zinc Sulphate 41.4mg',
    dosageForm: 'CAPSULE',
    strength: 'Adult Multi-Formula',
    categoryId: 'cat_vitamins',
    categoryName: 'Vitamins',
    prescriptionRequired: false,
    barcode: '8901234567894',
    manufacturer: 'Pfizer India Ltd',
    status: 'ACTIVE',
    defaultPrice: 52.00,
    defaultMrp: 58.00,
  },
  {
    id: 'med_6',
    name: 'Dettol Antiseptic Disinfectant Liquid 250ml',
    genericName: 'Chloroxylenol Antiseptic Solution',
    brand: 'Reckitt',
    composition: 'Chloroxylenol 4.8% w/v, Terpineol, Ethanol',
    dosageForm: 'OTHER',
    strength: '250ml Bottle',
    categoryId: 'cat_personal',
    categoryName: 'Personal Care',
    prescriptionRequired: false,
    barcode: '8901234567895',
    manufacturer: 'Reckitt Benckiser India',
    status: 'ACTIVE',
    defaultPrice: 125.00,
    defaultMrp: 135.00,
  },
  {
    id: 'med_7',
    name: 'Sebamed Gentle Baby Cleansing Wash 200ml',
    genericName: 'pH 5.5 Gentle Sugar-based Syndet',
    brand: 'Sebapharma',
    composition: 'Aqua, Sodium Laureth-6 Carboxylate, Cocamidopropyl Betaine',
    dosageForm: 'OTHER',
    strength: '200ml Dispenser',
    categoryId: 'cat_personal',
    categoryName: 'Personal Care',
    prescriptionRequired: false,
    barcode: '8901234567896',
    manufacturer: 'USV Private Ltd (Imports)',
    status: 'ACTIVE',
    defaultPrice: 780.00,
    defaultMrp: 850.00,
  },
  {
    id: 'med_8',
    name: 'Pantoprazole Gastro-Resistant 40mg (Pan 40)',
    genericName: 'Pantoprazole Sodium',
    brand: 'Alkem Laboratories',
    composition: 'Pantoprazole Sodium equivalent to Pantoprazole 40mg',
    dosageForm: 'TABLET',
    strength: '40mg',
    categoryId: 'cat_pain',
    categoryName: 'Pain Relief',
    prescriptionRequired: true,
    barcode: '8901234567897',
    manufacturer: 'Alkem Laboratories Ltd',
    status: 'ACTIVE',
    defaultPrice: 95.00,
    defaultMrp: 105.00,
  },
  {
    id: 'med_9',
    name: 'Azithral 500 Tablet',
    genericName: 'Azithromycin',
    brand: 'Alembic',
    composition: 'Azithromycin Dihydrate 500mg',
    dosageForm: 'TABLET',
    strength: '500mg',
    categoryId: 'cat_antibiotics',
    categoryName: 'Antibiotics',
    prescriptionRequired: true,
    barcode: '8901234567898',
    manufacturer: 'Alembic Pharmaceuticals Ltd',
    status: 'ACTIVE',
    defaultPrice: 118.00,
    defaultMrp: 132.00,
  },
  {
    id: 'med_10',
    name: 'Cetzine 10mg Tablet',
    genericName: 'Cetirizine Hydrochloride',
    brand: "Dr. Reddy's",
    composition: 'Cetirizine Hydrochloride 10mg',
    dosageForm: 'TABLET',
    strength: '10mg',
    categoryId: 'cat_pain',
    categoryName: 'Pain Relief',
    prescriptionRequired: false,
    barcode: '8901234567888',
    manufacturer: "Dr. Reddy's Laboratories Ltd",
    status: 'ACTIVE',
    defaultPrice: 22.00,
    defaultMrp: 26.00,
  },
];

// Branch mock inventory mapping (with explicit batches and quantities)
export const SEARCH_MOCK_BRANCH_INVENTORY: Record<string, Record<string, {
  quantity: number;
  sellingPrice: number;
  mrp: number;
  batches: { batchNumber: string; expiryDate: string; quantity: number }[];
}>> = {
  // Branch 1: Apothecary Main Branch - Pune Station (br_1 or branch_1)
  'br_1': {
    'med_1': {
      quantity: 120,
      sellingPrice: 32.50,
      mrp: 35.00,
      batches: [{ batchNumber: 'DL-2026-X1', expiryDate: '2027-08-30', quantity: 120 }],
    },
    'med_1_alt': {
      quantity: 45,
      sellingPrice: 30.00,
      mrp: 34.00,
      batches: [{ batchNumber: 'CR-2026-A1', expiryDate: '2027-10-15', quantity: 45 }],
    },
    'med_2': {
      quantity: 8,
      sellingPrice: 165.00,
      mrp: 180.00,
      batches: [{ batchNumber: 'AUG-2026-9A', expiryDate: '2027-05-10', quantity: 8 }],
    },
    'med_3': {
      quantity: 90,
      sellingPrice: 48.00,
      mrp: 55.00,
      batches: [{ batchNumber: 'GLY-2026-B2', expiryDate: '2027-12-01', quantity: 90 }],
    },
    'med_4': {
      quantity: 60,
      sellingPrice: 38.00,
      mrp: 42.00,
      batches: [{ batchNumber: 'AML-2026-C1', expiryDate: '2027-09-15', quantity: 60 }],
    },
    'med_5': {
      quantity: 110,
      sellingPrice: 52.00,
      mrp: 58.00,
      batches: [{ batchNumber: 'BEC-2026-Z1', expiryDate: '2028-01-20', quantity: 110 }],
    },
    'med_8': {
      quantity: 35,
      sellingPrice: 95.00,
      mrp: 105.00,
      batches: [{ batchNumber: 'PAN-2026-D4', expiryDate: '2027-06-30', quantity: 35 }],
    },
    'med_9': {
      quantity: 0, // OUT OF STOCK at Branch 1!
      sellingPrice: 118.00,
      mrp: 132.00,
      batches: [{ batchNumber: 'AZI-EXP-01', expiryDate: '2025-01-01', quantity: 0 }],
    },
    'med_10': {
      quantity: 85,
      sellingPrice: 22.00,
      mrp: 26.00,
      batches: [{ batchNumber: 'CET-2026-R1', expiryDate: '2027-11-20', quantity: 85 }],
    },
  },
  // Branch 2: Apothecary Wagholi Branch (br_2 or branch_2)
  'br_2': {
    'med_1': {
      quantity: 65,
      sellingPrice: 32.00,
      mrp: 35.00,
      batches: [{ batchNumber: 'DL-2026-X2', expiryDate: '2027-07-20', quantity: 65 }],
    },
    'med_2': {
      quantity: 0, // OUT OF STOCK at Branch 2!
      sellingPrice: 165.00,
      mrp: 180.00,
      batches: [],
    },
    'med_9': {
      quantity: 50, // IN STOCK at Branch 2!
      sellingPrice: 115.00,
      mrp: 132.00,
      batches: [{ batchNumber: 'AZI-2026-M1', expiryDate: '2027-08-15', quantity: 50 }],
    },
  },
};

// Aliases for branch IDs
SEARCH_MOCK_BRANCH_INVENTORY['branch_1'] = SEARCH_MOCK_BRANCH_INVENTORY['br_1'];
SEARCH_MOCK_BRANCH_INVENTORY['branch_2'] = SEARCH_MOCK_BRANCH_INVENTORY['br_2'];

export class SearchService {
  /**
   * Preprocesses and normalizes search queries with multilingual & typo detection
   */
  public static analyzeQuery(rawQuery: string): {
    normalizedKeywords: string[];
    detectedLanguage: 'en' | 'hi' | 'mr';
    suggestedCorrection: string | null;
    expandedSearchTerms: string[];
  } {
    if (!rawQuery || !rawQuery.trim()) {
      return {
        normalizedKeywords: [],
        detectedLanguage: 'en',
        suggestedCorrection: null,
        expandedSearchTerms: [],
      };
    }

    const trimmed = rawQuery.trim().toLowerCase();
    let detectedLanguage: 'en' | 'hi' | 'mr' = 'en';
    const expandedSearchTerms: string[] = [trimmed];
    let suggestedCorrection: string | null = null;

    // Check for Devanagari script: \u0900 to \u097F
    const devanagariCount = (trimmed.match(/[\u0900-\u097F]/g) || []).length;
    const isDevanagari = devanagariCount > 0;

    if (isDevanagari) {
      if (/[\u0933]/.test(trimmed)) {
        detectedLanguage = 'mr';
      } else {
        detectedLanguage = 'hi';
      }
    }

    // 1. Direct match in Multilingual Thesaurus (Hindi/Marathi words & phrases)
    for (const [key, entry] of Object.entries(MEDICAL_THESAURUS)) {
      const lowerKey = key.toLowerCase();
      if (trimmed === lowerKey || trimmed.includes(lowerKey)) {
        detectedLanguage = entry.lang;
        expandedSearchTerms.push(...entry.target.map((t) => t.toLowerCase()));
        if (!suggestedCorrection && entry.target.length > 0) {
          suggestedCorrection = `${entry.target[0]} (${entry.concept})`;
        }
      }
    }

    // 2. Direct match in Common Typos
    if (COMMON_TYPOS[trimmed]) {
      const canonical = COMMON_TYPOS[trimmed];
      expandedSearchTerms.push(canonical.toLowerCase());
      suggestedCorrection = canonical;
    } else {
      // Split into words for partial typo matching
      const words = trimmed.split(/[\s,+/]+/).filter(Boolean);
      for (const w of words) {
        if (COMMON_TYPOS[w]) {
          const canonical = COMMON_TYPOS[w];
          expandedSearchTerms.push(canonical.toLowerCase());
          if (!suggestedCorrection) {
            suggestedCorrection = canonical;
          }
        }
      }
    }

    // 3. Fuzzy Levenshtein matching on known canonical medical words
    if (!suggestedCorrection && !isDevanagari && trimmed.length >= 3) {
      const fuzzy = findFuzzyKeywordMatch(trimmed);
      if (fuzzy) {
        expandedSearchTerms.push(fuzzy.match.toLowerCase());
        suggestedCorrection = fuzzy.match;
      }
    }

    // Normalize unique keywords
    const uniqueKeywords = Array.from(new Set(expandedSearchTerms));

    return {
      normalizedKeywords: uniqueKeywords,
      detectedLanguage,
      suggestedCorrection,
      expandedSearchTerms: uniqueKeywords,
    };
  }

  /**
   * Main Smart Search Endpoint Logic
   */
  public static async searchMedicines(options: SmartSearchOptions): Promise<SearchResultPayload> {
    const rawQuery = options.query?.trim() || '';
    const queryAnalysis = this.analyzeQuery(rawQuery);
    const branchId = options.branchId;
    const page = Math.max(1, Number(options.page) || 1);
    const limit = Math.max(1, Math.min(50, Number(options.limit) || 12));
    const sortBy = options.sortBy || 'relevance';

    let allMedicines: any[] = [];
    let loadedFromDb = false;

    // Attempt real database query if connected
    if (await isDbReachable()) {
      try {
        const where: any = {
          status: 'ACTIVE',
        };

        if (options.categoryId && options.categoryId !== 'ALL') {
          where.categoryId = options.categoryId;
        }

        if (options.rx !== undefined) {
          where.prescriptionRequired = options.rx;
        }

        if (options.dosageForm && options.dosageForm !== 'ALL') {
          where.dosageForm = options.dosageForm as DosageForm;
        }

        if (options.brand) {
          where.brand = { contains: options.brand, mode: 'insensitive' };
        }

        // Search text matching
        if (rawQuery) {
          const terms = queryAnalysis.expandedSearchTerms;
          const orConditions: any[] = [];

          for (const term of terms) {
            orConditions.push(
              { name: { contains: term, mode: 'insensitive' } },
              { genericName: { contains: term, mode: 'insensitive' } },
              { brand: { contains: term, mode: 'insensitive' } },
              { composition: { contains: term, mode: 'insensitive' } },
              { manufacturer: { contains: term, mode: 'insensitive' } },
              { category: { name: { contains: term, mode: 'insensitive' } } }
            );
          }

          where.OR = orConditions;
        }

        const dbMedicines = await prisma.medicine.findMany({
          where,
          include: {
            category: true,
            inventoryItems: {
              include: {
                branch: true,
                batches: true,
              },
            },
          },
        });

        loadedFromDb = true;
        if (dbMedicines && dbMedicines.length > 0) {
          const nowDate = new Date();
          allMedicines = dbMedicines.map((m) => {
            // Find inventory for selected branch
            const branchInventory = branchId
              ? m.inventoryItems.find((inv) => inv.branchId === branchId)
              : m.inventoryItems[0];

            // Calculate valid unexpired stock (do NOT fall back to gross quantity if all batches are expired)
            let sellableStock = 0;
            if (branchInventory) {
              if (branchInventory.batches && branchInventory.batches.length > 0) {
                sellableStock = branchInventory.batches
                  .filter((b) => new Date(b.expiryDate) > nowDate)
                  .reduce((sum, b) => sum + b.quantity, 0);
              } else {
                sellableStock = branchInventory.quantity;
              }
            }

            const sellingPrice = branchInventory ? Number(branchInventory.sellingPrice) : 35.0;
            const mrp = branchInventory ? Number(branchInventory.mrp) : sellingPrice * 1.15;
            const inStock = sellableStock > 0;
            const availablePharmaciesCount = m.inventoryItems.filter((i) => {
              if (i.batches && i.batches.length > 0) {
                return (
                  i.batches
                    .filter((b) => new Date(b.expiryDate) > nowDate)
                    .reduce((s, b) => s + b.quantity, 0) > 0
                );
              }
              return i.quantity > 0;
            }).length;

            return {
              id: m.id,
              name: m.name,
              genericName: m.genericName,
              brand: m.brand,
              composition: m.composition,
              dosageForm: m.dosageForm,
              strength: m.strength,
              manufacturer: m.manufacturer,
              prescriptionRequired: m.prescriptionRequired,
              categoryId: m.categoryId,
              categoryName: m.category?.name || 'General',
              imageUrl: m.imageUrl,
              barcode: m.barcode,
              status: m.status,
              price: Number(sellingPrice.toFixed(2)),
              mrp: Number(mrp.toFixed(2)),
              discountPercent: mrp > sellingPrice ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0,
              inStock,
              stockQuantity: sellableStock,
              stockStatus: sellableStock > 15 ? 'IN_STOCK' : sellableStock > 0 ? 'LOW_STOCK' : 'OUT_OF_STOCK',
              branchId: branchInventory?.branchId || branchId,
              branchName: branchInventory?.branch?.name,
              branchCity: branchInventory?.branch?.city,
              availablePharmaciesCount,
            };
          });
        }
      } catch (err: any) {
        if (!isTestInMemoryMode()) {
          throw err;
        }
        logger.warn(`[SearchService] DB search error: ${err.message}. Using mock dataset.`);
      }
    }

    // Fallback to rich mock catalog only when running offline in test mode (never when DB query succeeded)
    if (!loadedFromDb && allMedicines.length === 0) {
      allMedicines = SEARCH_MOCK_MEDICINES.map((m) => {
        const branchStock = branchId && SEARCH_MOCK_BRANCH_INVENTORY[branchId]?.[m.id]
          ? SEARCH_MOCK_BRANCH_INVENTORY[branchId][m.id]
          : SEARCH_MOCK_BRANCH_INVENTORY['br_1']?.[m.id];

        // Filter expired batches (do NOT fall back to branchStock.quantity when all batches are expired)
        const nowStr = new Date().toISOString().split('T')[0];
        let sellableStock = 0;
        if (branchStock) {
          if (branchStock.batches && branchStock.batches.length > 0) {
            sellableStock = branchStock.batches
              .filter((b) => b.expiryDate > nowStr)
              .reduce((acc, cur) => acc + cur.quantity, 0);
          } else {
            sellableStock = branchStock.quantity;
          }
        }

        const price = branchStock ? branchStock.sellingPrice : m.defaultPrice;
        const mrp = branchStock ? branchStock.mrp : m.defaultMrp;
        const inStock = sellableStock > 0;

        // Calculate how many branches carry stock
        let availableCount = 0;
        for (const bId of Object.keys(SEARCH_MOCK_BRANCH_INVENTORY)) {
          if ((SEARCH_MOCK_BRANCH_INVENTORY[bId]?.[m.id]?.quantity ?? 0) > 0) {
            availableCount++;
          }
        }

        return {
          ...m,
          price,
          mrp,
          discountPercent: mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0,
          inStock,
          stockQuantity: sellableStock,
          stockStatus: sellableStock > 15 ? 'IN_STOCK' : sellableStock > 0 ? 'LOW_STOCK' : 'OUT_OF_STOCK',
          branchId: branchId || 'br_1',
          branchName: branchId === 'br_2' ? 'Apothecary Wagholi Branch' : 'Apothecary Main Branch - Pune Station',
          branchCity: 'Pune',
          availablePharmaciesCount: Math.max(availableCount, inStock ? 1 : 0),
        };
      });
    }

    // Apply filtering & scoring
    let scoredItems: SearchMedicineItem[] = [];

    for (const item of allMedicines) {
      // 1. Category filter
      if (options.categoryId && options.categoryId !== 'ALL' && item.categoryId !== options.categoryId) {
        continue;
      }

      // 2. Prescription filter
      if (options.rx !== undefined && item.prescriptionRequired !== options.rx) {
        continue;
      }

      // 3. Dosage form filter
      if (options.dosageForm && options.dosageForm !== 'ALL' && item.dosageForm !== options.dosageForm) {
        continue;
      }

      // 4. Specific brand filter
      if (options.brand && !item.brand.toLowerCase().includes(options.brand.toLowerCase())) {
        continue;
      }

      // 5. In-Stock only filter (Strict Inventory Rule: never display as available if no sellable stock)
      if (options.inStockOnly && !item.inStock) {
        continue;
      }

      // 6. Price range filter
      if (options.minPrice !== undefined && item.price < options.minPrice) {
        continue;
      }
      if (options.maxPrice !== undefined && item.price > options.maxPrice) {
        continue;
      }

      // 7. Query Relevance Matching & Scoring
      let score = 0;
      const matchedFields: string[] = [];

      if (!rawQuery) {
        score = 100;
        matchedFields.push('default');
      } else {
        const queryLower = rawQuery.toLowerCase();
        const searchTerms = queryAnalysis.expandedSearchTerms;

        for (const term of searchTerms) {
          const tLower = term.toLowerCase();

          // Exact brand or name match (highest score)
          if (item.name.toLowerCase() === tLower || item.brand.toLowerCase() === tLower) {
            score += 150;
            matchedFields.push('name_exact');
          } else if (item.name.toLowerCase().startsWith(tLower)) {
            score += 90;
            matchedFields.push('name_prefix');
          } else if (item.name.toLowerCase().includes(tLower)) {
            score += 60;
            matchedFields.push('name_contains');
          }

          // Generic / Molecule match
          if (item.genericName.toLowerCase() === tLower) {
            score += 130;
            matchedFields.push('generic_exact');
          } else if (item.genericName.toLowerCase().includes(tLower)) {
            score += 70;
            matchedFields.push('generic_contains');
          }

          // Composition / Salt match
          if (item.composition.toLowerCase().includes(tLower)) {
            score += 50;
            matchedFields.push('composition_contains');
          }

          // Manufacturer match
          if (item.manufacturer.toLowerCase().includes(tLower)) {
            score += 40;
            matchedFields.push('manufacturer_contains');
          }

          // Category match
          if (item.categoryName.toLowerCase().includes(tLower)) {
            score += 35;
            matchedFields.push('category_contains');
          }
        }

        // Fuzzy match bonus if suggested correction matched
        if (queryAnalysis.suggestedCorrection) {
          const suggLower = queryAnalysis.suggestedCorrection.toLowerCase();
          if (
            item.name.toLowerCase().includes(suggLower) ||
            item.genericName.toLowerCase().includes(suggLower)
          ) {
            score += 45;
            matchedFields.push('fuzzy_correction');
          }
        }

        // If query was specified but no fields matched, skip this item
        if (matchedFields.length === 0) {
          continue;
        }

        // In-stock availability bonus (customers strongly prefer available stock)
        if (item.inStock) {
          score += 20;
        }
      }

      scoredItems.push({
        ...item,
        relevanceScore: score,
        matchedFields,
      });
    }

    // Calculate dynamic facets from matching pool
    const categoryCounts: Record<string, { name: string; count: number }> = {};
    const brandCounts: Record<string, number> = {};
    const dosageCounts: Record<string, number> = {};
    let minObservedPrice = Infinity;
    let maxObservedPrice = 0;

    for (const item of scoredItems) {
      // Categories
      if (!categoryCounts[item.categoryId]) {
        categoryCounts[item.categoryId] = { name: item.categoryName, count: 0 };
      }
      categoryCounts[item.categoryId].count++;

      // Brands
      brandCounts[item.brand] = (brandCounts[item.brand] || 0) + 1;

      // Dosage Forms
      dosageCounts[item.dosageForm] = (dosageCounts[item.dosageForm] || 0) + 1;

      // Price range
      if (item.price < minObservedPrice) minObservedPrice = item.price;
      if (item.price > maxObservedPrice) maxObservedPrice = item.price;
    }

    // Sort items
    if (sortBy === 'price_asc') {
      scoredItems.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      scoredItems.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'name') {
      scoredItems.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'popularity') {
      scoredItems.sort((a, b) => b.stockQuantity - a.stockQuantity);
    } else {
      // Default: relevance score descending
      scoredItems.sort((a, b) => b.relevanceScore - a.relevanceScore);
    }

    // Pagination
    const total = scoredItems.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const startIndex = (page - 1) * limit;
    const paginatedItems = scoredItems.slice(startIndex, startIndex + limit);

    return {
      items: paginatedItems,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
      filters: {
        categories: Object.entries(categoryCounts).map(([id, val]) => ({
          id,
          name: val.name,
          count: val.count,
        })),
        brands: Object.entries(brandCounts).map(([name, count]) => ({
          name,
          count,
        })),
        dosageForms: Object.entries(dosageCounts).map(([name, count]) => ({
          name,
          count,
        })),
        priceRange: {
          min: minObservedPrice === Infinity ? 0 : minObservedPrice,
          max: maxObservedPrice,
        },
      },
      queryAnalysis: {
        originalQuery: rawQuery,
        resolvedKeywords: queryAnalysis.normalizedKeywords,
        detectedLanguage: queryAnalysis.detectedLanguage,
        suggestedCorrection: queryAnalysis.suggestedCorrection,
      },
    };
  }

  /**
   * Fast, lightweight search autocomplete & suggestions
   */
  public static async getAutocomplete(query: string, branchId?: string, limit: number = 8): Promise<AutocompleteResult> {
    const rawQuery = query?.trim() || '';
    if (!rawQuery) {
      return {
        query: '',
        suggestions: [],
        suggestedCorrection: null,
        popularSearches: POPULAR_SEARCHES,
      };
    }

    const searchResult = await this.searchMedicines({
      query: rawQuery,
      branchId,
      limit,
      sortBy: 'relevance',
    });

    const suggestions: AutocompleteSuggestion[] = searchResult.items.map((item) => ({
      id: item.id,
      name: item.name,
      brand: item.brand,
      genericName: item.genericName,
      dosageForm: item.dosageForm,
      strength: item.strength,
      categoryName: item.categoryName,
      prescriptionRequired: item.prescriptionRequired,
      price: item.price,
      mrp: item.mrp,
      inStock: item.inStock,
      stockQuantity: item.stockQuantity,
      type: 'medicine',
    }));

    return {
      query: rawQuery,
      suggestions,
      suggestedCorrection: searchResult.queryAnalysis.suggestedCorrection,
      popularSearches: POPULAR_SEARCHES,
    };
  }

  /**
   * Finds generic substitutes & affordable alternatives for a medicine
   */
  public static async getSubstitutes(medicineId: string, branchId?: string): Promise<SubstituteResult> {
    // 1. Fetch target medicine
    const catalogSearch = await this.searchMedicines({ branchId, limit: 100 });
    const target = catalogSearch.items.find((m) => m.id === medicineId);

    if (!target) {
      throw ApiError.notFound(`Medicine '${medicineId}' not found.`);
    }

    // 2. Find medicines with matching genericName or identical active salt
    const targetGeneric = target.genericName.toLowerCase().split('+')[0].trim();
    const substitutes = catalogSearch.items
      .filter((m) => m.id !== target.id)
      .filter((m) => {
        const itemGeneric = m.genericName.toLowerCase();
        return itemGeneric.includes(targetGeneric) || targetGeneric.includes(itemGeneric);
      })
      .map((m) => {
        const diff = Number((target.price - m.price).toFixed(2));
        const savingsPercent = diff > 0 ? Math.round((diff / target.price) * 100) : 0;
        const identicalComposition = m.genericName.toLowerCase() === target.genericName.toLowerCase();

        return {
          ...m,
          priceDifference: diff,
          savingsPercent,
          identicalComposition,
        };
      })
      // Sort: available in stock first, then by savings descending
      .sort((a, b) => {
        if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
        return b.savingsPercent - a.savingsPercent;
      });

    return {
      targetMedicine: target,
      substitutes,
    };
  }
}
