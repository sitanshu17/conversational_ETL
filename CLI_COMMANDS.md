# Dataset Ingestion - CLI Commands Reference

## Quick Start

### 1. Start the server
```bash
npm run dev
```

Server will be running at `http://localhost:3000`

---

## Database Commands

### Create test user
```bash
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com"}' | jq '.data.id'
```

Save the returned ID as `USER_ID`

---

## File Upload Commands

### Upload CSV
```bash
curl -X POST http://localhost:3000/api/upload-dataset \
  -F "file=@data.csv" \
  -F "userId=$USER_ID"
```

### Upload Excel
```bash
curl -X POST http://localhost:3000/api/upload-dataset \
  -F "file=@data.xlsx" \
  -F "userId=$USER_ID" \
  -F "name=My Dataset"
```

### Upload with custom name
```bash
curl -X POST http://localhost:3000/api/upload-dataset \
  -F "file=@data.csv" \
  -F "userId=$USER_ID" \
  -F "name=Sales Data 2026"
```

---

## Query Commands

### Get all datasets
```bash
curl http://localhost:3000/api/datasets | jq
```

### Get user's datasets
```bash
curl "http://localhost:3000/api/datasets?userId=$USER_ID" | jq
```

### Get dataset details
```bash
curl http://localhost:3000/api/datasets/$DATASET_ID | jq
```

### Get dataset schema
```bash
curl http://localhost:3000/api/datasets/$DATASET_ID/columns | jq
```

### Get all users
```bash
curl http://localhost:3000/api/users | jq
```

---

## Save Response to Variable

### Get user ID
```bash
export USER_ID=$(curl -s -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com"}' | jq -r '.data.id')
echo $USER_ID
```

### Get dataset ID
```bash
export DATASET_ID=$(curl -s -X POST http://localhost:3000/api/upload-dataset \
  -F "file=@data.csv" \
  -F "userId=$USER_ID" | jq -r '.data.id')
echo $DATASET_ID
```

---

## PostgreSQL Commands

### Connect to database
```bash
psql -h localhost -p 5432 -U postgres -d conversational_etl
```

### List all tables
```sql
\dt
```

### View dataset tables
```sql
SELECT table_name FROM information_schema.tables 
WHERE table_name LIKE 'dataset_%' 
ORDER BY table_name;
```

### Check specific table
```sql
SELECT * FROM dataset_sales_data_660e8400 LIMIT 5;
```

### Count rows
```sql
SELECT COUNT(*) FROM dataset_sales_data_660e8400;
```

### View datasets metadata
```sql
SELECT id, name, table_name, row_count, created_at 
FROM datasets 
ORDER BY created_at DESC;
```

### View columns for dataset
```sql
SELECT id, dataset_id, column_name, data_type 
FROM dataset_columns 
WHERE dataset_id = 'DATASET_ID'
ORDER BY column_name;
```

### View all data
```sql
SELECT * FROM dataset_sales_data_660e8400 LIMIT 20;
```

### Check data types
```sql
\d dataset_sales_data_660e8400
```

### Exit psql
```
\q
```

---

## Create Test Data

### Create test.csv
```bash
cat > test.csv << 'EOF'
Product ID,Product Name,Price,Order Date,Quantity,Is Active
1,Laptop,1200.50,2026-01-15,5,true
2,Mouse,29.99,2026-01-16,50,yes
3,Keyboard,89.99,2026-01-17,30,1
4,Monitor,349.99,2026-01-18,10,false
5,USB Cable,12.99,2026-01-19,100,true
EOF
```

### Create test.json for Excel (use external tool to create xlsx)
Or download sample from: [Sample Excel File]

---

## Full Workflow

### Step 1: Start server
```bash
npm run dev
# Output should show:
# Server running on http://localhost:3000
# Database connected
# Schema initialized
```

### Step 2: Create user
```bash
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com"}' | jq
```
Copy the `id` from response

### Step 3: Create test CSV
```bash
cat > my_data.csv << 'EOF'
Name,Age,Score,Active
Alice,25,95.5,true
Bob,30,87.3,false
Charlie,28,92.1,yes
EOF
```

### Step 4: Upload file
```bash
curl -X POST http://localhost:3000/api/upload-dataset \
  -F "file=@my_data.csv" \
  -F "userId=YOUR_USER_ID" | jq
```
Copy the `id` from response

### Step 5: Check schema
```bash
curl http://localhost:3000/api/datasets/YOUR_DATASET_ID/columns | jq
```

