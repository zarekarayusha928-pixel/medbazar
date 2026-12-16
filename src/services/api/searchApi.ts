import { apiClient, isMockMode, mockDelay } from './client';
import { MOCK_MEDICINES, MOCK_INVENTORY, MOCK_BRANCHES, MOCK_CATEGORIES } from './mockData';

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
    priceDifference: number;
    savingsPercent: number;
    identicalComposition: boolean;
  })[];
}

export const POPULAR_SEARCH_TERMS = [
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

const COMMON_TYPOS: Record<string, string> = {
  'paracitamol': 'Paracetamol',
  'paracitmol': 'Paracetamol',
  'doloo': 'Dolo 650',
  'dollo': 'Dolo 650',
  'augmenten': 'Augmentin',
  'amoxycillin': 'Amoxicillin',
  'metphormin': 'Metformin',
  'glycomet': 'Glycomet',
  'amlong': 'Amlong',
  'becosul': 'Becosules',
  'pantop': 'Pantoprazole',
  'pan40': 'Pan 40',
  'pan-40': 'Pan 40',
  'azithral': 'Azithral',
  'cetrizine': 'Cetirizine',
};

const MULTILINGUAL_TERMS: Record<string, string[]> = {
  'पैरासिटामोल': ['Paracetamol', 'Dolo'],
  'डोलो': ['Dolo 650', 'Paracetamol'],
  'बुखार': ['Paracetamol', 'Dolo 650'],
  'बुखार की दवा': ['Paracetamol', 'Dolo 650'],
  'दर्द की दवा': ['Paracetamol', 'Pain Relief'],
  'दर्द निवारक': ['Paracetamol', 'Pain Relief'],
  'एंटीबायोटिक': ['Augmentin', 'Amoxicillin'],
  'शुगर की दवा': ['Metformin', 'Diabetes'],
  'पॅरासिटामॉल': ['Paracetamol', 'Dolo'],
  'पॅरासिटामोल': ['Paracetamol', 'Dolo'],
  'ताप': ['Paracetamol', 'Dolo 650'],
  'तापाची गोळी': ['Paracetamol', 'Dolo 650'],
  'तापाचे औषध': ['Paracetamol', 'Dolo 650'],
  'अंगदुखी': ['Paracetamol', 'Pain Relief'],
  'साखरेचे औषध': ['Metformin', 'Diabetes'],
  'खोकला': ['Cough', 'Syrup'],
  'खोकल्याचे औषध': ['Cough', 'Syrup'],
  'bukhar': ['Paracetamol', 'Dolo 650'],
  'tapachi goli': ['Paracetamol', 'Dolo 650'],
  'sugar ki dawai': ['Metformin', 'Diabetes'],
};

// Client-side execution in mock mode
function executeMockSearch(options: SmartSearchOptions): SearchResultPayload {
  const rawQuery = options.query?.trim() || '';
  const queryLower = rawQuery.toLowerCase();
  const branchId = options.branchId || 'branch_1';
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.max(1, Math.min(50, Number(options.limit) || 12));
  const sortBy = options.sortBy || 'relevance';

  // Analyze query
  let suggestedCorrection: string | null = null;
  const expandedTerms: string[] = [queryLower];

  if (COMMON_TYPOS[queryLower]) {
    suggestedCorrection = COMMON_TYPOS[queryLower];
    expandedTerms.push(suggestedCorrection.toLowerCase());
  }

  for (const [key, targets] of Object.entries(MULTILINGUAL_TERMS)) {
    if (queryLower === key.toLowerCase() || queryLower.includes(key.toLowerCase())) {
      expandedTerms.push(...targets.map((t) => t.toLowerCase()));
      if (!suggestedCorrection) suggestedCorrection = targets[0];
    }
  }

  // Get active branch object
  const branchObj = MOCK_BRANCHES.find((b) => b.id === branchId) || MOCK_BRANCHES[0];

  const processedItems: SearchMedicineItem[] = [];

  for (const med of MOCK_MEDICINES) {
    // Branch stock lookup
    const inv = MOCK_INVENTORY.find((i) => i.medicineId === med.id && i.branchId === branchId)
      || MOCK_INVENTORY.find((i) => i.medicineId === med.id);

    const price = inv?.sellingPrice || 35.0;
    const mrp = inv?.mrp || price * 1.15;
    const stockQuantity = inv?.quantity ?? 0;
    const inStock = stockQuantity > 0;

    // Filters
    if (options.categoryId && options.categoryId !== 'ALL' && med.categoryId !== options.categoryId) {
      continue;
    }
    if (options.rx !== undefined && med.prescriptionRequired !== options.rx) {
      continue;
    }
    if (options.dosageForm && options.dosageForm !== 'ALL' && med.dosageForm !== options.dosageForm) {
      continue;
    }
    if (options.brand && !med.brand.toLowerCase().includes(options.brand.toLowerCase())) {
      continue;
    }
    if (options.inStockOnly && !inStock) {
      continue;
    }
    if (options.minPrice !== undefined && price < options.minPrice) {
      continue;
    }
    if (options.maxPrice !== undefined && price > options.maxPrice) {
      continue;
    }

    // Scoring
    let score = 0;
    const matchedFields: string[] = [];

    if (!rawQuery) {
      score = 100;
      matchedFields.push('default');
    } else {
      for (const term of expandedTerms) {
        if (!term) continue;
        if (med.name.toLowerCase() === term || med.brand.toLowerCase() === term) {
          score += 150;
          matchedFields.push('name_exact');
        } else if (med.name.toLowerCase().startsWith(term)) {
          score += 90;
          matchedFields.push('name_prefix');
        } else if (med.name.toLowerCase().includes(term)) {
          score += 60;
          matchedFields.push('name_contains');
        }

        if (med.genericName.toLowerCase().includes(term)) {
          score += 80;
          matchedFields.push('generic');
        }
        if (med.composition.toLowerCase().includes(term)) {
          score += 50;
          matchedFields.push('composition');
        }
        if (med.manufacturer.toLowerCase().includes(term)) {
          score += 40;
          matchedFields.push('manufacturer');
        }
      }

      if (matchedFields.length === 0) continue;

      if (inStock) score += 20;
    }

    // Available count across branches
    const availableCount = MOCK_INVENTORY.filter((i) => i.medicineId === med.id && i.quantity > 0).length;

    processedItems.push({
      id: med.id,
      name: med.name,
      genericName: med.genericName,
      brand: med.brand,
      composition: med.composition,
      dosageForm: med.dosageForm,
      strength: med.strength,
      manufacturer: med.manufacturer,
      prescriptionRequired: med.prescriptionRequired,
      categoryId: med.categoryId,
      categoryName: med.categoryName || 'General',
      imageUrl: med.imageUrl,
      barcode: med.barcode,
      status: med.status,
      price: Number(price.toFixed(2)),
      mrp: Number(mrp.toFixed(2)),
      discountPercent: mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0,
      inStock,
      stockQuantity,
      stockStatus: stockQuantity > 15 ? 'IN_STOCK' : stockQuantity > 0 ? 'LOW_STOCK' : 'OUT_OF_STOCK',
      branchId: branchObj.id,
      branchName: branchObj.name,
      branchCity: branchObj.city,
      availablePharmaciesCount: availableCount,
      relevanceScore: score,
      matchedFields,
    });
  }

  // Dynamic Facets
  const categoryCounts: Record<string, { name: string; count: number }> = {};
  const brandCounts: Record<string, number> = {};
  const dosageCounts: Record<string, number> = {};
  let minPrice = Infinity;
  let maxPrice = 0;

  for (const item of processedItems) {
    if (!categoryCounts[item.categoryId]) {
      categoryCounts[item.categoryId] = { name: item.categoryName, count: 0 };
    }
    categoryCounts[item.categoryId].count++;
    brandCounts[item.brand] = (brandCounts[item.brand] || 0) + 1;
    dosageCounts[item.dosageForm] = (dosageCounts[item.dosageForm] || 0) + 1;
    if (item.price < minPrice) minPrice = item.price;
    if (item.price > maxPrice) maxPrice = item.price;
  }

  // Sorting
  if (sortBy === 'price_asc') {
    processedItems.sort((a, b) => a.price - b.price);
  } else if (sortBy === 'price_desc') {
    processedItems.sort((a, b) => b.price - a.price);
  } else if (sortBy === 'name') {
    processedItems.sort((a, b) => a.name.localeCompare(b.name));
  } else {
    processedItems.sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  const total = processedItems.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const startIndex = (page - 1) * limit;
  const paginated = processedItems.slice(startIndex, startIndex + limit);

  return {
    items: paginated,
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
        min: minPrice === Infinity ? 0 : minPrice,
        max: maxPrice,
      },
    },
    queryAnalysis: {
      originalQuery: rawQuery,
      resolvedKeywords: expandedTerms,
      detectedLanguage: /[\u0900-\u097F]/.test(rawQuery) ? 'hi' : 'en',
      suggestedCorrection,
    },
  };
}

