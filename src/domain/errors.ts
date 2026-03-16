export type CarrierErrorCode =
  | 'AUTH_FAILED'
  | 'VALIDATION_FAILED'
  | 'RATE_LIMITED'
  | 'TEMPORARY_UNAVAILABLE'
  | 'BAD_RESPONSE'
  | 'UNSUPPORTED_OPERATION';

export interface CarrierErrorDetails {
  carrier?: string;
  httpStatus?: number;
  carrierCode?: string;
  carrierMessage?: string;
  retryAfterMs?: number;
  raw?: unknown;
}

export class CarrierError extends Error {
  public readonly code: CarrierErrorCode;
  public readonly details?: CarrierErrorDetails;

  constructor(code: CarrierErrorCode, message: string, details?: CarrierErrorDetails) {
    super(message);
    this.name = 'CarrierError';
    this.code = code;
    this.details = details;
  }
}

export class AuthError extends CarrierError {
  constructor(message: string, details?: CarrierErrorDetails) {
    super('AUTH_FAILED', message, details);
    this.name = 'AuthError';
  }
}

export class ValidationError extends CarrierError {
  constructor(message: string, details?: CarrierErrorDetails) {
    super('VALIDATION_FAILED', message, details);
    this.name = 'ValidationError';
  }
}

export class RateLimitError extends CarrierError {
  constructor(message: string, details?: CarrierErrorDetails) {
    super('RATE_LIMITED', message, details);
    this.name = 'RateLimitError';
  }
}

export class TemporaryUnavailableError extends CarrierError {
  constructor(message: string, details?: CarrierErrorDetails) {
    super('TEMPORARY_UNAVAILABLE', message, details);
    this.name = 'TemporaryUnavailableError';
  }
}

export class BadResponseError extends CarrierError {
  constructor(message: string, details?: CarrierErrorDetails) {
    super('BAD_RESPONSE', message, details);
    this.name = 'BadResponseError';
  }
}

