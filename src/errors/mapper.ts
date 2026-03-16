import {
  AuthError,
  BadResponseError,
  CarrierError,
  RateLimitError,
  TemporaryUnavailableError
} from '../domain/errors';

interface HttpErrorShape {
  status?: number;
  data?: unknown;
}

export function mapHttpError(carrier: string, error: unknown): CarrierError {
  const httpError = error as HttpErrorShape;
  const status = httpError.status;

  if (!status) {
    return new TemporaryUnavailableError('Carrier request failed without an HTTP status code', {
      carrier,
      raw: error
    });
  }

  if (status === 401 || status === 403) {
    return new AuthError('Carrier rejected the request due to authentication or authorization', {
      carrier,
      httpStatus: status,
      raw: httpError.data
    });
  }

  if (status === 429) {
    return new RateLimitError('Carrier rate limit was exceeded', {
      carrier,
      httpStatus: status,
      raw: httpError.data
    });
  }

  if (status >= 500) {
    return new TemporaryUnavailableError('Carrier service reported a server-side problem', {
      carrier,
      httpStatus: status,
      raw: httpError.data
    });
  }

  return new BadResponseError('Carrier responded with an unexpected HTTP status code', {
    carrier,
    httpStatus: status,
    raw: httpError.data
  });
}

