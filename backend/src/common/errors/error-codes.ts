import { HttpStatus } from '@nestjs/common';

/** CLAUDE.md API CONTRACT — error kodlar */
export const ERROR_CODES = {
  // Auth
  E1001: { http: HttpStatus.UNAUTHORIZED, message: 'Unauthorized' },
  E1002: { http: HttpStatus.FORBIDDEN, message: 'Forbidden' },
  E1003: { http: HttpStatus.UNAUTHORIZED, message: 'Token expired' },
  // Resource
  E2001: { http: HttpStatus.NOT_FOUND, message: 'Resource not found' },
  E2002: { http: HttpStatus.CONFLICT, message: 'Already exists' },
  E2003: { http: HttpStatus.UNPROCESSABLE_ENTITY, message: 'Business logic violation' },
  // Validation / server
  E3001: { http: HttpStatus.BAD_REQUEST, message: 'Validation error' },
  E5001: { http: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Internal server error' },
  // Payments (karta-kartaga)
  E4001: { http: HttpStatus.BAD_REQUEST, message: 'Payment failed' },
  E4002: { http: HttpStatus.ACCEPTED, message: 'Payment pending' },
  E4003: { http: HttpStatus.PAYMENT_REQUIRED, message: 'Insufficient balance' },
  E4010: { http: HttpStatus.CONFLICT, message: 'Listing already paid' },
  // SMS
  E4101: { http: HttpStatus.BAD_REQUEST, message: 'SMS send failed' },
  E4102: { http: HttpStatus.FORBIDDEN, message: 'Recipient opted-out (STOP)' },
  // Listing / channel
  E4201: { http: HttpStatus.UNPROCESSABLE_ENTITY, message: 'Listing not ready to publish' },
  E4202: { http: HttpStatus.BAD_GATEWAY, message: 'Channel publish failed' },
  // Telegram / integration
  E4301: { http: HttpStatus.UNPROCESSABLE_ENTITY, message: 'Integration not configured' },
  E4302: { http: HttpStatus.BAD_GATEWAY, message: 'Telegram session error' },
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;
