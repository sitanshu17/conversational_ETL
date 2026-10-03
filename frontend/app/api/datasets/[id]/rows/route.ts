import { requireDataset } from '@/lib/server/db';
import { handle, json } from '@/lib/server/http';
import type { DatasetRowsResponse } from '@/types/dataset';

type Context = { params: Promise<{ id: string }> };

/** Upper bound on rows shipped to the browser for client-side sorting/filtering. */
const MAX_CLIENT_ROWS = 50_000;

export const GET = handle(async (request: Request, { params }: Context) => {
  const { id } = await params;
  const { rows } = requireDataset(id);
  const limitParam = Number(new URL(request.url).searchParams.get('limit'));
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, MAX_CLIENT_ROWS) : MAX_CLIENT_ROWS;

  return json<DatasetRowsResponse>({
    datasetId: id,
    rows: rows.slice(0, limit),
    total: rows.length,
    truncated: rows.length > limit,
  });
});
