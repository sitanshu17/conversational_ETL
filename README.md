# Conversational ETL - Backend Skeleton

A clean, scalable backend architecture for a SaaS product that allows users to upload datasets and ask analytical questions.

## 🏗️ Architecture Overview

The backend follows a **layered architecture** pattern:

```
HTTP Request
    ↓
Controllers (HTTP handling)
    ↓
Services (Business logic)
    ↓
Repositories (Data access)
    ↓
Database (PostgreSQL)
```

### Layers

#### 1. **Controllers** (`src/controllers/`)
- Handle incoming HTTP requests
- Validate request data
- Call appropriate services
- Return standardized responses

**Files:**
- `userController.ts` - User management endpoints
- `datasetController.ts` - Dataset upload and retrieval
- `queryController.ts` - Query recording and history

#### 2. **Services** (`src/services/`)
- Implement all business logic
- Orchestrate repository calls
- Validation and error handling
- No direct HTTP dependencies

**Files:**
- `userService.ts` - User operations
- `datasetService.ts` - Dataset management
- `queryService.ts` - Query operations

#### 3. **Repositories** (`src/repositories/`)
- Encapsulate all database queries
- Provide data access abstraction
- No business logic
- Clean, reusable data operations

**Files:**
- `userRepository.ts` - User CRUD operations
- `datasetRepository.ts` - Dataset CRUD operations
- `datasetColumnRepository.ts` - Column metadata
- `datasetQueryRepository.ts` - Query history

#### 4. **Middleware & Utils**
- `middleware/errorHandler.ts` - Global error handling & response formatting
- `middleware/validation.ts` - Request validation with Joi
- `middleware/requestLogger.ts` - Request logging
- `config/database.ts` - Database connection pool
- `config/schema.ts` - Database schema initialization
- `utils/errors.ts` - Custom error classes
- `utils/types.ts` - TypeScript interfaces
- `utils/helpers.ts` - Utility functions

## 📁 Project Structure

```
conversational_ETL/
├── src/
│   ├── controllers/
│   │   ├── userController.ts
│   │   ├── datasetController.ts
│   │   └── queryController.ts
│   ├── services/
│   │   ├── userService.ts
│   │   ├── datasetService.ts
│   │   └── queryService.ts
│   ├── repositories/
│   │   ├── userRepository.ts
│   │   ├── datasetRepository.ts
│   │   ├── datasetColumnRepository.ts
│   │   └── datasetQueryRepository.ts
│   ├── middleware/
│   │   ├── errorHandler.ts
│   │   ├── validation.ts
│   │   └── requestLogger.ts
│   ├── config/
│   │   ├── index.ts
│   │   ├── database.ts
│   │   └── schema.ts
│   ├── utils/
│   │   ├── errors.ts
│   │   ├── types.ts
│   │   └── helpers.ts
│   ├── ai/
│   │   ├── sqlGenerator.ts
│   │   └── prompts.ts
│   ├── routes/
│   │   └── api.ts
│   └── server.ts
├── package.json
├── tsconfig.json
├── .env.example
└── .gitignore
```

## 🗄️ Database Schema

### Tables

