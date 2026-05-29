import express, { Application, Request, Response, NextFunction } from 'express';
import 'express-async-errors';
import cors from 'cors';
import helmet from 'helmet';
import config from './config';
import { initDatabase, closeDatabase } from './config/database';
import { initializeSchema } from './config/schema';
import { errorHandler, asyncHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import apiRoutes from './routes/api';

const app: Application = express();

// Middleware - Security & Parsing
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Middleware - Logging
app.use(requestLogger);

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use(config.server.apiPrefix, apiRoutes);

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      message: 'Route not found',
    },
    meta: {
      timestamp: new Date().toISOString(),
    },
  });
});

// Error handling middleware
app.use(errorHandler);

// Start server
const startServer = async () => {
  try {
    // Connect to database
    await initDatabase();
    console.log('✓ Database connection established');

    // Initialize schema
    await initializeSchema();
    console.log('✓ Database schema initialized');

    // Start listening
    const server = app.listen(config.server.port, () => {
      console.log(`\n🚀 Server running on http://localhost:${config.server.port}`);
      console.log(`📡 API endpoint: http://localhost:${config.server.port}${config.server.apiPrefix}`);
      console.log(`🔧 Environment: ${config.server.nodeEnv}\n`);
    });

    // Graceful shutdown
    const gracefulShutdown = async () => {
      console.log('\n⏸️  Shutting down gracefully...');
      server.close(async () => {
        console.log('✓ Server closed');
        await closeDatabase();
        console.log('✓ Database connection closed');
        process.exit(0);
      });

      // Force shutdown after 10 seconds
      setTimeout(() => {
        console.error('✗ Forced shutdown');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', gracefulShutdown);
    process.on('SIGINT', gracefulShutdown);
  } catch (error) {
    console.error('✗ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export default app;
