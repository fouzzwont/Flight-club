import { COPY } from './copy';

export class AppError extends Error {
  public readonly code: string;
  public readonly recoverable: boolean;

  constructor(message: string, code = 'APP_ERROR', recoverable = true) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.recoverable = recoverable;
  }
}

export function toUserErrorMessage(error: unknown): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return COPY.errors.offline;
  }
  if (error instanceof AppError) {
    return error.message;
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    if (error.message.includes('Failed to fetch')) {
      return COPY.errors.generic;
    }
    return error.message;
  }
  return COPY.errors.generic;
}
