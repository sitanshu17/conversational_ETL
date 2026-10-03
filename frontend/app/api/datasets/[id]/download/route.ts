import { requireDataset } from '@/lib/server/db';
import { handle } from '@/lib/server/http';
import { toDelimited } from '@/lib/server/parsing';

type Context = { params: Promise<{ id: string }> };

export const GET = handle(async (request: Request, { params }: Context) => {
  const { id } = await params;
  const { meta, rows } = requireDataset(id);
  const format = new URL(request.url).searchParams.get('format') === 'tsv' ? 'tsv' : 'csv';
  const body = toDelimited(
    meta.columns.map((column) => column.name),
    rows,
    format === 'tsv' ? '\t' : ',',
  );
  const fileName = `${meta.name}.${format}`;

  return new Response(body, {
    headers: {
      'Content-Type': format === 'tsv' ? 'text/tab-separated-values; charset=utf-8' : 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${fileName.replace(/"/g, '')}"`,
      'Cache-Control': 'no-store',
    },
  });
});
