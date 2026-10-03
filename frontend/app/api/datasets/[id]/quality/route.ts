import { getQualityReport } from '@/lib/server/db';
import { handle, json } from '@/lib/server/http';

type Context = { params: Promise<{ id: string }> };

export const GET = handle(async (_request: Request, { params }: Context) => {
  const { id } = await params;
  return json(getQualityReport(id));
});
