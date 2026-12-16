process.env.NODE_ENV = 'test';

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app } from '../src/app.js';
import { SearchService, levenshteinDistance, findFuzzyKeywordMatch } from '../src/services/search.service.js';

let server: http.Server;
let baseUrl: string;

describe('PHASE 13: Smart Medicine Search and Discovery Test Suite', () => {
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
    if (server) {
      (server as any).closeAllConnections?.();
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });

  // ========================================================
  // 1. String Utilities, Typo Tolerance & Levenshtein
  // ========================================================
  describe('1. Typo Tolerance & Levenshtein Distance', () => {
    it('should compute exact 0 distance for identical strings', () => {
      assert.equal(levenshteinDistance('paracetamol', 'paracetamol'), 0);
      assert.equal(levenshteinDistance('Dolo 650', 'dolo 650'), 0);
    });

    it('should calculate distance 1 for single-character typo', () => {
      assert.equal(levenshteinDistance('doloo', 'dolo'), 1);
      assert.equal(levenshteinDistance('paracitamol', 'paracetamol'), 1);
    });

    it('should calculate distance 2 for double typos', () => {
      assert.equal(levenshteinDistance('paracitmol', 'paracetamol'), 2);
      assert.equal(levenshteinDistance('augmenten', 'augmentin'), 1);
    });

    it('should find closest canonical keyword with fuzzy matching', () => {
      const match1 = findFuzzyKeywordMatch('doloo');
      assert.ok(match1);
      assert.equal(match1.match, 'Dolo');

      const match2 = findFuzzyKeywordMatch('paracitmol');
      assert.ok(match2);
      assert.equal(match2.match, 'Paracetamol');

      const match3 = findFuzzyKeywordMatch('metphormin');
      assert.ok(match3);
      assert.equal(match3.match, 'Metformin');
    });
  });

  // ========================================================
  // 2. Multilingual Query Analysis & Normalization
  // ========================================================
  describe('2. Multilingual Query Analysis', () => {
    it('should detect and expand Devanagari Hindi search terms', () => {
      const analysis = SearchService.analyzeQuery('पैरासिटामोल');
      assert.equal(analysis.detectedLanguage, 'hi');
      assert.ok(analysis.expandedSearchTerms.includes('paracetamol'));

      const feverAnalysis = SearchService.analyzeQuery('बुखार की दवा');
      assert.equal(feverAnalysis.detectedLanguage, 'hi');
      assert.ok(feverAnalysis.expandedSearchTerms.includes('paracetamol'));
    });

    it('should detect and expand Devanagari Marathi search terms', () => {
      const analysis = SearchService.analyzeQuery('पॅरासिटामॉल');
      assert.equal(analysis.detectedLanguage, 'mr');
      assert.ok(analysis.expandedSearchTerms.includes('paracetamol'));

      const feverAnalysis = SearchService.analyzeQuery('तापाची गोळी');
      assert.equal(feverAnalysis.detectedLanguage, 'mr');
      assert.ok(feverAnalysis.expandedSearchTerms.includes('paracetamol'));
    });

    it('should detect and expand Romanized Hindi/Marathi transliterations', () => {
      const bukhar = SearchService.analyzeQuery('bukhar ki goli');
      assert.equal(bukhar.detectedLanguage, 'hi');
      assert.ok(bukhar.expandedSearchTerms.includes('paracetamol'));

      const tap = SearchService.analyzeQuery('tapachi goli');
      assert.equal(tap.detectedLanguage, 'mr');
      assert.ok(tap.expandedSearchTerms.includes('paracetamol'));
    });

    it('should detect common typos and provide suggested correction', () => {
      const typo1 = SearchService.analyzeQuery('doloo');
      assert.equal(typo1.suggestedCorrection, 'Dolo 650');

      const typo2 = SearchService.analyzeQuery('paracitamol');
      assert.equal(typo2.suggestedCorrection, 'Paracetamol');
    });
  });

  // ========================================================
  // 3. Search HTTP API: Exact, Partial, Compositions & Brands
  // ========================================================
  describe('3. Multi-Attribute Search HTTP API', () => {
    it('GET /api/v1/medicines/search should find exact medicine by brand name', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=Dolo%20650`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.ok(json.data.items.length > 0);
      assert.equal(json.data.items[0].brand, 'Micro Labs');
      assert.ok(json.data.items[0].name.includes('Dolo 650'));
    });

    it('GET /api/v1/medicines/search should find medicine by generic molecule', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=Paracetamol`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.ok(json.data.items.length >= 2); // Dolo 650 and Crocin 650
      assert.ok(json.data.items.some((m: any) => m.genericName.toLowerCase().includes('paracetamol')));
    });

    it('GET /api/v1/medicines/search should find medicine by active chemical composition', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=Clavulanic%20Acid`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.ok(json.data.items.length > 0);
      assert.ok(json.data.items[0].name.includes('Augmentin'));
    });

    it('GET /api/v1/medicines/search should find medicines by manufacturer', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=GlaxoSmithKline`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.ok(json.data.items.length > 0);
      assert.ok(json.data.items.some((m: any) => m.brand === 'GSK'));
    });

    it('GET /api/v1/medicines/search should find medicines with partial prefix queries', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=aug`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.ok(json.data.items.length > 0);
      assert.ok(json.data.items.some((m: any) => m.name.toLowerCase().includes('augmentin')));
    });
  });

  // ========================================================
  // 4. Spelling Mistakes & Typo Tolerance Endpoints
  // ========================================================
  describe('4. Typo Tolerance in API Search', () => {
    it('should handle "doloo" typo, return Dolo 650, and suggest "Dolo 650"', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=doloo`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.ok(json.data.items.length > 0);
      assert.ok(json.data.items[0].name.includes('Dolo 650'));
      assert.equal(json.data.queryAnalysis.suggestedCorrection, 'Dolo 650');
    });

    it('should handle "paracitamol" typo, return Paracetamol medicines, and suggest correction', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=paracitamol`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.ok(json.data.items.length > 0);
      assert.equal(json.data.queryAnalysis.suggestedCorrection, 'Paracetamol');
    });

    it('should handle "augmenten" typo and return Augmentin', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=augmenten`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.ok(json.data.items.length > 0);
      assert.ok(json.data.items[0].name.includes('Augmentin'));
    });
  });

  // ========================================================
  // 5. Multilingual Devanagari Search API
  // ========================================================
  describe('5. Multilingual Search API', () => {
    it('should search using Devanagari Hindi "पैरासिटामोल" and return Paracetamol', async () => {
      const encoded = encodeURIComponent('पैरासिटामोल');
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=${encoded}`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.equal(json.data.queryAnalysis.detectedLanguage, 'hi');
      assert.ok(json.data.items.length > 0);
      assert.ok(json.data.items.some((m: any) => m.genericName.toLowerCase().includes('paracetamol')));
    });

    it('should search using Devanagari Marathi "तापाची गोळी" and return Paracetamol/Dolo', async () => {
      const encoded = encodeURIComponent('तापाची गोळी');
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=${encoded}`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.equal(json.data.queryAnalysis.detectedLanguage, 'mr');
      assert.ok(json.data.items.length > 0);
      assert.ok(json.data.items.some((m: any) => m.name.includes('Dolo 650')));
    });

    it('should search using Romanized Hindi "bukhar ki goli" and return Paracetamol', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=bukhar%20ki%20goli`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.ok(json.data.items.length > 0);
      assert.ok(json.data.items.some((m: any) => m.genericName.toLowerCase().includes('paracetamol')));
    });
  });

  // ========================================================
  // 6. Branch Inventory Integration & Stock Gatekeeping
  // ========================================================
  describe('6. Real Branch Inventory Integration', () => {
    it('should return branch-specific stock quantity and inStock status for Branch 1', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=Dolo%20650&branchId=br_1`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      const item = json.data.items[0];
      assert.equal(item.inStock, true);
      assert.equal(item.stockQuantity, 120);
      assert.equal(item.price, 32.50);
      assert.equal(item.mrp, 35.00);
      assert.ok(item.availablePharmaciesCount >= 1);
    });

    it('should accurately flag an unavailable medicine as Out of Stock for a branch with 0 quantity', async () => {
      // In mock dataset, med_9 (Azithral 500) has 0 quantity at br_1
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=Azithral&branchId=br_1`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      const item = json.data.items[0];
      assert.equal(item.inStock, false);
      assert.equal(item.stockQuantity, 0);
      assert.equal(item.stockStatus, 'OUT_OF_STOCK');
    });

    it('should show the same medicine in-stock at Branch 2 where inventory exists', async () => {
      // In mock dataset, med_9 (Azithral 500) has 50 quantity at br_2
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=Azithral&branchId=br_2`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      const item = json.data.items[0];
      assert.equal(item.inStock, true);
      assert.equal(item.stockQuantity, 50);
      assert.equal(item.stockStatus, 'IN_STOCK');
    });

    it('should strictly filter out unavailable medicines when inStockOnly=true is applied', async () => {
      // At br_1, med_9 (Azithral) is out of stock. inStockOnly=true must exclude it.
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?q=Azithral&branchId=br_1&inStockOnly=true`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.equal(json.data.items.length, 0); // Excluded!
    });
  });

  // ========================================================
  // 7. Faceted Filtering, Sorting & Pagination
  // ========================================================
  describe('7. Filtering, Sorting & Pagination', () => {
    it('should filter by prescription requirement (rx=false returns only OTC)', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?rx=false`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.ok(json.data.items.length > 0);
      for (const item of json.data.items) {
        assert.equal(item.prescriptionRequired, false);
      }
    });

    it('should filter by prescription requirement (rx=true returns only Rx)', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?rx=true`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.ok(json.data.items.length > 0);
      for (const item of json.data.items) {
        assert.equal(item.prescriptionRequired, true);
      }
    });

    it('should sort results by price ascending (price_asc)', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?sortBy=price_asc`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      const items = json.data.items;
      for (let i = 0; i < items.length - 1; i++) {
        assert.ok(items[i].price <= items[i + 1].price);
      }
    });

    it('should sort results by price descending (price_desc)', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?sortBy=price_desc`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      const items = json.data.items;
      for (let i = 0; i < items.length - 1; i++) {
        assert.ok(items[i].price >= items[i + 1].price);
      }
    });

    it('should paginate results with page & limit parameters', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search?limit=3&page=1`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.equal(json.data.items.length, 3);
      assert.equal(json.data.pagination.page, 1);
      assert.equal(json.data.pagination.limit, 3);
      assert.ok(json.data.pagination.total >= 3);
      assert.equal(json.data.pagination.hasNextPage, true);
    });

    it('should return dynamic facet summaries (categories, brands, dosageForms)', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/search`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.ok(json.data.filters.categories.length > 0);
      assert.ok(json.data.filters.brands.length > 0);
      assert.ok(json.data.filters.dosageForms.length > 0);
      assert.ok(json.data.filters.priceRange.max > 0);
    });
  });

  // ========================================================
  // 8. Autocomplete & Suggestions Endpoint
  // ========================================================
  describe('8. Autocomplete API Endpoint', () => {
    it('GET /api/v1/medicines/autocomplete should return instant matching suggestions', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/autocomplete?q=dol`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.ok(json.data.suggestions.length > 0);
      assert.ok(json.data.suggestions[0].name.toLowerCase().includes('dolo'));
      assert.ok(json.data.popularSearches.length > 0);
    });

    it('GET /api/v1/medicines/autocomplete should return popular searches when query is empty', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/autocomplete`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.equal(json.data.suggestions.length, 0);
      assert.ok(json.data.popularSearches.includes('Dolo 650'));
      assert.ok(json.data.popularSearches.includes('Paracetamol'));
    });
  });

  // ========================================================
  // 9. Generic Substitutes Recommendation Endpoint
  // ========================================================
  describe('9. Generic Substitutes Endpoint', () => {
    it('GET /api/v1/medicines/:id/substitutes should find cheaper Paracetamol alternatives for Dolo 650', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/med_1/substitutes?branchId=br_1`);
      assert.equal(res.status, 200);

      const json = await res.json() as any;
      assert.equal(json.success, true);
      assert.equal(json.data.targetMedicine.name, 'Dolo 650 Tablet');
      assert.ok(json.data.substitutes.length > 0);

      const sub = json.data.substitutes[0];
      assert.equal(sub.genericName, 'Paracetamol');
      assert.equal(sub.identicalComposition, true);
      // Crocin 650 is ₹30 vs Dolo ₹32.50 -> savings
      assert.ok(sub.savingsPercent >= 0);
    });

    it('GET /api/v1/medicines/:id/substitutes should return 404 for non-existent medicine', async () => {
      const res = await fetch(`${baseUrl}/api/v1/medicines/med_invalid_999/substitutes`);
      assert.equal(res.status, 404);
    });
  });
});
