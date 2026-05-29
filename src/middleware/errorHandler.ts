import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code?: string;
  };
  meta?: {
    timestamp: string;
  };
}

export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  console.error('Error:', err);

  if (err instanceof AppError) {
    const response: ApiResponse = {
      success: false,
      error: {
        message: err.message,
      },
      meta: {
        timestamp: new Date().toISOString(),
      },
    };
    res.status(err.statusCode).json(response);
    return;
  }

  // Handle validation errors (Joi)
  if ('isJoi' in err && err.isJoi) {
    const response: ApiResponse = {
      success: false,
      error: {
        message: 'Validation error',
      },
      meta: {
        timestamp: new Date().toISOString(),
      },
    };
    res.status(400).json(response);
    return;
  }

  // Handle generic errors
  const response: ApiResponse = {
    success: false,
    error: {
      message: err.message || 'An unexpected error occurred',
    },
    meta: {
      timestamp: new Date().toISOString(),
    },
  };

  res.status(500).json(response);
};

export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>,
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

export const sendSuccess = <T>(
  res: Response,
  data: T,
  statusCode: number = 200,
): void => {
  const response: ApiResponse<T> = {
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
    },
  };
  res.status(statusCode).json(response);
};
