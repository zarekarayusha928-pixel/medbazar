import { z } from 'zod';

const branchInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2, 'Branch name is required.'),
  address: z.string().min(3, 'Branch address is required.'),
  city: z.string().min(2, 'Branch city is required.'),
  state: z.string().min(2, 'Branch state is required.'),
  pincode: z.string().min(4, 'Postal/PIN code is required.'),
  phone: z.string().min(8, 'Branch phone number is required.'),
  operatingHours: z.string().optional(),
});

export const registerPharmacySchema = z.object({
  body: z.object({
    businessName: z.string().min(2, 'Pharmacy/business name must be at least 2 characters.'),
    legalName: z.string().min(2).optional(),
    ownerName: z.string().min(2, 'Owner full name is required.'),
    ownerEmail: z.string().email('Valid owner email is required.'),
    ownerPhone: z.string().min(8, 'Valid owner phone number is required.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    contactEmail: z.string().email('Valid business contact email is required.'),
    contactPhone: z.string().min(8, 'Valid business contact phone is required.'),
    address: z.string().min(3, 'Business address is required.'),
    city: z.string().min(2, 'City is required.'),
    state: z.string().min(2, 'State is required.'),
    pincode: z.string().min(4, 'Postal/PIN code is required.'),
    licenseNumber: z.string().min(3, 'Applicable pharmacy registration/license number is required.'),
    registrationAuthority: z.string().optional(),
    taxRegistrationNumber: z.string().optional(),
    pharmacistName: z.string().optional(),
    pharmacistRegistrationNumber: z.string().optional(),
    branches: z.array(branchInputSchema).min(1, 'At least one primary branch is required.'),
  }),
});

export const createApplicationSchema = z.object({
  body: z.object({
    businessName: z.string().min(2, 'Pharmacy/business name must be at least 2 characters.'),
    legalName: z.string().min(2).optional(),
    ownerName: z.string().min(2, 'Owner full name is required.'),
    ownerEmail: z.string().email('Valid owner email is required.'),
    ownerPhone: z.string().min(8, 'Valid owner phone number is required.'),
    contactEmail: z.string().email('Valid business contact email is required.'),
    contactPhone: z.string().min(8, 'Valid business contact phone is required.'),
    address: z.string().min(3, 'Business address is required.'),
    city: z.string().min(2, 'City is required.'),
    state: z.string().min(2, 'State is required.'),
    pincode: z.string().min(4, 'Postal/PIN code is required.'),
    licenseNumber: z.string().min(3, 'Applicable pharmacy registration/license number is required.'),
    registrationAuthority: z.string().optional(),
    taxRegistrationNumber: z.string().optional(),
    pharmacistName: z.string().optional(),
    pharmacistRegistrationNumber: z.string().optional(),
    branches: z.array(branchInputSchema).min(1, 'At least one branch is required.'),
  }),
});

export const updateApplicationSchema = z.object({
  params: z.object({
    id: z.string().min(1),
  }),
  body: z.object({
    businessName: z.string().min(2).optional(),
    legalName: z.string().min(2).optional(),
    ownerName: z.string().min(2).optional(),
    ownerEmail: z.string().email().optional(),
    ownerPhone: z.string().min(8).optional(),
    contactEmail: z.string().email().optional(),
    contactPhone: z.string().min(8).optional(),
    address: z.string().min(3).optional(),
    city: z.string().min(2).optional(),
    state: z.string().min(2).optional(),
    pincode: z.string().min(4).optional(),
    licenseNumber: z.string().min(3).optional(),
    registrationAuthority: z.string().optional(),
    taxRegistrationNumber: z.string().optional(),
    pharmacistName: z.string().optional(),
    pharmacistRegistrationNumber: z.string().optional(),
    branches: z.array(branchInputSchema).min(1).optional(),
  }),
});

export const uploadDocumentSchema = z.object({
  params: z.object({
    id: z.string().min(1),
  }),
  body: z.object({
    documentType: z.string().min(2, 'Document type code is required.'),
    fileName: z.string().min(1, 'File name is required.'),
    mimeType: z.string().min(3, 'MIME type is required.'),
    contentBase64: z.string().min(4, 'Base64 document content is required.'),
  }),
});

export const submitApplicationSchema = z.object({
  params: z.object({
    id: z.string().min(1),
  }),
  body: z.object({
    notes: z.string().max(500).optional(),
  }).optional(),
});

export const reviewApplicationSchema = z.object({
  params: z.object({
    id: z.string().min(1),
  }),
  body: z.object({
    action: z.enum([
      'START_REVIEW',
      'APPROVE',
      'REJECT',
      'REQUEST_MORE_INFO',
      'SUSPEND',
      'REINSTATE',
    ]),
    remarks: z.string().max(1000).optional(),
    requestedItems: z.array(z.string()).optional(),
  }),
});

export const updateRequirementsSchema = z.object({
  body: z.object({
    requirements: z
      .array(
        z.object({
          code: z.string().min(2),
          label: z.string().min(2),
          description: z.string().min(2),
          required: z.boolean(),
          applicableWhen: z.string().optional(),
          allowedMimeTypes: z.array(z.string()).min(1),
          maxSizeBytes: z.number().int().positive(),
        })
      )
      .min(1),
  }),
});
