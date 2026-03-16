import type { RateRequest, RateQuote } from '../domain/types';

export interface CarrierClient {
  getRates(request: RateRequest): Promise<RateQuote[]>;
}

