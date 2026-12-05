import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PriorityLevel, ProjectStatus } from '@prisma/client';

export class CreateProjectDto {
  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim().toUpperCase();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  code?: string;

  @IsString()
  @MinLength(2, { message: 'Project title must be at least 2 characters.' })
  @MaxLength(200)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  description?: string;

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
  @IsDateString({}, { message: 'Start date must be a valid ISO date.' })
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Due date must be a valid ISO date.' })
  dueDate?: string;
}
