import { describe, expect, it, vi, type Mock } from 'vitest';
import { InterviewReconcile, TOKEN_GRACE_SECONDS } from '../../src/interviews/interview-reconcile.service';
import { InterviewCallEnd } from '../../src/interviews/interview-call-end.service';
import { emptyStateV2 } from '../../src/interviews/brain/types';
import type { ConnectionRow, InterviewRow, InterviewsRepository } from '../../src/interviews/interviews.repository';
import type { ElevenLabsClient } from '../../src/interviews/elevenlabs.client';
import type { InterviewConfig } from '../../src/interviews/interview.config';

const NOW = Date.parse('2026-12-04T12:00:00Z');
const config = { maxSeconds: 1020, reconnectHours: 24 } as InterviewConfig;
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const ahead = (ms: number) => new Date(NOW + ms).toISOString();

function connection(o: Partial<ConnectionRow> = {}): ConnectionRow {
  return {
    id: 'c1',
    interviewId: 'i1',
    sessionTokenExpiresAt: ahead(10 * 60_000),
    elevenlabsConversationId: null,
    startedAt: ago(5 * 60_000),
    endedAt: null,
    durationSeconds: null,
    transcript: null,
    audioPath: null,
    transcriptReceivedAt: null,
    audioReceivedAt: null,
    firstTurnAt: null,
    ...o,
  };
}

function interview(o: Partial<InterviewRow> = {}): InterviewRow {
  return {
    id: 'i1',
    memberId: 'm1',
    status: 'in_progress',
    elapsedSeconds: 0,
    endedAt: null,
    reconnectUntil: null,
    state: emptyStateV2(),
    ...o,
  } as InterviewRow;
}

function setup(conversation: unknown = null) {
  const repo = {
    updateConnection: vi.fn().mockResolvedValue(undefined),
    updateInterview: vi.fn().mockResolvedValue(undefined),
    listOpenConnections: vi.fn().mockResolvedValue([]),
  } as unknown as { [K in keyof InterviewsRepository]: Mock };
  const el = { conversation: vi.fn().mockResolvedValue(conversation) };
  const callEnd = new InterviewCallEnd(repo as unknown as InterviewsRepository, config);
  const service = new InterviewReconcile(
    repo as unknown as InterviewsRepository,
    el as unknown as ElevenLabsClient,
    callEnd
  );
  return { service, repo, el };
}

const finished = (duration: number) => ({
  conversation_id: 'conv_1',
  status: 'done',
  transcript: [
    { role: 'agent', message: 'Hi', time_in_call_secs: 0 },
    { role: 'user', message: 'Hello', time_in_call_secs: 2 },
  ],
  metadata: { call_duration_secs: duration },
});

