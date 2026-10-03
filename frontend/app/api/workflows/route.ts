import { z } from 'zod';
import { handle, json } from '@/lib/server/http';
import { createRun, getPlan, listRuns } from '@/lib/server/workflows';

export const GET = handle(() => json(listRuns()));

const bodySchema = z.object({ planId: z.string().min(1) });

export const POST = handle(async (request: Request) => {
  const { planId } = bodySchema.parse(await request.json());
  return json(createRun(getPlan(planId)), { status: 201 });
});
