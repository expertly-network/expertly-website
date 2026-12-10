import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class UpdateServiceDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsBoolean()
  isCustom?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(32767)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  /** Move to this category. */
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  /** Only with categoryId: switch everyone to this service first, then move ("members stay"). */
  @IsOptional()
  @IsUUID()
  reassignToServiceId?: string;
}