### Step 6: Verify in PostgreSQL
```bash
psql -h localhost -U postgres -d conversational_etl
```

```sql
SELECT * FROM dataset_my_data_xxxxxxxx LIMIT 5;
```

---

## Common Tasks

### Count uploaded rows
```bash
curl -s "http://localhost:3000/api/datasets/$DATASET_ID" | jq '.data.row_count'
```

### List all datasets with row counts
```bash
curl -s http://localhost:3000/api/datasets | jq '.data[] | {name, row_count, created_at}'
```

### Get all columns for dataset
```bash
curl -s "http://localhost:3000/api/datasets/$DATASET_ID/columns" | jq '.data[] | {column_name, data_type}'
```

### Pretty print JSON response
```bash
# Add | jq to any curl command
curl http://localhost:3000/api/datasets | jq '.'

# Pretty print with colors
curl http://localhost:3000/api/datasets | jq -C '.'
```

---

## Debugging

### Check server logs
Look at terminal where `npm run dev` is running

### Test connection
```bash
curl http://localhost:3000/health
# Should return: {"status":"ok",...}
```

### Test database connection
```bash
psql -h localhost -p 5432 -U postgres -d conversational_etl -c "SELECT NOW();"
```

### Check file exists
```bash
ls -lh test.csv
# -rw-r--r--  1 user  staff  250 Mar 14 10:00 test.csv
```

### Check error response
```bash
curl -i -X POST http://localhost:3000/api/upload-dataset \
  -F "file=@test.csv" \
  -F "userId=invalid-id"
# Will show 404 or error message
```

---

## Useful jq Filters

### Extract just IDs
```bash
curl -s http://localhost:3000/api/datasets | jq '.data[].id'
```

### Extract names and row counts
```bash
curl -s http://localhost:3000/api/datasets | jq '.data[] | {name, row_count}'
```

### Count datasets
```bash
curl -s http://localhost:3000/api/datasets | jq '.data | length'
```

### Filter by name
```bash
curl -s http://localhost:3000/api/datasets | jq '.data[] | select(.name | contains("Sales"))'
```

---

## Performance Testing

### Upload medium file (10KB)
```bash
# Create 1000 rows
python3 << 'EOF'
import csv
with open('large.csv', 'w', newline='') as f:
    writer = csv.writer(f)
    writer.writerow(['ID', 'Name', 'Value', 'Date'])
    for i in range(1000):
        writer.writerow([i, f'Item_{i}', i*10.5, '2026-01-15'])
EOF

curl -X POST http://localhost:3000/api/upload-dataset \
  -F "file=@large.csv" \
  -F "userId=$USER_ID" -w "Total time: %{time_total}s\n"
```

### Upload large file (100KB)
```bash
# Create 10000 rows (similar to above but up to 10000)
```

---

## Tools

### Install jq (for JSON parsing)
```bash
# macOS
brew install jq

# Linux
sudo apt-get install jq

# Windows (via Chocolatey)
choco install jq
```

### Use Postman
Import this collection (save as collection.json):
```json
{
  "info": {"name": "Conversational ETL"},
  "item": [
    {
      "name": "Create User",
      "request": {
        "method": "POST",
        "url": "http://localhost:3000/api/users"
      }
    },
    {
      "name": "Upload Dataset",
      "request": {
        "method": "POST",
        "url": "http://localhost:3000/api/upload-dataset"
      }
    }
  ]
}
```

---

## Aliases (Add to ~/.zshrc or ~/.bashrc)

```bash
# Start dev server
alias etl-dev="cd ~/Documents/conversational_ETL && npm run dev"

# Quick curl to datasets
alias etl-datasets="curl -s http://localhost:3000/api/datasets | jq '.data[]'"

# Connect to database
alias etl-db="psql -h localhost -U postgres -d conversational_etl"

# Get user count
alias etl-users="curl -s http://localhost:3000/api/users | jq '.data | length'"
```

---

**Quick Command Cheatsheet**:
```bash
# Setup
npm install
npm run build
npm run dev

# Create user
curl -X POST http://localhost:3000/api/users -H "Content-Type: application/json" -d '{"email":"test@example.com"}' | jq '.data.id'

# Upload CSV
curl -X POST http://localhost:3000/api/upload-dataset -F "file=@data.csv" -F "userId=$USER_ID"

# Check results
curl http://localhost:3000/api/datasets | jq

# Database
psql -h localhost -U postgres -d conversational_etl
```

---

**Last Updated**: March 14, 2026  
**Status**: ✅ Ready to use
