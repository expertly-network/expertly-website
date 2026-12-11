import { ApiProperty } from '@nestjs/swagger';

// Member badges are a fixed catalogue (admin panel spec, 2026-11-30). The catalogue itself — labels,
// descriptions, icons, tones — is a runtime value, so it lives twice by design:
// apps/backend/src/members/badges.ts ↔ apps/frontend/lib/members/badges.ts. Keep them in step.
// `growxq_verified` is backed by member_profiles.is_verified; the rest by member_profiles.badges.
export type BadgeKey = 'growxq_verified' | 'founding_member' | 'top_contributor' | 'speaker' | 'mentor' | 'top_rated';
export type BadgeTone = 'accent' | 'gold' | 'blue' | 'neutral';
export type BadgeIcon = 'shield-check' | 'flag' | 'gem' | 'pen' | 'mic' | 'compass' | 'star';

const BADGE_KEY_VALUES = ['growxq_verified', 'founding_member', 'top_contributor', 'speaker', 'mentor', 'top_rated'];

/** A badge as shown on a profile or directory card. */
export class PublicBadge {
  @ApiProperty({ enum: BADGE_KEY_VALUES }) key!: BadgeKey;
  @ApiProperty() label!: string;
  @ApiProperty({ enum: ['shield-check', 'flag', 'gem', 'pen', 'mic', 'compass', 'star'] }) icon!: BadgeIcon;
  @ApiProperty({ enum: ['accent', 'gold', 'blue', 'neutral'] }) tone!: BadgeTone;
}
