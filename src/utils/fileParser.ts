import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { promises as fs } from 'fs';
import path from 'path';
import { AppError, ErrorCodes } from './errors';
import { normalizeColumnName, inferColumnType, convertToPostgresType } from './helpers';

export interface ParsedData {
  headers: string[];
  rows: Record<string, any>[];
  schema: Array<{ columnName: string; postgresType: string; displayName: string }>;
}

export interface FileInfo {
  originalName: string;
  mimeType: string;
  buffer?: Buffer;
  filePath?: string;
}

// Parse CSV file
const parseCSV = (buffer: Buffer): Promise<ParsedData> => {
  return new Promise((resolve, reject) => {
    Papa.parse(buffer.toString('utf-8'), {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false,
      complete: (results: any) => {
        if (!results.data || results.data.length === 0) {
          reject(new AppError('CSV file is empty', ErrorCodes.INVALID_INPUT));
          return;
        }

        try {
          const data = processParsedData(results.data);
          resolve(data);
        } catch (error) {
          reject(error);
        }
      },
      error: (error: any) => {
        reject(new AppError(`CSV parsing failed: ${error.message}`, ErrorCodes.INVALID_INPUT));
      },
    });
  });
};

// Parse Excel file
const parseExcel = (buffer: Buffer): ParsedData => {
  try {
    const workbook = XLSX.read(buffer, { type: 'buffer' });

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      throw new AppError('Excel file has no sheets', ErrorCodes.INVALID_INPUT);
    }

    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    if (!worksheet) {
      throw new AppError('Failed to read Excel sheet', ErrorCodes.INVALID_INPUT);
    }

    const data = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

    if (!data || data.length === 0) {
      throw new AppError('Excel sheet is empty', ErrorCodes.INVALID_INPUT);
    }

    return processParsedData(data);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      `Excel parsing failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      ErrorCodes.INVALID_INPUT,
    );
  }
};

// Process parsed data
const processParsedData = (rawData: any[]): ParsedData => {
  if (!rawData || rawData.length === 0) {
    throw new AppError('No data to process', ErrorCodes.INVALID_INPUT);
  }

  // Get original headers from first row
  const originalHeaders = Object.keys(rawData[0]);

  if (originalHeaders.length === 0) {
    throw new AppError('No columns found in data', ErrorCodes.INVALID_INPUT);
  }

  // Normalize column names and create mapping
  const columnMapping: Record<string, string> = {};
  const normalizedHeaders: string[] = [];

  for (const originalHeader of originalHeaders) {
    const normalized = normalizeColumnName(originalHeader);
    let finalName = normalized;

    // Handle duplicates
    let counter = 1;
    while (normalizedHeaders.includes(finalName)) {
      finalName = `${normalized}_${counter}`;
      counter++;
    }

    columnMapping[originalHeader] = finalName;
    normalizedHeaders.push(finalName);
  }

  // Normalize row data
  const rows: Record<string, any>[] = rawData.map((row) => {
    const normalizedRow: Record<string, any> = {};
    for (const [originalKey, normalizedKey] of Object.entries(columnMapping)) {
      normalizedRow[normalizedKey] = row[originalKey];
    }
    return normalizedRow;
  });

  // Infer schema
  const schema: Array<{ columnName: string; postgresType: string; displayName: string }> = [];

  for (let i = 0; i < normalizedHeaders.length; i++) {
    const columnName = normalizedHeaders[i];
    const originalName = originalHeaders[i];

    // Get all values for this column
    const columnValues = rows.map((row) => row[columnName]);

    // Infer type
    const inferredType = inferColumnType(columnValues);
    const postgresType = convertToPostgresType(inferredType);

    schema.push({
      columnName,
      postgresType,
      displayName: originalName,
    });
  }

  return {
    headers: normalizedHeaders,
    rows,
    schema,
  };
};

// Main file parser function
export const parseUploadedFile = async (fileInfo: FileInfo): Promise<ParsedData> => {
  const { originalName, mimeType, filePath, buffer } = fileInfo;

  // Read buffer from disk if filePath is provided, otherwise use buffer
  let fileBuffer: Buffer;
  if (filePath) {
    try {
      fileBuffer = await fs.readFile(filePath);
    } catch (error) {
      throw new AppError(
        `Failed to read file from disk: ${error instanceof Error ? error.message : 'Unknown error'}`,
        ErrorCodes.INVALID_INPUT,
      );
    }
  } else if (buffer) {
    fileBuffer = buffer;
  } else {
    throw new AppError('Either filePath or buffer must be provided', ErrorCodes.INVALID_INPUT);
  }

  // Check file type
  if (
    mimeType === 'text/csv' ||
    originalName.toLowerCase().endsWith('.csv')
  ) {
    return await parseCSV(fileBuffer);
  }

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    mimeType === 'application/vnd.ms-excel' ||
    originalName.toLowerCase().endsWith('.xlsx') ||
    originalName.toLowerCase().endsWith('.xls')
  ) {
    return parseExcel(fileBuffer);
  }

  throw new AppError(
    'Unsupported file type. Please upload CSV or Excel file.',
    ErrorCodes.INVALID_INPUT,
  );
};
