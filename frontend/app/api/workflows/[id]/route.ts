import { handle, json } from '@/lib/server/http';
import { getRun } from '@/lib/server/workflows';

type Context = { params: Promise<{ id: string }> };

export const GET = handle(async (_request: Request, { params }: Context) => {
  const { id } = await params;
  return json(getRun(id), { headers: { 'Cache-Control': 'no-store' } });
});
