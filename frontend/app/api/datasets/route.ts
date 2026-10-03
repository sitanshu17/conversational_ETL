import { MAX_UPLOAD_BYTES } from '@/lib/config';
import { insertDataset, listDatasets } from '@/lib/server/db';
import { handle, json } from '@/lib/server/http';
import { parseUpload, UploadError } from '@/lib/server/parsing';

export const GET = handle(() => json(listDatasets()));

export const POST = handle(async (request: Request) => {
  const form = await request.formData();
  const file = form.get('file');
  if (!(file instanceof File)) throw new UploadError('Attach a file in the "file" field.');
  if (file.size === 0) throw new UploadError('The file is empty.');
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError('Files are limited to 50 MB in this workspace.', 413);

  const table = await parseUpload(file);
  const stored = insertDataset({
    name: file.name.replace(/\.[^.]+$/, ''),
    fileName: file.name,
    format: table.format,
    source: 'upload',
    columns: table.columns,
    rows: table.rows,
    sizeBytes: file.size,
    sheetName: table.sheetName,
    delimiter: table.delimiter,
  });
  return json(stored.meta, { status: 201 });
});