describe('InterviewReconcile.reconcile', () => {
  it('stores the transcript when ElevenLabs reports the conversation finished', async () => {
    const { service, repo } = setup(finished(300));
    const out = await service.reconcile(
      { connection: connection({ elevenlabsConversationId: 'conv_1' }), interview: interview() },
      NOW
    );
    expect(out).toBe('closed');
    expect(repo.updateConnection.mock.calls[0][1]).toMatchObject({ durationSeconds: 300 });
    expect((repo.updateConnection.mock.calls[0][1] as { transcript: unknown[] }).transcript).toHaveLength(2);
    expect(repo.updateInterview.mock.calls[0][1]).toMatchObject({ status: 'interrupted', elapsedSeconds: 300 });
  });
  it('keeps a call ElevenLabs says is still running open (a real second tab)', async () => {
    const { service, repo } = setup({ ...finished(0), status: 'in-progress' });
    const out = await service.reconcile(
      { connection: connection({ elevenlabsConversationId: 'conv_1' }), interview: interview() },
      NOW
    );
    expect(out).toBe('open');
    expect(repo.updateConnection).not.toHaveBeenCalled();
  });
  it('closes a connection that never reached ElevenLabs, and the member can simply start again', async () => {
    const { service, repo, el } = setup();
    const out = await service.reconcile({ connection: connection(), interview: interview() }, NOW);
    expect(out).toBe('closed');
    expect(el.conversation).not.toHaveBeenCalled();
    expect(repo.updateConnection.mock.calls[0][1]).toMatchObject({ durationSeconds: 0 });
    expect(repo.updateInterview.mock.calls[0][1]).toEqual({ status: 'ready', reconnectUntil: null });
  });
  it('treats a call ElevenLabs refused (failed, 0 seconds, no turn) as never started', async () => {
    const { service, repo } = setup({ ...finished(0), status: 'failed', transcript: [] });
    const out = await service.reconcile(
      { connection: connection({ elevenlabsConversationId: 'conv_1' }), interview: interview() },
      NOW
    );
    expect(out).toBe('closed');
    expect(repo.updateInterview.mock.calls[0][1]).toEqual({ status: 'ready', reconnectUntil: null });
  });
  it('keeps a reconnect window when a zero-second call follows real interview time', async () => {
    const { service, repo } = setup({ ...finished(0), status: 'failed', transcript: [] });
    await service.reconcile(
      {
        connection: connection({ elevenlabsConversationId: 'conv_1' }),
        interview: interview({ status: 'in_progress', elapsedSeconds: 240 }),
      },
      NOW
    );
    expect(repo.updateInterview.mock.calls[0][1]).toMatchObject({ status: 'interrupted', elapsedSeconds: 240 });
  });
  it('leaves a just-started connection alone while it connects', async () => {
    const { service, repo } = setup();
    const out = await service.reconcile(
      { connection: connection({ startedAt: ago(30_000) }), interview: interview() },
      NOW
    );
    expect(out).toBe('open');
    expect(repo.updateConnection).not.toHaveBeenCalled();
  });
  it('charges the whole budget for a call that ran with no id and no webhook', async () => {
    const { service, repo } = setup();
    const startedAt = ago(30 * 60_000);
    const sessionTokenExpiresAt = new Date(Date.parse(startedAt) + (600 + TOKEN_GRACE_SECONDS) * 1000).toISOString();
    const out = await service.reconcile(
      {
        connection: connection({ startedAt, sessionTokenExpiresAt, firstTurnAt: ago(29 * 60_000) }),
        interview: interview({ elapsedSeconds: 420 }),
      },
      NOW
    );
    expect(out).toBe('closed');
    expect(repo.updateConnection.mock.calls[0][1]).toMatchObject({ durationSeconds: 600 });
    expect(repo.updateInterview.mock.calls[0][1]).toMatchObject({ status: 'processing', elapsedSeconds: 1020 });
  });
  it('keeps waiting for a call that ran with no id while its token is valid', async () => {
    const { service, repo } = setup();
    const out = await service.reconcile(
      { connection: connection({ firstTurnAt: ago(4 * 60_000) }), interview: interview() },
      NOW
    );
    expect(out).toBe('open');
    expect(repo.updateConnection).not.toHaveBeenCalled();
  });
});

describe('InterviewCallEnd', () => {
  it('counts only the difference when a late webhook lands on a connection closed unheard', async () => {
    const { repo } = setup();
    const callEnd = new InterviewCallEnd(repo as unknown as InterviewsRepository, config);
    await callEnd.record(
      {
        connection: connection({ endedAt: ago(60_000), durationSeconds: 100 }),
        interview: interview({ status: 'interrupted', elapsedSeconds: 100 }),
      },
      { conversationId: 'conv_1', transcript: [], durationSeconds: 250 }
    );
    expect(repo.updateInterview.mock.calls[0][1]).toMatchObject({ elapsedSeconds: 250 });
  });
  it('does nothing for a completed interview', async () => {
    const { repo } = setup();
    const callEnd = new InterviewCallEnd(repo as unknown as InterviewsRepository, config);
    await callEnd.closeUnheard({ connection: connection(), interview: interview({ status: 'completed' }) }, 0);
    expect(repo.updateInterview).not.toHaveBeenCalled();
  });
});

describe('InterviewReconcile.sweep', () => {
  it('settles each open connection and survives one failing', async () => {
    const { service, repo } = setup();
    repo.listOpenConnections.mockResolvedValue([
      { connection: connection({ id: 'bad' }), interview: interview() },
      { connection: connection({ id: 'c2' }), interview: interview() },
    ]);
    repo.updateConnection.mockRejectedValueOnce(new Error('db down'));
    await service.sweep(() => false, NOW);
    expect(repo.updateConnection).toHaveBeenCalledTimes(2);
  });
});
