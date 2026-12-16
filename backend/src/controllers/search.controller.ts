import { Request, Response, NextFunction } from 'express';
import { SearchService } from '../services/search.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export class SearchController {
  async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const rx = req.query.rx !== undefined ? req.query.rx === 'true' : undefined;
      const inStockOnly = req.query.inStockOnly !== undefined ? req.query.inStockOnly === 'true' : undefined;
      const minPrice = req.query.minPrice !== undefined ? Number(req.query.minPrice) : undefined;
      const maxPrice = req.query.maxPrice !== undefined ? Number(req.query.maxPrice) : undefined;
      const page = req.query.page !== undefined ? Number(req.query.page) : undefined;
      const limit = req.query.limit !== undefined ? Number(req.query.limit) : undefined;

      const results = await SearchService.searchMedicines({
        query: (req.query.q as string) || (req.query.query as string),
        branchId: req.query.branchId as string,
        categoryId: req.query.categoryId as string,
        brand: req.query.brand as string,
        genericName: req.query.genericName as string,
        rx,
        dosageForm: req.query.dosageForm as string,
        inStockOnly,
        minPrice,
        maxPrice,
        sortBy: req.query.sortBy as any,
        page,
        limit,
      });

      sendSuccess(res, results);
    } catch (err) {
      next(err);
    }
  }

  async autocomplete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = (req.query.q as string) || (req.query.query as string) || '';
      const branchId = req.query.branchId as string | undefined;
      const limit = req.query.limit !== undefined ? Number(req.query.limit) : 8;

      const autocompleteData = await SearchService.getAutocomplete(query, branchId, limit);
      sendSuccess(res, autocompleteData);
    } catch (err) {
      next(err);
    }
  }

  async substitutes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const medicineId = req.params.id as string;
      const branchId = req.query.branchId as string | undefined;

      const substitutes = await SearchService.getSubstitutes(medicineId, branchId);
      sendSuccess(res, substitutes);
    } catch (err) {
      next(err);
    }
  }
}

export const searchController = new SearchController();
