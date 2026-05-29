## Dataset Ingestion - Upload CSV/Excel Files

This document explains how to use the new dataset file upload feature.

### Overview

The dataset ingestion pipeline allows users to:
1. Upload CSV or Excel files
2. Automatically infer schema (column types)
3. Normalize column names
4. Create physical PostgreSQL table
5. Insert rows in batches
6. Store metadata

### Architecture

The ingestion pipeline is implemented across these layers:

```
Controller (datasetController.ts)
    ↓
Service (datasetService.ts)
    ↓
File Parser (fileParser.ts) → Type Inference (helpers.ts)
    ↓
Database (datasetRepository.ts)
```

### Key Features

#### 1. File Parsing
- **CSV**: Uses PapaParse library
- **Excel**: Uses XLSX library
- Supports up to 100MB files

#### 2. Schema Inference
Automatically detects column types:
- `TEXT` - String values
- `NUMERIC` - Numbers
- `DATE` - Date/timestamp values
- `BOOLEAN` - True/false values

Uses 75% match threshold for type detection.

#### 3. Column Normalization
Converts column names to snake_case:
- "Order Date" → `order_date`
- "Revenue ($)" → `revenue`
- "Customer Name" → `customer_name`

#### 4. Batch Insertion
- Inserts rows in batches of 1000
- Automatically converts values to correct types
- Handles NULL values properly

#### 5. Type Conversion
Values are converted before insertion:
- Numeric strings → DECIMAL
- "true"/"false"/"yes"/"no" → BOOLEAN
- Date strings → ISO TIMESTAMP format
- Everything else → TEXT

### API Endpoint

#### POST /api/upload-dataset

**Request:**
- Content-Type: `multipart/form-data`
- Field name: `file` (the CSV/Excel file)
- Body params:
  - `userId` (required): UUID of the user
  - `name` (optional): Custom dataset name (defaults to filename)

**Example with cURL:**
```bash
curl -X POST http://localhost:3000/api/upload-dataset \
  -F "file=@sales_data.csv" \
  -F "userId=550e8400-e29b-41d4-a716-446655440000" \
  -F "name=Sales Data Q1 2026"
```

**Example with JavaScript/Fetch:**
```javascript
const formData = new FormData();
formData.append('file', fileInput.files[0]);
formData.append('userId', 'YOUR_USER_ID');
formData.append('name', 'My Dataset');

const response = await fetch('http://localhost:3000/api/upload-dataset', {
  method: 'POST',
  body: formData,
});

const data = await response.json();
console.log(data);
```

**Example with Python Requests:**
```python
import requests

files = {'file': open('sales_data.csv', 'rb')}
data = {
    'userId': 'YOUR_USER_ID',
    'name': 'Sales Data'
}

response = requests.post(
    'http://localhost:3000/api/upload-dataset',
    files=files,
    data=data
)
print(response.json())
```

### Response Format

**Success Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "660e8400-e29b-41d4-a716-446655440001",
    "user_id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Sales Data",
    "table_name": "dataset_sales_data_660e8400",
    "row_count": 5000,
    "created_at": "2026-03-14T10:35:00.000Z"
  },
  "meta": {
    "timestamp": "2026-03-14T10:35:00.000Z"
  }
}
```

**Error Response (400/500):**
```json
{
  "success": false,
  "error": {
    "message": "CSV file is empty"
  },
  "meta": {
    "timestamp": "2026-03-14T10:35:00.000Z"
  }
}
```

### Getting Dataset Columns

After upload, retrieve the inferred schema:

```bash
curl -X GET http://localhost:3000/api/datasets/{datasetId}/columns
```

Response shows inferred column types:
```json
{
  "success": true,
  "data": [
    {
      "id": "770e8400-e29b-41d4-a716-446655440002",
      "dataset_id": "660e8400-e29b-41d4-a716-446655440001",
      "column_name": "product_id",
      "data_type": "DECIMAL"
    },
    {
      "id": "770e8400-e29b-41d4-a716-446655440003",
      "dataset_id": "660e8400-e29b-41d4-a716-446655440001",
      "column_name": "order_date",
      "data_type": "TIMESTAMP"
    },
    {
      "id": "770e8400-e29b-41d4-a716-446655440004",
      "dataset_id": "660e8400-e29b-41d4-a716-446655440001",
      "column_name": "is_active",
      "data_type": "BOOLEAN"
    }
  ]
}
```

### Testing CSV Upload

**Create test_data.csv:**
```csv
Product ID,Product Name,Price,Order Date,Is Active
1,Laptop,999.99,2026-01-15,true
2,Mouse,29.99,2026-01-16,yes
3,Keyboard,79.99,2026-01-17,1
4,Monitor,299.99,2026-01-18,false
5,Headphones,149.99,2026-01-19,no
```

**Upload:**
```bash
curl -X POST http://localhost:3000/api/upload-dataset \
  -F "file=@test_data.csv" \
  -F "userId=YOUR_USER_ID" \
  -F "name=Product Inventory"
