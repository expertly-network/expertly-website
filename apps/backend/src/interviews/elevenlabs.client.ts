import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { conversationSchema, type ElevenLabsConversation } from './elevenlabs-conversation';
import { InterviewConfig } from './interview.config';

const TOKEN_URL = 'https://api.elevenlabs.io/v1/convai/conversation/token';
const AUDIO_URL = 'https://api.elevenlabs.io/v1/convai/conversations';

function unavailable(): ServiceUnavailableException {
  return new ServiceUnavailableException({
    code: 'INTERVIEW_PROVIDER_UNAVAILABLE',
    message: 'The interview service is unavailable right now. Please try again shortly.',
  });
}

@Injectable()
export class ElevenLabsClient {
  private readonly logger = new Logger(ElevenLabsClient.name);
  constructor(private readonly config: InterviewConfig) {}

  /** A WebRTC conversation token for the private interviewer agent (server-side only). */
  async conversationToken(): Promise<string> {
    const el = this.config.elevenLabs;
    if (!el) throw unavailable();
    try {
      const res = await fetch(`${TOKEN_URL}?agent_id=${encodeURIComponent(el.agentId)}`, {
        headers: { 'xi-api-key': el.apiKey },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        this.logger.error(`ElevenLabs token request failed: HTTP ${res.status}`);
        throw unavailable();
      }
      const body = (await res.json()) as { token?: unknown };
      if (typeof body.token !== 'string' || !body.token) throw unavailable();
      return body.token;
    } catch (error: unknown) {
      if (error instanceof ServiceUnavailableException) throw error;
      this.logger.error(`ElevenLabs token request error: ${error instanceof Error ? error.message : String(error)}`);
      throw unavailable();
    }
  }

  /**
   * One conversation's status, transcript and duration, or null when it can't be read right now.
   * Lets the backend close a call whose post-call webhook never arrived. Never throws.
   */
  async conversation(conversationId: string): Promise<ElevenLabsConversation | null> {
    const el = this.config.elevenLabs;
    if (!el) return null;
    try {
      const res = await fetch(`${AUDIO_URL}/${encodeURIComponent(conversationId)}`, {
        headers: { 'xi-api-key': el.apiKey },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        this.logger.warn(`ElevenLabs conversation ${conversationId} unavailable: HTTP ${res.status}`);
        return null;
      }
      const parsed = conversationSchema.safeParse(await res.json());
      if (!parsed.success) {
        this.logger.warn(`ElevenLabs conversation ${conversationId} has an unexpected shape.`);
        return null;
      }
      return parsed.data;
    } catch (error: unknown) {
      this.logger.warn(
        `ElevenLabs conversation request error: ${error instanceof Error ? error.message : String(error)}`
      );
      return null;
    }
  }

  /**
   * The recorded audio of one finished conversation, or null when it isn't available (yet). Used by
   * the extraction worker instead of the post-call audio webhook, whose base64 body is far larger
   * than the API's request limit.
   */
  async conversationAudio(conversationId: string): Promise<Buffer | null> {
    const el = this.config.elevenLabs;
    if (!el) return null;
    try {
      const res = await fetch(`${AUDIO_URL}/${encodeURIComponent(conversationId)}/audio`, {
        headers: { 'xi-api-key': el.apiKey },
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) {
        this.logger.warn(`ElevenLabs audio for ${conversationId} unavailable: HTTP ${res.status}`);
        return null;
      }
      return Buffer.from(await res.arrayBuffer());
    } catch (error: unknown) {
      this.logger.warn(`ElevenLabs audio request error: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  /**
   * Deletes a finished conversation (audio and transcript) at ElevenLabs once we hold what we keep
   * (spec §2: audio is deleted unless the member opted in). Best effort; never throws.
   */
  async deleteConversation(conversationId: string): Promise<boolean> {
    const el = this.config.elevenLabs;
    if (!el) return false;
    try {
      const res = await fetch(`${AUDIO_URL}/${encodeURIComponent(conversationId)}`, {
        method: 'DELETE',
        headers: { 'xi-api-key': el.apiKey },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) this.logger.warn(`ElevenLabs delete for ${conversationId} failed: HTTP ${res.status}`);
      return res.ok;
    } catch (error: unknown) {
      this.logger.warn(`ElevenLabs delete error: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }
}
