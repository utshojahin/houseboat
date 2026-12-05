import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PriorityLevel } from '@prisma/client';

/**
 * Manager-editable milestone supplied on approval. When the reviewer omits the
 * `milestones` array entirely, the AI proposal is used unchanged.
 */
export class ApproveSuggestionMilestoneDto {
  @IsString()
  @MinLength(2, { message: 'Milestone title must be at least 2 characters.' })
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Milestone due date must be a valid ISO date.' })
  dueDate?: string;
}

/** Manager-editable draft task supplied on approval. */
export class ApproveSuggestionTaskDto {
  @IsString()
  @MinLength(2, { message: 'Task title must be at least 2 characters.' })
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsEnum(PriorityLevel)
  priority?: PriorityLevel;

  @IsOptional()
  @IsDateString({}, { message: 'Task due date must be a valid ISO date.' })
  dueDate?: string;

  @IsOptional()
  @IsUUID()
  assigneeId?: string;
}

/**
 * Explicit, authorized approval of an AI suggestion. Optional overrides let a
 * manager edit the proposal before it is committed to business records; any
 * omitted field falls back to the validated AI proposal.
 */
export class ApproveSuggestionDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Project title must be at least 2 characters.' })
  @MaxLength(200)
  projectTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  projectDescription?: string;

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

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ApproveSuggestionMilestoneDto)
  milestones?: ApproveSuggestionMilestoneDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => ApproveSuggestionTaskDto)
  tasks?: ApproveSuggestionTaskDto[];
}
