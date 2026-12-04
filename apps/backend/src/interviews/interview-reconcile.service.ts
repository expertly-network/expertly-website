import { Injectable, Logger } from '@nestjs/common';
import { ElevenLabsClient } from './elevenlabs.client';
import { isFinished, toCallResult } from './elevenlabs-conversation';
import { InterviewCallEnd, type OpenCall } from './interview-call-end.service';
import { InterviewsRepository } from './interviews.repository';

// A connection with no first turn after this long never reached ElevenLabs (mic blocked, network
// failure, tab closed while connecting): close it without charging time.
export const CONNECT_GRACE_MS = 2 * 60_000;
// After the session token has expired, how long to keep waiting for ElevenLabs to report a call
// it says is still processing before closing it unheard.
const FINISH_WAIT_MS = 2 * 3600_000;
const SWEEP_BATCH = 20;
// Added to a session token's lifetime beyond the time left at start (start() issues it).
export const TOKEN_GRACE_SECONDS = 5 * 60;

export type ReconcileOutcome = 'open' | 'closed';

/**
 * Settles a connection the database still shows as open. The post-call webhook is the fast path;
 * this is the fallback, so a lost webhook can neither lock the member out ("already running in
 * another window") nor leave the interview unscored, nor give back time that was used.
 */
@Injectable()
export class InterviewReconcile {
  private readonly logger = new Logger(InterviewReconcile.name);
  constructor(
    private readonly repo: InterviewsRepository,
    private readonly elevenLabs: ElevenLabsClient,
    private readonly callEnd: InterviewCallEnd
  ) {}

  async reconcile(call: OpenCall, nowMs = Date.now()): Promise<ReconcileOutcome> {
    const { connection } = call;
    if (connection.endedAt) return 'closed';
    const startedMs = Date.parse(connection.startedAt);
    const expiresMs = Date.parse(connection.sessionTokenExpiresAt);

    if (connection.elevenlabsConversationId) {
      const conversation = await this.elevenLabs.conversation(connection.elevenlabsConversationId);
      if (conversation && isFinished(conversation)) {
        await this.callEnd.record(call, toCallResult(conversation));
        return 'closed';
      }
      if (nowMs > expiresMs + FINISH_WAIT_MS) {
        this.logger.warn(`Connection ${connection.id}: no finished conversation from ElevenLabs; closed unheard.`);
        await this.callEnd.closeUnheard(call, this.budgetOf(call));
        return 'closed';
      }
      return 'open';
    }

    if (!connection.firstTurnAt && nowMs - startedMs > CONNECT_GRACE_MS) {
      await this.callEnd.closeUnheard(call, 0);
      return 'closed';
    }
    if (connection.firstTurnAt && nowMs > expiresMs) {
      // The call ran but nobody told us its id and no webhook came: count the time as used.
      this.logger.warn(`Connection ${connection.id}: call ran with no conversation id or webhook; closed unheard.`);
      await this.callEnd.closeUnheard(call, this.budgetOf(call));
      return 'closed';
    }
    return 'open';
  }

  /** Worker: settle connections that should have ended by now. Never throws. */
  async sweep(shouldStop: () => boolean, nowMs = Date.now()): Promise<void> {
    let open: OpenCall[];
    try {
      open = await this.repo.listOpenConnections(new Date(nowMs - CONNECT_GRACE_MS).toISOString(), SWEEP_BATCH);
    } catch (error: unknown) {
      this.logger.warn(`Open-connection sweep failed: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    for (const call of open) {
      if (shouldStop()) return;
      try {
        await this.reconcile(call, nowMs);
      } catch (error: unknown) {
        this.logger.warn(
          `Reconcile failed for connection ${call.connection.id}: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }
  }

  // The token was issued for the time left at start (+ a grace period), so its lifetime minus that
  // grace is what the connection could have used.
  private budgetOf({ connection }: OpenCall): number {
    const lifetime = (Date.parse(connection.sessionTokenExpiresAt) - Date.parse(connection.startedAt)) / 1000;
    return Math.max(0, lifetime - TOKEN_GRACE_SECONDS);
  }
}
