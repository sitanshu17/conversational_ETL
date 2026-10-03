import 'server-only';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type { CellValue, DatasetFormat, DatasetRow } from '@/types/dataset';

export class UploadError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
  }
}

export interface ParsedTable {
  format: DatasetFormat;
  columns: string[];
  rows: DatasetRow[];
  delimiter?: string;
  sheetName?: string;
}

export const MAX_ROWS = 200_000;

export function detectFormat(fileName: string): DatasetFormat {
  const extension = fileName.toLowerCase().split('.').pop();
  if (extension === 'csv' || extension === 'tsv' || extension === 'xlsx' || extension === 'xls') return extension;
  throw new UploadError('Unsupported file type. Upload a CSV, TSV, or Excel (.xlsx, .xls) file.', 415);
}

/** Make header names unique and non-empty, preserving the original text where possible. */
function normalizeHeaders(headers: unknown[]): string[] {
  const seen = new Map<string, number>();
  return headers.map((header, index) => {
    const base = String(header ?? '').trim() || `column_${index + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
}

function coerceCell(value: unknown): CellValue {
  if (value === undefined || value === null) return null;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value);
  return text === '' ? null : text;
}

function parseDelimited(text: string, format: 'csv' | 'tsv'): ParsedTable {
  const result = Papa.parse<string[]>(text.replace(/^﻿/, ''), {
    delimiter: format === 'tsv' ? '\t' : '',
    skipEmptyLines: 'greedy',
  });
  if (result.errors.length > 0 && result.data.length === 0) {
    throw new UploadError(`Could not parse file: ${result.errors[0].message}`);
  }
  const [headerRow, ...body] = result.data;
  if (!headerRow || headerRow.length === 0) throw new UploadError('The file is empty.');
  if (body.length > MAX_ROWS) throw new UploadError(`Files are limited to ${MAX_ROWS.toLocaleString()} rows in this workspace.`, 413);

  const columns = normalizeHeaders(headerRow);
  const rows = body.map((cells) => {
    const row: DatasetRow = {};
    columns.forEach((column, index) => {
      row[column] = coerceCell(cells[index]);
    });
    return row;
  });
  return { format, columns, rows, delimiter: result.meta.delimiter };
}

function parseWorkbook(buffer: ArrayBuffer, format: 'xlsx' | 'xls'): ParsedTable {
  const workbook = XLSX.read(new Uint8Array(buffer), { type: 'array', cellDates: true, dense: true });
  const sheetName = workbook.SheetNames.find((name) => {
    const sheet = workbook.Sheets[name];
    return sheet && sheet['!ref'];
  });
  if (!sheetName) throw new UploadError('The workbook has no sheets with data.');

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
    header: 1,
    raw: true,
    defval: null,
    blankrows: false,
  });
  const [headerRow, ...body] = matrix;
  if (!headerRow || headerRow.length === 0) throw new UploadError('The first sheet is empty.');
  if (body.length > MAX_ROWS) throw new UploadError(`Files are limited to ${MAX_ROWS.toLocaleString()} rows in this workspace.`, 413);

  const columns = normalizeHeaders(headerRow);
  const rows = body.map((cells) => {
    const row: DatasetRow = {};
    columns.forEach((column, index) => {
      row[column] = coerceCell(cells[index]);
    });
    return row;
  });
  return { format, columns, rows, sheetName };
}

export async function parseUpload(file: File): Promise<ParsedTable> {
  const format = detectFormat(file.name);
  if (format === 'csv' || format === 'tsv') {
    return parseDelimited(await file.text(), format);
  }
  return parseWorkbook(await file.arrayBuffer(), format);
}

export function toDelimited(columns: string[], rows: DatasetRow[], delimiter = ',') {
  return Papa.unparse({ fields: columns, data: rows.map((row) => columns.map((column) => row[column] ?? '')) }, { delimiter });
}
