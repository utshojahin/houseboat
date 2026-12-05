import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PriorityLevel, ProjectStatus } from '@prisma/client';

export class UpdateProjectDto {
  @IsOptional()
  @ValidateIf((_obj, value) => value !== null)
  @IsString()
  @MaxLength(32)
  @Transform(({ value }) => {
    if (value === null) return null;
    if (typeof value !== 'string') return value;
    const trimmed = value.trim().toUpperCase();
    return trimmed.length > 0 ? trimmed : null;
  })
  code?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Project title must be at least 2 characters.' })
  @MaxLength(200)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  title?: string;

  @IsOptional()
  @ValidateIf((_obj, value) => value !== null)
  @IsString()
  @MaxLength(4000)
  @Transform(({ value }) => {
    if (value === null) return null;
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  description?: string | null;

  @IsOptional()
  @IsEnum(ProjectStatus)
  status?: ProjectStatus;

  @IsOptional()
  @IsEnum(PriorityLevel)
  priority?: PriorityLevel;

  @IsOptional()
  @IsUUID()
  ownerId?: string;

  @IsOptional()
  @ValidateIf((_obj, value) => value !== null)
  @IsDateString({}, { message: 'Start date must be a valid ISO date.' })
  startDate?: string | null;

  @IsOptional()
  @ValidateIf((_obj, value) => value !== null)
  @IsDateString({}, { message: 'Due date must be a valid ISO date.' })
  dueDate?: string | null;
}
