import { query } from '../config/database';
import { Dataset } from '../utils/types';

export class DatasetRepository {
  async create(
    userId: string,
    name: string,
    tableName: string,
  ): Promise<Dataset> {
    const result = await query(
      'INSERT INTO datasets (user_id, name, table_name) VALUES ($1, $2, $3) RETURNING *',
      [userId, name, tableName],
    );
    return result.rows[0];
  }

  async findById(id: string): Promise<Dataset | null> {
    const result = await query('SELECT * FROM datasets WHERE id = $1', [id]);
    return result.rows[0] || null;
  }

  async findByUserId(userId: string, limit: number = 10, offset: number = 0): Promise<Dataset[]> {
    const result = await query(
      'SELECT * FROM datasets WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [userId, limit, offset],
    );
    return result.rows;
  }

  async findAll(limit: number = 10, offset: number = 0): Promise<Dataset[]> {
    const result = await query(
      'SELECT * FROM datasets ORDER BY created_at DESC LIMIT $1 OFFSET $2',
      [limit, offset],
    );
    return result.rows;
  }

  async updateRowCount(id: string, rowCount: number): Promise<Dataset | null> {
    const result = await query(
      'UPDATE datasets SET row_count = $1 WHERE id = $2 RETURNING *',
      [rowCount, id],
    );
    return result.rows[0] || null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await query('DELETE FROM datasets WHERE id = $1', [id]);
    return result.rowCount > 0;
  }

  async deleteByTableName(tableName: string): Promise<boolean> {
    const result = await query(
      'DELETE FROM datasets WHERE table_name = $1',
      [tableName],
    );
    return result.rowCount > 0;
  }

  async updateTableName(id: string, tableName: string): Promise<Dataset | null> {
    const result = await query(
      'UPDATE datasets SET table_name = $1 WHERE id = $2 RETURNING *',
      [tableName, id],
    );
    return result.rows[0] || null;
  }
}

export default new DatasetRepository();
