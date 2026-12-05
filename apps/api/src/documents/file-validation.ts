import { BadRequestException } from '@nestjs/common';
import * as path from 'node:path';

export interface FileTypeRule {
  extensions: string[];
  previewable: boolean;
  validateMagicBytes?: (buffer: Buffer) => boolean;
}

function hasPrefix(buffer: Buffer, bytes: number[]): boolean {
  if (buffer.length < bytes.length) return false;
  return bytes.every((byte, idx) => buffer[idx] === byte);
}

function isPdf(buffer: Buffer): boolean {
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

function isPng(buffer: Buffer): boolean {
  return hasPrefix(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
}

function isJpeg(buffer: Buffer): boolean {
  return hasPrefix(buffer, [0xff, 0xd8, 0xff]);
}

function isWebp(buffer: Buffer): boolean {
  return (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

function isZipOfficeDoc(buffer: Buffer): boolean {
  return hasPrefix(buffer, [0x50, 0x4b, 0x03, 0x04]);
}

function isTextSafe(buffer: Buffer): boolean {
  // Reject binary NUL bytes inside plain text / CSV uploads.
  return !buffer.includes(0x00);
}

export const ALLOWED_DOCUMENT_TYPES: Record<string, FileTypeRule> = {
  'application/pdf': {
    extensions: ['.pdf'],
    previewable: true,
    validateMagicBytes: isPdf,
  },
  'image/png': {
    extensions: ['.png'],
    previewable: true,
    validateMagicBytes: isPng,
  },
  'image/jpeg': {
    extensions: ['.jpg', '.jpeg'],
    previewable: true,
    validateMagicBytes: isJpeg,
  },
  'image/webp': {
    extensions: ['.webp'],
    previewable: true,
    validateMagicBytes: isWebp,
  },
  'text/plain': {
    extensions: ['.txt'],
    previewable: true,
    validateMagicBytes: isTextSafe,
  },
  'text/csv': {
    extensions: ['.csv'],
    previewable: false,
    validateMagicBytes: isTextSafe,
  },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    extensions: ['.docx'],
    previewable: false,
    validateMagicBytes: isZipOfficeDoc,
  },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
    extensions: ['.xlsx'],
    previewable: false,
    validateMagicBytes: isZipOfficeDoc,
  },
};

export interface UploadedFilePayload {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface ValidatedFileInfo {
  safeFileName: string;
  extension: string;
  mimeType: string;
  size: number;
  buffer: Buffer;
}

export function sanitizeFileName(originalName: string): string {
  const base = path.basename(originalName || 'document');
  const cleaned = base.replace(/[^\w.\- ()]/g, '_').trim();
  return cleaned.slice(0, 200) || 'document';
}

export function isPreviewableMimeType(mimeType: string): boolean {
  return Boolean(ALLOWED_DOCUMENT_TYPES[mimeType]?.previewable);
}

export function validateUploadedFile(
  file: UploadedFilePayload | undefined,
  maxSizeBytes: number,
): ValidatedFileInfo {
  if (!file) {
    throw new BadRequestException('Please select a file to upload.');
  }

  if (file.size <= 0 || !file.buffer || file.buffer.length === 0) {
    throw new BadRequestException('Uploaded file cannot be empty.');
  }

  if (file.size > maxSizeBytes) {
    const maxMb = Math.round(maxSizeBytes / (1024 * 1024));
    throw new BadRequestException(`File exceeds the ${maxMb} MB upload limit.`);
  }

  const safeFileName = sanitizeFileName(file.originalname);
  const extension = path.extname(safeFileName).toLowerCase();
  const mimeType = (file.mimetype || '').toLowerCase();

  const rule = ALLOWED_DOCUMENT_TYPES[mimeType];
  if (!rule) {
    throw new BadRequestException(
      'Unsupported file type. Allowed formats: PDF, PNG, JPEG, WEBP, TXT, CSV, DOCX, XLSX.',
    );
  }

  if (!rule.extensions.includes(extension)) {
    throw new BadRequestException(
      `File extension "${extension || '(none)'}" does not match MIME type "${mimeType}".`,
    );
  }

  if (rule.validateMagicBytes && !rule.validateMagicBytes(file.buffer)) {
    throw new BadRequestException(
      'File contents do not match the declared file format.',
    );
  }

  return {
    safeFileName,
    extension,
    mimeType,
    size: file.size,
    buffer: file.buffer,
  };
}
