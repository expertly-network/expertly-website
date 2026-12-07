// elevenlabs.client.spec.ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ServiceUnavailableException } from '@nestjs/common';
import { ElevenLabsClient } from '../../src/interviews/elevenlabs.client';
import type { InterviewConfig } from '../../src/interviews/interview.config';

const config = {
  elevenLabs: { apiKey: 'xi', agentId: 'agent_1', webhookSecret: 'w', llmSecret: 'l' },
} as unknown as InterviewConfig;

afterEach(() => vi.unstubAllGlobals());

describe('ElevenLabsClient.conversationToken', () => {
  it('calls the token endpoint with the agent id and api key', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ token: 'tok' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(new ElevenLabsClient(config).conversationToken()).resolves.toBe('tok');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=agent_1');
    expect((init.headers as Record<string, string>)['xi-api-key']).toBe('xi');
  });
  it('maps a failure to INTERVIEW_PROVIDER_UNAVAILABLE', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 500 })));
    await expect(new ElevenLabsClient(config).conversationToken()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});

describe('ElevenLabsClient.conversationAudio', () => {
  it('downloads the conversation audio', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const audio = await new ElevenLabsClient(config).conversationAudio('conv_1');
    expect(audio?.length).toBe(3);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.elevenlabs.io/v1/convai/conversations/conv_1/audio');
  });
  it('returns null when the audio is not available', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 404 })));
    await expect(new ElevenLabsClient(config).conversationAudio('conv_1')).resolves.toBeNull();
  });
});

describe('ElevenLabsClient.deleteConversation', () => {
  it('sends DELETE and reports success', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(new ElevenLabsClient(config).deleteConversation('conv_1')).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.elevenlabs.io/v1/convai/conversations/conv_1',
      expect.objectContaining({ method: 'DELETE' })
    );
  });
  it('never throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
    await expect(new ElevenLabsClient(config).deleteConversation('c')).resolves.toBe(false);
  });
});

describe('ElevenLabsClient.conversation', () => {
  it('reads one conversation and parses its status, transcript and duration', async () => {
    const body = {
      conversation_id: 'conv_1',
      status: 'done',
      transcript: [{ role: 'user', message: 'Hello', time_in_call_secs: 2 }],
      metadata: { call_duration_secs: 42, start_time_unix_secs: 1 },
      conversation_initiation_client_data: { dynamic_variables: { session_token: 'tok' } },
    };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const out = await new ElevenLabsClient(config).conversation('conv_1');
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.elevenlabs.io/v1/convai/conversations/conv_1');
    expect(out).toMatchObject({ status: 'done', metadata: { call_duration_secs: 42 } });
  });
  it('returns null on an error or an unexpected shape', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 404 })));
    await expect(new ElevenLabsClient(config).conversation('conv_1')).resolves.toBeNull();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ hello: 1 }), { status: 200 })));
    await expect(new ElevenLabsClient(config).conversation('conv_1')).resolves.toBeNull();
  });
});
