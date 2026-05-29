export interface User {
  id: string;
  email: string;
  created_at: Date;
}

export interface Dataset {
  id: string;
  user_id: string;
  name: string;
  table_name: string;
  row_count: number;
  created_at: Date;
}

export interface DatasetColumn {
  id: string;
  dataset_id: string;
  column_name: string;
  data_type: string;
}

export interface QueryHistory {
  id: string;
  dataset_id: string;
  question: string;
  generated_sql: string | null;
  created_at: Date;
}

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}
