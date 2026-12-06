import { Injectable } from '@nestjs/common';
import type { Json } from '../supabase/database.types';
import { parseStateV2 } from './brain/types';
import type { CallResult } from './elevenlabs-conversation';
import { InterviewConfig } from './interview.config';
import { InterviewsRepository, type ConnectionRow, type InterviewRow } from './interviews.repository';

const MIN_REMAINING_FOR_RECONNECT = 180;

export interface OpenCall {
  connection: ConnectionRow;
  interview: InterviewRow;
}

/**
 * Closes one call (connection) and moves its interview on. The single place this happens, whatever
 * noticed the call ended: the post-call webhook, a status check when the member reopens the page,
 * or the worker's sweep of calls still open after they should have ended.
 */
@Injectable()
export class InterviewCallEnd {
  constructor(
    private readonly repo: InterviewsRepository,
    private readonly config: InterviewConfig
  ) {}

  /** The call's transcript is in: store it and count its duration. Idempotent per connection. */
  async record({ connection, interview }: OpenCall, result: CallResult): Promise<void> {
    if (connection.transcriptReceivedAt) return; // duplicate delivery
    const now = new Date();
    await this.repo.updateConnection(connection.id, {
      elevenlabsConversationId: result.conversationId,
      transcript: result.transcript as unknown as Json,
      durationSeconds: result.durationSeconds,
      endedAt: now.toISOString(),
      transcriptReceivedAt: now.toISOString(),
    });
    // A connection the sweep already closed was charged then; count only the difference now.
    const charged = connection.endedAt ? (connection.durationSeconds ?? 0) : 0;
    await this.advance(interview, result.durationSeconds - charged, now, connection);
  }

  /**
   * The call ended but no transcript can be had (it never connected, or ElevenLabs never reported
   * it). `chargeSeconds` is counted as used: 0 for a call that never connected, the whole
   * remaining budget for one that ran unheard, so a lost webhook never hands out free time.
   */
  async closeUnheard({ connection, interview }: OpenCall, chargeSeconds: number): Promise<void> {
    if (connection.endedAt) return;
    const now = new Date();
    await this.repo.updateConnection(connection.id, {
      endedAt: now.toISOString(),
      durationSeconds: Math.max(0, Math.round(chargeSeconds)),
    });
    await this.advance(interview, chargeSeconds, now, connection);
  }

  private async advance(
    interview: InterviewRow,
    addSeconds: number,
    now: Date,
    connection: ConnectionRow
  ): Promise<void> {
    if (!['ready', 'in_progress', 'interrupted', 'processing'].includes(interview.status)) return;
    // Nothing happened yet: no time used, no turn ever reached us (the voice provider refused the
    // call, or it never connected). The member simply hasn't started: back to ready, no reconnect
    // window, and the page offers a fresh start instead of "your call was interrupted".
    if (
      interview.status !== 'processing' &&
      interview.elapsedSeconds === 0 &&
      addSeconds <= 0 &&
      !connection.firstTurnAt
    ) {
      await this.repo.updateInterview(interview.id, { status: 'ready', reconnectUntil: null });
      return;
    }
    const elapsedSeconds = Math.min(this.config.maxSeconds, interview.elapsedSeconds + Math.max(0, addSeconds));
    const finished =
      interview.status === 'processing' ||
      parseStateV2(interview.state).wrapUpDone ||
      this.config.maxSeconds - elapsedSeconds < MIN_REMAINING_FOR_RECONNECT;
    await this.repo.updateInterview(
      interview.id,
      finished
        ? {
            status: 'processing',
            elapsedSeconds,
            endedAt: interview.endedAt ?? now.toISOString(),
            reconnectUntil: null,
          }
        : {
            status: 'interrupted',
            elapsedSeconds,
            reconnectUntil: new Date(now.getTime() + this.config.reconnectHours * 3600_000).toISOString(),
          }
    );
  }
}
