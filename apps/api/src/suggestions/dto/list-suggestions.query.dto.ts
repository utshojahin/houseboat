import { IsEnum, IsOptional } from 'class-validator';
import { AIReviewStatus } from '@prisma/client';

export class ListSuggestionsQueryDto {
  @IsOptional()
  @IsEnum(AIReviewStatus)
  status?: AIReviewStatus;
}
