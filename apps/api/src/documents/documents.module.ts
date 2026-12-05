import { Module } from '@nestjs/common';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import {
  LocalPrivateStorageService,
  STORAGE_PROVIDER,
} from './storage/private-storage.service';

@Module({
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    LocalPrivateStorageService,
    {
      provide: STORAGE_PROVIDER,
      useExisting: LocalPrivateStorageService,
    },
  ],
  exports: [DocumentsService],
})
export class DocumentsModule {}
