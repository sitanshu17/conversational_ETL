import { getPool } from './database';

const Schema = {
  users: `
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT UNIQUE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `,
  datasets: `
    CREATE TABLE IF NOT EXISTS datasets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      table_name TEXT UNIQUE NOT NULL,
      row_count INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `,
  datasetColumns: `
    CREATE TABLE IF NOT EXISTS dataset_columns (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      dataset_id UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
      column_name TEXT NOT NULL,
      data_type TEXT NOT NULL,
      UNIQUE(dataset_id, column_name)
    )
  `,
  queryHistory: `
    CREATE TABLE IF NOT EXISTS query_history (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      dataset_id UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
      question TEXT NOT NULL,
      generated_sql TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `,
};

export const initializeSchema = async (): Promise<void> => {
  const pool = getPool();

  try {
    console.log('Initializing database schema...');

    for (const [tableName, schema] of Object.entries(Schema)) {
      await pool.query(schema);
      console.log(`✓ Table ${tableName} created or verified`);
    }

    console.log('✓ Database schema initialized successfully');
  } catch (error) {
    console.error('✗ Failed to initialize schema:', error);
    throw error;
  }
};
