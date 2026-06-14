import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { BusinessException } from '../errors/business-exception';

interface ErrorBody {
  error: { code: string; message: string; details?: unknown };
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: ErrorBody = { error: { code: 'E5001', message: 'Internal server error' } };

    if (exception instanceof BusinessException) {
      status = exception.getStatus();
      body = {
        error: { code: exception.code, message: exception.message, details: exception.details },
      };
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      const message =
        typeof res === 'string'
          ? res
          : ((res as { message?: string | string[] }).message ?? exception.message);
      body = {
        error: {
          code: this.mapHttpStatusToCode(status),
          message: Array.isArray(message) ? message.join('; ') : message,
          details: typeof res === 'object' ? res : undefined,
        },
      };
    } else if (exception instanceof Error) {
      this.logger.error(`Unhandled: ${exception.message}`, exception.stack);
    }

    if (status >= 500) {
      this.logger.error(`${request.method} ${request.url} → ${status}: ${body.error.message}`);
    }

    response.status(status).json(body);
  }

  private mapHttpStatusToCode(status: number): string {
    switch (status) {
      case HttpStatus.UNAUTHORIZED:
        return 'E1001';
      case HttpStatus.FORBIDDEN:
        return 'E1002';
      case HttpStatus.NOT_FOUND:
        return 'E2001';
      case HttpStatus.CONFLICT:
        return 'E2002';
      case HttpStatus.BAD_REQUEST:
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'E3001';
      default:
        return 'E5001';
    }
  }
}
