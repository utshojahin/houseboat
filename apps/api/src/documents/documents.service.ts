import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { Role, type AuthenticatedUser } from '../auth/roles.config';
import { loadEnvironment } from '../config/env.config';
import { PrismaService } from '../prisma/prisma.service';
import type { ListDocumentsQueryDto } from './dto/list-documents.query.dto';
import type { UploadDocumentDto } from './dto/upload-document.dto';
import {
  isPreviewableMimeType,
  validateUploadedFile,
  type UploadedFilePayload,
} from './file-validation';
import {
  STORAGE_PROVIDER,
  type PrivateStorageProvider,
} from './storage/private-storage.service';

const DOCUMENT_PUBLIC_SELECT = {
  id: true,
  projectId: true,
  taskId: true,
  fileName: true,
  mimeType: true,
  size: true,
  uploadedById: true,
  createdAt: true,
  archivedAt: true,
  uploadedBy: {
    select: { id: true, name: true, email: true, role: true },
  },
  task: {
    select: { id: true, title: true },
  },
} as const;

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_PROVIDER) private readonly storage: PrivateStorageProvider,
  ) {}

  async listProjectDocuments(
    projectId: string,
    query: ListDocumentsQueryDto,
    actor: AuthenticatedUser,
  ) {
    await this.assertProjectExists(projectId);
    await this.assertProjectReadAccess(projectId, actor);

    const where: Prisma.ProjectDocumentWhereInput = {
      projectId,
      ...(!query.includeArchived ? { archivedAt: null } : {}),
      ...(query.taskId ? { taskId: query.taskId } : {}),
    };

    const items = await this.prisma.projectDocument.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      select: DOCUMENT_PUBLIC_SELECT,
    });

    return {
      items: items.map((doc) => ({
        ...doc,
        isPreviewable: isPreviewableMimeType(doc.mimeType),
      })),
    };
  }

  async uploadProjectDocument(
    projectId: string,
    dto: UploadDocumentDto,
    file: UploadedFilePayload | undefined,
    actor: AuthenticatedUser,
  ) {
    const project = await this.assertProjectExists(projectId);
    if (project.archivedAt) {
      throw new BadRequestException('Cannot upload documents to an archived project.');
    }

    await this.assertUploadPermission(projectId, dto.taskId, actor);

    if (dto.taskId) {
      const task = await this.prisma.task.findFirst({
        where: { id: dto.taskId, projectId, archivedAt: null },
        select: { id: true },
      });
      if (!task) {
        throw new BadRequestException('Selected task does not belong to this project.');
      }
    }

    const env = loadEnvironment();
    const validated = validateUploadedFile(file, env.maxUploadSizeBytes);
    const storageKey = `projects/${projectId}/${randomUUID()}${validated.extension}`;

    await this.storage.save(storageKey, validated.buffer);

    try {
      const created = await this.prisma.projectDocument.create({
        data: {
          projectId,
          taskId: dto.taskId ?? null,
          fileName: validated.safeFileName,
          mimeType: validated.mimeType,
          size: validated.size,
          storageKey,
          uploadedById: actor.id,
        },
        select: DOCUMENT_PUBLIC_SELECT,
      });

      await this.recordActivity(actor.id, created.id, 'DOCUMENT_UPLOADED', {
        projectId,
        taskId: created.taskId,
        fileName: created.fileName,
        mimeType: created.mimeType,
        size: created.size,
      });

      return {
        document: {
          id: created.id,
          projectId: created.projectId,
          taskId: created.taskId,
          fileName: created.fileName,
          mimeType: created.mimeType,
          size: created.size,
          uploadedById: created.uploadedById,
          createdAt: created.createdAt,
          archivedAt: created.archivedAt,
          uploadedBy: created.uploadedBy,
          task: created.task,
          isPreviewable: isPreviewableMimeType(created.mimeType),
        },
      };
    } catch (error) {
      await this.storage.remove(storageKey);
      throw error;
    }
  }

  async getDownloadPayload(
    projectId: string,
    documentId: string,
    actor: AuthenticatedUser,
  ) {
    const doc = await this.prisma.projectDocument.findFirst({
      where: { id: documentId, projectId, archivedAt: null },
    });

    if (!doc) {
      throw new NotFoundException('Document not found for this project.');
    }

    await this.assertProjectReadAccess(projectId, actor, doc.taskId);

    const buffer = await this.storage.read(doc.storageKey);

    return {
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      size: doc.size,
      isPreviewable: isPreviewableMimeType(doc.mimeType),
      buffer,
    };
  }

  async archiveDocument(
    projectId: string,
    documentId: string,
    actor: AuthenticatedUser,
  ) {
    const doc = await this.prisma.projectDocument.findFirst({
      where: { id: documentId, projectId },
      select: { id: true, fileName: true, archivedAt: true },
    });

    if (!doc) {
      throw new NotFoundException('Document not found for this project.');
    }

    const updated = await this.prisma.projectDocument.update({
      where: { id: documentId },
      data: { archivedAt: doc.archivedAt ?? new Date() },
      select: DOCUMENT_PUBLIC_SELECT,
    });

    await this.recordActivity(actor.id, documentId, 'DOCUMENT_ARCHIVED', {
      projectId,
      fileName: doc.fileName,
    });

    return {
      document: {
        ...updated,
        isPreviewable: isPreviewableMimeType(updated.mimeType),
      },
    };
  }

  private async assertProjectExists(projectId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, archivedAt: true },
    });
    if (!project) {
      throw new NotFoundException('Project not found.');
    }
    return project;
  }

  private async assertProjectReadAccess(
    projectId: string,
    actor: AuthenticatedUser,
    taskId?: string | null,
  ): Promise<void> {
    if (actor.role === Role.ADMIN || actor.role === Role.MANAGER) {
      return;
    }

    const assignedTask = await this.prisma.task.findFirst({
      where: {
        projectId,
        assigneeId: actor.id,
        archivedAt: null,
        ...(taskId ? { id: taskId } : {}),
      },
      select: { id: true },
    });

    if (!assignedTask) {
      throw new ForbiddenException(
        'You can only access documents for projects or tasks assigned to you.',
      );
    }
  }

  private async assertUploadPermission(
    projectId: string,
    taskId: string | undefined,
    actor: AuthenticatedUser,
  ): Promise<void> {
    if (actor.role === Role.ADMIN || actor.role === Role.MANAGER) {
      return;
    }

    const assignedTask = await this.prisma.task.findFirst({
      where: {
        projectId,
        assigneeId: actor.id,
        archivedAt: null,
        ...(taskId ? { id: taskId } : {}),
      },
      select: { id: true },
    });

    if (!assignedTask) {
      throw new ForbiddenException(
        'Team members may only upload documents to projects or tasks assigned to them.',
      );
    }
  }

  private async recordActivity(
    actorId: string,
    documentId: string,
    action: string,
    metadata: Prisma.InputJsonValue,
  ): Promise<void> {
    await this.prisma.activityLog.create({
      data: {
        actorId,
        entityType: 'ProjectDocument',
        entityId: documentId,
        action,
        metadata,
      },
    });
  }
}
