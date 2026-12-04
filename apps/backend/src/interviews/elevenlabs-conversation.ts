import { z } from 'zod';
import type { TranscriptTurn } from './brain/types';

// One ElevenLabs conversation: the `data` of a post_call_transcription webhook and the body of
// GET /v1/convai/conversations/:id are the same object. Only what we use is validated.
export const conversationSchema = z.object({
  conversation_id: z.string(),
  status: z.string().optional(),
  transcript: z
    .array(
      z.object({
        role: z.string(),
        message: z.string().nullable().optional(),
        time_in_call_secs: z.number().nullable().optional(),
      })
    )
    .nullable()
    .optional(),
  metadata: z.object({ call_duration_secs: z.number().nonnegative().nullable().optional() }).passthrough(),
  conversation_initiation_client_data: z
    .object({ dynamic_variables: z.record(z.string(), z.unknown()).nullable().optional() })
    .passthrough()
    .nullable()
    .optional(),
});
export type ElevenLabsConversation = z.infer<typeof conversationSchema>;

/** ElevenLabs statuses after which the conversation will not change again. */
export function isFinished(conversation: ElevenLabsConversation): boolean {
  return conversation.status === 'done' || conversation.status === 'failed';
}

export interface CallResult {
  conversationId: string;
  transcript: TranscriptTurn[];
  durationSeconds: number;
}

export function toCallResult(conversation: ElevenLabsConversation): CallResult {
  return {
    conversationId: conversation.conversation_id,
    transcript: (conversation.transcript ?? [])
      .filter((t) => (t.role === 'agent' || t.role === 'user') && (t.message ?? '').trim())
      .map((t) => ({
        role: t.role as 'agent' | 'user',
        message: (t.message ?? '').trim(),
        timeInCallSecs: t.time_in_call_secs ?? null,
      })),
    durationSeconds: Math.round(conversation.metadata.call_duration_secs ?? 0),
  };
}

/** The session token we passed as a dynamic variable at session start, if present. */
export function sessionTokenOf(conversation: ElevenLabsConversation): string | null {
  const token = conversation.conversation_initiation_client_data?.dynamic_variables?.session_token;
  return typeof token === 'string' && token ? token : null;
}
