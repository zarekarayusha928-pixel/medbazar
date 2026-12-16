import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from '../../utils/apiError.js';
import { DEFAULT_ALLOWED_MIME_TYPES, DEFAULT_MAX_DOCUMENT_SIZE_BYTES } from './verificationConfig.js';

const EXTENSION_FOR_MIME: Record<string, string[]> = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

/**
 * Verifies magic bytes of decoded binary content against declared MIME type
 * to prevent extension/MIME spoofing (e.g., HTML or executable disguised as PDF/PNG).
 */
function hasValidMagicSignature(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  switch (mimeType) {
    case 'application/pdf':
      return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    case 'image/png':
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
      );
    case 'image/jpeg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/webp':
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    default:
      return false;
  }
}

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'document').replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 120) || 'document';
}

export class SecureDocumentStorage {
  private readonly storageRoot: string;
  private readonly memoryMirror = new Map<string, Buffer>();

  constructor(rootDir?: string) {
    this.storageRoot =
      rootDir || path.resolve(process.cwd(), 'storage', 'secure_onboarding_docs');
  }

  /**
   * Validates file type, extension, magic signature, and size, then persists bytes
   * into a private non-public storage path using a randomized storage key.
   */
  async storeBase64Document(params: {
    applicationId: string;
    fileName: string;
    mimeType: string;
    contentBase64: string;
    allowedMimeTypes?: string[];
    maxSizeBytes?: number;
  }): Promise<{
    originalFileName: string;
    mimeType: string;
    sizeBytes: number;
    checksumSha256: string;
    storageKey: string;
  }> {
    const allowedMimes = params.allowedMimeTypes?.length
      ? params.allowedMimeTypes
      : DEFAULT_ALLOWED_MIME_TYPES;
    const maxBytes = params.maxSizeBytes || DEFAULT_MAX_DOCUMENT_SIZE_BYTES;

    const normalizedMime = (params.mimeType || '').toLowerCase().trim();
    if (!allowedMimes.includes(normalizedMime)) {
      throw ApiError.badRequest(
        `Unsupported file type '${params.mimeType}'. Allowed types: ${allowedMimes.join(', ')}.`
      );
    }

    const cleanFileName = sanitizeFileName(params.fileName);
    const ext = path.extname(cleanFileName).toLowerCase();
    const expectedExts = EXTENSION_FOR_MIME[normalizedMime] || [];
    if (ext && expectedExts.length > 0 && !expectedExts.includes(ext)) {
      throw ApiError.badRequest(
        `File extension '${ext}' does not match declared MIME type '${normalizedMime}'.`
      );
    }

    // Strip optional data URI prefix
    const base64Body = params.contentBase64.includes(',')
      ? params.contentBase64.split(',').pop() || ''
      : params.contentBase64;

    if (!base64Body.trim()) {
      throw ApiError.badRequest('Document content cannot be empty.');
    }

    const buffer = Buffer.from(base64Body.trim(), 'base64');
    if (buffer.length === 0) {
      throw ApiError.badRequest('Uploaded document decoded to 0 bytes.');
    }

    if (buffer.length > maxBytes) {
      const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
      throw ApiError.badRequest(
        `Document exceeds maximum allowed file size of ${maxMb} MB.`
      );
    }

    if (!hasValidMagicSignature(buffer, normalizedMime)) {
      throw ApiError.badRequest(
        `File signature verification failed: content does not match declared type '${normalizedMime}'.`
      );
    }

    const checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const safeExt = expectedExts[0] || '.bin';
    const randomId = crypto.randomUUID();
    const safeAppDir = params.applicationId.replace(/[^a-zA-Z0-9_-]/g, '');
    const storageKey = `${safeAppDir}/${randomId}${safeExt}`;

    // Always store in memory mirror for test fast-path and write securely to disk outside public root
    this.memoryMirror.set(storageKey, buffer);

    if (process.env.NODE_ENV !== 'test') {
      const targetPath = path.resolve(this.storageRoot, storageKey);
      if (!targetPath.startsWith(this.storageRoot)) {
        throw ApiError.badRequest('Invalid storage path resolved.');
      }
      await fs.mkdir(path.dirname(targetPath), { recursive: true });
      await fs.writeFile(targetPath, buffer);
    }

    return {
      originalFileName: cleanFileName,
      mimeType: normalizedMime,
      sizeBytes: buffer.length,
      checksumSha256,
      storageKey,
    };
  }

  /**
   * Retrieves stored document bytes after authorization has been verified by the caller.
   */
  async readDocument(storageKey: string): Promise<Buffer> {
    const cached = this.memoryMirror.get(storageKey);
    if (cached) return cached;

    const targetPath = path.resolve(this.storageRoot, storageKey);
    if (!targetPath.startsWith(this.storageRoot)) {
      throw ApiError.forbidden('Invalid document storage key.');
    }

    try {
      return await fs.readFile(targetPath);
    } catch {
      throw ApiError.notFound('Document binary could not be located in secure storage.');
    }
  }

  resetForTesting(): void {
    this.memoryMirror.clear();
  }
}

export const secureDocumentStorage = new SecureDocumentStorage();
