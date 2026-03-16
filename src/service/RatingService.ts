import type { CarrierClient } from '../carriers/CarrierClient';
import { validateRateRequest } from '../domain/schemas';
import type { CarrierName, RateQuote, RateRequest } from '../domain/types';
import { ValidationError } from '../domain/errors';

export interface RatingServiceOptions {
  defaultCarrier: CarrierName;
}

export class RatingService {
  private readonly clients: Map<CarrierName, CarrierClient>;
  private readonly options: RatingServiceOptions;

  constructor(clients: Map<CarrierName, CarrierClient>, options: RatingServiceOptions) {
    this.clients = clients;
    this.options = options;
  }

  async shopRates(
    request: Omit<RateRequest, 'carrier'> & { carrier?: CarrierName }
  ): Promise<RateQuote[]> {
    const carrier: CarrierName = request.carrier ?? this.options.defaultCarrier;
    const client = this.clients.get(carrier);

    if (!client) {
      throw new ValidationError(`No client configured for carrier ${carrier}`);
    }

    const normalizedRequest: RateRequest = {
      ...request,
      carrier
    };

    const validated = validateRateRequest(normalizedRequest);
    return client.getRates(validated);
  }
}

