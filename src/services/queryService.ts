import queryHistoryRepository from '../repositories/datasetQueryRepository';
import datasetRepository from '../repositories/datasetRepository';
import datasetColumnRepository from '../repositories/datasetColumnRepository';
import { QueryHistory } from '../utils/types';
import { AppError, ErrorMessages, ErrorCodes } from '../utils/errors';
import { generateSQL } from '../ai/sqlGenerator';

export interface CreateQueryInput {
  datasetId: string;
  question: string;
}

export class QueryService {
  async recordQuery(input: CreateQueryInput): Promise<QueryHistory> {
    const { datasetId, question } = input;

    // Verify dataset exists
    const dataset = await datasetRepository.findById(datasetId);
    if (!dataset) {
      throw new AppError(ErrorMessages.NOT_FOUND, ErrorCodes.NOT_FOUND);
    }

    return queryHistoryRepository.create(datasetId, question);
  }

  async generateSQLFromQuestion(datasetId: string, question: string): Promise<QueryHistory> {
    // Step 1: Verify dataset exists and fetch metadata
    const dataset = await datasetRepository.findById(datasetId);
    if (!dataset) {
      throw new AppError(ErrorMessages.NOT_FOUND, ErrorCodes.NOT_FOUND);
    }

    // Step 2: Fetch column details
    const columns = await datasetColumnRepository.findByDatasetId(datasetId);
    if (columns.length === 0) {
      throw new AppError('Dataset has no columns', ErrorCodes.INVALID_INPUT);
    }

    // Step 3: Build schema string
    const schemaStr = columns
      .map((col) => `${col.column_name} ${col.data_type}`)
      .join('\n');

    // Step 4: Create query record first (with null SQL)
    const queryRecord = await queryHistoryRepository.create(datasetId, question);

    try {
      // Step 5: Call AI SQL generator
      const generatedSQL = await generateSQL({
        schema: schemaStr,
        tableName: dataset.table_name,
        question,
      });

      // Step 6: Update query record with generated SQL
      const updatedQuery = await queryHistoryRepository.updateSQL(queryRecord.id, generatedSQL);
      if (!updatedQuery) {
        throw new AppError('Failed to update query with SQL', ErrorCodes.INTERNAL_ERROR);
      }

      return updatedQuery;
    } catch (error) {
      // Clean up: delete the query record if SQL generation fails
      await queryHistoryRepository.delete(queryRecord.id);
      throw error;
    }
  }

  async getQueryById(queryId: string): Promise<QueryHistory> {
    const query = await queryHistoryRepository.findById(queryId);
    if (!query) {
      throw new AppError(ErrorMessages.NOT_FOUND, ErrorCodes.NOT_FOUND);
    }
    return query;
  }

  async getDatasetQueryHistory(
    datasetId: string,
    limit: number = 20,
    offset: number = 0,
  ): Promise<QueryHistory[]> {
    // Verify dataset exists
    const dataset = await datasetRepository.findById(datasetId);
    if (!dataset) {
      throw new AppError(ErrorMessages.NOT_FOUND, ErrorCodes.NOT_FOUND);
    }

    return queryHistoryRepository.findByDatasetId(datasetId, limit, offset);
  }

  async getAllQueries(limit: number = 50, offset: number = 0): Promise<QueryHistory[]> {
    return queryHistoryRepository.findAll(limit, offset);
  }

  async updateQuerySQL(queryId: string, generatedSQL: string): Promise<QueryHistory> {
    // Verify query exists
    await this.getQueryById(queryId);

    const updated = await queryHistoryRepository.updateSQL(queryId, generatedSQL);
    if (!updated) {
      throw new AppError('Failed to update query', ErrorCodes.INTERNAL_ERROR);
    }
    return updated;
  }

  async deleteQuery(queryId: string): Promise<void> {
    // Verify query exists
    await this.getQueryById(queryId);

    const deleted = await queryHistoryRepository.delete(queryId);
    if (!deleted) {
      throw new AppError('Failed to delete query', ErrorCodes.INTERNAL_ERROR);
    }
  }
}

export default new QueryService();
