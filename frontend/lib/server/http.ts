import 'server-only';
import { ZodError } from 'zod';
import { NotFoundError } from './db';
import { UploadError } from './parsing';

export interface ApiErrorBody {
  error: { message: string; code: string };
}

export function json<T>(data: T, init?: ResponseInit) {
  return Response.json(data, init);
}

export function errorResponse(error: unknown) {
  if (error instanceof NotFoundError) {
    return Response.json({ error: { message: error.message, code: 'not_found' } } satisfies ApiErrorBody, { status: 404 });
  }
  if (error instanceof UploadError) {
    return Response.json({ error: { message: error.message, code: 'invalid_upload' } } satisfies ApiErrorBody, {
      status: error.status,
    });
  }
  if (error instanceof ZodError) {
    return Response.json(
      { error: { message: error.issues[0]?.message ?? 'Invalid request', code: 'invalid_request' } } satisfies ApiErrorBody,
      { status: 400 },
    );
  }
  console.error('[api] unexpected error', error);
  return Response.json({ error: { message: 'Internal server error', code: 'internal' } } satisfies ApiErrorBody, {
    status: 500,
  });
}

/** Wraps a route handler so thrown domain errors become typed JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response> | Response) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (error) {
      return errorResponse(error);
    }
  };
}
