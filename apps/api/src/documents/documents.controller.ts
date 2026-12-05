import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Role, type AuthenticatedUser } from '../auth/roles.config';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { loadEnvironment } from '../config/env.config';
import { DocumentsService } from './documents.service';
import { ListDocumentsQueryDto } from './dto/list-documents.query.dto';
import { UploadDocumentDto } from './dto/upload-document.dto';
import type { UploadedFilePayload } from './file-validation';

const maxUploadBytes = loadEnvironment().maxUploadSizeBytes;

@Controller('projects/:projectId/documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Get()
  listDocuments(
    @Param('projectId', new ParseUUIDPipe()) projectId: string,
    @Query() query: ListDocumentsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.documentsService.listProjectDocuments(projectId, query, user);
  }

  @Post()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: maxUploadBytes, files: 1 },
    }),
  )
  uploadDocument(
    @Param('projectId', new ParseUUIDPipe()) projectId: string,
    @Body() dto: UploadDocumentDto,
    @UploadedFile() file: UploadedFilePayload | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.documentsService.uploadProjectDocument(projectId, dto, file, user);
  }

  @Get(':documentId/download')
  async downloadDocument(
    @Param('projectId', new ParseUUIDPipe()) projectId: string,
    @Param('documentId', new ParseUUIDPipe()) documentId: string,
    @Query('disposition') disposition: string | undefined,
    @CurrentUser() user: AuthenticatedUser,
    @Res() response: Response,
  ) {
    const payload = await this.documentsService.getDownloadPayload(
      projectId,
      documentId,
      user,
    );

    const useInline = disposition === 'inline' && payload.isPreviewable;
    const safeQuotedName = payload.fileName.replace(/[\r\n"]/g, '_');

    response.setHeader('Content-Type', payload.mimeType);
    response.setHeader('Content-Length', String(payload.buffer.length));
    response.setHeader(
      'Content-Disposition',
      `${useInline ? 'inline' : 'attachment'}; filename="${safeQuotedName}"`,
    );
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('Content-Security-Policy', 'sandbox');

    response.send(payload.buffer);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post(':documentId/archive')
  @HttpCode(HttpStatus.OK)
  archiveDocument(
    @Param('projectId', new ParseUUIDPipe()) projectId: string,
    @Param('documentId', new ParseUUIDPipe()) documentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.documentsService.archiveDocument(projectId, documentId, user);
  }
}
