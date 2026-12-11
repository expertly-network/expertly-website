import {
  IsString,
  IsNotEmpty,
  MaxLength,
  Matches,
  IsIn,
  IsInt,
  Min,
  IsBoolean,
  IsArray,
  ArrayUnique,
  ArrayMaxSize,
  IsUUID,
  ValidateIf,
} from 'class-validator';
import { type CollectionKind, type ResourceAudience } from '@shared/resource';

export class UpdateCollectionDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['learning_playlist', 'perk_stack', 'template_kit', 'perk_category'])
  kind?: CollectionKind;
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  @Matches(/\S/)
  title?: string;
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(10000)
  description?: string;
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(3)
  @IsIn(['tax', 'legal', 'audit'], { each: true })
  audiences?: ResourceAudience[];
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  // Categories (kind perk_category) can hold hundreds of products; stacks/playlists/kits stay small by curation.
  @ArrayMaxSize(1000)
  @IsUUID('all', { each: true })
  itemIds?: string[];
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(2048)
  @Matches(/^(https:\/\/|(?:perks|learnings)\/)[^\s?#]+$/)
  coverImageUrl?: string | null;
  @ValidateIf((_, value) => value !== undefined)
  @IsInt()
  @Min(0)
  sortOrder?: number;
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}
