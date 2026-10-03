import { z } from 'zod';
import { db, NotFoundError, requireDataset } from '@/lib/server/db';
import { handle, json } from '@/lib/server/http';
import { executeQuery } from '@/lib/server/sql';

const bodySchema = z.object({ queryId: z.string().min(1) });

export const POST = handle(async (request: Request) => {
  const { queryId } = bodySchema.parse(await request.json());
  const query = db().queries.get(queryId);
  if (!query) throw new NotFoundError('This query has expired. Ask me to generate it again.');
  const { rows } = requireDataset(query.datasetId);
  return json(executeQuery(query, rows));
});
