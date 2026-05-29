import { query } from '../config/database';
import { DatasetColumn } from '../utils/types';

export class DatasetColumnRepository {
  async create(
    datasetId: string,
    columnName: string,
    dataType: string,
  ): Promise<DatasetColumn> {
    const result = await query(
      'INSERT INTO dataset_columns (dataset_id, column_name, data_type) VALUES ($1, $2, $3) RETURNING *',
      [datasetId, columnName, dataType],
    );
    return result.rows[0];
  }

  async findByDatasetId(datasetId: string): Promise<DatasetColumn[]> {
    const result = await query(
      'SELECT * FROM dataset_columns WHERE dataset_id = $1 ORDER BY column_name ASC',
      [datasetId],
    );
    return result.rows;
  }

  async deleteByDatasetId(datasetId: string): Promise<boolean> {
    const result = await query(
      'DELETE FROM dataset_columns WHERE dataset_id = $1',
      [datasetId],
    );
    return result.rowCount > 0;
  }

  async deleteByColumnName(datasetId: string, columnName: string): Promise<boolean> {
    const result = await query(
      'DELETE FROM dataset_columns WHERE dataset_id = $1 AND column_name = $2',
      [datasetId, columnName],
    );
    return result.rowCount > 0;
  }

  async getColumnCount(datasetId: string): Promise<number> {
    const result = await query(
      'SELECT COUNT(*) as count FROM dataset_columns WHERE dataset_id = $1',
      [datasetId],
    );
    return parseInt(result.rows[0].count, 10);
  }
}

export default new DatasetColumnRepository();
