import { IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import type { ReportInterviewConnectionRequest } from '@shared/interview';

export class ReportConnectionDto implements ReportInterviewConnectionRequest {
  @IsUUID()
  connectionId!: string;

  // ElevenLabs conversation ids are short opaque tokens ("conv_…").
  @IsString()
  @MaxLength(100)
  @Matches(/^[A-Za-z0-9_-]+$/)
  conversationId!: string;
}
