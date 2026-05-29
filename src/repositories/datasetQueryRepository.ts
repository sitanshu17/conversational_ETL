import { query } from '../config/database';
import { QueryHistory } from '../utils/types';

export class QueryHistoryRepository {
  async create(
    datasetId: string,
    question: string,
    generatedSQL?: string,
  ): Promise<QueryHistory> {
    const result = await query(
      'INSERT INTO query_history (dataset_id, question, generated_sql) VALUES ($1, $2, $3) RETURNING *',
      [datasetId, question, generatedSQL || null],
    );
    return result.rows[0];
  }

  async findById(id: string): Promise<QueryHistory | null> {
    const result = await query('SELECT * FROM query_history WHERE id = $1', [id]);
    return result.rows[0] || null;
  }

  async findByDatasetId(
    datasetId: string,
    limit: number = 20,
    offset: number = 0,
  ): Promise<QueryHistory[]> {
    const result = await query(
      'SELECT * FROM query_history WHERE dataset_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [datasetId, limit, offset],
    );
    return result.rows;
  }

  async findAll(limit: number = 50, offset: number = 0): Promise<QueryHistory[]> {
    const result = await query(
      'SELECT * FROM query_history ORDER BY created_at DESC LIMIT $1 OFFSET $2',
      [limit, offset],
    );
    return result.rows;
  }

  async updateSQL(id: string, generatedSQL: string): Promise<QueryHistory | null> {
    const result = await query(
      'UPDATE query_history SET generated_sql = $1 WHERE id = $2 RETURNING *',
      [generatedSQL, id],
    );
    return result.rows[0] || null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await query('DELETE FROM query_history WHERE id = $1', [id]);
    return result.rowCount > 0;
  }

  async deleteByDatasetId(datasetId: string): Promise<boolean> {
    const result = await query(
      'DELETE FROM query_history WHERE dataset_id = $1',
      [datasetId],
    );
    return result.rowCount > 0;
  }
}

export default new QueryHistoryRepository();
