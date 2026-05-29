export const generateTableName = (datasetName: string, datasetId: string): string => {
  const sanitizedName = datasetName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .substring(0, 50);

  const shortId = datasetId.substring(0, 8);
  return `dataset_${sanitizedName}_${shortId}`;
};

export const parseDataType = (
  dataType: string,
): 'INTEGER' | 'TEXT' | 'DECIMAL' | 'BOOLEAN' | 'TIMESTAMP' | 'JSON' => {
  const type = dataType.toLowerCase();

  if (type.includes('int')) return 'INTEGER';
  if (type.includes('decimal') || type.includes('numeric')) return 'DECIMAL';
  if (type.includes('bool')) return 'BOOLEAN';
  if (type.includes('timestamp') || type.includes('date')) return 'TIMESTAMP';
  if (type.includes('json')) return 'JSON';
  return 'TEXT';
};

// Normalize column names to snake_case
export const normalizeColumnName = (columnName: string): string => {
  return columnName
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    || 'column';
};

// Check if value is numeric
export const isNumeric = (value: any): boolean => {
  if (value === null || value === undefined || value === '') return false;
  const num = parseFloat(value);
  return !isNaN(num) && isFinite(num);
};

// Check if value is boolean
export const isBoolean = (value: any): boolean => {
  if (value === null || value === undefined) return false;
  const str = String(value).toLowerCase();
  return str === 'true' || str === 'false' || str === '1' || str === '0' || str === 'yes' || str === 'no';
};

// Check if value is a date
export const isDate = (value: any): boolean => {
  if (value === null || value === undefined || value === '') return false;
  const str = String(value).trim();
  
  // Must contain at least one hyphen or forward slash (date separator)
  if (!/[-/]/.test(str)) return false;
  
  // Must contain at least 4 consecutive digits (for year)
  if (!/\d{4}/.test(str)) return false;
  
  const timestamp = Date.parse(str);
  return !isNaN(timestamp);
};

// Infer data type from array of values
export const inferColumnType = (
  values: any[],
): 'TEXT' | 'NUMERIC' | 'DATE' | 'BOOLEAN' => {
  if (!values || values.length === 0) return 'TEXT';

  const nonEmptyValues = values.filter((v) => v !== null && v !== undefined && v !== '');

  if (nonEmptyValues.length === 0) return 'TEXT';

  const numericCount = nonEmptyValues.filter(isNumeric).length;
  const booleanCount = nonEmptyValues.filter(isBoolean).length;
  const dateCount = nonEmptyValues.filter(isDate).length;

  const threshold = nonEmptyValues.length * 0.75;

  if (booleanCount >= threshold) return 'BOOLEAN';
  if (dateCount >= threshold) return 'DATE';
  if (numericCount >= threshold) return 'NUMERIC';

  return 'TEXT';
};

// Convert inferred type to PostgreSQL type
export const convertToPostgresType = (
  inferredType: 'TEXT' | 'NUMERIC' | 'DATE' | 'BOOLEAN',
): 'TEXT' | 'DECIMAL' | 'TIMESTAMP' | 'BOOLEAN' => {
  switch (inferredType) {
    case 'NUMERIC':
      return 'DECIMAL';
    case 'DATE':
      return 'TIMESTAMP';
    case 'BOOLEAN':
      return 'BOOLEAN';
    case 'TEXT':
    default:
      return 'TEXT';
  }
};

// Convert value to correct type
export const convertValue = (
  value: any,
  postgresType: 'TEXT' | 'DECIMAL' | 'TIMESTAMP' | 'BOOLEAN',
): any => {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  switch (postgresType) {
    case 'DECIMAL':
      return parseFloat(value);
    case 'BOOLEAN':
      const str = String(value).toLowerCase();
      return str === 'true' || str === '1' || str === 'yes';
    case 'TIMESTAMP':
      try {
        const date = new Date(value);
        // Check if date is valid
        if (isNaN(date.getTime())) {
          // If invalid, return the original string and let PostgreSQL handle it
          return String(value);
        }
        return date.toISOString();
      } catch (error) {
        // If parsing fails, return the original string
        return String(value);
      }
    case 'TEXT':
    default:
      return String(value);
  }
};
