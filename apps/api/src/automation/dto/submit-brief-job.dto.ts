import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class SubmitBriefJobDto {
  @IsString()
  @MinLength(2, { message: 'Source name must be at least 2 characters.' })
  @MaxLength(255)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  sourceName!: string;

  @IsString()
  @MinLength(20, { message: 'Brief text must be at least 20 characters.' })
  @MaxLength(25000)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  briefText!: string;

  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  idempotencyKey?: string;
}
