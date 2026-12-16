import { z } from 'zod';

export const approveReorderSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Reorder suggestion ID is required.'),
  }),
  body: z.object({
    organizationId: z.string().optional(),
    approvedQuantity: z.number().int().min(1, 'Approved quantity must be at least 1 unit.').optional(),
    supplierId: z.string().optional(),
    supplierName: z.string().min(2).optional(),
    unitPrice: z.number().min(0).optional(),
    batchNumber: z.string().min(2).optional(),
    expiryDate: z.string().min(4).optional(),
    notes: z.string().max(500).optional(),
  }),
});

export const dismissReorderSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Reorder suggestion ID is required.'),
  }),
  body: z.object({
    organizationId: z.string().optional(),
    reason: z.string().min(3, 'Please provide a brief reason for dismissing this reorder suggestion.').max(500).optional(),
  }),
});
