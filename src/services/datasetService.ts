import datasetRepository from '../repositories/datasetRepository';
import datasetColumnRepository from '../repositories/datasetColumnRepository';
import userRepository from '../repositories/userRepository';
import { Dataset, DatasetColumn } from '../utils/types';
import { AppError, ErrorMessages, ErrorCodes } from '../utils/errors';
import { generateTableName, convertValue } from '../utils/helpers';
import { query } from '../config/database';
import { parseUploadedFile, FileInfo } from '../utils/fileParser';

export interface CreateDatasetInput {
  userId: string;
  name: string;
  columns: Array<{ name: string; dataType: string }>;
}

export interface UploadDatasetFileInput {
  userId: string;
  file: FileInfo;
  datasetName: string;
}

export class DatasetService {
  async createDataset(input: CreateDatasetInput): Promise<Dataset> {
    const { userId, name, columns } = input;

    // Step 1: Validation
    if (!userId || !name || !columns || columns.length === 0) {
      throw new AppError(
        'Invalid input: userId, name, and columns are required',
        ErrorCodes.INVALID_INPUT,
      );
    }

    // Step 2: Verify user exists
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AppError('User not found', ErrorCodes.NOT_FOUND);
    }

    // Step 3: Create dataset record with temporary table name
    // The database will generate the real UUID
    const tempTableName = `temp_${Date.now()}`;
    const dataset = await datasetRepository.create(userId, name, tempTableName);

