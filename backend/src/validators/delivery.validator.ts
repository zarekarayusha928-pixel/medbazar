import { z } from 'zod';

const deliveryStatusEnum = z.enum([
  'READY_FOR_PICKUP',
  'ASSIGNED',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'FAILED',
  'RETURNED',
]);

const podConfirmationTypeEnum = z.enum([
  'OTP_VERIFIED',
  'RECIPIENT_SIGNATURE',
  'PHOTO_PROOF',
  'STAFF_CONFIRMED',
]);

const podAttachmentSchema = z.object({
  fileName: z.string().min(1, 'Attachment filename is required'),
  mimeType: z.string().min(1, 'Attachment MIME type is required'),
  contentBase64: z.string().min(1, 'Attachment content is required'),
});

const coordinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const createDeliverySchema = z.object({
  body: z.object({
    orderId: z.string().min(1, 'Order ID is required'),
    branchId: z.string().min(1, 'Branch ID is required'),
    deliveryAddress: z.string().min(5, 'Delivery address must be at least 5 characters'),
    deliveryStaffId: z.string().min(1).optional().nullable(),
    dueBy: z.string().optional(),
    notes: z.string().max(500).optional(),
  }),
});

export const updateDeliveryStatusSchema = z.object({
  body: z.object({
    status: deliveryStatusEnum,
    notes: z.string().max(500).optional(),
    failureReason: z.string().max(500).optional(),
    proofOfDelivery: z
      .object({
        confirmationType: podConfirmationTypeEnum.default('STAFF_CONFIRMED'),
        recipientName: z.string().min(1).max(150),
        recipientRelation: z.string().max(100).optional(),
        notes: z.string().max(500).optional(),
        attachment: podAttachmentSchema.optional(),
      })
      .optional(),
  }),
});

export const assignDeliverySchema = z.object({
  body: z.object({
    deliveryStaffId: z.string().min(1, 'Delivery staff ID is required'),
    notes: z.string().max(500).optional(),
    dueBy: z.string().optional(),
  }),
});

export const cancelDeliverySchema = z.object({
  body: z
    .object({
      reason: z.string().max(500).optional(),
      notes: z.string().max(500).optional(),
    })
    .optional()
    .default({}),
});

export const submitPodSchema = z.object({
  body: z.object({
    confirmationType: podConfirmationTypeEnum.default('STAFF_CONFIRMED'),
    recipientName: z.string().min(1, 'Recipient name is required').max(150),
    recipientRelation: z.string().max(100).optional(),
    notes: z.string().max(500).optional(),
    markDelivered: z.boolean().optional().default(true),
    attachment: podAttachmentSchema.optional(),
  }),
});

export const optimizeDeliverySchema = z.object({
  body: z
    .object({
      branchId: z.string().min(1).optional(),
      deliveryIds: z.array(z.string().min(1)).optional(),
      groupRadiusKm: z.number().min(0.2).max(50).optional(),
      originCoordinates: coordinateSchema.optional(),
      coordinatesByDeliveryId: z.record(z.string(), coordinateSchema).optional(),
    })
    .optional()
    .default({}),
});

export type CreateDeliveryInput = z.infer<typeof createDeliverySchema>['body'];
export type UpdateDeliveryStatusInput = z.infer<typeof updateDeliveryStatusSchema>['body'];
export type AssignDeliveryInput = z.infer<typeof assignDeliverySchema>['body'];
export type CancelDeliveryInput = z.infer<typeof cancelDeliverySchema>['body'];
export type SubmitPodInput = z.infer<typeof submitPodSchema>['body'];
export type OptimizeDeliveryInput = z.infer<typeof optimizeDeliverySchema>['body'];