```

**What happens:**
1. Parser reads CSV
2. Column names normalized: "Product ID" → `product_id`, etc.
3. Schema inferred:
   - `product_id`: DECIMAL (all numeric)
   - `product_name`: TEXT
   - `price`: DECIMAL
   - `order_date`: TIMESTAMP (dates detected)
   - `is_active`: BOOLEAN (true/false values)
4. PostgreSQL table created: `dataset_product_inventory_xxxxxxxx`
5. 5 rows inserted into table
6. Metadata stored in `datasets` and `dataset_columns` tables

### Testing Excel Upload

**Create test_data.xlsx:**
```
Column A: Product ID   → 1, 2, 3, 4, 5
Column B: Product Name → Laptop, Mouse, Keyboard, Monitor, Headphones
Column C: Price        → 999.99, 29.99, 79.99, 299.99, 149.99
Column D: Order Date   → 2026-01-15, 2026-01-16, ...
Column E: Is Active    → true, yes, 1, false, no
```

**Upload:**
```bash
curl -X POST http://localhost:3000/api/upload-dataset \
  -F "file=@test_data.xlsx" \
  -F "userId=YOUR_USER_ID" \
  -F "name=Product Inventory"
```

### Error Handling

**Common errors and solutions:**

1. **"Unsupported file type"**
   - Only CSV (.csv) and Excel (.xlsx, .xls) files supported
   - Check file extension and MIME type

2. **"CSV file is empty"**
   - File has no data rows (only headers or completely empty)
   - Verify file has content

3. **"User not found"**
   - userId doesn't exist in database
   - Create user first: `POST /api/users`

4. **"File contains no data rows"**
   - All rows were filtered out
   - Check for empty rows in file

5. **"Failed to create dataset table"**
   - Column names contain invalid characters
   - Database connection issue
   - Check PostgreSQL is running

### Type Inference Examples

**Numeric Detection:**
```
Values: ["100", "200.5", "300", "150.99"]
↓
75% are numeric → Type: NUMERIC → PostgreSQL: DECIMAL
```

**Boolean Detection:**
```
Values: ["true", "false", "yes", "no", "1", "0"]
↓
100% are boolean → Type: BOOLEAN → PostgreSQL: BOOLEAN
```

**Date Detection:**
```
Values: ["2026-01-15", "2026-01-16", "2026-01-17"]
↓
100% are valid dates → Type: DATE → PostgreSQL: TIMESTAMP
```

**Text (Default):**
```
Values: ["Product A", "Product B", "Complete gadget"]
↓
Not numeric/boolean/date → Type: TEXT → PostgreSQL: TEXT
```

### Utility Functions

New helper functions in `utils/helpers.ts`:

```typescript
// Normalize column names
normalizeColumnName("Order Date") → "order_date"

// Check if values are numeric
isNumeric("100") → true
isNumeric("abc") → false

// Check if values are boolean
isBoolean("true") → true
isBoolean("yes") → true
isBoolean("1") → true

// Check if values are dates
isDate("2026-01-15") → true

// Infer column type from sample values
inferColumnType(["100", "200", "300"]) → "NUMERIC"

// Convert to PostgreSQL type
convertToPostgresType("NUMERIC") → "DECIMAL"

// Convert value to correct type
convertValue("true", "BOOLEAN") → true
convertValue("100.5", "DECIMAL") → 100.5
```

### File Parser (`utils/fileParser.ts`)

Main function: `parseUploadedFile(fileInfo: FileInfo): Promise<ParsedData>`

Returns:
```typescript
interface ParsedData {
  headers: string[];
  rows: Record<string, any>[];
  schema: Array<{
    columnName: string;
    postgresType: string;
    displayName: string;
  }>;
}
```

### Database Operations

#### Created Table Structure
```sql
CREATE TABLE dataset_sales_data_660e8400 (
  id SERIAL PRIMARY KEY,
  product_id DECIMAL,
  product_name TEXT,
  price DECIMAL,
  order_date TIMESTAMP,
  is_active BOOLEAN,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
```

#### Batch Insertion
- Uses parameterized queries to prevent SQL injection
- Inserts 1000 rows at a time
- Handles type conversion before insertion
- Tracks row count in `datasets` table

### Performance Considerations

- **Memory**: File loaded into memory (100 MB max)
- **Parsing**: CSV/Excel parsing optimized with streaming where possible
- **Insertion**: Batched in 1000s for efficiency
- **Type Inference**: Samples entire column for accuracy

### Future Enhancements

- [ ] Stream large files instead of loading to memory
- [ ] Custom type mapping (user-specified schemas)
- [ ] Data validation rules
- [ ] Error logging per row
- [ ] Partial insert (skip errors)
- [ ] Progress tracking for large files
- [ ] Data transformation pipeline
- [ ] Duplicate detection
- [ ] Data quality metrics

---

**Status**: ✅ Dataset Ingestion Pipeline Complete
