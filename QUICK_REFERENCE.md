# Dataset Ingestion - Quick Reference

## File Upload in One Command

### Using cURL
```bash
# CSV Upload
curl -X POST http://localhost:3000/api/upload-dataset \
  -F "file=@data.csv" \
  -F "userId=YOUR_USER_ID"

# Excel Upload
curl -X POST http://localhost:3000/api/upload-dataset \
  -F "file=@data.xlsx" \
  -F "userId=YOUR_USER_ID" \
  -F "name=Custom Name"
```

### Using HTTPie
```bash
http -f POST http://localhost:3000/api/upload-dataset \
  file@data.csv \
  userId=YOUR_USER_ID
```

### Using Postman
1. Set method to `POST`
2. URL: `http://localhost:3000/api/upload-dataset`
3. Tab: "Body"
4. Type: `form-data`
5. Key: `file`, Value: Select file
6. Key: `userId`, Value: Your user UUID
7. Key: `name` (optional), Value: Dataset name

### Using JavaScript/Node
```javascript
const FormData = require('form-data');
const fs = require('fs');
const axios = require('axios');

const formData = new FormData();
formData.append('file', fs.createReadStream('data.csv'));
formData.append('userId', 'YOUR_USER_ID');
formData.append('name', 'My Dataset');

const response = await axios.post(
  'http://localhost:3000/api/upload-dataset',
  formData,
  { headers: formData.getHeaders() }
);
console.log(response.data);
```

### Using Python
```python
import requests

with open('data.csv', 'rb') as f:
    files = {'file': f}
    data = {'userId': 'YOUR_USER_ID', 'name': 'My Dataset'}
    response = requests.post(
        'http://localhost:3000/api/upload-dataset',
        files=files,
        data=data
    )
    print(response.json())
```

---

## Test CSV Files

### Sales Data
```csv
Product ID,Product Name,Price,Order Date,Quantity,Is Active
1,Laptop,1200.50,2026-01-15,5,true
2,Mouse,29.99,2026-01-16,50,yes
3,Keyboard,89.99,2026-01-17,30,1
4,Monitor,349.99,2026-01-18,10,false
5,USB Cable,12.99,2026-01-19,100,true
```

### Customer Data
```csv
Customer ID,Name,Email,Phone,Signup Date,Lifetime Value,Active
C001,John Doe,john@example.com,555-0101,2025-01-01,1500.50,true
C002,Jane Smith,jane@example.com,555-0102,2025-01-15,2300.75,true
C003,Bob Johnson,bob@example.com,555-0103,2025-02-01,800.00,false
C004,Alice Williams,alice@example.com,555-0104,2025-02-15,3200.25,yes
C005,Charlie Brown,charlie@example.com,555-0105,2025-03-01,1900.00,1
```

### Inventory Data
```csv
SKU,Product,Warehouse,Stock Level,Reorder Level,Last Updated
SKU001,Product A,WH1,500,100,2026-03-14
SKU002,Product B,WH1,250,50,2026-03-14
SKU003,Product C,WH2,1000,200,2026-03-13
SKU004,Product D,WH2,150,75,2026-03-12
```

---

## Schema Inference Examples

### Numeric Column
```
Input: ["100", "200.5", "300", "150"]
Type Detected: NUMERIC
PostgreSQL Type: DECIMAL
```

### Date Column
```
Input: ["2026-01-15", "2026-01-16", "2026-01-17"]
Type Detected: DATE
PostgreSQL Type: TIMESTAMP
```

### Boolean Column
```
Input: ["true", "false", "yes", "no", "1", "0"]
Type Detected: BOOLEAN
PostgreSQL Type: BOOLEAN
```

### Text Column
```
Input: ["Product A", "Product B", "Complete Item"]
Type Detected: TEXT
PostgreSQL Type: TEXT
```

---

## Column Name Normalization

| Original | Normalized |
|----------|-----------|
| Product ID | product_id |
| Order Date | order_date |
| Customer Name | customer_name |
| Revenue ($) | revenue |
| Is Active? | is_active |
| Email Address | email_address |
| Order # | order |
| 1st Quarter Revenue | 1st_quarter_revenue |

---

## Batch Insertion Example

### Data
- 5000 rows total
- 1000 rows per batch
- 5 batches total