    try {
      // Step 4: Generate actual table name using the real UUID from database
      const actualTableName = generateTableName(name, dataset.id);

      // Step 5: Update dataset with correct table name
      const updatedDataset = await datasetRepository.updateTableName(
        dataset.id,
        actualTableName,
      );
      if (!updatedDataset) {
        throw new AppError('Failed to update dataset table name', ErrorCodes.INTERNAL_ERROR);
      }

      // Step 6: Create the actual PostgreSQL table for data storage
      await this.createDatasetTable(actualTableName, columns);

      // Step 7: Create column metadata records
      for (const column of columns) {
        await datasetColumnRepository.create(
          dataset.id,
          column.name,
          column.dataType,
        );
      }

      // Step 8: Fetch and return the updated dataset
      const finalDataset = await datasetRepository.findById(dataset.id);
      if (!finalDataset) {
        throw new AppError('Failed to retrieve created dataset', ErrorCodes.INTERNAL_ERROR);
      }

      return finalDataset;
    } catch (error) {
      // If anything fails, clean up by deleting the dataset record
      // This cascades and deletes any column metadata that was created
      await datasetRepository.delete(dataset.id);
      throw error;
    }
  }

  private async createDatasetTable(
    tableName: string,
    columns: Array<{ name: string; dataType: string }>,
  ): Promise<void> {
    // Validate table name (alphanumeric and underscore only)
    if (!/^[a-zA-Z0-9_]+$/.test(tableName)) {
      throw new AppError('Invalid table name', ErrorCodes.INVALID_INPUT);
    }

    // Build column definitions
    let columnDefinitions = '';
    for (let i = 0; i < columns.length; i++) {
      const column = columns[i];

      // Validate column name
      if (!/^[a-zA-Z0-9_]+$/.test(column.name)) {
        throw new AppError(`Invalid column name: ${column.name}`, ErrorCodes.INVALID_INPUT);
      }

      // Validate data type (whitelist allowed types)
      const allowedTypes = ['INTEGER', 'TEXT', 'DECIMAL', 'BOOLEAN', 'TIMESTAMP', 'JSON'];
      const upperDataType = column.dataType.toUpperCase();
      if (!allowedTypes.includes(upperDataType)) {
        throw new AppError(
          `Invalid data type: ${column.dataType}. Allowed types: ${allowedTypes.join(', ')}`,
          ErrorCodes.INVALID_INPUT,
        );
      }

      columnDefinitions += `${column.name} ${upperDataType}`;

      // Add comma if not the last column
      if (i < columns.length - 1) {
        columnDefinitions += ', ';
      }
    }

    // Build CREATE TABLE statement
    const createTableSQL = `
      CREATE TABLE ${tableName} (
        id SERIAL PRIMARY KEY,
        ${columnDefinitions},
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;

    // Execute the CREATE TABLE statement
    try {
      await query(createTableSQL);
    } catch (error) {
      console.error('Failed to create dataset table:', error);
      throw new AppError(
        'Failed to create dataset table. Please check your column definitions.',
        ErrorCodes.DATABASE_ERROR,
      );
    }
  }

  async uploadDatasetFile(input: UploadDatasetFileInput): Promise<Dataset> {
    const { userId, file, datasetName } = input;

    // Step 1: Validation
    if (!userId || !file || !datasetName) {
      throw new AppError(
        'Invalid input: userId, file, and datasetName are required',
        ErrorCodes.INVALID_INPUT,
      );
    }

    // Step 2: Verify user exists
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AppError('User not found', ErrorCodes.NOT_FOUND);
    }

    // Step 3: Parse the uploaded file
    const parsedData = await parseUploadedFile(file);

    if (!parsedData.rows || parsedData.rows.length === 0) {
      throw new AppError('File contains no data rows', ErrorCodes.INVALID_INPUT);
    }

    // Step 4: Create dataset record with temporary table name
    const tempTableName = `temp_${Date.now()}`;
    const dataset = await datasetRepository.create(userId, datasetName, tempTableName);

    try {
      // Step 5: Generate actual table name using the real UUID from database
      const actualTableName = generateTableName(datasetName, dataset.id);

      // Step 6: Update dataset with correct table name
      const updatedDataset = await datasetRepository.updateTableName(
        dataset.id,
        actualTableName,
      );
      if (!updatedDataset) {
        throw new AppError('Failed to update dataset table name', ErrorCodes.INTERNAL_ERROR);
      }

      // Step 7: Create the actual PostgreSQL table using inferred schema
      const columns = parsedData.schema.map((s) => ({
        name: s.columnName,
        dataType: s.postgresType,
      }));
      await this.createDatasetTable(actualTableName, columns);

      // Step 8: Create column metadata records
      for (const schemaInfo of parsedData.schema) {
        await datasetColumnRepository.create(
          dataset.id,
          schemaInfo.columnName,
          schemaInfo.postgresType,
        );
      }

      // Step 9: Insert data in batches
      const batchSize = 1000;
      const rowCount = await this.insertDatasetRows(
        actualTableName,
        parsedData.rows,
        parsedData.schema,
        batchSize,
      );

      // Step 10: Update row count in dataset record
      await datasetRepository.updateRowCount(dataset.id, rowCount);

      // Step 11: Fetch and return the updated dataset
      const finalDataset = await datasetRepository.findById(dataset.id);
      if (!finalDataset) {
        throw new AppError('Failed to retrieve created dataset', ErrorCodes.INTERNAL_ERROR);
      }

      return finalDataset;
    } catch (error) {
      // If anything fails, clean up by deleting the dataset record and its table
      try {
        const datasetRecord = await datasetRepository.findById(dataset.id);
        if (datasetRecord) {
          await query(`DROP TABLE IF EXISTS ${datasetRecord.table_name}`);
        }
      } catch (cleanupError) {
        console.error('Cleanup error:', cleanupError);
      }

      await datasetRepository.delete(dataset.id);
      throw error;
    }
  }

  private async insertDatasetRows(
    tableName: string,
    rows: Record<string, any>[],
    schema: Array<{ columnName: string; postgresType: string }>,
    batchSize: number = 1000,
  ): Promise<number> {
    let insertedRows = 0;

    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, Math.min(i + batchSize, rows.length));

      // Build INSERT statement for batch
      const columnNames = schema.map((s) => s.columnName);
      const placeholders = batch
        .map((_, rowIndex) =>
          `(${columnNames.map((_, colIndex) => `$${rowIndex * columnNames.length + colIndex + 1}`).join(',')})`,
        )
        .join(',');

      const values: any[] = [];
      for (const row of batch) {
        for (let j = 0; j < schema.length; j++) {
          const schemaInfo = schema[j];
          const rawValue = row[schemaInfo.columnName];
          const convertedValue = convertValue(
            rawValue,
            schemaInfo.postgresType as 'TEXT' | 'DECIMAL' | 'TIMESTAMP' | 'BOOLEAN',
          );
          values.push(convertedValue);
        }
      }

      const insertSQL = `
        INSERT INTO ${tableName} (${columnNames.join(',')})
        VALUES ${placeholders}
      `;

      try {
        const result = await query(insertSQL, values);
        insertedRows += result.rowCount;
      } catch (error) {
        console.error('Batch insert error:', error);
        throw new AppError(
          `Failed to insert batch at row ${i}: ${error instanceof Error ? error.message : 'Unknown error'}`,
          ErrorCodes.DATABASE_ERROR,
        );
      }
    }

    return insertedRows;
  }

  async getDatasetById(datasetId: string): Promise<Dataset> {
    const dataset = await datasetRepository.findById(datasetId);
    if (!dataset) {
      throw new AppError(ErrorMessages.NOT_FOUND, ErrorCodes.NOT_FOUND);
    }
    return dataset;
  }

  async getDatasetsByUser(
    userId: string,
    limit: number = 10,
    offset: number = 0,
  ): Promise<Dataset[]> {
    return datasetRepository.findByUserId(userId, limit, offset);
  }

  async getAllDatasets(limit: number = 10, offset: number = 0): Promise<Dataset[]> {
    return datasetRepository.findAll(limit, offset);
  }

  async getDatasetColumns(datasetId: string): Promise<DatasetColumn[]> {
    // Verify dataset exists
    await this.getDatasetById(datasetId);
    return datasetColumnRepository.findByDatasetId(datasetId);
  }

  async updateDatasetRowCount(datasetId: string, rowCount: number): Promise<Dataset> {
    // Verify dataset exists
    await this.getDatasetById(datasetId);
    const updated = await datasetRepository.updateRowCount(datasetId, rowCount);
    if (!updated) {
      throw new AppError('Failed to update dataset', ErrorCodes.INTERNAL_ERROR);
    }
    return updated;
  }

  async deleteDataset(datasetId: string): Promise<void> {
    // Verify dataset exists
    await this.getDatasetById(datasetId);

    // Delete associated columns first
    await datasetColumnRepository.deleteByDatasetId(datasetId);

    // Delete dataset
    const deleted = await datasetRepository.delete(datasetId);
    if (!deleted) {
      throw new AppError('Failed to delete dataset', ErrorCodes.INTERNAL_ERROR);
    }
  }
}

export default new DatasetService();
