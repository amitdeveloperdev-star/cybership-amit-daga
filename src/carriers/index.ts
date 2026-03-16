import { Carrier, type CarrierName } from '../domain/types';
import type { CarrierClient } from './CarrierClient';
import type { UPSAuthClient } from './ups/UPSAuthClient';
import type { HttpClient } from '../http/HttpClient';
import type { Logger } from '../logging/Logger';
import { CarrierError } from '../domain/errors';
import { UPSRatesClient } from './ups/UPSRatesClient';

export interface CarrierClientDeps {
  httpClient: HttpClient;
  upsAuthClient: UPSAuthClient;
  logger?: Logger;
}

export function createCarrierClient(carrier: CarrierName, deps: CarrierClientDeps): CarrierClient {
  if (carrier === Carrier.UPS) {
    return new UPSRatesClient(deps.httpClient, deps.upsAuthClient, deps.logger);
  }

  throw new CarrierError('UNSUPPORTED_OPERATION', `Unsupported carrier: ${carrier}`, {
    carrier
  });
}

