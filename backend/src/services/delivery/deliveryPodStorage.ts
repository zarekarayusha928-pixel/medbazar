import path from 'node:path';
import { SecureDocumentStorage } from '../verification/documentStorage.js';

/**
 * Shared secure Proof-of-Delivery binary storage isolated outside the public webroot.
 * Reuses SecureDocumentStorage for extension, MIME, magic-byte, size, and SHA-256 verification.
 */
export const deliveryPodStorage = new SecureDocumentStorage(
  path.resolve(process.cwd(), 'storage', 'secure_delivery_pods')
);