#### Users
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
```

#### Datasets
```sql
CREATE TABLE datasets (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  table_name TEXT UNIQUE NOT NULL,
  row_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
```

#### Dataset Columns
```sql
CREATE TABLE dataset_columns (
  id UUID PRIMARY KEY,
  dataset_id UUID NOT NULL REFERENCES datasets(id),
  column_name TEXT NOT NULL,
  data_type TEXT NOT NULL,
  UNIQUE(dataset_id, column_name)
)
```

#### Query History
```sql
CREATE TABLE query_history (
  id UUID PRIMARY KEY,
  dataset_id UUID NOT NULL REFERENCES datasets(id),
  question TEXT NOT NULL,
  generated_sql TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
```

## 🛣️ API Routes

### Users
- `POST /api/users` - Create a new user
- `GET /api/users` - Get all users (paginated)
- `GET /api/users/:userId` - Get specific user
- `DELETE /api/users/:userId` - Delete user

### Datasets
- `POST /api/upload-dataset` - Upload new dataset
- `GET /api/datasets` - Get all datasets or filter by userId
- `GET /api/datasets/:datasetId` - Get specific dataset
- `GET /api/datasets/:datasetId/columns` - Get dataset columns
- `DELETE /api/datasets/:datasetId` - Delete dataset

### Queries
- `POST /api/ask-question` - Record a new question
- `GET /api/query-history` - Get all queries or filter by datasetId
- `GET /api/query-history/:queryId` - Get specific query
- `DELETE /api/query-history/:queryId` - Delete query

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL 12+
- npm or yarn

### Installation

1. **Clone and install dependencies:**
```bash
cd conversational_ETL
npm install
```

2. **Setup environment variables:**
```bash
cp .env.example .env
```

3. **Configure `.env`:**
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=conversational_etl
DB_USER=postgres
DB_PASSWORD=postgres
PORT=3000
NODE_ENV=development
```

4. **Create PostgreSQL database:**
```bash
# Using psql
createdb conversational_etl
```

5. **Start the development server:**
```bash
npm run dev
```

The server will:
- ✓ Connect to PostgreSQL
- ✓ Initialize database schema
- ✓ Start listening on `http://localhost:3000`

### Available Scripts

```bash
npm run dev      # Start development server with hot reload
npm run build    # Compile TypeScript to JavaScript
npm start        # Run compiled application
npm run lint     # Run ESLint
npm run format   # Format code with Prettier
```

## 🔄 Data Flow Example

### Upload Dataset
```
1. POST /api/upload-dataset
   ↓
2. DatasetController.uploadDataset()
   ↓
3. DatasetService.createDataset()
   - Validates input
   - Generates table name
   ↓
4. DatasetRepository.create()
   - Inserts dataset record
   ↓
5. DatasetColumnRepository.create() (multiple)
   - Inserts column metadata
   ↓
6. Returns created dataset
```

### Ask Question
```
1. POST /api/ask-question
   ↓
2. QueryController.askQuestion()
   ↓
3. QueryService.recordQuery()
   - Validates dataset exists
   ↓
4. QueryHistoryRepository.create()
   - Inserts query record
   ↓
5. Returns query record
   (SQL generation happens in next phase)
```

## 📝 Error Handling

All errors follow a standardized format:

```json
{
  "success": false,
  "error": {
    "message": "Error description"
  },
  "meta": {
    "timestamp": "2026-03-14T10:00:00.000Z"
  }
}
```

Common HTTP Status Codes:
- `201` - Created
- `400` - Bad Request (validation error)
- `404` - Not Found
- `409` - Conflict (duplicate email, etc.)
- `500` - Internal Server Error

## 🔐 Security Features

- ✓ Helmet.js for security headers
- ✓ CORS enabled for cross-origin requests
- ✓ Input validation with Joi
- ✓ SQL injection prevention via parameterized queries
- ✓ Request logging
- ✓ Error handling middleware

## 📦 Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Language:** TypeScript
- **Database:** PostgreSQL
- **Validation:** Joi
- **Security:** Helmet, CORS
- **Development:** ts-node, ESLint, Prettier

## 🔮 Next Phase: Implementation Roadmap

The following features are ready for implementation:

1. **Dataset Ingestion**
   - CSV/JSON file parsing
   - Dynamic table creation
   - Data validation

2. **AI Query Generation**
   - LLM integration (OpenAI, Anthropic, etc.)
   - Prompt engineering
   - SQL validation

3. **Query Execution**
   - Safe SQL execution sandboxing
   - Results caching
   - Query performance optimization

4. **Authentication/Authorization**
   - JWT tokens
   - User authentication
   - Row-level security (RLS)

5. **Advanced Features**
   - Data visualization suggestions
   - Query result caching
   - API rate limiting
   - Audit logging

## 📄 License

MIT

---

**Status:** ✅ Backend skeleton complete - Ready for feature implementation
