import { createUIMessageStreamResponse } from 'ai';
import { z } from 'zod';
import { createAgentStream } from '@/lib/server/agent';
import { handle } from '@/lib/server/http';
import type { ChatRequestBody } from '@/types/chat';

export const maxDuration = 60;

const bodySchema = z.object({
  id: z.string().min(1),
  trigger: z.enum(['submit-message', 'regenerate-message']),
  message: z.object({
    id: z.string(),
    role: z.literal('user'),
    parts: z.array(z.looseObject({ type: z.string() })).min(1),
    metadata: z.looseObject({}).optional(),
  }),
  datasetId: z.string().nullable(),
  modelId: z.enum(['refinery-pro', 'refinery-fast', 'refinery-sql']),
});

export const POST = handle(async (request: Request) => {
  const body = bodySchema.parse(await request.json()) as ChatRequestBody;
  const stream = createAgentStream(body, request.signal);
  return createUIMessageStreamResponse({ stream });
});
