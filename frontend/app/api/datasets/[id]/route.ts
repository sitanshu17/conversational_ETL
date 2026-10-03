import { deleteDataset, requireDataset } from '@/lib/server/db';
import { handle, json } from '@/lib/server/http';

type Context = { params: Promise<{ id: string }> };

export const GET = handle(async (_request: Request, { params }: Context) => {
  const { id } = await params;
  return json(requireDataset(id).meta);
});

export const DELETE = handle(async (_request: Request, { params }: Context) => {
  const { id } = await params;
  deleteDataset(id);
  return new Response(null, { status: 204 });
});
