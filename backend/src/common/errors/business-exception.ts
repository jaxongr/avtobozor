import { HttpException } from '@nestjs/common';
import { ERROR_CODES, ErrorCode } from './error-codes';

/** Typed biznes xato — GlobalExceptionFilter standart formatga aylantiradi. */
export class BusinessException extends HttpException {
  readonly code: ErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(code: ErrorCode, message?: string, details?: Record<string, unknown>) {
    const def = ERROR_CODES[code];
    super(message ?? def.message, def.http);
    this.code = code;
    this.details = details;
  }
}