export const searchApi = {
  /**
   * Search medicines with multi-attribute matching, facets & pagination
   */
  async searchMedicines(options: SmartSearchOptions): Promise<SearchResultPayload> {
    if (!isMockMode()) {
      try {
        return await apiClient.get<SearchResultPayload>('/medicines/search', {
          params: {
            q: options.query,
            branchId: options.branchId,
            categoryId: options.categoryId,
            brand: options.brand,
            genericName: options.genericName,
            rx: options.rx,
            dosageForm: options.dosageForm,
            inStockOnly: options.inStockOnly,
            minPrice: options.minPrice,
            maxPrice: options.maxPrice,
            sortBy: options.sortBy,
            page: options.page,
            limit: options.limit,
          },
        });
      } catch (err) {
        // Fall back to client search if backend has issues
      }
    }

    await mockDelay(120);
    return executeMockSearch(options);
  },

  /**
   * Lightweight debounced autocomplete suggestions
   */
  async getAutocomplete(query: string, branchId?: string, limit: number = 8): Promise<AutocompleteResult> {
    if (!isMockMode()) {
      try {
        return await apiClient.get<AutocompleteResult>('/medicines/autocomplete', {
          params: { q: query, branchId, limit },
        });
      } catch (err) {
        // Fall back to client autocomplete
      }
    }

    await mockDelay(60);
    const searchRes = executeMockSearch({ query, branchId, limit });
    return {
      query,
      suggestions: searchRes.items.map((m) => ({
        id: m.id,
        name: m.name,
        brand: m.brand,
        genericName: m.genericName,
        dosageForm: m.dosageForm,
        strength: m.strength,
        categoryName: m.categoryName,
        prescriptionRequired: m.prescriptionRequired,
        price: m.price,
        mrp: m.mrp,
        inStock: m.inStock,
        stockQuantity: m.stockQuantity,
        type: 'medicine',
      })),
      suggestedCorrection: searchRes.queryAnalysis.suggestedCorrection,
      popularSearches: POPULAR_SEARCH_TERMS,
    };
  },

  /**
   * Fetch generic substitutes & price comparison
   */
  async getSubstitutes(medicineId: string, branchId?: string): Promise<SubstituteResult> {
    if (!isMockMode()) {
      try {
        return await apiClient.get<SubstituteResult>(`/medicines/${medicineId}/substitutes`, {
          params: { branchId },
        });
      } catch (err) {
        // Fallback
      }
    }

    await mockDelay(100);
    const catalog = executeMockSearch({ branchId, limit: 100 });
    const target = catalog.items.find((m) => m.id === medicineId) || catalog.items[0];

    const targetSalt = target.genericName.toLowerCase().split('+')[0].trim();
    const substitutes = catalog.items
      .filter((m) => m.id !== target.id)
      .filter((m) => m.genericName.toLowerCase().includes(targetSalt))
      .map((m) => {
        const diff = Number((target.price - m.price).toFixed(2));
        return {
          ...m,
          priceDifference: diff,
          savingsPercent: diff > 0 ? Math.round((diff / target.price) * 100) : 0,
          identicalComposition: m.genericName.toLowerCase() === target.genericName.toLowerCase(),
        };
      })
      .sort((a, b) => b.savingsPercent - a.savingsPercent);

    return {
      targetMedicine: target,
      substitutes,
    };
  },
};