### Process
```
Batch 1: Rows 1-1000    → Insert
Batch 2: Rows 1001-2000 → Insert
Batch 3: Rows 2001-3000 → Insert
Batch 4: Rows 3001-4000 → Insert
Batch 5: Rows 4001-5000 → Insert
↓
5000 rows inserted
Row count updated in datasets table
```

---

## Response Status Codes

| Code | Meaning | Example |
|------|---------|---------|
| 201 | Created | Upload successful |
| 400 | Bad Request | Empty file, missing userId |
| 404 | Not Found | User doesn't exist |
| 500 | Server Error | Database connection failed |

---

## Common API Responses

### Success (201)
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
  }
}
```

### File Empty Error (400)
```json
{
  "success": false,
  "error": {
    "message": "File contains no data rows"
  }
}
```

### File Type Error (400)
```json
{
  "success": false,
  "error": {
    "message": "Unsupported file type. Please upload CSV or Excel file."
  }
}
```

### User Not Found (404)
```json
{
  "success": false,
  "error": {
    "message": "User not found"
  }
}
```

---

## Workflow Checklist

- [ ] Create user: `POST /api/users` with email
- [ ] Get user ID from response
- [ ] Prepare CSV/Excel file
- [ ] Call `POST /api/upload-dataset` with file and userId
- [ ] Get dataset ID from response
- [ ] Get columns: `GET /api/datasets/{datasetId}/columns`
- [ ] Verify schema is correct
- [ ] Start asking questions: `POST /api/ask-question`

---

## Troubleshooting

### Issue: "userId is required"
**Solution**: Add userId to form data
```bash
curl ... -F "userId=YOUR_USER_ID"
```

### Issue: "User not found"
**Solution**: Create user first
```bash
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com"}'
```

### Issue: "Unsupported file type"
**Solution**: Use CSV or .xlsx/.xls files only

### Issue: "File contains no data rows"
**Solution**: Ensure file has data (not just headers)

### Issue: Server crashes on upload
**Solution**: 
1. Check PostgreSQL is running
2. Check disk space
3. Check file size < 100 MB

---

## File Limits

- **Max File Size**: 100 MB
- **Max Rows**: Limited by database size
- **Supported Formats**: CSV, XLSX, XLS
- **Batch Size**: 1000 rows per batch

---

## Performance Tips

1. **Compress CSV**: Large CSVs upload faster compressed
2. **Remove Duplicates**: Clean data before upload
3. **Use Batches**: System automatically batches 1000 rows
4. **Monitor**: Check row_count in response

---

## Integration Example

```javascript
// 1. Create user
const userResponse = await fetch('http://localhost:3000/api/users', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'user@example.com' })
});
const user = await userResponse.json();
const userId = user.data.id;

// 2. Upload dataset
const formData = new FormData();
formData.append('file', csvFile);
formData.append('userId', userId);
formData.append('name', 'My Data');

const uploadResponse = await fetch('http://localhost:3000/api/upload-dataset', {
  method: 'POST',
  body: formData
});
const dataset = await uploadResponse.json();
const datasetId = dataset.data.id;

// 3. Get schema
const columnsResponse = await fetch(
  `http://localhost:3000/api/datasets/${datasetId}/columns`
);
const columns = await columnsResponse.json();
console.log('Columns:', columns.data);

// 4. Ask a question
const questionResponse = await fetch('http://localhost:3000/api/ask-question', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    datasetId: datasetId,
    question: 'What is the total revenue?'
  })
});
const query = await questionResponse.json();
console.log('Query:', query.data);
```

---

## Database Query to Check Data

```sql
-- See all datasets
SELECT * FROM datasets;

-- See dataset columns
SELECT * FROM dataset_columns WHERE dataset_id = 'DATASET_ID';

-- See data rows (example)
SELECT * FROM dataset_sales_data_660e8400 LIMIT 10;

-- Get row count
SELECT COUNT(*) FROM dataset_sales_data_660e8400;

-- Check table exists
SELECT table_name FROM information_schema.tables 
WHERE table_name LIKE 'dataset_%';
```

---

## Supported Data Types

After inference, columns are stored as:

| Inferred Type | PostgreSQL Type | Example Values |
|--|--|--|
| TEXT | TEXT | "hello", "product", "description" |
| NUMERIC | DECIMAL | 100, 99.99, 1500.50 |
| DATE | TIMESTAMP | 2026-01-15, 2026-03-14 |
| BOOLEAN | BOOLEAN | true, false, yes, no, 1, 0 |

---

**Last Updated**: March 14, 2026  
**Status**: ✅ Complete and tested
