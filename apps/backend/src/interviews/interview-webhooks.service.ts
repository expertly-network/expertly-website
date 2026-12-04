import { Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import { conversationSchema, sessionTokenOf, toCallResult } from './elevenlabs-conversation';
import { InterviewCallEnd } from './interview-call-end.service';
import { InterviewsRepository } from './interviews.repository';
import { hashSessionToken } from './session-token';

const transcriptionSchema = z.object({ type: z.literal('post_call_transcription'), data: conversationSchema });

@Injectable()
export class InterviewWebhooksService {
  private readonly logger = new Logger(InterviewWebhooksService.name);
  constructor(
    private readonly repo: InterviewsRepository,
    private readonly callEnd: InterviewCallEnd
  ) {}

  async handle(event: unknown): Promise<void> {
    const type = (event as { type?: unknown } | null)?.type;
    if (type === 'post_call_transcription') return this.transcription(event);
    // Audio is not taken from webhooks (a 30-minute call is ~10–20 MB of base64, far over the API's
    // body limit); the extraction worker downloads it from ElevenLabs instead.
    if (type === 'call_initiation_failure') {
      this.logger.warn(
        `ElevenLabs call initiation failure: ${JSON.stringify((event as { data?: unknown }).data ?? {}).slice(0, 500)}`
      );
    }
  }

  private async transcription(event: unknown): Promise<void> {
    const parsed = transcriptionSchema.safeParse(event);
    if (!parsed.success) {
      this.logger.warn('Unparseable transcription webhook ignored.');
      return;
    }
    const { data } = parsed.data;
    const token = sessionTokenOf(data);
    if (!token) {
      this.logger.warn(`Transcription ${data.conversation_id} has no session_token; ignored.`);
      return;
    }
    const found = await this.repo.findByTokenHash(hashSessionToken(token));
    if (!found) {
      this.logger.warn(`Transcription ${data.conversation_id} matches no connection; ignored.`);
      return;
    }
    await this.callEnd.record(found, toCallResult(data));
  }
}
