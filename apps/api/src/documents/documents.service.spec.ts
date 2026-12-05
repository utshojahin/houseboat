import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Role, type AuthenticatedUser } from '../auth/roles.config';
import type { PrismaService } from '../prisma/prisma.service';
import { DocumentsService } from './documents.service';
import {
  sanitizeFileName,
  validateUploadedFile,
  type UploadedFilePayload,
} from './file-validation';
import type { PrivateStorageProvider } from './storage/private-storage.service';

const PROJECT_ID = '22222222-2222-4222-8222-222222222201';
const MANAGER_ID = '11111111-1111-4111-8111-111111111102';
const MEMBER_ID = '11111111-1111-4111-8111-111111111103';

const managerActor: AuthenticatedUser = {
  id: MANAGER_ID,
  name: 'Maya Lin',
  email: 'producer@houseboat.example',
  role: Role.MANAGER,
  roleLabel: 'Manager / Producer',
  isActive: true,
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: '2026-12-05T00:00:00.000Z',
};

const memberActor: AuthenticatedUser = {
  id: MEMBER_ID,
  name: 'Samira Patel',
  email: 'member@houseboat.example',
  role: Role.TEAM_MEMBER,
  roleLabel: 'Team Member',
  isActive: true,
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: '2026-12-05T00:00:00.000Z',
};

function makeMulterFile(
  originalname: string,
  mimetype: string,
  buffer: Buffer,
): UploadedFilePayload {
  return {
    originalname,
    mimetype,
    size: buffer.length,
    buffer,
  };
}

describe('File validation rules', () => {
  const maxBytes = 1024 * 1024;

  it('sanitizes filenames against directory traversal', () => {
    expect(sanitizeFileName('../../secret/call-sheet.pdf')).toBe('call-sheet.pdf');
  });

  it('accepts valid PDF and PNG files matching extension and magic bytes', () => {
    const pdf = makeMulterFile('call-sheet.pdf', 'application/pdf', Buffer.from('%PDF-1.4\n...'));
    const validatedPdf = validateUploadedFile(pdf, maxBytes);
    expect(validatedPdf.extension).toBe('.pdf');

    const png = makeMulterFile(
      'frame.png',
      'image/png',
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
    );
    const validatedPng = validateUploadedFile(png, maxBytes);
    expect(validatedPng.extension).toBe('.png');
  });

  it('rejects empty, oversized, disallowed MIME, mismatched extension, and spoofed magic bytes', () => {
    expect(() =>
      validateUploadedFile(makeMulterFile('empty.pdf', 'application/pdf', Buffer.alloc(0)), maxBytes),
    ).toThrow(BadRequestException);

    expect(() =>
      validateUploadedFile(
        makeMulterFile('big.txt', 'text/plain', Buffer.alloc(maxBytes + 1, 'a')),
        maxBytes,
      ),
    ).toThrow(BadRequestException);

    expect(() =>
      validateUploadedFile(
        makeMulterFile('evil.svg', 'image/svg+xml', Buffer.from('<svg></svg>')),
        maxBytes,
      ),
    ).toThrow(BadRequestException);

    expect(() =>
      validateUploadedFile(
        makeMulterFile('wrong.txt', 'application/pdf', Buffer.from('%PDF-1.4')),
        maxBytes,
      ),
    ).toThrow(BadRequestException);

    expect(() =>
      validateUploadedFile(
        makeMulterFile('spoofed.pdf', 'application/pdf', Buffer.from('<script>alert(1)</script>')),
        maxBytes,
      ),
    ).toThrow(BadRequestException);
  });
});

describe('DocumentsService', () => {
  let service: DocumentsService;
  let prisma: {
    project: { findUnique: jest.Mock };
    task: { findFirst: jest.Mock };
    projectDocument: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    activityLog: { create: jest.Mock };
  };
  let storage: jest.Mocked<PrivateStorageProvider>;

  beforeEach(() => {
    prisma = {
      project: { findUnique: jest.fn() },
      task: { findFirst: jest.fn() },
      projectDocument: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      activityLog: { create: jest.fn().mockResolvedValue({}) },
    };

    storage = {
      save: jest.fn().mockResolvedValue(undefined),
      read: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };

    service = new DocumentsService(prisma as unknown as PrismaService, storage);
  });

  it('stores file with non-guessable UUID key and records metadata without exposing storageKey', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: PROJECT_ID, archivedAt: null });
    prisma.projectDocument.create.mockResolvedValue({
      id: '55555555-5555-4555-8555-555555555501',
      projectId: PROJECT_ID,
      taskId: null,
      fileName: 'schedule.pdf',
      mimeType: 'application/pdf',
      size: 12,
      uploadedById: MANAGER_ID,
      createdAt: new Date(),
      archivedAt: null,
      uploadedBy: { id: MANAGER_ID, name: 'Maya Lin', email: 'producer@houseboat.example', role: 'MANAGER' },
      task: null,
    });

    const result = await service.uploadProjectDocument(
      PROJECT_ID,
      {},
      makeMulterFile('schedule.pdf', 'application/pdf', Buffer.from('%PDF-1.7\n123')),
      managerActor,
    );

    const savedKey = storage.save.mock.calls[0]?.[0];
    expect(savedKey).toMatch(
      new RegExp(`^projects/${PROJECT_ID}/[0-9a-f-]{36}\\.pdf$`),
    );
    expect('storageKey' in result.document).toBe(false);
    expect(prisma.activityLog.create).toHaveBeenCalledTimes(1);
  });

  it('removes stored bytes if database insert fails', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: PROJECT_ID, archivedAt: null });
    prisma.projectDocument.create.mockRejectedValue(new Error('DB failure'));

    await expect(
      service.uploadProjectDocument(
        PROJECT_ID,
        {},
        makeMulterFile('notes.txt', 'text/plain', Buffer.from('hello')),
        managerActor,
      ),
    ).rejects.toThrow('DB failure');

    expect(storage.remove).toHaveBeenCalledTimes(1);
  });

  it('denies Team Member download access on unassigned projects', async () => {
    prisma.projectDocument.findFirst.mockResolvedValue({
      id: '55555555-5555-4555-8555-555555555501',
      projectId: PROJECT_ID,
      taskId: null,
      fileName: 'call-sheet.pdf',
      mimeType: 'application/pdf',
      size: 100,
      storageKey: `projects/${PROJECT_ID}/abc.pdf`,
      archivedAt: null,
    });
    prisma.task.findFirst.mockResolvedValue(null);

    await expect(
      service.getDownloadPayload(
        PROJECT_ID,
        '55555555-5555-4555-8555-555555555501',
        memberActor,
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
