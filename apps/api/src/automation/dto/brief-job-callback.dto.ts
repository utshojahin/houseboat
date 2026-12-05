import {
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { AIJobStatus } from '@prisma/client';

export class BriefJobCallbackDto {
  @IsUUID()
  jobId!: string;

  @IsEnum(AIJobStatus)
  status!: AIJobStatus;

  @IsOptional()
  @IsObject()
  extractedData?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  errorMessage?: string;
}
